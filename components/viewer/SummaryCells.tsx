import { fix, guessScoreFromGpa } from "@/lib/scoreParser";

type SummaryProps = {
  name: string;
  credit: number;
  count: number;
  gpa: number | null;
  hideText: boolean;
  edited: boolean;
  isopGpa?: string | null;
};

export function SummaryCells({ name, credit, count, gpa, hideText, edited, isopGpa }: SummaryProps) {
  const equivalent = guessScoreFromGpa(gpa);
  return <>
    <span className="credit-cell">{fix(credit, 1)}<small>学分</small></span>
    <span className="semester-name">{name}
      <small>共 {count} 门课程{edited && " · 模拟"}{!hideText && isopGpa && " · 门户 GPA " + isopGpa}</small>
    </span>
    <span className="score-cell" style={{ visibility: hideText ? "hidden" : "visible" }}>
      {gpa === null ? "—" : gpa.toFixed(3)}
      {typeof equivalent === "number" && <small title="绩点对应的百分制分数">{fix(equivalent, 1)}</small>}
    </span>
  </>;
}
