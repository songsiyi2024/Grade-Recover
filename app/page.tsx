'use client';

import { useEffect } from "react";
import { Header } from "@/components/Header";
import { Lake } from "@/components/Lake";
import { SymbolIcon } from "@/components/SymbolIcon";
import { Viewer } from "@/components/viewer/Viewer";
import { useScoreContext } from "@/context/ScoreContext";
import { useOptions } from "@/context/OptionsContext";
import { makeScoreGradient } from "@/lib/colorize";
import { classicSemesterTitle, courseGpaFromNormalizedScore, formatSemesterTitle, isFull, scoreLabel } from "@/lib/scoreParser";
import { example, transcript } from "@/site/transcript";

function Preview() {
  const { show } = useScoreContext();
  const { judgeByGpa, classic } = useOptions();
  const title = formatSemesterTitle(example[0].term);
  return (
    <aside className="preview" aria-label="彩色成绩示例">
      <div className="banner">
        <Lake />
        <div className="caption">
          <p>成绩单预览</p>
          <span>{classic ? classicSemesterTitle(title) : title}</span>
        </div>
      </div>
      {example.slice(0, 6).map(({credit, name, score, details}) =>
        <div key={name} className={"sample-row" + (isFull(score) ? " rainbow" : "")}
          style={{ background: makeScoreGradient(score, judgeByGpa) }}>
          <span>{credit}<small>学分</small></span>
          <span>{name}<small>{classic ? details : details?.split(" - ")[0]}</small></span>
          <span>{scoreLabel(score)}<small>{courseGpaFromNormalizedScore(score)?.toFixed(classic ? 2 : 3)}</small></span>
        </div>)}
      <button className="try" onClick={() => show({ ...transcript(example), source: "示例成绩" })}>
        查看完整示例 <SymbolIcon name="right" />
      </button>
    </aside>
  );
}

export default function Home() {
  const { result, show } = useScoreContext();
  useEffect(() => {
    // The upstream client used these keys for credentials and course history.
    try {
      for (const key of ["USERNAME", "MAIN_PASSWORD", "MED_PASSWORD", "PKUHSC_GID", "USE_SAME_PASSWORD", "SCORE_SHOWN"]) {
        localStorage.removeItem(key);
      }
    } catch { /* Storage can be disabled. */ }
    const clear = () => show(null);
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, [show]);

  if (result) return <Viewer />;
  return (
    <div className="shell">
      <header className="mast">
        <div className="brand">
          <span className="mark" aria-hidden><i /><i /><i /><i /></span>
          Grade Recover
        </div>
        <nav>
          <span className="local"><i />本机运行</span>
          <a href="https://portal.pku.edu.cn/" target="_blank" rel="noreferrer">校内门户 <SymbolIcon name="link" /></a>
        </nav>
      </header>
      <main className="landing"><Header /><Preview /></main>
      <footer>
        <span>个人查分工具 <b>·</b> 非官方</span>
        <a href="https://github.com/zhuozhiyongde/Grade-Huh-Moe" target="_blank" rel="noreferrer">基于 Grade-Huh-Moe <b>·</b> GPLv3</a>
      </footer>
    </div>
  );
}
