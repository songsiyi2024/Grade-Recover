'use client';

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useScoreContext } from "@/context/ScoreContext";
import { useOptions, type ScoreMode } from "@/context/OptionsContext";
import { parseScore } from "@/lib/scoreParser";
import { fetchMainCampusScores, type Challenge, type LoginRequest } from "@/lib/isopClient";
import { fetchMedCampusScores, mergeScores } from "@/lib/pkuhscClient";
import { extractGid } from "@/lib/gid";
import { importGrades } from "@/site/importGrades";
import { transcript } from "@/site/transcript";
import { SymbolIcon } from "./SymbolIcon";

const methods = { otp: "手机令牌", sms: "短信验证码", email: "邮件验证码" };

export function Header({ initialPaste = false } = {}) {
  const [paste, setPaste] = useState(initialPaste);
  return (
    <section className="query-pane">
      <div className="query-title">
        <h1>{paste ? "导入成绩" : "北大成绩查询"}</h1>
      </div>
      {paste ? <PasteForm /> : <LoginForm />}
      <button className="alt-action" onClick={() => setPaste(!paste)}>
        <SymbolIcon name={paste ? "back" : "paste"} />
        {paste ? "返回账号查询" : "从树洞粘贴成绩"}
      </button>
    </section>
  );
}

