import assert from "node:assert/strict";
import test from "node:test";
import { colorizeCourse, colorizeCourseBar, makeScoreGradient } from "../lib/colorize";
import { parseScore, calcGpa, sumCredit, checkScore } from "../lib/scoreParser";
import type { IsopScores } from "../lib/api";

test("百分制旧版配色及进度条宽度，四分制按绩点计算", () => {
  for (const [score, hue, width] of [[60, 0, .01], [80, 60, .5], [90, 90, .75]]) {
    assert.equal(colorizeCourse(score, false), "hsl(" + hue + ",60%,65%)");
    assert.equal(colorizeCourseBar(score, false)[2], width);
  }
  assert.equal(colorizeCourseBar(80, true)[2], .75);
  assert.match(makeScoreGradient(100, false), /-45deg/);
});

test("挂科和无绩点课程分开着色，空成绩不算零分", () => {
  for (const score of ["NP", "F", 0, 59]) {
    assert.equal(colorizeCourse(score, false), "hsl(340,60%,65%)");
    assert.equal(colorizeCourseBar(score, true)[2], 0);
  }
  for (const score of ["P", "EX", "I", "IP", "W", "—"]) {
    assert.deepEqual(colorizeCourseBar(score, false), ["hsl(240,30%,88%)", "hsl(240,30%,88%)", 1]);
  }
  const data = { xslb:"bks", cjxx: ["", "90", "合格"].map((xqcj, i) =>
    ({xqcj, xnd:"2025", xq:"2", xf:"2", kcmc:"课" + i})), gpa:{gpa:""} } as IsopScores;
  const result = parseScore(data);
  assert.equal(result.courses[0].score, "—");
  assert.equal(sumCredit(result.courses), 4);
  assert.equal(calcGpa(result.courses), 3.8125);
  for (const value of ["", "0x40", "1e2", "NaN", "101", "-1"]) assert.equal(checkScore(value), false);
});
