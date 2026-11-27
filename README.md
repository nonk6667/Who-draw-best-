# 《看谁画的牛逼！！！》

一款免费开源的 2–8 人在线联机画画对抗派对游戏。输入 4 位房间号即可和朋友同屏开画、限时创作、匿名投票打分，并在每局结束后评选灵魂画师冠军。

## 核心玩法与特性

- **实时联机对战**：支持创建公开/私密房间、4 位房间号邀请加入、房主参数自定义。
- **8 大主题共 200 道创意画题**：涵盖脑洞大开、经典日常、网络热梗、吃货狂欢、奇幻冒险、萌宠成精、青春校园、武侠江湖，并支持房主自定义出题与随机加分彩蛋。
- **手感出色的画板工具**：画笔/橡皮擦/油漆桶/形状工具、**撤销/重做（Ctrl+Z / ⌘Z）**、**5 套预设调色板 + 自定义取色器**。
- **战利品画作保存**：倒计时结束后支持一键**保存画作至本地**（自动装裱成带题目与署名的手绘纪念画框 PNG）。
- **大厅趣味互动**：聊天室内置 6 款原创手绘表情贴纸（画笔、大笑、加油、问号、神作、手抖），终局自带礼花与彩纸特效。
- **全平台支持**：网页直接畅玩，同时内置 Electron 桌面端打包配置与 GitHub Actions 自动构建（支持 **macOS** 与 **Windows**）。

## 本地运行

需要 Node.js 20+：

```bash
npm install
npm run dev
```

启动后浏览器访问 `http://localhost:3000` 即可开始游玩。

## 自动打包 macOS & Windows 安装包（GitHub Actions）

本仓库已内置 `.github/workflows/release-desktop.yml` 工作流，推送到 GitHub 后可免费自动编译双端安装包，无需自己同时准备 Mac 和 Windows 电脑：

1. （可选）在你的联机服务器部署 `server.ts`（如 Render / Railway / Fly.io 等免费或低配 Node 服务），然后在 GitHub 仓库的 **Settings → Secrets and variables → Actions → Variables** 中新增 `VITE_SERVER_URL` 指向你的服务器地址。
2. 推送版本标签触发自动构建并发布到 **Releases**：
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
   或者在 GitHub 仓库页面点击 **Actions → Build Desktop Releases (Windows & macOS) → Run workflow** 手动触发。
3. 构建完成后，在 GitHub **Releases** 页面即可获取 `.dmg`（macOS）与 `.exe`（Windows）直链，可直接放到个人网站（如 `nonk.win`）供大家下载。

## 开源协议

基于 [MIT License](./LICENSE) 免费开源。
