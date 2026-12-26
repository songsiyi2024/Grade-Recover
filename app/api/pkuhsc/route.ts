import { createCipheriv, randomBytes } from 'node:crypto';
import { GID_REGEX } from '@/lib/gid';
import { isLocalRequest } from '@/lib/localRequest';

const AES_CHARS = 'ABCDEFGHJKMNPQRSTWXYZabcdefhijkmnprstwxyz2345678';
const AUTH_ORIGIN = 'https://auth.bjmu.edu.cn';
const GRADE_ORIGIN = 'https://apps.bjmu.edu.cn';
const GRADE_INDEX_URL = `${GRADE_ORIGIN}/jwapp/sys/cjcx/*default/index.do`;
const GRADE_QUERY_URL = `${GRADE_ORIGIN}/jwapp/sys/cjcx/modules/cjcx/xscjcx.do`;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const INPUT_TAG_REGEX = /<input\b[^>]*>/gi;
const VALUE_ATTR_REGEX = /value\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s/>]+))/i;

const baseHeaders = {
    'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9',
} as const;

const responseHeaders = { 'Cache-Control': 'private, no-store' };

function failure(errMsg: string, status: number) {
    return Response.json({ success: false, errMsg }, { status, headers: responseHeaders });
}

// One short-lived session per query. Never forward browser cookies or copy sign-in
// cookies to the grades origin. Authentication hands off via the school's redirect.
class MedSession {
    private readonly jars = new Map<string, Map<string, string>>();
    private readonly signal: AbortSignal;

    constructor(request: Request) {
        this.signal = AbortSignal.any([request.signal, AbortSignal.timeout(30000)]);
    }

    async load(input: string, form?: URLSearchParams) {
        let url = new URL(input);
        for (let step = 0; step <= 10; step++) {
            const { origin, protocol, username, password } = url;
            if (protocol !== 'https:' || username || password || (origin !== AUTH_ORIGIN && origin !== GRADE_ORIGIN)) {
                throw new Error('不支持的医学部跳转地址');
            }
            const cookies = this.jars.get(origin) ?? new Map<string, string>();
            this.jars.set(origin, cookies);
            const headers = new Headers(baseHeaders);
            if (cookies.size) {
                headers.set('Cookie', Array.from(cookies, ([name, value]) => `${name}=${value}`).join('; '));
            }
            if (form) {
                headers.set('Content-Type', 'application/x-www-form-urlencoded; charset=UTF-8');
                headers.set('Origin', origin);
                headers.set('Referer', origin === AUTH_ORIGIN ? input : GRADE_INDEX_URL);
                if (origin === GRADE_ORIGIN) headers.set('X-Requested-With', 'XMLHttpRequest');
            }

            const response = await fetch(url, {
                method: form ? 'POST' : 'GET',
                headers,
                body: form?.toString(),
                cache: 'no-store',
                redirect: 'manual',
                signal: this.signal,
            });
            for (const entry of response.headers.getSetCookie()) {
                const pair = entry.split(';', 1)[0];
                const separator = pair.indexOf('=');
                if (separator <= 0) continue;
                const name = pair.slice(0, separator).trim();
                const value = pair.slice(separator + 1).trim();
                if (!value || /;\s*max-age=0(?:;|$)/i.test(entry)) cookies.delete(name);
                else cookies.set(name, value);
            }
            if (!REDIRECT_STATUSES.has(response.status)) return { response, url };

            await response.body?.cancel();
            const location = response.headers.get('location');
            // 307 and 308 would replay the submitted form at another URL.
            if (!location || (form && (response.status === 307 || response.status === 308))) {
                throw new Error('医学部服务返回了无法处理的跳转');
            }
            form = undefined;
            url = new URL(location, url);
        }
        throw new Error('重定向次数过多');
    }
}

function buildLoginUrl(gid: string) {
    const timestamp = Date.now();
    const service = `${GRADE_INDEX_URL}?t_s=${timestamp}&amp_sec_version_=1&gid_=${gid}&EMAP_LANG=zh&THEME=bjmu#/cjcx`;
    const encoded = strictEncodeURIComponent(service);
    return `${AUTH_ORIGIN}/authserver/login?service=${encoded}`;
}

