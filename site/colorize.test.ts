import assert from "node:assert/strict";
import test from "node:test";
import { colorizeCourse, colorizeCourseBar, makeScoreGradient } from "../lib/colorize";
import { getGlobalPreset, PRESETS, setGlobalPreset } from "../lib/gradePresets";
import { calcGpa, courseGpaFromNormalizedScore, isFull, sumCredit } from "../lib/scoreParser";
import { transcript } from "./transcript";

test("默认两种模式下 A+ 使用满分彩虹，A 到 D 使用对应分数区间的中点", () => {
  const scale = {
    "A+": 100, A: 92, "A-": 87,
    "B+": 82.5, B: 79, "B-": 76,
    "C+": 73, C: 69.5, "C-": 65.5, D: 61.5,
  };
  assert.equal(isFull("A+"), true);
  assert.equal(isFull("A"), false);
  for (const [letter, value] of Object.entries(scale)) {
    for (const mode of [false, true]) {
      assert.equal(colorizeCourse(letter, mode), colorizeCourse(value, mode));
      assert.deepEqual(colorizeCourseBar(letter, mode), colorizeCourseBar(value, mode));
      assert.equal(makeScoreGradient(letter, mode), makeScoreGradient(value, mode));
    }
    assert.equal(courseGpaFromNormalizedScore(letter), null);
  }
});

test("等级制着色不改动成绩、学期绩点或学分", () => {
  const { courses, semesters } = transcript([
    { term: "秋季", name: "课程甲", credit: 2, score: "A+" },
    { term: "秋季", name: "课程乙", credit: 3, score: 80 },
    { term: "秋季", name: "课程丙", credit: 1, score: "B+" },
    { term: "春季", name: "课程丁", credit: 4, score: 100 },
  ]);
  const ids = semesters[0].courseList;
  const totals = () => [calcGpa(courses, ids), sumCredit(courses, ids)];
  assert.deepEqual(totals(), [3.25, 6]);
  for (const mode of [false, true]) {
    for (const id of ids) makeScoreGradient(courses[id].score, mode);
    assert.deepEqual(ids.map(id => courses[id].score), ["A+", 80, "B+"]);
    assert.deepEqual(totals(), [3.25, 6]);
  }
});

test("不及格和特殊状态沿用原配色，百分制满分仍有彩虹", () => {
  assert.equal(courseGpaFromNormalizedScore("F"), null);
  for (const mode of [false, true]) {
    assert.equal(makeScoreGradient("F", mode), makeScoreGradient(59, mode));
    assert.equal(colorizeCourse("F", mode), "hsl(340,60%,65%)");
    for (const status of ["P", "EX", "W"]) {
      assert.deepEqual(colorizeCourseBar(status, mode), ["hsl(240,30%,88%)", "hsl(240,30%,88%)", 1]);
    }
    assert.match(makeScoreGradient(100, mode), /-45deg/);
  }
});

test("已选换算规则优先于默认色阶", t => {
  const previous = getGlobalPreset();
  t.after(() => setGlobalPreset(previous));
  setGlobalPreset(PRESETS.graduate);
  assert.match(makeScoreGradient("A", false), /-45deg/);
  assert.equal(colorizeCourseBar("B", true)[2], 2 / 3);
  setGlobalPreset(PRESETS.foreign_languages);
  for (const mode of [false, true]) {
    assert.equal(makeScoreGradient("A+", mode), makeScoreGradient(90, mode));
  }
});
