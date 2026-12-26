# Grade Recover · 北大彩色成绩查询

这是 [Grade-Huh-Moe](https://github.com/zhuozhiyongde/Grade-Huh-Moe) 的个人本机版。沿用 [PKU Helper 的配色](https://github.com/xmcp/webscore/blob/master/src/colorize.js) 和学期成绩单布局。没有部署到公共网站，也不需要 GitHub 授权。

## 打开

在 Windows 上双击 `启动查分.cmd`。服务只监听 [127.0.0.1:3210](http://127.0.0.1:3210/)，启动后会自动打开浏览器。请保留运行窗口，用完关闭该窗口即可停止。首次安装需要 Node.js 22 或 24 和 npm，已安装并构建后可以直接运行。

1. 默认选中本部。填写学号和门户密码，点「查询成绩」。
2. 若统一认证要求二步验证，按提示输入北京大学 App 手机令牌，或点「获取验证码」后输入短信或邮件中的验证码。图形验证码可以点击换一张。临时会话有效期五分钟，过期请重新查询。
3. 成绩按学期排列。点右上角的设置图标，可以在「经典彩色」和「简洁标题」间切换。点击学期栏可展开或折叠课程。
4. 点单科分数修改后按回车可以模拟计算。点「恢复全部原始成绩」撤销。点「刷新」会要求重新登录或导入，取消后保留当前成绩。
5. 点左上角的返回箭头结束本次查看。工具只保留显示设置，不保存密码、验证码或成绩。浏览器自己的密码管理功能由浏览器设置控制。

## 读成绩单

- 经典版学期栏显示学分、学期、课程数、学期 GPA 和该 GPA 对应的百分制分数。课程行的第二行显示课程类别、可用的教师信息和单科绩点。学期及累计 GPA 为估算值，正式记录请以[校内门户](https://portal.pku.edu.cn/)为准。
- 默认情况下，字母等级不计入 GPA。A+（95–100）按满绩显示彩虹色，A 到 D 取成绩单分数区间的中点着色，F（低于 60）显示红色。切换百分制或四分制着色不会改变成绩和 GPA。若主动选择其他等级换算方案，按所选方案计算和着色。
- 合格显示为「合格」，免修显示为 EX，退课显示为 W。三者都不计入 GPA，退课不计入学分。

## 其他入口

- 「查看完整示例」使用虚构数据，无需联网或登录。
- 「从树洞粘贴成绩」支持复制已登录的[树洞成绩页](https://treehole.pku.edu.cn/web/webscore)，也可逐行粘贴 `学期,课程名,学分,成绩`，学期可省略。导入只在浏览器内处理，注意核对识别的课程数。
- 医学部或混合模式需要手动填写医学部成绩页的 GID 或含该参数的完整网址。医学部使用单独的认证服务，如要求额外验证，请前往医学部官网。
- 如遇认证服务连接问题，先检查校园网或学校 VPN。可参考[手机令牌使用说明](https://iaaa.pku.edu.cn/iaaa/resources/help/otpHelp.html)。

## 运行和验证

本机 Next.js 服务负责通过 HTTPS 与学校通信。页面以同源 POST 请求提交登录信息。只有校方要求验证时，服务端才会暂存对应学号和验证会话，成功后立即清除，放弃验证时最多保留五分钟。不要向外网转发端口。GitHub Pages 无法直接运行此登录后端。

本部认证对照了[统一认证登录脚本](https://iaaa.pku.edu.cn/iaaa/resources/javascript/OAuthLogin.js?_v=20261113)及上游的 [SSO 地址修复](https://github.com/zhuozhiyongde/Grade-Huh-Moe/pull/2)和[公钥加密修复](https://github.com/zhuozhiyongde/Grade-Huh-Moe/pull/3)。本机登录需要学校服务实际可用，离线测试只使用模拟应答。

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run test:ui
npm.cmd start
```

浏览器测试使用系统中的 Microsoft Edge 和临时端口 3211。修改源码后请重新构建并重启服务。保留上游 [GPL-3.0 许可证](./LICENSE)。