function LoginForm() {
  const { show } = useScoreContext();
  const { mode, setMode, semesterMixMode, setSemesterMixMode } = useOptions();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [medPassword, setMedPassword] = useState("");
  const [gid, setGid] = useState("");
  const [visible, setVisible] = useState(false);
  const [challenge, setChallenge] = useState<Challenge>();
  const [code, setCode] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [busy, setBusy] = useState<LoginRequest["action"]>();
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState(0);
  const method = challenge?.method;
  const sentAt = challenge?.sentAt;

  useEffect(() => {
    if (!sentAt) { setRemaining(0); return; }
    const tick = () => setRemaining(Math.max(0, Math.ceil((sentAt + 60_000 - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [sentAt]);

  function resetChallenge() {
    setChallenge(undefined);
    setCode("");
    setCaptcha("");
    setError("");
  }

  async function run(action: LoginRequest["action"]) {
    if (busy) return;
    setError("");
    setVisible(false);
    setBusy(action);
    try {
      const user = username.trim();
      const medGid = extractGid(gid);
      if (!user) return setError("请填写学号。");
      if (mode !== "main" && !medGid) return setError("请粘贴医学部成绩页地址或有效的 GID。");
      const main = mode === "med" ? null : await fetchMainCampusScores({
        username: user, action, id: challenge?.id,
        ...(action === "query" && { password, code: code.trim(), captcha: captcha.trim() }),
      });
      if (!mounted.current) return;
      if (main && !main.success) {
        const next = "challenge" in main ? main.challenge : undefined;
        setChallenge(next);
        if (action === "query" || action === "send") setCode("");
        if (action !== "send") setCaptcha("");
        if (!next) setPassword("");
        setError(main.errMsg ?? "");
        return;
      }
      const med = mode === "main" ? null : await fetchMedCampusScores({
        username: user, password: mode === "med" ? password : medPassword,
        gid: medGid!, excludeMainCampus: mode === "mixed",
      });
      if (!mounted.current) return;
      resetChallenge();
      setPassword("");
      setMedPassword("");
      const data = main && med ? mergeScores(main, med) : main ?? med;
      if (!data?.success) return setError(data?.errMsg ?? "没有获取到成绩。");
      const parsed = parseScore(data);
      if (!parsed.courses.length) return setError("本次查询暂无已公布的成绩。");
      if (mode === "mixed" && semesterMixMode === "split") {
        parsed.semesters = parsed.semesters.flatMap(term => ["main", "med"].map(campus => ({
          ...term, name: term.name + (campus === "med" ? " · 医学部" : " · 本部"),
          courseList: term.courseList.filter(i => parsed.courses[i].campus === campus),
        })).filter(term => term.courseList.length));
      }
      show({ ...parsed, source: mode === "main" ? "校内门户" : mode === "med" ? "医学部" : "混合查询" });
    } catch {
      resetChallenge();
      setPassword("");
      setMedPassword("");
      setError("查询未完成，请确认本机服务正在运行，或尝试粘贴成绩。");
    } finally {
      setBusy(undefined);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void run("query");
  }

  return (
    <form onSubmit={submit} method="post" autoComplete="off">
      <p className="subtitle">{challenge ? "请完成统一身份认证要求的验证。" : "使用北京大学统一身份认证账号查分"}</p>
      <fieldset disabled={!!busy}>
        <label className="form-label" htmlFor="student">学号</label>
        <div className="field">
          <SymbolIcon name="user" />
          <input id="student" placeholder="请输入学号" value={username} required maxLength={80}
            onChange={e => { setUsername(e.target.value); resetChallenge(); }} />
          <select aria-label="校区" value={mode} onChange={e => {
            setMode(e.target.value as ScoreMode);
            setPassword(""); setMedPassword(""); setGid(""); resetChallenge();
          }}>
            <option value="main">本部</option>
            <option value="med">医学部</option>
            <option value="mixed">混合</option>
          </select>
        </div>
        <label className="form-label" htmlFor="password">{mode === "med" ? "医学部密码" : "门户密码"}</label>
        <div className="field">
          <SymbolIcon name="lock" />
          <input id="password" required type={visible ? "text" : "password"} value={password}
            placeholder="请输入密码" maxLength={200} onChange={e => setPassword(e.target.value)} />
          <button type="button" className="eye" aria-label={visible ? "隐藏密码" : "显示密码"} onClick={() => setVisible(!visible)}>
            <SymbolIcon name={visible ? "hide" : "eye"} />
          </button>
        </div>
        {mode === "mixed" && <>
          <label className="form-label" htmlFor="medPassword">医学部密码</label>
          <div className="field"><input id="medPassword" type="password" value={medPassword} required
            onChange={e => setMedPassword(e.target.value)} placeholder="请输入医学部密码" /></div>
          <label className="form-label">
            <input type="checkbox" checked={semesterMixMode === "merge"}
              onChange={e => setSemesterMixMode(e.target.checked ? "merge" : "split")} /> 合并两校区同一学期的课程
          </label>
        </>}
        {mode !== "main" && <>
          <label className="form-label" htmlFor="gid">医学部成绩页地址或 GID</label>
          <div className="field"><input id="gid" value={gid} required onChange={e => setGid(e.target.value)}
            placeholder="粘贴含 gid_ 参数的完整网址" /></div>
        </>}
        {method && <>
          <label className="form-label" htmlFor="code">{methods[method]}</label>
          <div className="field">
            <input autoFocus id="code" inputMode="numeric" autoComplete="one-time-code" required value={code}
              maxLength={12} onChange={e => setCode(e.target.value)}
              placeholder={method === "otp" ? "请输入北京大学 App 中的动态码" : "请输入验证码"} />
            {method !== "otp" && <button className="inline-action" type="button" disabled={remaining > 0} onClick={() => run("send")}>
              {busy === "send" ? "发送中…" : remaining ? remaining + " 秒后重发" : "获取验证码"}
            </button>}
          </div>
        </>}
        {challenge?.image && <>
          <label className="form-label" htmlFor="captcha">图形验证码</label>
          <div className="field">
            <input id="captcha" required value={captcha} onChange={e => setCaptcha(e.target.value)} placeholder="输入右侧字符" />
            <button type="button" onClick={() => run("captcha")} title="换一张图形验证码">
              {/* A single-use, in-memory captcha cannot be sent to the image optimizer. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={challenge.image} alt="图形验证码，点击换一张" />
            </button>
          </div>
        </>}
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="primary">
          {busy === "query" ? "正在查询…" : challenge ? "验证并查询" : "查询成绩"}
          <SymbolIcon name="right" />
        </button>
        <p className="privacy"><SymbolIcon name="shield" />密码仅用于本次查询，本机程序不保存密码或成绩。</p>
      </fieldset>
    </form>
  );
}

function PasteForm() {
  const { show } = useScoreContext();
  const [text, setText] = useState("");
  const [html, setHtml] = useState("");
  const [error, setError] = useState("");
  return (
    <form onSubmit={e => {
      e.preventDefault();
      try {
        show({ ...transcript(importGrades(text, html)), source: "粘贴导入" });
      } catch (err) {
        setError(err instanceof Error ? err.message : "无法识别成绩单。");
      }
    }}>
      <p className="subtitle">在<a href="https://treehole.pku.edu.cn/web/webscore" target="_blank" rel="noreferrer">树洞成绩页</a>全选并复制，再粘贴到下方。</p>
      <textarea aria-label="成绩内容" required autoFocus spellCheck={false}
        placeholder={"也可以每行输入一门课，例如\n高等数学,4,92\n大学英语,2,85"}
        value={text} onChange={e => { setText(e.target.value); setHtml(""); setError(""); }}
        onPaste={e => {
          const pasted = e.clipboardData.getData("text/html");
          if (pasted.includes("course-row")) {
            e.preventDefault();
            setHtml(pasted);
            setText(e.clipboardData.getData("text/plain") || "已复制树洞成绩页");
            setError("");
          }
        }} />
      {error && <p role="alert">{error}</p>}
      <button className="primary" type="submit">生成彩色成绩单 <SymbolIcon name="right" /></button>
      <p className="privacy"><SymbolIcon name="shield" />粘贴内容只在当前页面解析。</p>
    </form>
  );
}
