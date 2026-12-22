# Star Big Title

English · [简体中文](README.zh-CN.md)

A cinematic location title overlay for Star Citizen, inspired by Control and powered by the official Telemetry API.

When you arrive somewhere new, the location name appears in the center of the screen for three seconds.

<p align="center">
  <img src="docs/microtech.gif" width="640" alt="A ship exits quantum travel at microTech. The English and Chinese location names appear over the cockpit view.">
</p>

## Quick start

1. Download the **Windows x64** EXE from **Releases** and run it.
2. In Star Citizen, open **Options → Comms, FOIP, VR &amp; Head Tracking**. Set **Local Services Access** to **Local Only** and **Game Telemetry** to **Yes**.
3. Click **Game Telemetry Passphrase** to copy it. Paste it into Star Big Title and click **Connect**.

Keep the game in the foreground. Windowed or borderless mode works best. Closing Settings leaves the app running in the system tray.

Press **Ctrl + Alt + F8** to replay the current location, even during quantum travel, jumps, menus, or loading. If the game stops reporting a location, replay uses the last location known to this connection. Manual replay does not affect the automatic cooldown.

To capture titles in a recording, turn on **Recording Capture Test** and select **Star Big Title - Overlay** as the window source in your recording app. A silent sample stays visible while you set up the capture. Turn off the test when you're done.

## Settings

Choose English, Chinese, or English with Chinese subtitles. You can preview the title sound, adjust its volume, or turn it off.

- **Max title width** ranges from 20% to 98% of the game window (default 85%). Short names may reach the height limit first. Subtitles scale with the title.
- **Same-location cooldown** ranges from 0 to 300 seconds in 10-second steps (default 60). At zero, the title can appear each time you leave and return.

Use the reset arrow beside either slider to restore its default.

<p align="center">
  <img src="docs/settings-en.png" width="500" alt="Star Big Title settings with a bilingual Crusader title preview">
</p>

### Zoom on quantum exit

Turn on **Zoom on quantum exit** to see the title grow as you approach your destination, as shown here at Crusader. This setting is off by default. If the game doesn't report a target and an ETA in time, the title appears normally on arrival.

<p align="center">
  <img src="docs/quantum-zoom.gif" width="640" alt="The CRUSADER title grows from the center of the cockpit view as the ship exits quantum travel.">
</p>

## Privacy and licensing

Telemetry stays on your PC. The app saves no flight history. It encrypts your passphrase locally for automatic reconnection. Select **Forget passphrase** to remove it.

The original code and sound are licensed under [MIT](LICENSE). Chinese location names come from the Star Citizen Chinese Localization Team’s [TheWanderingCitizen/SCCL](https://github.com/TheWanderingCitizen/SCCL) project. The translations and their adaptations are distributed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

Independent community project. Neither RSI nor Cloud Imperium Games endorses or supports it. See [third-party notices](THIRD_PARTY_NOTICES.txt) for details.

**Feedback** · [GitHub Issues](https://github.com/GrakePch/star-big-title/issues)
