import { constants, publicEncrypt, randomUUID } from "node:crypto";
import type { IsopScores } from "./api";
import type { Challenge, LoginReply, LoginRequest } from "./isopClient";

const IAAA = "https://iaaa.pku.edu.cn/iaaa/";
const APP = "portalPublicQuery";
const PORTAL = "https://portal.pku.edu.cn/publicQuery/";
const REDIRECT = PORTAL + "ssoLogin.do?moduleID=myScore";
const SCORES = PORTAL + "ctrl/topic/myScore/retrScores.do";
const TTL = 5 * 60_000;

// Each tab has its own short-lived IAAA session. No password, code or transcript
// is retained here. The portal session is only used inside a single query.
type Session = {
  username: string;
  expires: number;
  challenge: Challenge;
  cookies: Map<string, string>;
  busy: boolean;
};
const sessions = new Map<string, Session>();

function cookieHeader(jar: Session["cookies"]) {
  return Array.from(jar, ([k, v]) => k + "=" + v).join("; ");
}

async function request(url: string | URL, jar: Session["cookies"], body?: URLSearchParams) {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    body,
    headers: {
      ...(jar.size ? { cookie: cookieHeader(jar) } : {}),
      "X-Requested-With": "XMLHttpRequest",
    },
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(";")[0];
    const index = pair.indexOf("=");
    if (index > 0) jar.set(pair.slice(0, index), pair.slice(index + 1));
  }
  return response;
}

function accountParams(username: string) {
  return new URLSearchParams({ userName: username, appId: APP, _rand: String(Math.random()) });
}

async function refreshImage(session: Session) {
  const res = await request(IAAA + "servlet/DrawServlet?Rand=" + Math.random(), session.cookies);
  const type = res.headers.get("content-type")?.split(";")[0] ?? "";
  if (!res.ok || !/^image\/(jpeg|gif|png|jpg|webp|bmp)$/i.test(type)) throw new Error();
  session.challenge.image = "data:" + type + ";base64," + Buffer.from(await res.arrayBuffer()).toString("base64");
}

function failed(errMsg: string): LoginReply {
  return { success: false, errMsg };
}

function promptFor(session: Session, errMsg?: string): LoginReply {
  return { success: false, challenge: { ...session.challenge }, errMsg };
}

async function prepare(session: Session) {
  const { cookies, challenge, username } = session;
  const graphics = await (await request(IAAA + "isShowCode.do", cookies)).json();
  const factors = await (await request(IAAA + "isMobileAuthen.do?" + accountParams(username), cookies)).json();
  if (!factors?.success && !factors?.showCode) {
    return failed("无法确认验证方式，请检查学号或稍后重试。");
  }
  if (factors.isMobileAuthen) {
    if (factors.authenMode === "OTP") {
      if (factors.isBind === false) return failed("请先在北京大学 App 中绑定手机令牌，再回来查分。");
      challenge.method = "otp";
    } else if (factors.authenMode === "SMS") {
      challenge.method = factors.emailSuitable ? "email" : "sms";
    } else {
      return failed("当前验证方式暂不支持，请在校内门户查分。");
    }
  }
  if (graphics.success || factors.showCode) await refreshImage(session);
  if (challenge.method || challenge.image) return promptFor(session);
}

async function fetchTranscript(token: string): Promise<LoginReply> {
  const portal = new URL(REDIRECT);
  portal.searchParams.set("token", token);
  const jar = new Map<string, string>();
  const login = await request(portal, jar);
  if (!jar.size || login.status >= 400 || (await login.text()).includes("错误信息_E99")) {
    return failed("门户登录失败，请重新查询或从校内门户查看。");
  }
  const reply = await request(SCORES, jar);
  const data = reply.ok ? await reply.json().catch(() => null) : null;
  if (data?.success === false || (!Array.isArray(data?.cjxx) && !Array.isArray(data?.scoreLists))) {
    return failed("门户没有返回成绩单，请稍后重试或从树洞导入。");
  }
  // Keep the fields used for rendering, not the portal's student profile.
  const graduate = Array.isArray(data.scoreLists) && (data.xslb === "yjs" || !Array.isArray(data.cjxx));
  const source: Record<string, unknown>[] = graduate ? data.scoreLists : data.cjxx;
  const fields = [
    "kcmc", "kch", "xnd", "xq", "xndxqpx", "xf", "cj", "xqcj", "jd", "kclb", "kclbmc",
    "skjsxm", "cjjlfs", "hgbz", "zxjhbh", "ywmc", "kctx", "jxbh", "bkcjbh", "xslb",
  ];
  const rows = source.filter(Boolean).flatMap(group => {
    const list: Record<string, unknown>[] = Array.isArray(group.list) ? group.list : [group];
    return list.filter(row => row?.kcmc).map(row => {
      const course: Record<string, string> = {};
      for (const key of fields) {
        const value = row[key] ?? (["xnd", "xq", "xndxqpx"].includes(key) ? group[key] : null);
        if (typeof value === "number" || typeof value === "string") course[key] = String(value);
      }
      return course;
    });
  });
  const scores = graduate ? { xslb: "yjs", scoreLists: rows } :
    { xslb: "bks", cjxx: rows, gpa: { gpa: String(data.gpa?.gpa ?? "") } };
  return { ...(scores as IsopScores), success: true };
}

