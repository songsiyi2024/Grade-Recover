'use client';

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { scoreLabel, normalizeScoreFromIsop, fix, courseGpaFromNormalizedScore, isFull, checkScore } from "@/lib/scoreParser";
import { makeScoreGradient } from "@/lib/colorize";
import { IconWarning } from "@/components/Icons";
import type { Course } from "@/lib/scoreParser";

type CourseRowProps = {
  course: Course;
  index: number;
  classic: boolean;
  hideText: boolean;
  judgeByGpa: boolean;
  onTamper: (index: number, value: string) => void;
  onUntamper: (index: number) => void;
};

export function CourseRow({
  course,
  index,
  classic,
  hideText,
  judgeByGpa,
  onTamper,
  onUntamper,
}: CourseRowProps) {
  const [showExtras, setShowExtras] = useState(false);
  const [inputValue, setInputValue] = useState(scoreLabel(course.score));

  useEffect(() => {
    setInputValue(scoreLabel(course.score));
  }, [course.score]);

  const tampered = useMemo(
    () => `${course.score}` !== `${course.trueScore}`,
    [course.score, course.trueScore],
  );
  const background = useMemo(
    () => makeScoreGradient(course.score, judgeByGpa),
    [course.score, judgeByGpa],
  );
  const gpa = useMemo(
    () => courseGpaFromNormalizedScore(course.score),
    [course.score],
  );

  const handleSubmit = () => {
    const value = inputValue.trim().toUpperCase();
    setInputValue(scoreLabel(course.score));
    const normalized = checkScore(value) ? value : String(normalizeScoreFromIsop(value));
    if (checkScore(normalized) && normalized !== String(course.score)) onTamper(index, normalized);
  };

  const courseExtras = course.extras ?? [];
  const hasExtras = courseExtras.length > 0;

  const toggleExtras = () => {
    if (hasExtras) {
      setShowExtras((prev) => !prev);
    }
  };

  return (
    <div className={clsx("course-row", tampered && "[&_*]:line-through [&_*]:decoration-red-500/50")}>
      <div
        className={clsx(
          "course-content",
          !tampered && isFull(course.score) && "rainbow"
        )}
        style={{ background }}
      >
        <div className="credit-cell">
          <div className="flex flex-col items-center justify-center transition-opacity duration-150 ease-out w-full h-fit min-w-0 py-[0.15rem]">
            <div className="course-main">{fix(course.credit, 1)}</div>
            <div className="course-sub">学分</div>
          </div>
        </div>
        <div className="course-info flex-1 min-w-0">
          <div
            className={clsx(
              "flex flex-col items-start justify-center transition-opacity duration-150 ease-out w-full h-fit min-w-0 py-[0.15rem] text-left",
              hideText && "opacity-0"
            )}
            onClick={toggleExtras}
            role={hasExtras ? "button" : undefined}
          >
            <div className="course-main">
              {tampered && (
                <span
                  className="prevent-click-handler inline-block cursor-pointer px-1 rounded mr-[0.4em] text-red-500 [&]:!no-underline [&>*]:!no-underline hover:bg-red-500 hover:text-white hover:[text-shadow:none] relative group"
                  onClick={(event) => {
                    event.stopPropagation();
                    onUntamper(index);
                  }}
                  data-tooltip="非真实成绩"
                >
                  <IconWarning />
                  <span className="hidden group-hover:block absolute text-[0.8rem] w-24 h-[1.2em] leading-[1.2em] top-5 -left-1 rounded text-center text-white bg-black/60 pointer-events-none z-[100]">非真实成绩</span>
                </span>
              )}
              {course.name}
            </div>
            <div className="course-sub">{classic ? course.details : course.type}</div>
            {hasExtras && (
              <div
                className={clsx(
                  "text-[60%] w-full transition-[max-height] duration-150 ease-out [text-shadow:none] text-inherit [overflow-wrap:anywhere]",
                  showExtras
                    ? "max-h-28 overflow-y-auto overflow-x-hidden mt-[0.35em]"
                    : "max-h-0 overflow-hidden"
                )}
              >
                {courseExtras.map((extra) => (
                  <p key={`${extra.label}-${extra.value}`}>
                    <strong>{extra.label}：</strong>
                    {extra.href ? (
                      <a
                        href={extra.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="prevent-click-handler"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {extra.value}
                      </a>
                    ) : (
                      extra.value
                    )}
                    <br />
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className={clsx("score-cell", /[\u4e00-\u9fff]{3}/.test(scoreLabel(course.score)) && "wide-label")}>
          <div
            className={clsx(
              "flex flex-col items-center justify-center transition-opacity duration-150 ease-out w-full h-fit min-w-0 py-[0.15rem] text-center max-w-[4em]",
              hideText && "opacity-0"
            )}
          >
            <div className="course-main">
              <input
                type="text"
                aria-label={course.name + " 的模拟成绩"}
                disabled={hideText}
                autoComplete="off"
                className="w-full text-center cursor-pointer focus:cursor-text"
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                onBlur={handleSubmit}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.currentTarget.blur();
                  }
                }}
              />
            </div>
            {gpa !== null && <div className="course-sub">{gpa.toFixed(classic ? 2 : 3)}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
