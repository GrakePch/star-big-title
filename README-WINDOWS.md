# STAR CINEMA — Windows Quick Start

## Option 1: Launch the Desktop App + Controls (Recommended)
Requires **Node.js 20+** (https://nodejs.org).

1. Unzip this folder anywhere on your Windows PC.
2. Double-click **`start-star-cinema.bat`** (or run `npm install` then `npm start` in PowerShell).
3. The **STAR CINEMA Controls** window will open with:
   - **Game Connection**: Paste your Star Citizen Game Telemetry Passphrase and click **Connect**.
   - **Live Overlay Preview**: Flip **Demo flight HUD** ON to preview and tune all widgets live on your desktop without launching Star Citizen (includes **Test arrival title**, **Replay printout**, and **Simulate QT**).
   - **Flight Systems HUD**: Toggle Flight HUD, Auto-fade after 10s idle, Hide entire overlay, and Bottom Right / Bottom Center alignment.
   - **Widget Size, Color & Printout Speed**: Uniform HUD + Arrival Title color picker & presets, per-widget or All Widgets scale (`60%–160%`), and printout speed (`25%–300%`) with **Apply speed to all**.

## Option 2: Build a Standalone Windows Portable `.exe`
Run `npm run dist` in PowerShell to build `dist\STAR-CINEMA-0.4.1-win-x64.exe`.

## Option 3: Instant Offline Browser Preview
Double-click `star_cinema_preview.html` (no Node.js required).

## Adding More Ship 3D Models
The full-detail F7A Hornet Mk II (`anvl_hornet_f7a_mk2.glb`) is bundled in `src\assets\models\holo\`.
Copy any additional `.glb` models into `src\assets\models\holo\` or set `STAR_CINEMA_MODELS_DIR` to your local holo models directory.