async function login(input: LoginRequest, session: Session): Promise<LoginReply> {
  const { challenge, cookies, username } = session;
  if (input.action === "captcha" && challenge.image) {
    await refreshImage(session);
    return promptFor(session);
  }
  if (input.action === "send" && (challenge.method === "sms" || challenge.method === "email")) {
    if (Date.now() - (challenge.sentAt ?? 0) < 60_000) return promptFor(session, "验证码已发送，请稍后再试。");
    const sent = await (await request(IAAA + "sendSMSCode.do?" + accountParams(username), cookies)).json();
    if (!sent?.success) return promptFor(session, "发送失败，请稍后再试或前往校内门户。");
    challenge.sentAt = Date.now();
    return promptFor(session);
  }
  if (input.action !== "query" || !input.password) return failed("请填写学号和密码。");
  if (challenge.method && !input.code) return promptFor(session, "请填写二步验证码。");
  if (challenge.image && !input.captcha) return promptFor(session, "请填写图形验证码。");

  const keyData = await (await request(IAAA + "getPublicKey.do", cookies)).json();
  if (!keyData?.success || !keyData.key || keyData.version == null) {
    return failed("未能获取统一认证公钥，请稍后重试。");
  }
  const encrypted = publicEncrypt(
    { key: keyData.key, padding: constants.RSA_PKCS1_PADDING },
    Buffer.from(input.password, "utf8"),
  ).toString("base64");
  const body = new URLSearchParams({
    appid: APP, userName: username, password: encrypted,
    keyVersion: String(keyData.version), redirUrl: REDIRECT,
    randCode: input.captcha ?? "", remTrustChk: "false",
    otpCode: challenge.method === "otp" ? input.code ?? "" : "",
    smsCode: challenge.method === "sms" || challenge.method === "email" ? input.code ?? "" : "",
  });
  const auth = await (await request(IAAA + "oauthlogin.do", cookies, body)).json();
  if (auth?.success && typeof auth.token === "string" && auth.token) {
    sessions.delete(challenge.id);
    return fetchTranscript(auth.token);
  }

  const code: string = auth?.errors?.code;
  if (String(auth?.errors?.msg).includes("次数过多")) return failed("尝试次数过多，请稍后再试。");
  if (code === "E02") return failed("账号尚未激活，请先前往校内门户激活。");
  if (code === "E04" && challenge.method !== "email") challenge.method = "sms";
  if (code === "E05") challenge.method = "otp";
  if (auth?.showCode || code === "E03" || challenge.image) await refreshImage(session);
  const reasons: Record<string, string> = {
    E01: "学号或密码有误，请检查后重试。",
    E03: "图形验证码有误，请按新图片重新填写。",
    E04: "验证码有误或已过期，请重新填写。",
    E05: "手机令牌有误或已过期，请输入最新的动态码。",
  };
  const message = reasons[code] ?? "统一认证未通过，请检查登录信息或前往校内门户。";
  return challenge.method || challenge.image ? promptFor(session, message) : failed(message);
}

export async function queryMainCampus(input: LoginRequest): Promise<LoginReply> {
  if (!input || typeof input.username !== "string" || !input.username.trim() || input.username.length > 80 ||
      !["query", "captcha", "send"].includes(input.action) ||
      [input.password, input.code, input.captcha, input.id].some(v => v !== undefined && (typeof v !== "string" || v.length > 256))) {
    return failed("请检查登录信息。");
  }
  const username = input.username.trim();
  const session = input.id ? sessions.get(input.id) : undefined;
  if (input.id && (!session || session.expires <= Date.now() || session.username !== username)) {
    return failed("本次验证已过期，请重新查询。");
  }
  if (!session && (input.action !== "query" || !input.password)) return failed("请填写学号和密码。");
  if (session?.busy) return promptFor(session, "正在验证，请稍候。");
  const current: Session = session ?? {
    username, challenge: { id: randomUUID(), method: null }, cookies: new Map(),
    expires: Date.now() + TTL, busy: false,
  };
  current.busy = true;
  try {
    const result = (!session && await prepare(current)) || await login(input, current);
    if ("challenge" in result && !session) {
      const id = current.challenge.id;
      sessions.set(id, current);
      setTimeout(() => sessions.delete(id), TTL).unref();
    } else if (!("challenge" in result)) sessions.delete(current.challenge.id);
    return result;
  } catch {
    sessions.delete(current.challenge.id);
    return failed("未能连接北大统一认证或门户。请检查校园网或 VPN，稍后重试。");
  } finally {
    current.busy = false;
  }
}
