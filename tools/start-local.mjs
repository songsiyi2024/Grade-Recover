import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
process.env.NEXT_TELEMETRY_DISABLED = "1";
const host = "127.0.0.1";
const port = "3210";
const url = `http://${host}:${port}/`;
const next = "node_modules/next/dist/bin/next";

async function ready() {
  try {
    const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(5000) });
    const html = await response.text();
    if (response.ok && /<title>[^<]*Grade Recover[^<]*<\/title>/.test(html) && html.includes("/_next/static/")) {
      return true;
    }
  } catch (error) {
    if (error.cause?.code === "ECONNREFUSED") return false;
  }
  throw new Error(`无法确认端口 ${port} 上的服务是查分网站。请检查端口占用后重试。`);
}

async function startServer() {
  const install = !existsSync(next);
  if (install) {
    console.log("首次启动，正在安装依赖…");
    execFileSync("cmd.exe", ["/d", "/c", "npm.cmd", existsSync("package-lock.json") ? "ci" : "install"], { stdio: "inherit" });
  }
  if (install || !existsSync(".next/BUILD_ID")) {
    console.log("正在构建查分网站…");
    execFileSync("cmd.exe", ["/d", "/c", "npm.cmd", "run", "build"], { stdio: "inherit" });
  }
  const server = spawn(process.execPath, [next, "start", "-H", host, "-p", port], { stdio: "inherit" });
  try {
    for (let attempt = 0; attempt < 40; attempt++) {
      await delay(250);
      if (server.exitCode !== null || server.signalCode) throw new Error("查分网站已停止，请检查上方提示。");
      if (await ready()) return;
    }
    throw new Error("查分网站启动超时。");
  } catch (error) {
    server.kill();
    throw error;
  }
}

try {
  if (!(await ready())) {
    await startServer();
    console.log("关闭此窗口即可停止查分网站。");
  }
  console.log(`查分网站已就绪。若浏览器没有自动打开，请访问 ${url}`);
  execFileSync("cmd.exe", ["/d", "/c", "start", url], { windowsHide: true });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
