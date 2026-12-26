import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test, { type TestContext } from "node:test";
import { queryMainCampus } from "../lib/iaaa";
import { fetchMainCampusScores, type LoginRequest, type LoginReply } from "../lib/isopClient";
import { isLocalRequest } from "../lib/localRequest";

const credentials = { action: "query", username: "demo-user", password: "test-only-password" } as const;
const code = "849271";
const captcha = "TestCaptcha";
const token = "test-token+/&=";
const key = generateKeyPairSync("rsa", { modulusLength: 2048 }).publicKey.export({
  type: "spki", format: "pem",
});
const publicKey = { success: true, key, version: "mock-version" };
const authenticated = { success: true, token };
const portal = () => new Response("", { status: 302, headers: { "Set-Cookie": "portal=portal-secret; HttpOnly" } });
const image = (data: string) => new Response(data, { headers: { "Content-Type": "image/png" } });

// All outbound calls are replaced, including unexpected calls. No real account or key is used.
function offline(t: TestContext, ...replies: object[]) {
  const calls: Request[] = [];
  t.mock.method(globalThis, "fetch", async (url: string | URL, init: RequestInit) => {
    calls.push(new Request(new URL(url, "http://127.0.0.1:3210"), init));
    const next = replies.shift();
    if (!next || next instanceof Error) throw next ?? new Error("Unexpected fetch");
    return next instanceof Response ? next : Response.json(next);
  });
  return calls;
}

function prepare(factors = {}, showImage = false) {
  return [
    Response.json({ success: showImage }, { headers: { "Set-Cookie": "iaaa=auth-secret; HttpOnly" } }),
    { success: true, ...factors },
  ];
}

async function query(input: LoginRequest = credentials) {
  const reply = await queryMainCampus(input);
  for (const secret of [credentials.password, JSON.stringify(code), captcha, token, "auth-secret", "portal-secret", "raw-error"]) {
    assert.ok(!JSON.stringify(reply).includes(secret));
  }
  return reply;
}

function challenge(reply: LoginReply) {
  assert.ok("challenge" in reply);
  return reply.challenge;
}

test("普通本部认证仅向 IAAA 提交加密密码，门户单独使用会话并展开各学期", async t => {
  const a = { xnd: "2024", xq: "1", kcmc: "物理", xqcj: "92" };
  const b = { xnd: "2025", xq: "2", kcmc: "英语", xqcj: "P" };
  const calls = offline(t, ...prepare(), publicKey, authenticated, portal(), {
    jbxx: { xh: "private-profile" },
    cjxx: [{ list: [{ ...a, xh: "private-profile" }] }, { list: [b] }], gpa: { gpa: "3.88" },
  });
  const result = await query();
  assert.ok(result.success && result.xslb === "bks");
  assert.deepEqual(result.cjxx, [a, b]);
  assert.ok(!JSON.stringify(result).includes("private-profile"));
  assert.deepEqual(calls.map(r => new URL(r.url).pathname), [
    "/iaaa/isShowCode.do", "/iaaa/isMobileAuthen.do", "/iaaa/getPublicKey.do",
    "/iaaa/oauthlogin.do", "/publicQuery/ssoLogin.do", "/publicQuery/ctrl/topic/myScore/retrScores.do",
  ]);
  assert.ok(calls.every(r => r.cache === "no-store" && r.redirect === "manual" && !r.url.includes(credentials.password)));
  assert.equal(calls[3].method, "POST");
  assert.equal(calls[3].headers.get("cookie"), "iaaa=auth-secret");
  const body = new URLSearchParams(await calls[3].text());
  assert.equal(body.get("userName"), credentials.username);
  assert.equal(body.get("keyVersion"), publicKey.version);
  assert.equal(Buffer.from(body.get("password")!, "base64").length, 256);
  assert.equal(body.get("remTrustChk"), "false");
  assert.equal(calls[4].headers.get("cookie"), null);
  assert.deepEqual([...new URL(calls[4].url).searchParams], [["moduleID", "myScore"], ["token", token]]);
  assert.equal(calls[5].headers.get("cookie"), "portal=portal-secret");
});

test("手机令牌按会话和学号校验，成功后会话失效", async t => {
  const calls = offline(t, ...prepare({ isMobileAuthen: true, authenMode: "OTP", isBind: true }),
    publicKey, authenticated, portal(), { scoreLists: [{ kcmc: "研究课", cj: "A" }] });
  const { id, method } = challenge(await query());
  assert.equal(method, "otp");
  const mismatch = await query({ ...credentials, id, username: "other-user", code });
  assert.ok(!mismatch.success && !("challenge" in mismatch));
  assert.match(mismatch.errMsg, /过期/);
  assert.equal(challenge(await query({ ...credentials, id })).id, id);
  assert.equal(calls.length, 2);
  const reply = await query({ ...credentials, id, code });
  assert.ok(reply.success && reply.xslb === "yjs");
  const body = new URLSearchParams(await calls[3].text());
  assert.equal(body.get("otpCode"), code);
  assert.equal(body.get("smsCode"), "");
  assert.equal((await query({ ...credentials, id, code })).success, false);
  assert.equal(calls.length, 6);
});