function strictEncodeURIComponent(value: string) {
    return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function escapeForRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildAttrRegex(attr: 'id' | 'name', attrValue: string) {
    const escapedAttr = escapeForRegex(attr);
    const escapedValue = escapeForRegex(attrValue);
    return new RegExp(`${escapedAttr}\\s*=\\s*(?:"${escapedValue}"|'${escapedValue}'|${escapedValue}(?=[\\s>/]))`, 'i');
}

function readInputValue(tags: string[], attr: 'id' | 'name', attrValue: string) {
    const targetAttrRegex = buildAttrRegex(attr, attrValue);
    for (const tag of tags) {
        if (!targetAttrRegex.test(tag)) continue;
        const valueMatch = tag.match(VALUE_ATTR_REGEX);
        if (valueMatch) {
            return valueMatch[1] ?? valueMatch[2] ?? valueMatch[3] ?? null;
        }
    }
    return null;
}

function randomString(length: number) {
    const bytes = randomBytes(length);
    let result = '';
    for (let i = 0; i < length; i += 1) {
        result += AES_CHARS[bytes[i] % AES_CHARS.length];
    }
    return result;
}

function encryptPassword(password: string, salt: string) {
    const randomPrefix = randomString(64);
    const iv = randomString(16);
    const payload = Buffer.from(randomPrefix + password, 'utf-8');
    const keyBuffer = Buffer.from(salt, 'utf-8');
    const key =
        keyBuffer.length >= 16
            ? keyBuffer.subarray(0, 16)
            : Buffer.concat([keyBuffer, Buffer.alloc(16)]).subarray(0, 16);
    const cipher = createCipheriv('aes-128-cbc', key, Buffer.from(iv, 'utf-8'));
    const encrypted = Buffer.concat([cipher.update(payload), cipher.final()]);
    return encrypted.toString('base64');
}

function ensureField(value: string | null, label: string) {
    if (value === null || value === undefined) {
        throw new Error(`${label} 缺失，无法继续登录`);
    }
    return value;
}

function buildGradePayload() {
    const payload = new URLSearchParams();
    payload.set(
        'querySetting',
        JSON.stringify(
            [
                {
                    name: 'SFYX',
                    caption: '是否有效',
                    linkOpt: 'AND',
                    builderList: 'cbl_m_List',
                    builder: 'm_value_equal',
                    value: '1',
                    value_display: '是',
                },
                {
                    name: 'SHOWMAXCJ',
                    caption: '显示最高成绩',
                    linkOpt: 'AND',
                    builderList: 'cbl_m_List',
                    builder: 'm_value_equal',
                    value: 0,
                    value_display: '否',
                },
            ],
            null,
            0
        )
    );
    payload.set('*order', '-XNXQDM,-KCH,-KXH');
    payload.set('pageSize', '999');
    payload.set('pageNumber', '1');
    return payload;
}

// Keep only fields needed by the course mapper, excluding personal details and portal metadata.
const scoreFields = new Set([
    'XNXQDM', 'XNXQDM_DISPLAY', 'KKDWDM_DISPLAY', 'XSKCH', 'KCH', 'KXH', 'XSKCM', 'KCM',
    'XF', 'XFJD', 'WID', 'ZCJ', 'QMCJ', 'SYCJ', 'QMCJXS', 'SYCJ_DISPLAY', 'ZCJ_DISPLAY',
    'DJCJMC', 'DJCJLXDM_DISPLAY', 'DJCJLXDM', 'KCLBDM_DISPLAY', 'KCLBDM', 'KCXZDM_DISPLAY',
    'KCXZDM', 'KSSJ', 'JXBID', 'TSYYDM', 'TSYYDM_DISPLAY', 'XDFSDM', 'XDFSDM_DISPLAY',
]);

function courseFields(row: Record<string, unknown>) {
    return Object.fromEntries(Object.entries(row).filter(([name, value]) =>
        scoreFields.has(name) && (value === null || typeof value === 'number' || typeof value === 'string'),
    ));
}

export async function POST(request: Request) {
    if (!isLocalRequest(request)) return failure('请从本机查分页面提交请求', 403);

    const body = await request.json().catch(() => null);
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const gid = typeof body?.gid === 'string' ? body.gid.trim() : '';
    if (!username || !password) return failure('请填写完整的医学部账号和密码', 400);
    if (!GID_REGEX.test(gid)) return failure('请填写医学部成绩查询链接中的 118 位 GID', 400);

    try {
        const session = new MedSession(request);
        const loginUrl = buildLoginUrl(gid);
        const loginPage = await session.load(loginUrl);
        if (!loginPage.response.ok || loginPage.url.origin !== AUTH_ORIGIN || loginPage.url.pathname !== '/authserver/login') {
            return failure('无法打开医学部统一身份认证页，请稍后重试', 502);
        }

        const html = await loginPage.response.text();
        const inputTags = html.match(INPUT_TAG_REGEX) ?? [];
        const ltRaw = readInputValue(inputTags, 'name', 'lt');
        const executionRaw = readInputValue(inputTags, 'name', 'execution');
        const saltRaw = readInputValue(inputTags, 'id', 'pwdEncryptSalt');
        const lt = ensureField(ltRaw, 'lt');
        const execution = ensureField(executionRaw, 'execution');
        const salt = ensureField(saltRaw, 'pwdEncryptSalt');

        const encrypted = encryptPassword(password, salt);
        const formData = new URLSearchParams();
        formData.set('username', username);
        formData.set('password', encrypted);
        formData.set('captcha', '');
        formData.set('_eventId', 'submit');
        formData.set('cllt', 'userNameLogin');
        formData.set('dllt', 'generalLogin');
        formData.set('lt', lt);
        formData.set('execution', execution);
        formData.set('rmShown', '1');

        // Only submit credentials to the original, locally constructed CAS login URL.
        const loginResult = await session.load(loginUrl, formData);
        await loginResult.response.body?.cancel();
        if (!loginResult.response.ok || loginResult.url.origin !== GRADE_ORIGIN) {
            return failure('医学部登录未完成，请检查账号、密码和 GID。如需额外验证，请到医学部官网完成。', 401);
        }

        const gradeResult = await session.load(GRADE_QUERY_URL, buildGradePayload());
        if (!gradeResult.response.ok || gradeResult.url.origin !== GRADE_ORIGIN) {
            return failure('医学部成绩服务未返回成绩，请检查 GID 或稍后重试', 502);
        }

        const result = await gradeResult.response.json();
        const rows = result?.datas?.xscjcx?.rows;
        if ((result?.code !== '0' && result?.code !== 0) || !Array.isArray(rows)) {
            return failure('医学部成绩数据格式异常，请检查 GID 或稍后重试', 502);
        }

        const data = { code: result.code, datas: { xscjcx: { rows: rows.map(courseFields) } } };
        return Response.json({ success: true, data }, { headers: responseHeaders });
    } catch (error) {
        if (error instanceof Error && error.name === 'TimeoutError') {
            return failure('医学部成绩查询超时，请稍后重试', 504);
        }
        // Network and parsing errors may contain login URLs, tickets or personal information.
        return failure('无法完成医学部查询，请检查校园网连接或稍后重试', 502);
    }
}
