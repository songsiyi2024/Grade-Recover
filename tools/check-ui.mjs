import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
import { mkdir } from "node:fs/promises";

const origin = "http://127.0.0.1:3211";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3211"], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" }, stdio: "inherit"
});
let browser;
try {
  for (let i = 0; i < 40; i++) {
    await pause(250);
    if (server.exitCode !== null) throw new Error("Test server unavailable");
    if (await fetch(origin).then(res => res.ok, () => false)) break;
  }
  await mkdir("build", {recursive: true});
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({viewport:{width: 1390, height: 890}, reducedMotion:"reduce", deviceScaleFactor:2});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", e => { if (e.type() === "error") errors.push(e.text()); });
  const button = name => page.getByRole("button", { name, exact:true });
  const snap = name => page.screenshot({ path: "build/" + name + ".png", fullPage: true, scale: "css" });
  await page.goto(origin, {waitUntil: "networkidle"});
  const status = await page.evaluate(async () => {
    // Empty input must reach the request validator and never leave this machine.
    const reply = await fetch("/api/iaaa", { method: "POST", headers: { "Content-Type":"application/json" }, body: "{}" });
    return [reply.status, (await reply.json()).success];
  });
  assert.deepEqual(status, [200, false]);
  await snap("home");
  await button("查看完整示例").click();
  await page.getByText("示例成绩单", {exact:true}).waitFor();
  const semesterNames = () => page.locator(".semester .semester-name").evaluateAll(nodes => nodes.map(n => n.firstChild.textContent));
  assert.deepEqual(await semesterNames(),["25学年 第2学期","25学年 第1学期"]);
  assert.equal(await page.locator(".semester-name small").first().textContent(), "共 6 门课程");
  assert.equal(await page.locator(".semester-toggle").first().evaluate(el=>getComputedStyle(el).fontWeight), "400");
  assert.equal(await page.locator(".semester-toggle").first().evaluate(el=>getComputedStyle(el).textAlign), "left");
  await snap("example");
  const numeric = page.locator(".transcript input");
  assert.equal(await numeric.count(), 14);
  assert.equal(await numeric.nth(5).inputValue(), "合格");
  const values = () => numeric.evaluateAll(nodes => nodes.map(n => n.value));
  assert.deepEqual((await values()).slice(-4).sort(), ["A+", "B+", "EX", "W"]);
  assert.match(await page.locator(".course-row").first().locator(".course-sub").nth(1).textContent(),/^通选课 - 林老师（中文系）$/);
  const courseBg = async value => {
    const index = (await values()).indexOf(value);
    assert.ok(index >= 0);
    return page.locator(".semester .course-content").nth(index).evaluate(el => getComputedStyle(el).backgroundImage);
  };
  const neutral = await courseBg("合格");
  assert.equal(await courseBg("EX"), neutral);
  assert.equal(await courseBg("W"), neutral);
  assert.notEqual(await courseBg("A+"), neutral);
  assert.equal(await courseBg("A+"), await courseBg("100"));
  assert.equal(await page.locator(".semester .rainbow").count(), 2);
  assert.notEqual(await courseBg("B+"), await courseBg("A+"));
  await page.setViewportSize({width:390,height:844});
  await page.mouse.move(10,85);
  await snap("classic-phone");
  await page.screenshot({path:"build/classic.png", fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await button("显示设置").click();
  await page.locator(".letter-key summary").click();
  await page.locator(".letter-key").screenshot({path:"build/letter-colors.png"});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await button("显示设置").click();
  await button("隐藏文字").click();
  assert.ok(await numeric.first().isDisabled());
  await button("显示文字").click();
  assert.ok(await numeric.first().isEnabled());
  await page.locator(".overall .course-row button").first().click();
  await page.locator(".category-details").waitFor();
  await button("隐藏文字").click();
  assert.equal(await page.locator(".category-details").count(), 0);
  await button("显示文字").click();
  await page.setViewportSize({width:1390,height:890});
  const bg = () => page.locator(".transcript section").first().locator("[style*='linear-gradient']").nth(1).evaluate(el=>getComputedStyle(el).backgroundImage);
  const before = await bg();
  assert.match(before, /linear-gradient/);
  await button("四分制着色").click();
  assert.notEqual(await bg(), before);
  assert.notEqual(await courseBg("A+"), await courseBg("合格"));
  assert.equal(await courseBg("A+"), await courseBg("100"));
  await button("百分制着色").click();
  await numeric.nth(1).fill("88");
  await numeric.nth(1).press("Enter");
  await button("恢复全部原始成绩").click();
  assert.equal(await numeric.nth(1).inputValue(),"94");
  await numeric.nth(1).fill("109");
  await numeric.nth(1).press("Enter");
  assert.equal(await numeric.nth(1).inputValue(),"94");
  await numeric.nth(1).fill("B+");
  await numeric.nth(1).press("Enter");
  await button("显示设置").click();
  await page.locator(".letter-key summary").click();
  assert.equal(await page.locator(".letter-key li").count(), 11);
  assert.equal(await page.locator(".letter-key li").first().textContent(), "A+95–100");
  await page.locator(".letter-key summary").click();
  await page.locator(".controls select").selectOption("graduate");
  await page.getByText("3.30", {exact:true}).first().waitFor();
  await page.locator(".controls select").selectOption("no_calculation");
  await button("恢复全部原始成绩").click();
  await button("折叠学期").click();
  await numeric.first().waitFor({state:"detached"});
  await button("展开学期").click();
  await button("简洁标题").click();
  await button("显示设置").click();
  assert.deepEqual((await values()).slice(-4).sort(), ["A+", "B+", "EX", "W"]);
  await button("返回查询").click();
  await button("从树洞粘贴成绩").click();
  await page.locator("textarea").fill("26-27学年度1学期\n2\n学分\n中国古典诗词赏析\n通选课\n合格\n25-26学年度3学期\n2\n学分\n西方音乐史\n通选课\nA+");
  await button("生成彩色成绩单").click();
  await numeric.first().waitFor();
  assert.deepEqual(await semesterNames(), ["26-27学年度1学期","25-26学年度3学期"]);
  assert.equal(await numeric.first().inputValue(),"合格");
  assert.equal(await numeric.last().inputValue(),"A+");
  assert.notEqual(await courseBg("A+"), await courseBg("合格"));
  assert.equal(await page.locator(".semester .score-cell .course-sub").count(), 0);
  await page.mouse.move(0, 0);
  const firstTerm = await page.locator(".semester").first().boundingBox();
  const lastTerm = await page.locator(".semester").last().boundingBox();
  await page.screenshot({path:"build/semesters.png",clip:{
    x:firstTerm.x-10,y:firstTerm.y-12,width:firstTerm.width+20,
    height:lastTerm.y+lastTerm.height-firstTerm.y+24
  }});
  await button("显示设置").click();
  await button("经典彩色").click();
  await button("显示设置").click();
  await button("刷新").click();
  await page.getByRole("dialog").locator("textarea").fill("25学年 第1学期,海洋概论,2,100\n25学年 第1学期,羽毛球,1,93");
  await button("生成彩色成绩单").click();
  await page.getByRole("dialog").waitFor({state:"hidden"});
  assert.deepEqual(await semesterNames(), ["25学年 第1学期"]);
  const heading = page.locator(".semester .semester-toggle");
  // Use full precision for weighting before rounding the displayed GPA.
  assert.equal(await heading.locator(".score-cell").evaluate(el => el.firstChild.textContent), "3.969");
  assert.equal(await heading.locator(".score-cell small").textContent(), "96");
  assert.equal(await page.locator(".semester .score-cell .course-sub").last().textContent(), "3.91");
  await button("清空并返回").click();
  await button("从树洞粘贴成绩").click();
  await page.locator("textarea").evaluate(element => {
    const data = new DataTransfer();
    const layout = (title, score) => '<div class="layout-row-middle"><div class="layout-vertical-up">'+title+'</div></div><div class="course-row"><div class="layout-row-middle"><div class="layout-vertical-up">测试课程</div></div><div class="layout-row-left"><div class="layout-vertical-up">2</div></div><div class="layout-row-right"><div class="layout-vertical-up">'+score+'</div></div></div>';
    data.setData("text/html", '<div class="semester-block">'+layout("秋季", "90")+'</div><div class="semester-block">'+layout("总绩点", "91")+'</div>');
    element.dispatchEvent(new ClipboardEvent("paste",{bubbles:true,cancelable:true,clipboardData:data}));
  });
  await button("生成彩色成绩单").click();
  await numeric.first().waitFor();
  assert.equal(await numeric.count(),1);
  assert.equal(await numeric.first().inputValue(),"90");
  await button("清空并返回").click();
  await page.setViewportSize({width:390,height:844});
  await snap("phone");
  const requests = [];
  await page.route("**/api/iaaa", async route => {
    const req = route.request();
    assert.equal(req.url(), origin + "/api/iaaa");
    assert.equal(req.method(), "POST");
    requests.push(req.postDataJSON());
    await route.fulfill({json: requests.length === 1 ? {
      success:false, challenge:{id:"dummy-id",method:"otp"},
    } : {success:true, xslb:"bks", cjxx:[
      {kcmc:"模拟查询课程", kclbmc:"必修", xqcj:"98", xf:"2", xnd:"2025", xq:"1", kch:"x"},
    ],gpa:{gpa:"3.993"}}});
  });
  await page.fill("#student","demo-user");
  await page.fill("#password","fake-only");
  await button("查询成绩").click();
  await page.locator("#code").fill("001234");
  await snap("phone-otp");
  await button("验证并查询").click();
  await page.getByRole("heading", {name:"成绩",exact:true}).waitFor();
  assert.equal(requests[1].code, "001234");
  assert.equal(requests[1].id, "dummy-id");
  assert.equal(await numeric.first().inputValue(),"98");
  assert.deepEqual(await semesterNames(), ["25学年 第1学期"]);
  await snap("phone-report");
  await button("刷新").click();
  await page.getByRole("dialog").waitFor();
  assert.equal(await page.inputValue("#password"), "");
  await button("取消刷新").click();
  assert.equal(await numeric.first().inputValue(),"98");
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  const saved = await page.evaluate(()=>JSON.stringify([localStorage, sessionStorage]));
  assert.doesNotMatch(saved, /fake-only|demo-user|模拟查询课程|001234|dummy-id/);
  await button("清空并返回").click();
  assert.equal(await page.inputValue("#password"), "");
  await page.route("**/api/pkuhsc", route => route.fulfill({json: {
    success:true, data:{code:0, datas:{xscjcx:{rows:[
      {DJCJMC:"A＋", ZCJ:0}, {DJCJMC:"免修", DJCJLXDM_DISPLAY:"两级制"},
      {TSYYDM_DISPLAY:"退课", ZCJ:0}, {DJCJMC:"合格"}, {DJCJMC:"F", DJCJLXDM_DISPLAY:"两级制"},
    ].map((row, i) => ({...row, KCH:"c"+i, XSKCM:"模拟课程"+i, XNXQDM:"2025-2026-1", XF:1}))}}}
  }}));
  await page.getByLabel("校区").selectOption("med");
  await page.fill("#student", "demo-user");
  await page.fill("#password", "fake-only");
  await page.fill("#gid", "x".repeat(118));
  await button("查询成绩").click();
  await numeric.first().waitFor();
  assert.deepEqual((await values()).sort(), ["A+", "EX", "W", "合格", "不合格"].sort());
  assert.ok(await numeric.evaluateAll(inputs => inputs.every(el => el.scrollWidth <= el.clientWidth + 1)));
  await button("清空并返回").click();
  assert.deepEqual(errors, []);
  console.log("UI checks passed");
} finally {
  await browser?.close();
  server.kill();
}