for (const method of ["sms", "email"]) {
  test(`${method} 不自动发码，明确请求后才发送，同一会话 60 秒内限制重发`, async t => {
    let now = Date.now();
    t.mock.method(Date, "now", () => now);
    const calls = offline(t, ...prepare({ isMobileAuthen: true, authenMode: "SMS", emailSuitable: method === "email" }),
      { success: true }, { success: true }, publicKey, { success: false, errors: { code: "E04", msg: "raw-error" } });
    const step = challenge(await query());
    assert.equal(step.method, method);
    assert.equal(step.sentAt, undefined);
    assert.equal(calls.length, 2);
    const send = { action: "send", username: credentials.username, id: step.id } as const;
    assert.equal(challenge(await query(send)).sentAt, now);
    now += 59_999;
    assert.equal(challenge(await query(send)).sentAt, now - 59_999);
    assert.equal(calls.length, 3);
    now++;
    assert.equal(challenge(await query(send)).sentAt, now);
    assert.equal(calls.filter(r => r.url.includes("/sendSMSCode.do?")).length, 2);
    const retry = await query({ ...credentials, id: step.id, code });
    assert.equal(challenge(retry).method, method);
    const body = new URLSearchParams(await calls[5].text());
    assert.equal(body.get("smsCode"), code);
    assert.equal(body.get("otpCode"), "");
  });
}

test("图形码可手动刷新，输错后自动更新，始终沿用原会话", async t => {
  const calls = offline(t, ...prepare({}, true), image("one"), image("two"),
    publicKey, { success: false, errors: { code: "E03" } }, image("three"));
  const first = challenge(await query());
  assert.equal(first.image, "data:image/png;base64,b25l");
  const next = challenge(await query({ action: "captcha", id: first.id, username: credentials.username }));
  assert.equal(next.image, "data:image/png;base64,dHdv");
  assert.equal(next.id, first.id);
  assert.equal(challenge(await query({ ...credentials, id: first.id })).image, next.image);
  const retry = challenge(await query({ ...credentials, id: first.id, captcha }));
  assert.equal(retry.image, "data:image/png;base64,dGhyZWU=");
  assert.equal(retry.id, first.id);
  assert.equal(new URLSearchParams(await calls[5].text()).get("randCode"), captcha);
  assert.equal(calls[6].headers.get("cookie"), "iaaa=auth-secret");
});

test("验证会话超时后拒绝继续，且不再请求上游", async t => {
  const calls = offline(t, ...prepare({ isMobileAuthen: true, authenMode: "OTP" }));
  const { id } = challenge(await query());
  const future = Date.now() + 300_001;
  t.mock.method(Date, "now", () => future);
  const result = await query({ ...credentials, id, code });
  assert.ok(!result.success && !("challenge" in result));
  assert.match(result.errMsg, /过期/);
  assert.equal(calls.length, 2);
});

for (const [reason, responses, expected] of [
  ["服务断开", [new Error("raw-error")], /网络|连接/],
  ["公钥异常", [...prepare(), { success: false }], /公钥/],
  ["密码错误", [...prepare(), publicKey, { errors: { code: "E01", msg: "raw-error" } }], /密码/],
  ["门户拒绝", [...prepare(), publicKey, authenticated, new Response("raw-error", { status: 403 })], /门户登录/],
  ["成绩异常", [...prepare(), publicKey, authenticated, portal(), new Response("raw-error")], /成绩单/],
] as const) {
  test(`${reason}时只返回适合展示的错误`, async t => {
    const calls = offline(t, ...responses);
    const result = await query();
    assert.ok(!result.success && !("challenge" in result));
    assert.match(result.errMsg, expected);
    assert.equal(calls.length, responses.length);
  });
}

test("客户端只向本机 POST JSON，拒绝跨域、跨端口、超长或非 JSON 请求", async t => {
  const calls = offline(t, { success: false, errMsg: "未登录" });
  await fetchMainCampusScores(credentials);
  const [req] = calls;
  const host = "127.0.0.1:3210";
  assert.equal(req.url, "http://" + host + "/api/iaaa");
  assert.equal(req.cache, "no-store");
  assert.equal(req.redirect, "error");
  assert.deepEqual(await req.json(), credentials);
  function local(overrides: Record<string, string>, method = req.method) {
    const headers = new Headers(req.headers);
    headers.set("host", host);
    headers.set("origin", "http://" + host);
    for (const [k, v] of Object.entries(overrides)) headers.set(k, v);
    return isLocalRequest(new Request(req.url, { method, headers }));
  }
  assert.equal(local({}), true);
  assert.equal(local({ host: "localhost:3210", origin: "http://localhost:3210" }), true);
  assert.equal(local({ host: "other.invalid", origin: "http://other.invalid" }), false);
  assert.equal(local({ origin: "http://127.0.0.1:4000" }), false);
  assert.equal(local({ origin: "null" }), false);
  assert.equal(local({ "content-type": "text/plain" }), false);
  assert.equal(local({ "content-length": "8193" }), false);
  assert.equal(local({}, "GET"), false);
});
