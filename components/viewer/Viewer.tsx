'use client';

import { useEffect, useRef, useState } from "react";
import { useOptions } from "@/context/OptionsContext";
import { useGradePreset } from "@/context/GradePresetContext";
import { useScoreContext } from "@/context/ScoreContext";
import { SemesterSection } from "@/components/viewer/SemesterSection";
import { OverallSection } from "@/components/viewer/OverallSection";
import { ControllerBar } from "@/components/ControllerBar";
import { Header } from "@/components/Header";
import { SymbolIcon } from "@/components/SymbolIcon";
import { scoreTampered } from "@/lib/scoreParser";
import { example, transcript } from "@/site/transcript";

export function Viewer() {
  const { classic, hideText, judgeByGpa, collapseAllSemesters } = useOptions();
  const { presetConfig } = useGradePreset();
  const { result, show, tamper, untamper, reset } = useScoreContext();
  const dialog = useRef<HTMLDialogElement>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [reloaded, setReloaded] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    dialog.current?.close();
  }, [result?.semesters]);

  useEffect(() => {
    if (!reloaded) return;
    const timer = setTimeout(() => setReloaded(false), 1800);
    return () => clearTimeout(timer);
  }, [reloaded]);

  if (!result) return null;
  const { courses, semesters, source } = result;
  const edited = scoreTampered(courses);

  function refresh() {
    if (source === "示例成绩") {
      show({ ...transcript(example), source });
      setReloaded(true);
      return;
    }
    setRefreshing(true);
    dialog.current?.showModal();
  }

  return (
    <main className={classic ? "report classic" : "report simple"}>
      <ControllerBar onRefresh={refresh} />
      {reloaded && !edited && <p className="report-note" role="status">示例成绩已刷新</p>}
      {edited && <p className="report-note">
        <strong>正在模拟成绩</strong> <button onClick={reset}>恢复全部原始成绩</button>
      </p>}
      <div className="transcript" key={JSON.stringify(presetConfig)}>
        {semesters.map((semester, i) =>
          <SemesterSection key={i} semester={semester} courses={courses} classic={classic}
            hideText={hideText} judgeByGpa={judgeByGpa} collapseAll={collapseAllSemesters}
            onTamper={tamper} onUntamper={untamper} />)}
        <OverallSection courses={courses} isopGpa={result.isopGpa} hideText={hideText} judgeByGpa={judgeByGpa} />
      </div>
      <p className="report-note">{source} · 共 {semesters.length} 个学期 · 点击分数可模拟修改</p>
      <p className="report-note">绩点根据课程成绩估算，请以学校公布的结果为准。</p>
      <dialog ref={dialog} className="query-dialog" aria-label="刷新成绩" onClose={() => setRefreshing(false)}>
        <button aria-label="取消刷新" className="dialog-close" onClick={() => dialog.current?.close()}><SymbolIcon name="close" /></button>
        {refreshing && <Header initialPaste={source === "粘贴导入"} />}
      </dialog>
    </main>
  );
}
