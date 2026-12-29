# STAR CINEMA

**Cinematic Arrival Titles & Tactical Flight Systems HUD for Star Citizen.**

STAR CINEMA is a lightweight, read-only desktop overlay built on Star Citizen's official local Game Telemetry API (`@grpc/grpc-js` + Electron). It pairs *Rogue One*-style typewriter arrival banners with a minimalist, click-through Flight Systems HUD—complete with a live 3D top-down ship hologram inside your shield arcs, customizable glitch VFX, independent font selectors, and ultrawide screen-edge insets.

> **100% Local & Read-Only:** STAR CINEMA connects only to Star Citizen's local telemetry stream on `127.0.0.1`. It never injects into the game process, never modifies game files, never uploads data, and keeps all settings strictly on your PC.

## Preview

### In-Game HUD & Rogue One Arrival Titles
![STAR CINEMA HUD & Arrival Title Demo](docs/star-cinema-hud-demo.gif)

### Desktop Control Panel
![STAR CINEMA Control Panel Demo](docs/star-cinema-controls-demo.gif)

---

## Features

### Rogue One Arrival Titles
- **Cinematic Typewriter Reveal:** Prints location name, system hierarchy (`ARCCORP | STANTON SYSTEM`), optional **Faction / Jurisdiction** line (`ARCCORP SECURITY · UEE`, `ROUGH & READY · PYRO`, `PEOPLE'S ALLIANCE · NYX`, etc.), and optional **In-Game Date & Time** (`SET`, lore year `+930`) with optional digital terminal tick audio.
- **Independent Title Controls:** Dedicated **Title Font** (16 tactical & system fonts), **Title Speed** (`5%`–`300%`), **Title Delay** (`0.0s`–`10.0s`), **Title Scale**, **Cooldown**, and **Title Glitch VFX** toggle.

### Tactical Flight Systems HUD
- **Top-Down 3D Ship Hologram & Shields:** Renders your ship's live 3D `.glb` hologram inside dynamic shield face arcs with automatic bounding-sphere scaling so every ship fits cleanly during roll, pitch, and yaw.
- **Status-Only Power Readout:** Click-through system power allocations (`WPN`, `SHD`, `THR`, `QT`, `LIF`, `RDR`, `CLR`) with live fault/warning states.
- **Flight Telemetry & Space-Aware Altitude:** Heading tape, speed, VSI, H2/QT/Boost fuel, master mode, flight flags (`CPLD`, `GEAR`, `VTOL`, `ESP`, `G-SAFE`, `SCAN`), and altitude that automatically switches to **`- -`** in space or above **30 km**.
- **QT & Idle Auto-Fade:** Optional 10-second steady-flight auto-fade that wakes automatically on mode, flag, power, shield, hull, or ship changes, plus Quantum Travel auto-hide/reprint.

### Customization & Controls
- **Pyro Glitch VFX:** Optional horizontal slice-jitter entrance burst with customizable two-tone chromatic split colors (5 one-click palettes: **Pyro**, **Cyber**, **Stanton**, **Crimson**, **Ghost** + dual custom color pickers). Independently togglable for **HUD** (one-shot entrance burst only—never loops during flight) and **Titles**.
- **Ultrawide & Large-Screen Offsets:** Pull all edge widgets symmetrically inward with **Inset X / Inset Y**, or nudge any individual widget (`-600px` to `+600px`).
- **Assignable Global Toggle Hotkey:** Bind any key or combo (e.g. `F9`, `Ctrl+Shift+H`) to hide or show the entire overlay in-game without alt-tabbing.
- **Two Separate Font Pickers:** Assign one font to your Flight HUD widgets and another to your Arrival Titles.

---

## Quick Start (Windows)

1. **Install [Node.js (LTS)](https://nodejs.org/)** if you don't already have it.
2. **Download and extract** `STAR-CINEMA-windows.zip` (or clone this repository).
3. Double-click **`start-star-cinema.bat`**.
   - On first run, it installs dependencies and builds the desktop app automatically, then launches STAR CINEMA.
   - Closing the Control Panel window keeps STAR CINEMA running quietly in the Windows system tray.

---

## Star Citizen Telemetry Setup

1. Launch Star Citizen in **Windowed** or **Borderless** mode.
2. Open **Options → Comms, FOIP, VR & Head Tracking**.
3. Set **Local Services Access** to **Local Only**.
4. Set **Game Telemetry** to **Yes**.
5. Click **Game Telemetry Passphrase**, copy it, paste it into STAR CINEMA, and click **Connect**.

---

## Uninstalling

STAR CINEMA does not write to the Windows Registry or install background services. To uninstall completely:
1. Quit STAR CINEMA from the system tray.
2. Delete the extracted `STAR-CINEMA` folder.
3. *(Optional)* Delete saved settings at `%APPDATA%\STAR CINEMA`.

---

## Credits & Disclaimer

- Built on [star-big-title](https://github.com/GrakePch/star-big-title) and inspired by [sc-cinematic-location-titles](https://github.com) Pyro Glitch VFX aesthetics.
- Independent, unofficial community tool. Neither endorsed by nor affiliated with Cloud Imperium Games or Roberts Space Industries.
- Licensed under the [MIT License](LICENSE).
