# Smart E-Mobility Hub

A management system for a shared network of electric vehicles, parking slots and charging points in the **VNU-HCM Urban Area** (Ho Chi Minh City, Vietnam).

This repository contains the source code and the final report of the Software Engineering course project (semester HK261, Ho Chi Minh City University of Technology – VNU-HCM, class A01, Group 09). The code implements all **21 use cases** (UC01–UC21), including their alternative (Alt) and exception flows, following the **Layered + MVC** architecture and the package diagram designed in the earlier project phases.

- 📄 **Final report:** [`docs/report/A01_09_Final.pdf`](docs/report/A01_09_Final.pdf)
- 🎬 **Demo video:** https://youtu.be/ke73HuY7t9Y
- 📝 **Design-to-code changes:** [`docs/CHANGES.md`](docs/CHANGES.md) (Vietnamese)
- 🇻🇳 **Original run guide in Vietnamese:** [`docs/HUONG_DAN_CHAY_vi.md`](docs/HUONG_DAN_CHAY_vi.md)

---

## Table of contents

1. [System overview](#1-system-overview)
2. [Quick start](#2-quick-start)
3. [Prerequisites](#3-prerequisites)
4. [Installation (first time only)](#4-installation-first-time-only)
5. [Starting the system](#5-starting-the-system)
6. [Opening the Operator Web Portal](#6-opening-the-operator-web-portal)
7. [Opening the Student App](#7-opening-the-student-app)
8. [Demo accounts](#8-demo-accounts)
9. [Smoke test after starting](#9-smoke-test-after-starting)
10. [Stopping, restarting and resetting data](#10-stopping-restarting-and-resetting-data)
11. [Troubleshooting](#11-troubleshooting)
12. [Demo script by use case](#12-demo-script-by-use-case)
13. [Project structure](#13-project-structure)
14. [Code checks (type check and tests)](#14-code-checks-type-check-and-tests)
15. [Free online deployment (Render + Cloudflare Pages)](#15-free-online-deployment-render--cloudflare-pages)
16. [Notes](#16-notes)

---

## 1. System overview

| Component | Technology | Port | Folder |
|---|---|---|---|
| e-SmartHub Server | Node.js · NestJS 11 · TypeScript · Socket.IO | 3000 | `server/` |
| What-if Simulation Engine | Python · FastAPI | 8000 | `simulation-engine/` |
| Operator Web Portal | React 19 · Vite · TypeScript | 5173 | `operator-portal/` |
| Student Mobile App | Expo SDK 58 (React Native) · Expo Router | 8081 | `student-app/` |
| Shared library | TypeScript (types, API client, i18n, theme, BaseUI, LoginUI) | – | `ui-common/` |

How the pieces fit together:

```
 Student Mobile App (Expo, :8081) ─┐
                                   ├─ REST + WebSocket ─► e-SmartHub Server (NestJS, :3000) ─► What-if Engine (FastAPI, :8000)
 Operator Web Portal (Vite, :5173) ┘                              │
                                                                  └─ In-memory repositories + SimulatedIoTGateway
```

- **No database is required.** Sample data (12 Hubs, 424 vehicles, 72 charging points, 560 parking slots) is loaded into memory every time the server starts, from `server/src/infrastructure/persistence/seed`.
- **IoT devices are simulated** by `SimulatedIoTGateway` (battery, location, locks, Hub heartbeats). The simulator also lets you inject faults to demonstrate exception flows.
- **Real-time updates** (dashboard, notifications, trip changes) are pushed over WebSocket (Socket.IO).
- Both apps support **Vietnamese / English** and **light / dark** themes. Vietnamese is the default UI language; use the **VI/EN** toggle on any screen to switch.
- All times in both apps are shown in Vietnam time (UTC+7), regardless of the device's time zone.

---

## 2. Quick start

If Node.js (≥ 20) and Python (3.11–3.14) are already installed:

**Windows (PowerShell):**

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1      # first time only
powershell -ExecutionPolicy Bypass -File .\start-all.ps1  # every time
```

**macOS / Linux:**

```bash
./setup.sh        # first time only
./start-all.sh    # every time (Ctrl+C stops everything)
```

Then open:

- **http://localhost:5173** – Operator Web Portal (`admin` / `admin123`)
- **http://localhost:8081** – Student App, web version (`minh.nguyen` / `123456`). In the Expo window, press **`w`** if the browser does not open automatically.

---

## 3. Prerequisites

You only need to do this once per machine.

### 3.1. Node.js

1. Download the **LTS** version from https://nodejs.org and install it with the default options.
2. Open a **new** terminal and run `node -v`. The output must be `v20.x` or later.

### 3.2. Python

1. Install **Python 3.11, 3.12, 3.13 or 3.14** from https://www.python.org/downloads.
   - Avoid very new releases (3.15+): some dependencies (for example `pydantic-core`) may not ship prebuilt wheels for them yet.
2. **Windows:** use the *Windows installer (64-bit)* and tick **"Add python.exe to PATH"** on the first screen, then click **Install Now**.
3. Open a **new** terminal and run `python --version` (Windows) or `python3 --version` (macOS/Linux).

> **Windows:** if typing `python` opens the Microsoft Store, go to **Settings → Apps → Advanced app settings → App execution aliases**, turn off `python.exe` and `python3.exe`, then reopen the terminal.

### 3.3. Phone (optional)

- To open the Student App in a **phone browser**: nothing to install.
- To open it in the **Expo Go** app: install Expo Go from the App Store / Google Play and create a free account at https://expo.dev/signup (see [7.3](#73-in-the-expo-go-app)).

---

## 4. Installation (first time only)

Open a terminal **in the repository root** (the folder that contains `setup.ps1`).

> **Windows tip:** open the folder in File Explorer, click the address bar, type `powershell` and press Enter.

Run the setup script:

```powershell
# Windows
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

```bash
# macOS / Linux
./setup.sh
```

The script checks the Node.js and Python versions, then installs the four parts one after another (about 5–10 minutes depending on your connection):

1. `server/` – `npm install`
2. `operator-portal/` – `npm install`
3. `student-app/` – `npm install`
4. `simulation-engine/` – creates a virtual environment `.venv` and installs `requirements.txt` + `requirements-dev.txt`

On Windows, the green line **"Xong. Chạy .\start-all.ps1…"** ("Done. Run .\start-all.ps1…") means success. `npm warn` lines during installation are normal.

<details>
<summary>Manual installation (if the script fails)</summary>

**Windows (PowerShell):**

```powershell
cd server;            npm install; cd ..
cd operator-portal;   npm install; cd ..
cd student-app;       npm install; cd ..
cd simulation-engine
python -m venv .venv          # if this fails, try: py -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt -r requirements-dev.txt
cd ..
```

**macOS / Linux:**

```bash
npm --prefix server install
npm --prefix operator-portal install
npm --prefix student-app install
cd simulation-engine
python3 -m venv .venv
./.venv/bin/pip install -r requirements.txt -r requirements-dev.txt
cd ..
```

</details>

> `ui-common/` has no dependencies of its own; the two apps import its source files directly.

---

## 5. Starting the system

### Option 1 – one command (recommended)

```powershell
# Windows: opens 4 separate PowerShell windows
powershell -ExecutionPolicy Bypass -File .\start-all.ps1
```

```bash
# macOS / Linux: runs all 4 processes in this terminal; Ctrl+C stops all of them
./start-all.sh
```

Keep all four processes running. Each one is ready when you see:

| Process | "Ready" message |
|---|---|
| What-if Engine | `Uvicorn running on http://127.0.0.1:8000` |
| Server | `e-SmartHub Server chạy tại http://localhost:3000/api` ("server running at …") |
| Operator Web Portal | `Local: http://localhost:5173/` |
| Student App (Expo) | a QR code and `Metro waiting on…` / `Waiting on http://localhost:8081` |

If Windows asks whether **Node.js** or **Python** may access the network, click **Allow** (needed when using a phone).

### Option 2 – start each process manually

Open four terminals in the repository root and start them **in this order**:

```powershell
# Terminal 1 – What-if Engine
cd simulation-engine
.\.venv\Scripts\uvicorn app.main:app --port 8000      # macOS/Linux: ./.venv/bin/uvicorn app.main:app --port 8000

# Terminal 2 – Server
cd server
npm run start:dev

# Terminal 3 – Operator Web Portal
cd operator-portal
npm run dev

# Terminal 4 – Student App
cd student-app
npx expo start
```

You can also use the root `package.json` shortcuts: `npm run server`, `npm run portal`, `npm run student`, `npm run student:web`.

### Health checks

| URL | Expected result |
|---|---|
| http://localhost:3000/api/health | `{"status":"ok", ...}` |
| http://localhost:8000/health | `{"status":"ok"}` |
| http://localhost:8000/docs | FastAPI Swagger UI of the What-if Engine |

---

## 6. Opening the Operator Web Portal

1. Open **http://localhost:5173** in a browser.
2. Log in with `admin` / `admin123`.

The portal covers UC09–UC21: overview dashboard, Hub monitoring, incidents, vehicle dispatch, smart charging schedule, What-if simulation and settings (including the IoT simulator control panel).

---

## 7. Opening the Student App

There are three ways. 7.1 is the fastest way to try it; 7.2 and 7.3 are for demos on a real phone.

### 7.1. In a desktop browser

1. Click the Expo window/terminal and press **`w`**. The first web build takes about 30 seconds.
2. The browser opens **http://localhost:8081**.
3. Press **F12** and click the phone icon (*Toggle device toolbar*) to see it in a mobile-sized viewport.

### 7.2. In a phone browser (no Expo account needed)

1. **The phone and the computer must be on the same network.** For example: the computer is plugged into the router with a LAN cable, and the phone is on that router's Wi-Fi.
2. Find the computer's IP address: look for `Metro: exp://192.168.x.x:8081` in the Expo window, or run `ipconfig` (Windows) / `ip addr` (Linux) / `ipconfig getifaddr en0` (macOS) and read the IPv4 address.
3. Check that both devices are on the same network: the first three numbers of the phone's IP (e.g. iPhone: **Settings → Wi-Fi → (i)**) should match the computer's (e.g. both `192.168.1.x`).
4. Open Safari or Chrome on the phone and go to `http://<computer-IP>:8081`, for example `http://192.168.1.70:8081`.

The app automatically calls the server at `http://<computer-IP>:3000`. If it cannot connect, see problems 5 and 6 in [Troubleshooting](#11-troubleshooting).

### 7.3. In the Expo Go app

Expo Go on iPhone now requires **the computer and the phone to be signed in to the same Expo account**. Otherwise Expo shows *"You need to be signed in to Expo Go and Expo CLI to open your project"*.

1. Create a free account at https://expo.dev/signup.
2. In the Expo window, press `Ctrl + C`, then run:
   ```bash
   npx expo login        # if you signed up with GitHub: npx expo login -b
   npx expo start
   ```
3. On the phone, open Expo Go, tap the avatar in the top-right corner and sign in with **the same account**.
4. Scan the QR code in the Expo window (iPhone: Camera app; Android: Expo Go).
5. The first time, iPhone asks for **Local Network** permission: tap **Allow**.

If Expo Go says *"Project is incompatible with this version of Expo Go"*: the project uses **SDK 58**. On iPhone, go to https://sign.expo.dev and install the Expo Go build for SDK 58; on Android, go to https://expo.dev/go.

If the app on the phone cannot reach the server, create `student-app/.env` with the following line and restart `npx expo start`:

```
EXPO_PUBLIC_API_URL=http://<computer-IP>:3000/api
```

---

## 8. Demo accounts

| Role | Username | Password | Notes |
|---|---|---|---|
| Operator | `admin`, `operator2` | `admin123` | Can only log in to the Operator Web Portal |
| Student | `minh.nguyen` | `123456` | Owns a private vehicle (used for UC05, UC06) |
| Student | `an.le`, `bao.tran`, `chi.pham` | `123456` | |
| Student | `sv001` … `sv060` | `123456` | |
| Tester | `tester01` … `tester10` | `123456` | Each owns one private vehicle (`DK-T01` … `DK-T10`). Odd numbers are e-motorbikes, even numbers are e-bikes |

- Student accounts cannot log in to the Operator Portal, and operator accounts cannot log in to the Student App (UC09 exception flow).
- **Use one account per tester.** Two devices logged in to the same account share the same trip: whichever device returns the vehicle first ends the trip, and the other device is told "Chuyến đi đã kết thúc" ("The trip has ended").

---

## 9. Smoke test after starting

1. **Student App:** Home → **Đặt xe** (*Book a vehicle*) → choose a Hub → choose a vehicle → **Xác nhận đặt xe** (*Confirm booking*).
2. Tap the **QR** button → choose the vehicle you just booked (or type its code) → **Xác nhận nhận xe** (*Confirm pickup*).
3. **Operator Portal → Tổng quan** (*Overview*): the number of vehicles in use goes up within about 2 seconds.
4. **Student App → Trả xe** (*Return vehicle*) → **Xác nhận trả xe** (*Confirm return*): the trip ends and a trip summary is shown.

If these four steps work, all four components are talking to each other correctly.

---

## 10. Stopping, restarting and resetting data

- **Stop:** close the four windows, or press `Ctrl + C` in each one (macOS/Linux `start-all.sh`: one `Ctrl + C` stops everything).
- **Next time:** just open a terminal in the repository root and run the start script again ([section 5](#5-starting-the-system)). Prerequisites and installation do not need to be repeated.
- **Reset to the initial sample data:** Operator Portal → **Cài đặt** (*Settings*) → **Nạp lại dữ liệu mẫu** (*Reload sample data*), or restart the server. All data lives in memory, so restarting the server always resets it.

---

## 11. Troubleshooting

| # | Problem | Solution |
|---|---|---|
| 1 | `setup.ps1` cannot find Python | Install Python as in [3.2](#32-python), remember to tick **Add python.exe to PATH**, open a new terminal and run the script again |
| 2 | `running scripts is disabled on this system` | Run the scripts exactly as shown, with `-ExecutionPolicy Bypass` |
| 3 | The app shows "Không kết nối được máy chủ" (*Cannot connect to the server*) | The server is not ready yet or shows red errors. Wait a few seconds, or run `npm run start:dev` again in `server/` |
| 4 | The What-if page says it cannot connect to the Engine | The What-if Engine window was closed. Start it again (Terminal 1 in [Option 2](#option-2--start-each-process-manually)) |
| 5 | The phone keeps loading `http://<IP>:8081` | Check that both devices are on the same network ([7.2](#72-in-a-phone-browser-no-expo-account-needed), step 3). Do not use a **Guest** Wi-Fi. On Windows, set the network to **Private** in **Settings → Network & Internet → Ethernet/Wi-Fi** |
| 6 | The phone opens the app but shows a connection error | Windows Firewall is blocking port 3000. Go to **Windows Defender Firewall → Allow an app through firewall** and tick **Private** and **Public** for **Node.js** |
| 7 | `port ... already in use` | An old process is still running. Close all old terminals (or restart the computer) and start again |
| 8 | Expo asks `Use port 8082 instead?` | Type `Y` and press Enter |
| 9 | Expo Go says you need to sign in | Follow [7.3](#73-in-the-expo-go-app), or use [7.2](#72-in-a-phone-browser-no-expo-account-needed) instead |
| 10 | Expo Go says the project is incompatible | Install the Expo Go build for SDK 58 as described in [7.3](#73-in-the-expo-go-app) |
| 11 | Vietnamese text looks garbled in the PowerShell window | Display issue only; it does not affect the programs |

---

## 12. Demo script by use case

The **Cài đặt** (*Settings*) page of the Operator Portal contains the IoT simulator control panel: cut the IoT data feed, inject device faults, fill up a Hub, simulate a schedule-save failure, reload sample data. The **Chuyến đi** (*Trip*) screen of the Student App has buttons to move the vehicle and to make the lock fail.

| Use case | How to demonstrate it |
|---|---|
| **UC01–UC02** Find vehicles / Hubs | Student App → *Tìm xe* / *Tìm Hub*. The first time, a location-permission dialog appears; choose *Chọn thủ công* (manual) to pick a place inside the urban area. When no Hub within the radius has suitable resources, farther Hubs are suggested (AUTO-04). Open the details of a Hub that has run out of resources to see alternative Hubs. |
| **UC03–UC04** Book a vehicle | Home → *Đặt xe* → choose a Hub → choose a vehicle → confirm. A 15-minute hold timer starts. Booking a second time is rejected ("đã có đơn còn hiệu lực" – you already have an active booking). |
| **UC05** Reserve a parking slot | Home → *Đặt chỗ đỗ*. To see "Hub đã đầy" (Hub is full): Operator Portal → Settings → fill that Hub before confirming. Reservations are limited to at most 24 hours ahead. |
| **UC06** Register for charging | Home → *Đặt trước cổng sạc* (use an account with a private vehicle, e.g. `minh.nguyen` or `tester01`). The request stays *Chờ phê duyệt* (pending approval) until the schedule is approved in UC16. |
| **UC07** Pick up a vehicle | QR button → under *Bạn đang đứng tại Hub nào?* (Which Hub are you at?) choose a Hub → choose a QR code nearby or type a vehicle code. Vehicles that are in use, need charging, have < 20% battery or belong to another Hub are rejected with alternatives. Booking vehicle A and scanning vehicle B opens a choice dialog (Alt 2). Unlock failure: Settings → *Lỗi N lệnh kế tiếp* (fail the next N commands) for `LK-<vehicle code>` with N = 2. |
| **UC08** Return a vehicle | *Chuyến đi* → *Khóa lỗi lần kế tiếp* (lock fails next time), then return (Alt 2). *Khóa lỗi 2 lần* (lock fails twice) shows Exception 5. *Ngoài phạm vi Hub* (outside the Hub) → Exception 2; *Xe mất tín hiệu IoT* (vehicle lost IoT signal) → Exception 1. Hub full (Exception 3): Settings → fill a Hub, then on the trip screen choose *Đỗ tại Hub…* (park at …) that Hub. The *Hiệu ứng đang bật* section lists active faults; *Về bình thường* clears them all. |
| **UC09–UC10** Log in, preferences | Log in to both apps. The light/dark and VI/EN toggles are on every screen and are saved per account. |
| **UC11–UC13** Monitoring and alerts | *Tổng quan* (Overview) updates every 2 seconds via WebSocket. The sample data has the Dormitory Zone A Hub short of vehicles and Zone B almost full. Settings → *Ngắt dữ liệu IoT* (cut IoT data) shows the disconnection banner. |
| **UC14** Handle incidents | *Xử lý sự cố* → choose an incident → classify → confirm. Inject a fault on `GW-H03` to get an IoT-disconnection incident and try *Kiểm tra lại kết nối* (re-check connection). Manually report charger `CS-01` to mark its charging schedule as needing adjustment. |
| **UC15** Dispatch vehicles | *Điều phối* → create from a suggestion → review → confirm → tracking page → *Bộ giả lập: xe đã tới Hub đích* (simulator: vehicles arrived) → *Kỹ thuật viên báo hoàn tất* (technician reports done). Mark a vehicle as broken before reporting to see a partial completion. |
| **UC16** Smart charging schedule | *Lịch sạc thông minh* → (optionally filter by Hub) → adjust (set a duplicated charger or a time outside the shift to see validation errors) → approve. Settings → *Mô phỏng lỗi lưu lịch* (simulate save failure) for Exception 3. |
| **UC17–UC21** What-if simulation | *Mô phỏng What-if* → choose a scenario, Hubs, time window and increase level → run → choose an option → apply. Enter an increase above 500% to see the parameter error. Stop the Python Engine to see the "cannot connect to the Engine" error. |

To go back to the initial data: Settings → **Nạp lại dữ liệu mẫu**, or restart the server.

---

## 13. Project structure

```
Smart-E-Mobility-Hub/
├─ server/                         e-SmartHub Server (Layered + MVC)
│  ├─ scripts/generate-seed.js     generates the fixed sample data
│  └─ src/
│     ├─ bootstrap/                main-api.ts, app.module.ts, di-config.ts
│     ├─ api/                      routes (REST), dto (request + view), security (guard, token), websocket
│     ├─ controller/               10 business controllers by use case (Auth, HubSearch, Reservation, Pickup,
│     │                            Return, Monitoring, Incident, Dispatch, ChargingSchedule, Simulation)
│     ├─ service/                  services, interfaces (IIoTGateway, IChargingScheduler, IHubRecommender, …),
│     │                            ports, strategies, DTOs
│     ├─ domain/                   entities (27 classes), enums, value objects
│     ├─ infrastructure/           persistence (in-memory + seed), iot (simulated/real gateway), cache (resource lock),
│     │                            scheduling (AUTO jobs), simulation-client
│     └─ common/                   config, exceptions, utilities
├─ simulation-engine/              What-if Simulation Engine (FastAPI)
│  ├─ app/models.py · app/main.py
│  ├─ app/engine/                  impact.py, recommendations.py, geo.py
│  └─ tests/                       pytest tests
├─ ui-common/src/                  types, api (HttpClient), i18n (vi, en), theme (light/dark tokens), map, ui (BaseUI, LoginUI)
├─ operator-portal/src/            core, api, realtime, state, components (layout, ui, charts, map),
│                                  pages (login, overview, hubs, incidents, dispatch, charging, simulation, settings), styles
├─ student-app/src/                app (Expo Router routes), screens (auth, home, search, reservation, pickup, trip, account),
│                                  components, api, realtime, location, state
├─ docs/
│  ├─ report/A01_09_Final.pdf      final project report
│  ├─ CHANGES.md                   differences between the design (Submission 3) and the implementation
│  └─ HUONG_DAN_CHAY_vi.md         original run guide (Vietnamese)
├─ Dockerfile · render.yaml        single image running the server + What-if Engine; Render blueprint
├─ deploy/start.sh                 start-up script inside the image
├─ deploy-web.ps1 · deploy-web.sh  build and publish both web front-ends to Cloudflare Pages
├─ setup.ps1 · start-all.ps1       install and run on Windows
├─ setup.sh · start-all.sh         install and run on macOS / Linux
└─ package.json                    root shortcuts (install:all, server, portal, student, typecheck)
```

### Architecture notes

- **Layered + MVC:** `api` (routes/DTOs) → `controller` (use-case controllers) → `service` → `domain`, with `infrastructure` implementing the ports defined by the service layer.
- **Ports and adapters:** services depend only on repository and gateway interfaces, so the in-memory repositories and the simulated IoT gateway can be replaced by a real database or IoT broker without changing the services. `IOT_MODE` selects the IoT gateway implementation.
- **Background jobs** (AUTO-01 every 2 s, AUTO-05 every 30 s, AUTO-02 every 15 min, and starting scheduled charging sessions) run inside the API process via `AutomationJobs` (toggle with `RUN_JOBS_IN_API`).
- **Authentication:** random tokens kept in memory (`TokenStore`, 12-hour expiry); passwords hashed with scrypt.
- **Demo-only API:** `/api/demo/*` and the Settings page exist only to trigger exception flows during demos; they are not part of the business logic.

See [`docs/CHANGES.md`](docs/CHANGES.md) for the full list of differences from the design phase and the mapping from UI classes to screens.

---

## 14. Code checks (type check and tests)

```powershell
npm --prefix server run typecheck
npm --prefix operator-portal run typecheck
npm --prefix student-app run typecheck
cd simulation-engine; .\.venv\Scripts\python -m pytest      # macOS/Linux: ./.venv/bin/python -m pytest
```

Or run all three type checks at once from the root: `npm run typecheck`.

Production build of the Operator Portal: `npm --prefix operator-portal run build` (output in `operator-portal/dist`).

---

## 15. Free online deployment (Render + Cloudflare Pages)

After this, anyone with the links can use the system from any network (including 4G), without your computer being on.

| Component | Where it runs | Link after deployment |
|---|---|---|
| NestJS server + What-if Engine (one Docker image) | Render, Free plan, Singapore region | `https://ehub-server-xxxx.onrender.com` |
| Operator Web Portal | Cloudflare Pages | `https://ehub-a01-09-admin.pages.dev` |
| Student App (web build) | Cloudflare Pages | `https://ehub-a01-09-student.pages.dev` |

Inside the image, the Engine listens only on `127.0.0.1:8000`; it cannot be reached from outside. The server calls it internally.

### 15.1. Step 1 – put the code on GitHub

This repository is already on GitHub. If you deploy from your own fork or copy, push it to a GitHub repository you own. `.gitignore` already excludes `node_modules`, `dist`, `.venv` and `.env`, so no libraries or secrets are pushed.

### 15.2. Step 2 – create the server on Render

1. Go to https://render.com, click **Get Started** and sign in with GitHub.
2. Click **New → Blueprint**, select the repository and click **Apply**. Render reads `render.yaml` and creates the `ehub-server` service (Docker, Free plan, Singapore, health check `/api/health`, time zone `Asia/Ho_Chi_Minh`).
3. Wait for the build to finish (5–10 minutes the first time) until the status is **Live**.
4. Copy the service URL (`https://ehub-server-xxxx.onrender.com`) and open `<URL>/api/health`. Seeing `{"status":"ok",...}` means it works.

If the Blueprint does not work, create the service manually: **New → Web Service** → select the repository → Language **Docker**, Region **Singapore**, Instance Type **Free** → **Advanced**: Health Check Path `/api/health`, add the environment variable `TZ` = `Asia/Ho_Chi_Minh`.

Render may ask for a card to verify the account. It only places a temporary USD 1 hold and refunds it; the Free plan stays free.

### 15.3. Step 3 – keep the server awake

Render's Free plan stops a service after 15 minutes without traffic. When it stops, the in-memory data is lost and the next request has to wait about one minute. To avoid this:

1. Create a free account at https://cron-job.org.
2. **Create cronjob** → URL `https://ehub-server-xxxx.onrender.com/api/health` → schedule **Every 10 minutes** → **Create**.

Render gives 750 free hours per month, enough for one service running 24/7, so keep only **one** Free service in that Render account.

### 15.4. Step 4 – publish the front-ends to Cloudflare Pages

1. Create a free account at https://dash.cloudflare.com/sign-up.
2. Log in to Cloudflare from your computer (a browser window opens to confirm; only needed once):
   ```bash
   npx wrangler login
   ```
3. Build and deploy both sites, replacing the URL with your Render URL:
   ```powershell
   .\deploy-web.ps1 -ApiUrl https://ehub-server-xxxx.onrender.com      # Windows
   ```
   ```bash
   ./deploy-web.sh https://ehub-server-xxxx.onrender.com                # macOS / Linux
   ```
   The script checks the server, builds the Operator Portal and the Student App with the correct server address, deploys them to Cloudflare Pages and prints the two `.pages.dev` links.

The project names `ehub-a01-09-admin` and `ehub-a01-09-student` are global across Cloudflare. If they are already taken, choose other names:

```powershell
.\deploy-web.ps1 -ApiUrl https://ehub-server-xxxx.onrender.com -AdminProject my-admin -StudentProject my-student
```

### 15.5. Updating after code changes

| What changed | What to do |
|---|---|
| `server/` or `simulation-engine/` | `git add .` → `git commit -m "..."` → `git push`. Render rebuilds automatically (about 5 minutes) |
| `operator-portal/`, `student-app/` or `ui-common/` | Run `deploy-web.ps1` / `deploy-web.sh` again |

Every rebuild or restart on Render resets the data to the sample data.

### 15.6. Notes for shared use

- **Everyone shares one server and one data set.** If one person books vehicle EV-012, others see it as booked. **Reload sample data** resets the data for everyone. When testing from a test plan, give each person a different group of use cases.
- **The links are public.** Anyone with the link and the demo accounts can log in. Do not enter real data or personal information.
- **Location works better on phones than the LAN version.** `.pages.dev` uses HTTPS, so browsers allow location permission (it is usually blocked over plain `http://192.168...`).
- **Expo Go still needs your computer**, because it loads code from Metro on your machine. For remote users, share the web link of the Student App instead.

### 15.7. Common deployment problems

| Problem | Solution |
|---|---|
| Render build fails at `npm ci` | Make sure `server/package-lock.json` is committed and pushed |
| The site loads but login shows a network error | The server is asleep or the URL is wrong. Open `<server>/api/health`, wait until it shows `ok`, then try again. Check the URL passed to `deploy-web` |
| The Operator Portal does not update in real time | Run `deploy-web` again with a Render URL that starts with `https://` |
| `wrangler` says you are not logged in | Run `npx wrangler login` |
| What-if simulation cannot connect to the Engine | Check the **Logs** tab on Render. If the Engine was still starting, wait a few seconds and run the simulation again |

---

## 16. Notes

- The user interface and some server messages are in **Vietnamese** by default; switch the apps to English with the **VI/EN** toggle. Source-code comments are mostly in Vietnamese.
- This is a university course project (MVP). It runs entirely on simulated data and is not intended for production use.

**Course:** Software Engineering (Công nghệ Phần mềm), semester HK261 · **University:** Ho Chi Minh City University of Technology (HCMUT), VNU-HCM · **Team:** Class A01, Group 09
