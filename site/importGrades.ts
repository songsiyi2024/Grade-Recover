export type GradeRow = {
  term: string;
  name: string;
  credit: number;
  score: string | number;
  details?: string;
};

const statuses = new Map([
  ["合格", "P"], ["通过", "P"], ["不合格", "NP"], ["未通过", "NP"],
  ["免修", "EX"], ["缓考", "I"], ["退课", "W"], ["跨学期", "IP"],
]);
const summary = /^(?:(?:总|累计|综合|平均|学期)(?:绩点|成绩|学分|GPA)|总计|合计|小计|加权平均分|平均分|GPA)$/i;
const count = /^共\s*\d+\s*门/;
const decimal = /^(?:\d+(?:\.\d+)?|\.\d+)$/;

function clean(value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return String(value).replace(/\s+/g, " ").trim();
}

function parseScore(grade: unknown) {
  const raw = clean(grade).toUpperCase().replace(/＋/g, "+").replace(/[－−]/g, "-");
  if (decimal.test(raw)) return Number(raw) <= 100 ? Number(raw) : null;
  if (/^(?:[ABC][+-]?|D\+?|F|P|NP|EX|IP|I|W)$/.test(raw)) return raw;
  return statuses.get(raw) ?? null;
}

function add(rows: GradeRow[], term: string, course: unknown, units: unknown, grade: unknown, info?: unknown) {
  const name = clean(course);
  const details = clean(info);
  if (!name || summary.test(name) || summary.test(term) || count.test(details)) return;

  const creditText = clean(units).replace(/\s*学分$/, "");
  if (!decimal.test(creditText) || Number(creditText) > 30) return;
  const score = parseScore(grade);
  if (score === null) return;
  rows.push({ term: term || "未分学期", name, credit: Number(creditText), score, ...(details && { details }) });
}

function fromHtml(html: string) {
  // Template contents stay inert. Only read strings, never attach the pasted nodes.
  const template = document.createElement("template");
  template.innerHTML = html;
  const rows: GradeRow[] = [];
  for (const item of template.content.querySelectorAll(".course-row")) {
    const header = item.closest(".semester-block")?.querySelector(".layout-row-middle .layout-vertical-up");
    const term = header?.closest(".course-row") ? "" : clean(header?.textContent);
    const cell = (side: string, level = "up") => item.querySelector(`.layout-row-${side} .layout-vertical-${level}`);
    const right = cell("right");
    const score = right?.querySelector("input")?.getAttribute("value") ?? right?.textContent;
    add(rows, term, cell("middle")?.textContent, cell("left")?.textContent, score, cell("middle", "down")?.textContent);
  }
  return rows;
}

function fromJson(data: unknown) {
  const rows: GradeRow[] = [];
  function visit(value: unknown, parentTerm = "", depth = 0) {
    if (!value || typeof value !== "object" || depth > 10) return;
    if (Array.isArray(value)) {
      for (const child of value) visit(child, parentTerm, depth + 1);
      return;
    }
    const x = value as Record<string, unknown>;
    const year = clean(x.xnd);
    const semester = clean(x.xq);
    const term = clean(x.term) || clean(x.xndxqpx) ||
      (year && semester ? `${year} 学年 第 ${semester} 学期` : parentTerm || year);
    if (x.kcmc !== undefined || (x.name !== undefined && x.credit !== undefined)) {
      add(rows, term, x.kcmc ?? x.name, x.xf ?? x.credit, x.xqcj ?? x.cj ?? x.score,
        x.kclbmc ?? x.kclb ?? x.details);
      return;
    }
    // Only traverse transcript containers, never generic profile fields.
    for (const key of ["data", "result", "cjxx", "scoreLists", "list", "courses"]) {
      if (key in x) visit(x[key], term, depth + 1);
    }
  }
  visit(data);
  return rows;
}

// Current webscore has standalone semester titles and no trailing GPA.
// Older copies may also include the credit count, expanded details and GPA.
const shortTerm = /^\d{2}\s*[-–—]\s*\d{2}\s*学年度?\s*第?\s*\d+\s*学期$/;
function fromWebText(text: string) {
  const rows: GradeRow[] = [];
  const lines = text.split(/[\r\n\t]+/).map(clean).filter(Boolean);
  let term = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (shortTerm.test(line) || /^\d{2}(?:\d{2}|\s*学年).*学期$/.test(line) || summary.test(line)) term = line;
    const credit = line.replace(/\s*学分$/, "");
    if (!decimal.test(credit)) continue;
    if (line === credit) {
      if (lines[i + 1] !== "学分") continue;
      i++;
    }
    const name = lines[i + 1];
    const details = lines[i + 2];
    if (!name || !details) continue;
    if (summary.test(name) || /学期$/.test(name) || count.test(details)) {
      if (summary.test(name) || /学期$/.test(name) || /^\d{4}[-–]/.test(name)) term = name;
      continue;
    }
    if (/^(?:未出分|未公布|待出分|暂无成绩|[.\-—]+)$/.test(details)) continue;
    const hasDetails = parseScore(details) === null && !decimal.test(details);
    let j = i + (hasDetails ? 3 : 2);
    while (/^(?:课程号|课程英文名|成绩记录方式|合格标志|执行计划编号|课程体系|教学班号|教师信息|成绩编号|学生类别)[：:]/.test(lines[j])) j++;
    // A copied input field may disappear, leaving just a GPA or the next course's credits.
    if (lines[j + 1] === "学分" || (!shortTerm.test(term) && /^[0-4]\.\d{2,3}$/.test(lines[j]))) continue;
    add(rows, term, name, credit, lines[j], hasDetails ? details : "");
  }
  return rows;
}

function splitRecord(line: string) {
  const separator = line.includes("\t") ? "\t" : line.includes(",") ? "," : "，";
  const columns = [""];
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && quoted && line[i + 1] === '"') {
      columns[columns.length - 1] += '"';
      i++;
    } else if (ch === '"') quoted = !quoted;
    else if (!quoted && ch === separator) columns.push("");
    else columns[columns.length - 1] += ch;
  }
  return quoted ? [] : columns.map(clean);
}

export function importGrades(text: string, html?: string): GradeRow[] {
  if (html && typeof document !== "undefined") {
    const rows = fromHtml(html);
    if (rows.length) return rows;
  }
  let rows: GradeRow[] = [];
  if (/^\s*(?:\{|\[\s*(?:\{|\]))/.test(text)) {
    try {
      rows = fromJson(JSON.parse(text.trim()));
    } catch {
      throw new Error("成绩单 JSON 格式有误，请检查内容是否完整。");
    }
  } else {
    rows = fromWebText(text);
    if (!rows.length) {
      for (const line of text.split(/\r\n?|\n/)) {
        const fields = splitRecord(line);
        const term = fields.length === 4 ? fields.shift()! : "";
        if (fields.length === 3) add(rows, term, fields[0], fields[1], fields[2]);
      }
    }
  }
  if (!rows.length) throw new Error("未识别到有效成绩。请复制完整的成绩页，或按「学期、课程名、学分、成绩」分列粘贴。");
  return rows;
}
