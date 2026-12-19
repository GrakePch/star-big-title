# 星际公民大标题叠加层

[English](README.md) · 简体中文

一款为《星际公民》打造的电影感地点标题叠加工具，灵感来自《控制》，基于官方遥测 API 实现。

抵达新地点时，地点名称会在屏幕中央显示 3 秒。可选英文、中文或英文搭配中文副标题。标题音效可调节音量，也可关闭。

<p align="center">
  <img src="docs/settings-en.png" width="500" alt="Star Big Title 英文设置界面，预览十字军双语标题，音效音量为 35%">
</p>

## 快速上手

1. 从 **Releases** 下载 **Windows x64** 版 EXE，双击运行。
2. 在《星际公民》中打开 **Options → Comms, FOIP, VR &amp; Head Tracking**，将 **Local Services Access** 设为 **Local Only**，将 **Game Telemetry** 设为 **Yes**。
3. 点击 **Game Telemetry Passphrase** 复制口令，粘贴到 Star Big Title 中，点击「连接」。

请保持游戏在前台运行，建议使用窗口或无边框模式。按 **Ctrl + Alt + F8** 可重播当前地点标题。关闭设置窗口后，应用会继续在系统托盘中运行。

## 隐私与许可

遥测数据仅在本机处理，不保存飞行记录。应用会在本机加密保存口令，用于自动重连。点击「清除口令」即可删除。

原创代码和音效采用 [MIT 许可](LICENSE)。中文地名来自星际公民汉化组的 [TheWanderingCitizen/SCCL](https://github.com/TheWanderingCitizen/SCCL) 仓库。汉化文本及其改编按 [CC BY-NC-SA 4.0（署名—非商业性使用—相同方式共享）](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans) 发布。

本项目由社区独立开发，未获 RSI 或 Cloud Imperium Games 背书或支持。详见[第三方声明](THIRD_PARTY_NOTICES.txt)。

**技术支持与隐私咨询** · [i@grakep.ch](mailto:i@grakep.ch)
