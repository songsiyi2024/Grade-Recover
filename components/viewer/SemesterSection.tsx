'use client';

import { useEffect, useState } from "react";
import { calcGpa, classicSemesterTitle, type Course, fix, guessScoreFromGpa, isFail, courseGpaFromNormalizedScore, type Semester, sumCredit } from "@/lib/scoreParser";
import { colorizeSemester } from "@/lib/colorize";
import { LETTER_GRADES, type LetterGrade } from "@/lib/gradePresets";
import { CourseRow } from "@/components/viewer/CourseRow";
import { SummaryCells } from "@/components/viewer/SummaryCells";

type SemesterSectionProps = {
  semester: Semester;
  courses: Course[];
  classic: boolean;
  hideText: boolean;
  judgeByGpa: boolean;
  collapseAll: boolean;
  onTamper: (index: number, value: string) => void;
  onUntamper: (index: number) => void;
};

export function SemesterSection({
  semester, courses, classic, hideText, judgeByGpa, collapseAll, onTamper, onUntamper,
}: SemesterSectionProps) {
  const [collapsed, setCollapsed] = useState(collapseAll);
  useEffect(() => { setCollapsed(collapseAll); }, [collapseAll]);

  const rank = (score: Course["score"]) => {
    const gpa = courseGpaFromNormalizedScore(score);
    if (gpa !== null || isFail(score)) return gpa ?? 0;
    const letter = LETTER_GRADES.indexOf(score as LetterGrade);
    return -(letter < 0 ? LETTER_GRADES.length : letter + 1);
  };
  const indices = [...semester.courseList].sort((a, b) => rank(courses[b].score) - rank(courses[a].score));

  const gpa = calcGpa(courses, indices);
  const credit = sumCredit(courses, indices);
  const equivalent = guessScoreFromGpa(gpa);
  const edited = indices.some(i => String(courses[i].score) !== String(courses[i].trueScore));
  return (
    <section className="semester">
      <h2 className="semester-heading" style={classic ? { background: colorizeSemester(equivalent, judgeByGpa) } : undefined}>
        <button type="button" className="semester-toggle" aria-expanded={!collapsed}
          onClick={() => setCollapsed(prev => !prev)}>
          {classic ? <SummaryCells name={classicSemesterTitle(semester.name)}
            credit={credit} count={indices.length} gpa={gpa} hideText={hideText} edited={edited} /> : <>
            <span className="semester-name">{semester.name}</span>
            <span className="semester-meta">
              {indices.length} 门课 · {fix(credit, 1)} 学分
              {!hideText && gpa !== null && <> · {edited ? "模拟 GPA" : "GPA"} {gpa.toFixed(3)}</>}
            </span>
          </>}
        </button>
      </h2>
      {!collapsed && indices.map(index => (
        <CourseRow key={index} course={courses[index]} index={index} classic={classic}
          hideText={hideText} judgeByGpa={judgeByGpa}
          onTamper={onTamper} onUntamper={onUntamper} />
      ))}
    </section>
  );
}
