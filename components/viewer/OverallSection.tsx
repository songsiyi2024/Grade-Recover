'use client';

import { useMemo, useState } from "react";
import { calcGpa, type Course, fix, guessScoreFromGpa, scoreLabel, scoreTampered, sumCredit } from "@/lib/scoreParser";
import { colorizeSemester, makeScoreGradient } from "@/lib/colorize";
import { SummaryCells } from "./SummaryCells";

type OverallSectionProps = {
  courses: Course[];
  isopGpa: string | null;
  hideText: boolean;
  judgeByGpa: boolean;
};

function groupByType(courses: Course[]) {
  const groups = new Map<string, Course[]>();
  for (const course of courses) {
    const group = groups.get(course.type) ?? [];
    group.push(course);
    groups.set(course.type, group);
  }
  return Array.from(groups, ([name, items]) => ({
    name, items, credit: sumCredit(items), gpa: calcGpa(items), edited: scoreTampered(items),
  })).sort((a, b) =>
    (b.gpa ?? -1) - (a.gpa ?? -1) || b.credit - a.credit ||
    b.items.length - a.items.length || a.name.localeCompare(b.name, "zh-Hans")
  );
}

export function OverallSection({ courses, isopGpa, hideText, judgeByGpa }: OverallSectionProps) {
  const [collapsed, setCollapsed] = useState(false);
  const categories = useMemo(() => groupByType(courses), [courses]);
  const gpa = calcGpa(courses);

  return (
    <section className="overall">
      <h2 className="semester-heading" style={{ background: colorizeSemester(guessScoreFromGpa(gpa), judgeByGpa) }}>
        <button type="button" className="semester-toggle" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
          <SummaryCells name="总绩点" count={courses.length} credit={sumCredit(courses)} gpa={gpa}
            hideText={hideText} edited={scoreTampered(courses)} isopGpa={isopGpa} />
        </button>
      </h2>
      {!collapsed && categories.map(group =>
        <CategoryRow key={group.name} group={group} hideText={hideText} judgeByGpa={judgeByGpa} />
      )}
    </section>
  );
}

function CategoryRow({ group, hideText, judgeByGpa }: {
  group: ReturnType<typeof groupByType>[number];
  hideText: boolean;
  judgeByGpa: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { name, items, credit, gpa, edited } = group;
  const background = makeScoreGradient(guessScoreFromGpa(gpa), judgeByGpa);
  return (
    <div className="course-row" style={{ background }}>
      <button className="semester-toggle" type="button" onClick={() => setOpen(!open)} aria-expanded={open && !hideText}>
        <SummaryCells name={name} count={items.length} credit={credit} gpa={gpa} hideText={hideText} edited={edited} />
      </button>
      {open && !hideText && <ul className="category-details">
        {items.map((item, i) =>
          <li key={i}>{fix(item.credit, 1)} 学分 · {item.name} · {scoreLabel(item.score)}</li>
        )}
      </ul>}
    </div>
  );
}
