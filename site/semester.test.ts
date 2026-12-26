import assert from "node:assert/strict";
import test from "node:test";
import { classicSemesterTitle, formatSemesterTitle, parseScore, scoreLabel, calcGpa, sumCredit } from "../lib/scoreParser";
import type { IsopScores } from "../lib/api";
import { transcript } from "./transcript";

test("学期标题兼容两位和四位年份、短横线、空格与中文数字", () => {
  for (const label of ["26-27学年度1学期", "2026 学年 第 1 学期", "2026–2027 学年 · 第 1 学期", "26学年 第1学期", "2026-2027学年度第一学期"]) {
    assert.equal(formatSemesterTitle(label), "26-27学年度1学期");
  }
  assert.equal(formatSemesterTitle("1999学年 第3学期"), "99-00学年度3学期");
  assert.equal(formatSemesterTitle("春季学期"), "春季学期");
  assert.equal(formatSemesterTitle("未分学期"), "未分学期");
});

test("门户的学年和学期字段优先，同一学年第三学期独立显示", () => {
  const data = {xslb:"bks", gpa:{gpa:""}, cjxx:[
    {xnd:"25", xq:"02", xqcj:"87", xf:"3", kcmc:"课程甲"},
    {xnd:"2026", xq:"1", xndxqpx:"20261", xqcj:"合格", xf:"2", kcmc:"课程乙", kclbmc:"通选课"},
    {xndxqpx:"25-26学年度3学期", xqcj:"A+", xf:"2", kcmc:"课程丙"},
  ]} as IsopScores;
  const result = parseScore(data);
  assert.deepEqual(result.semesters.map(s => s.name), ["26-27学年度1学期","25-26学年度3学期","25-26学年度2学期"]);
  assert.equal(result.courses[1].score, "P");
  assert.equal(result.courses[1].type, "通选课");
  assert.deepEqual(result.courses.map(c => scoreLabel(c.score)), ["87", "合格", "A+"]);
});

test("粘贴导入时合并同一学期的不同标题写法", () => {
  const result = transcript(["25-26学年度3学期", "2025 学年 第 3 学期"].map((term, i) =>
    ({term, name:"课程" + i, score:90, credit:2})));
  assert.equal(result.semesters.length, 1);
  assert.deepEqual(result.semesters[0].courseList, [0,1]);
});

test("彩色版的学期名称保留校区，免修和退课始终用 EX、W 显示", () => {
  assert.equal(classicSemesterTitle("25-26学年度1学期"), "25学年 第1学期");
  assert.equal(classicSemesterTitle("24-25学年度3学期 · 本部"), "24学年 第3学期 · 本部");
  assert.equal(classicSemesterTitle("未分学期"), "未分学期");
  assert.deepEqual(["EX", "免修", "W", "退课", "A+", "P"].map(scoreLabel), ["EX", "EX", "W", "W", "A+", "合格"]);
  const { courses } = parseScore({ xslb:"bks", gpa:{gpa:""}, cjxx:["免修","退课","90"].map((xqcj,i) => ({
    xnd:"2025", xq:"1", kcmc:"课程"+i, xf:"2", xqcj, kclbmc:"通选课", skjsxm:"000-甲老师$艺术学院$1,001-乙老师$艺术学院$2,"
  })) } as IsopScores);
  assert.deepEqual(courses.map(c => scoreLabel(c.score)), ["EX", "W", "90"]);
  assert.equal(courses[0].details, "通选课 - 甲老师（艺术学院）等2人");
  assert.equal(sumCredit(courses), 4);
  assert.equal(calcGpa(courses), 3.8125);
});
