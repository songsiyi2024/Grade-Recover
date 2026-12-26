'use client';

import { useState } from "react";
import { useGradePreset } from "@/context/GradePresetContext";
import { useOptions } from "@/context/OptionsContext";
import { useScoreContext } from "@/context/ScoreContext";
import { CustomPresetEditor } from "@/components/CustomPresetEditor";
import { IconHide, IconShow, IconReload } from "@/components/Icons";
import { SymbolIcon } from "@/components/SymbolIcon";
import { LETTER_BANDS, PRESETS, type PresetId } from "@/lib/gradePresets";
import { makeScoreGradient } from "@/lib/colorize";

export function ControllerBar({ onRefresh }: { onRefresh: () => void }) {
  const { classic, setClassic, hideText, judgeByGpa, collapseAllSemesters, toggleHideText,
    toggleJudgeByGpa, toggleCollapseAllSemesters } = useOptions();
  const { result, show } = useScoreContext();
  const { presetId, presetConfig, setPresetId } = useGradePreset();
  const [editing, setEditing] = useState(false);
  const [settings, setSettings] = useState(false);
  const example = result?.source === "示例成绩";
  const back = example ? "返回查询" : "清空并返回";

  return (
    <>
      <header className="score-header">
        <div>
          <button aria-label={back} title={back} onClick={() => show(null)}><SymbolIcon name="back" /></button>
          <h1>{example ? "示例成绩单" : "成绩"}</h1>
          <button aria-label="显示设置" title="显示设置" aria-expanded={settings}
            onClick={() => setSettings(!settings)}><SymbolIcon name={settings ? "close" : "settings"} /></button>
        </div>
      </header>
      {settings && <div className="controls">
        <div className="switch">
          <button aria-pressed={classic} onClick={() => setClassic(true)}>经典彩色</button>
          <button aria-pressed={!classic} onClick={() => setClassic(false)}>简洁标题</button>
        </div>
        <button onClick={toggleCollapseAllSemesters}>{collapseAllSemesters ? "展开学期" : "折叠学期"}</button>
        <label>等级换算
          <select value={presetId} onChange={e => {
            setPresetId(e.target.value as PresetId);
            setEditing(e.target.value === "custom");
          }}>
            {Object.values(PRESETS).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        {presetId === "custom" && <button onClick={() => setEditing(true)}>编辑</button>}
        {presetConfig.id === "no_calculation" && <details className="letter-key">
          <summary>等级配色</summary>
          <p>字母等级不计入 GPA。A+ 按满绩着色，A 至 D 按区间中点着色。</p>
          <ul>
            {Object.entries(LETTER_BANDS).map(([letter, [min, max]]) =>
              <li key={letter} style={{ background: makeScoreGradient(letter, judgeByGpa) }}>
                <span>{letter}</span>{letter === "F" ? "<60" : min + "–" + max}
              </li>)}
          </ul>
        </details>}
      </div>}
      {editing && <CustomPresetEditor onClose={() => setEditing(false)} />}
      <div className="score-actions">
        <button onClick={onRefresh}><IconReload />刷新</button>
        <button onClick={toggleHideText}>{hideText ? <IconShow /> : <IconHide />}{hideText ? "显示文字" : "隐藏文字"}</button>
        <button onClick={toggleJudgeByGpa}>
          <SymbolIcon name="bars" />{judgeByGpa ? "百分制着色" : "四分制着色"}
        </button>
      </div>
    </>
  );
}
