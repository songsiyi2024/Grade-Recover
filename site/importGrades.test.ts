import assert from "node:assert/strict";
import test from "node:test";
import { importGrades } from "./importGrades";

test("保留表格顺序、同名重修课和真实的零分", () => {
  const text = [
    "学期\t课程名\t学分\t成绩",
    "秋季\t高等数学\t4\t0",
    "春季\t高等数学\t4\t91.5",
    "春季\t高等数学\t4\t91.5",
    "合计\t总学分\t12\t3.2",
  ].join("\r\n");
  assert.deepEqual(importGrades(text), [
    { term: "秋季", name: "高等数学", credit: 4, score: 0 },
    { term: "春季", name: "高等数学", credit: 4, score: 91.5 },
    { term: "春季", name: "高等数学", credit: 4, score: 91.5 },
  ]);
});

test("识别 CSV 引号、逗号和无学期的三列格式", () => {
  const text = '课程名,学分,成绩\n"Art, ""Design""",1.5,b+\n体育，1，合格';
  assert.deepEqual(importGrades(text), [
    { term: "未分学期", name: 'Art, "Design"', credit: 1.5, score: "B+" },
    { term: "未分学期", name: "体育", credit: 1, score: "P" },
  ]);
});

test("读取网页文本，跳过学期表头、未出分课程和总绩点分类", () => {
  const text = [
    "成绩查询", "6", "学分", "2024 学年 第 1 学期", "共 3 门课程", "3.9", "92.7",
    "3", "学分", "物理", "必修 - 王老师", "课程号：010001", "教师信息：王老师", "96", "3.97",
    "2", "学分", "待定课程", "选修", "未出分", "-.--",
    "1 学分", "体育", "必修", "P", "通过",
    "3", "学分", "2023 学年 第 2 学期", "共 1 门课程", "4.00", "100",
    "3", "学分", "物理", "选修", "100", "4.00",
    "9", "学分", "总绩点", "共 4 门课程，官方 GPA：3.98", "3.98", "97.5",
    "7", "学分", "必修", "共 3 门课程", "3.97", "96",
  ].join("\n");
  assert.deepEqual(importGrades(text), [
    { term: "2024 学年 第 1 学期", name: "物理", credit: 3, score: 96, details: "必修 - 王老师" },
    { term: "2024 学年 第 1 学期", name: "体育", credit: 1, score: "P", details: "必修" },
    { term: "2023 学年 第 2 学期", name: "物理", credit: 3, score: 100, details: "选修" },
  ]);
});

test("旧彩色版按两位年份分学期，保留教师信息并排除绩点汇总", () => {
  const text = [
    "25学年 第1学期", "共 1 门课程", "3.880", "92",
    "2", "学分", "月面园艺", "通选课 - 星老师（星际学院）", "92", "3.88",
    "24学年 第2学期", "共 1 门课程", "3.970", "96",
    "2", "学分", "星际导航", "通选课 - 月老师（月面学院）", "96", "3.97",
    "总绩点", "共 2 门课程", "3.925", "93.7",
    "4", "学分", "通选课", "共 2 门课程", "3.93", "93.7",
  ].join("\n");
  assert.deepEqual(importGrades(text), [
    { term: "25学年 第1学期", name: "月面园艺", credit: 2, score: 92, details: "通选课 - 星老师（星际学院）" },
    { term: "24学年 第2学期", name: "星际导航", credit: 2, score: 96, details: "通选课 - 月老师（月面学院）" },
  ]);
});

test("按树洞独立学期标题切换分组，连续课程无需 GPA 列", () => {
  const text = [
    "26-27学年度1学期",
    "2", "学分", "月面园艺", "通选课", "合格",
    "3", "学分", "星际导航", "必修课", "86",
    "25-26学年度3学期",
    "2", "学分", "云端制图", "通选课", "A+",
    "1", "学分", "星际导航", "选修课", "0.00",
  ].join("\r\n");
  assert.deepEqual(importGrades(text), [
    { term: "26-27学年度1学期", name: "月面园艺", credit: 2, score: "P", details: "通选课" },
    { term: "26-27学年度1学期", name: "星际导航", credit: 3, score: 86, details: "必修课" },
    { term: "25-26学年度3学期", name: "云端制图", credit: 2, score: "A+", details: "通选课" },
    { term: "25-26学年度3学期", name: "星际导航", credit: 1, score: 0, details: "选修课" },
  ]);
});

test("本科成绩 JSON 继承学期，仅提取课程信息", () => {
  const text = JSON.stringify({ data: {
    jbxx: { xm: "姓名", xh: "学号" },
    cjxx: [{ xnd: "2025", xq: "1", list: [
      { kcmc: "实习", xf: "2.5", xqcj: "不合格", kclbmc: "选修", skjszgh: "职工号" },
      { kcmc: "实验", xf: "3", xqcj: "" },
      { kcmc: "英语", xf: 1, xqcj: null },
    ] }],
  } });
  assert.deepEqual(importGrades(text), [
    { term: "2025 学年 第 1 学期", name: "实习", credit: 2.5, score: "NP", details: "选修" },
  ]);
});

test("研究生成绩 JSON 支持字母等级和特殊状态", () => {
  const scoreLists = ["A−", "D＋", "F", "免修", "缓考", "退课", "跨学期", "未通过", "通过"]
    .map(cj => ({ kcmc: "研讨课", xf: "1", cj, xndxqpx: "2025 春季" }));
  const rows = importGrades(JSON.stringify({ xslb: "yjs", scoreLists }));
  assert.ok(rows.every(row => row.term === "2025 春季"));
  assert.deepEqual(rows.map(row => row.score), ["A-", "D+", "F", "EX", "I", "W", "IP", "NP", "P"]);
});

test("无效分数和学分、空白与待出分内容不当作零分", () => {
  for (const input of [
    "", "统计,3,", "统计,3,待出分", "统计,3,100.1", "统计,3,-1", "统计,3,9e1",
    "统计,-2,96", "统计,,80", "统计,999,88", "总计,12,80", "3\n学分\n统计\n必修\n-.--",
    "3\n学分\n统计\n必修\n3.81", "3\n学分\n统计\n必修\n2\n学分\n历史\n选修\n未出分",
  ]) assert.throws(() => importGrades(input), /有效成绩/, input);
  assert.throws(() => importGrades('{"cjxx":'), /JSON 格式/);
});
