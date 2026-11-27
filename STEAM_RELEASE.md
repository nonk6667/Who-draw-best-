# 《看谁画的牛逼！！！》Steam 双端（Windows & macOS）打包发布指南

本项目已完成跨平台桌面端适配（支持相对资源路径、外部联机服务器地址配置、macOS `⌘Z` / Windows `Ctrl+Z` 快捷键适配，以及可选 `steamworks.js` 自动读取 Steam 玩家昵称与覆层）。

## 1. 部署联机服务器（公网可访问）

将根目录的 `server.ts` 部署到任意支持 Node.js + WebSocket 的云服务器（如阿里云、腾讯云、Cloud Run、Fly.io 等）：

```bash
npm install
npm run build
NODE_ENV=production PORT=3000 npm start
```

部署完成后获得公网 HTTPS 地址，例如：`https://play.your-game-domain.com`。

## 2. 配置客户端连接的服务器地址

在本地项目根目录创建 `.env.production`（不要提交到公开仓库）：

```env
VITE_SERVER_URL="https://play.your-game-domain.com"
STEAM_APP_ID="你的SteamAppID"
```

## 3. 安装桌面打包依赖（本地电脑执行）

```bash
npm install -D electron electron-builder
# 可选：接入 Steamworks SDK（Steam 昵称、覆层、成就、好友邀请）
npm install steamworks.js
```

## 4. 打包 Windows 与 macOS 客户端

### 仅打包前端桌面资源（Windows / macOS 通用）
```bash
npm run build:desktop
```

### 本地预览桌面客户端
```bash
npx electron .
```

### 打包 Windows 版本（生成 SteamPipe 可直接上传的 `release/win-unpacked` 目录与安装包）
```bash
npm run build:desktop && npx electron-builder --win
```

### 打包 macOS 通用版本（需在 Mac 上执行，支持 Apple Silicon + Intel）
```bash
npm run build:desktop && npx electron-builder --mac
```

## 5. 上传至 Steamworks

1. 在 Steamworks 后台创建应用并获取正式 `AppID`，填写到 `STEAM_APP_ID` 与根目录 `steam_appid.txt`（仅本地测试用，正式上传 Depot 时删除 `steam_appid.txt`）。
2. 将 `release/win-unpacked/`（Windows）和 `release/mac-universal/`（macOS）分别配置为 SteamPipe 的 Windows / macOS Depot 内容目录上传。
3. 在 Steamworks 后台配置启动项、定价（29 元）、商店页宣传图并提交 Valve 审核。
