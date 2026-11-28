# Steam P2P 发布指南

Windows x64 Steam 版使用 Steam 大厅和玩家托管。房主的游戏进程处理计时、收画和投票，Steam 负责大厅、好友邀请和数据转发。Steam 联机不需要配置 VITE_SERVER_URL。网页版和未启用 Steam 的桌面包继续使用 Socket.IO，两个模式共用同一套对局规则。

## 本地开发与自动化

使用 Node.js 22.12 或更新的 22.x 版本。

```sh
npm ci
npm run check
npm run dev
```

浏览器打开 http://localhost:3000，本地用两个独立浏览器窗口或不同浏览器配置文件验证 Socket.IO。要在未运行 Steam 的桌面端复现该模式，先跑本地后端，再用 VITE_SERVER_URL 指向它。

```powershell
$env:VITE_SERVER_URL = 'http://127.0.0.1:3000'
$env:DISABLE_STEAM = '1'
npm run build:desktop
npx electron .
```

## 生成 Windows x64 SteamPipe 内容

在 Windows 上运行。测试使用 Spacewar AppID 480，正式版本使用自己的 AppID。

```powershell
npm ci
npm run check
$env:STEAM_APP_ID = '480'
npm run build:desktop
npm run package:steam
```

生成的目录是 `release/steam/win-unpacked`。构建时 AppID 写入该包内的应用清单。没有内置 AppID 的普通安装包可通过 Steam 启动环境、`STEAM_APP_ID` 或旁置的 `steam_appid.txt` 启用联机。GitHub Actions 可通过 `steam_app_id` 输入或仓库变量 `STEAM_APP_ID` 指定 ID。版本 tag 同样读取仓库变量。未配置时生成仅供测试的 480 Depot。Windows Actions 工件名是 `steam-windows-x64-depot`。

## Windows 双机验收

1. 两台 Windows x64 电脑分别登录不同的 Steam 账号，互加好友并启用 Steam 覆层。把同一个 Windows 工件解压到两台机器，在游戏 EXE 同目录创建 `steam_appid.txt`，内容仅为 `480`。从该目录双击游戏 EXE。两端均应显示「Steam 联机已就绪」。
2. A 创建公开房，B 在大厅列表看见房间并加入。B 退出，再输四位房间号加入。A 关闭公开选项后，核对该房间从公开列表消失，同时已知房间码的好友仍可加入。对局开场后，大厅不接收新玩家。
3. B 再退出房间，保持游戏运行。A 点「邀请 Steam 好友」，B 接受邀请并自动加入。在 480 下验证运行中邀请回调。480 登记的是 Spacewar，Steam 冷启动本游戏的流程需要用正式 AppID 或本游戏的 Steam 测试分支验证。也可在本地手动把 `+connect_lobby <lobbyId>` 传给游戏 EXE 来验证参数解析。
4. 设为两轮。两端试画笔、撤销、聊天和贴纸。第一轮两人手动提交复杂画作，验证轮到对应作品时看到完整图、评分身份不对其他玩家显示、投票推进和结算均正常。第二轮让至少一人倒计时结束再保存战利品，验证 8 秒宽限、PNG 下载和自动进入投票。总榜点「再来一局」并检查回合归零。
5. 新开一局后，A 用任务管理器结束游戏。B 应看到房主离开、连接断开或响应超时提示，并返回主菜单。再测 B 先离开，A 应继续留在房间。

## SteamPipe 正式上传

1. 在 Steamworks 后台获取游戏的正式 AppID 和 Windows DepotID。用正式 AppID 重新生成 Windows 工件。
2. 把 `steam/app_build.vdf` 的 `APP_ID` 和两个模板中的 `WINDOWS_DEPOT_ID` 替换为 Steamworks 后台的值。模板会读取 `release/steam/win-unpacked`，排除开发用 `steam_appid.txt`。
3. 用有上传权限的 Steamworks 构建账户运行 SteamCMD。通过提示输入密码和 Steam Guard，仓库模板中不保存认证信息。

```powershell
& 'C:\SteamSDK\tools\ContentBuilder\builder\steamcmd.exe' +login YOUR_BUILD_USER +run_app_build "$PWD\steam\app_build.vdf" +quit
```

4. 在 Steamworks 配置 Windows x64 启动项，指向 Depot 根目录的 `看谁画的牛逼.exe`。先把 Build 部署到测试分支，用两台电脑验证好友邀请可从未运行的状态启动并进房，再提交审核。

[Steamworks 大厅与邀请](https://partner.steamgames.com/doc/features/multiplayer/matchmaking) · [SteamPipe 上传说明](https://partner.steamgames.com/doc/sdk/uploading)
