import { formatSemesterTitle, type Course, type ParseResult, type Semester } from "../lib/scoreParser";
import type { GradeRow } from "./importGrades";

export function transcript(rows: GradeRow[]): ParseResult {
  const terms = new Map<string, Semester>();
  const courses = rows.map(({term, name, credit, score, details}, index): Course => {
    const title = formatSemesterTitle(term);
    const [type, teacher] = (details || "未分类").split(/\s+-\s+/, 2);
    const semester = terms.get(title) ?? { name: title, year: 0, semester: 0, courseList: [] as number[] };
    semester.courseList.push(index);
    terms.set(title, semester);
    return {
      name, credit, score, trueScore: score, id: String(index),
      details: details || "未分类", type,
      year: 0, semester: 0, semName: term, semNameOriginal: term, termKey: term,
      firstTeacher: teacher || "", extras: teacher ? [{label: "教师信息", value: teacher}] : [],
      campus: "unknown", isopGpa: null,
    };
  });
  return { semesters: Array.from(terms.values()), courses, isopGpa: null };
}

const spring = "2025–2026 学年 第 2 学期";
const fall = "2025–2026 学年 第 1 学期";
export const example: GradeRow[] = [
  { term: spring, name: "中国古典诗词赏析", credit: 2, score: 100, details: "通选课 - 林老师（中文系）" },
  { term: spring, name: "数据结构与算法", credit: 3, score: 94, details: "全校必修 - 许老师（计算机学院）" },
  { term: spring, name: "概率论与数理统计", credit: 3, score: 86, details: "全校必修 - 周老师（数学学院）" },
  { term: spring, name: "大学英语", credit: 2, score: 79, details: "全校必修 - 何老师（外国语学院）" },
  { term: spring, name: "西方音乐史", credit: 2, score: 68, details: "任选 - 陆老师（艺术学院）" },
  { term: spring, name: "游泳", credit: 1, score: "P", details: "全校必修 - 王老师（体教）" },
  { term: fall, name: "程序设计实习", credit: 3, score: 92, details: "全校必修 - 许老师（计算机学院）" },
  { term: fall, name: "线性代数", credit: 4, score: 83, details: "全校必修 - 周老师（数学学院）" },
  { term: fall, name: "普通心理学", credit: 2, score: 73, details: "通选课 - 张老师（心理学院）" },
  { term: fall, name: "大学化学", credit: 3, score: 60, details: "任选 - 徐老师（化学学院）" },
  { term: fall, name: "电影与视觉文化", credit: 2, score: "A+", details: "通选课 - 方老师（艺术学院）" },
  { term: fall, name: "学术写作", credit: 2, score: "B+", details: "全校必修 - 林老师（中文系）" },
  { term: fall, name: "大学英语听说", credit: 2, score: "EX", details: "全校必修 - 何老师（外国语学院）" },
  { term: fall, name: "中外建筑史", credit: 2, score: "W", details: "通选课 - 杨老师（艺术学院）" },
];
