# 星际公民大标题叠加层

[English](README.md) · 简体中文

一款为《星际公民》打造的电影感地点标题叠加工具，灵感来自《控制》，基于官方遥测 API 实现。

抵达新地点时，地点名称会在屏幕中央显示 3 秒。

<p align="center">
  <img src="docs/microtech.gif" width="640" alt="飞船退出量子旅行，抵达微科星。驾驶舱视角中央出现 MICROTECH 和中文副标题「微科星」。">
</p>

## 快速上手

1. 从 **Releases** 下载 **Windows x64** 版 EXE，双击运行。
2. 在《星际公民》中打开 **Options → Comms, FOIP, VR &amp; Head Tracking**，将 **Local Services Access** 设为 **Local Only**，将 **Game Telemetry** 设为 **Yes**。
3. 点击 **Game Telemetry Passphrase** 复制口令，粘贴到 Star Big Title 中，点击「连接」。

请保持游戏在前台运行，建议使用窗口或无边框模式。关闭设置窗口后，应用会继续在系统托盘中运行。

按 **Ctrl + Alt + F8** 可重播当前地点标题。量子旅行、穿越星门、打开菜单或加载期间也可使用。游戏暂未提供地名时，重播本次连接中最近一次有效的地点标题。手动重播不影响自动触发的冷却时间。

录制游戏画面时，可开启「录制捕捉测试」，并在录制软件中将 **Star Big Title - Overlay** 添加为窗口采集源。无声示例会持续显示，方便调整画面。配置完成后关闭测试即可。

## 设置

地点标题可选英文、中文或英文搭配中文副标题。标题音效支持试听、调节音量和关闭。

- **标题最大宽度** 可设为游戏窗口宽度的 20%–98%，默认 85%。短地名受高度限制，实际宽度可能更小。副标题随主标题等比例缩放。
- **同一地点冷却时间** 可设为 0–300 秒，每档 10 秒，默认 60 秒。设为 0 秒时，离开再返回即可再次触发。

点击滑块右侧的回转箭头，可单独恢复该项的默认值。

<p align="center">
  <img src="docs/settings-zh-CN.png" width="500" alt="Star Big Title 中文设置界面，显示十字军双语标题预览">
</p>

### 量子退出同步缩放

这项设置默认关闭。开启后，标题会随着飞船接近目的地从远处快速放大。下图展示了抵达十字军时的效果。若游戏未及时提供目标地名或预计抵达时间，标题仍按原方式在抵达时显示。

<p align="center">
  <img src="docs/quantum-zoom.gif" width="640" alt="飞船退出量子旅行时，CRUSADER 标题从驾驶舱视野中央快速放大。">
</p>

## 隐私与许可

遥测数据仅在本机处理，不保存飞行记录。应用会在本机加密保存口令，用于自动重连。点击「清除口令」即可删除。

原创代码和音效采用 [MIT 许可](LICENSE)。中文地名来自星际公民汉化组的 [TheWanderingCitizen/SCCL](https://github.com/TheWanderingCitizen/SCCL) 仓库。汉化文本及其改编按 [CC BY-NC-SA 4.0（署名—非商业性使用—相同方式共享）](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans) 发布。

本项目由社区独立开发，未获 RSI 或 Cloud Imperium Games 背书或支持。详见[第三方声明](THIRD_PARTY_NOTICES.txt)。

**问题反馈** · [GitHub Issues](https://github.com/GrakePch/star-big-title/issues)
