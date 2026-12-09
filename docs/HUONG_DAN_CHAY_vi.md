# Smart E-Mobility Hub – Submission 4 (Hiện thực)

Hệ thống quản lý mạng lưới xe điện dùng chung, chỗ đỗ và cổng sạc trong Khu đô thị ĐHQG-HCM.
Mã nguồn hiện thực đủ **21 use case** (UC01–UC21) cùng các luồng thay thế (Alt) và ngoại lệ (Exception), bám theo kiến trúc **Layered + MVC** và package diagram của Submission 3.

| Thành phần | Công nghệ | Cổng | Thư mục |
|---|---|---|---|
| e-SmartHub Server | Node.js · NestJS 11 · TypeScript · Socket.IO | 3000 | `server/` |
| What-if Simulation Engine | Python · FastAPI | 8000 | `simulation-engine/` |
| Operator Web Portal | React 19 · Vite · TypeScript | 5173 | `operator-portal/` |
| Student Mobile App | Expo SDK 58 (React Native) · Expo Router | 8081 | `student-app/` |
| Thư viện dùng chung | TypeScript (types, api-client, i18n, theme, BaseUI, LoginUI) | – | `ui-common/` |

Hệ thống chạy trên máy cá nhân (localhost), không cần cài cơ sở dữ liệu. Dữ liệu mẫu (12 Hub, 424 xe, 72 cổng sạc, 560 chỗ đỗ) được nạp vào bộ nhớ mỗi lần khởi động server. Thiết bị IoT được mô phỏng bằng `SimulatedIoTGateway`.

**Tóm tắt nhanh** (khi đã cài đủ Node.js và Python):

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1      # chỉ chạy lần đầu
powershell -ExecutionPolicy Bypass -File .\start-all.ps1  # mỗi lần chạy
```

Sau đó mở **http://localhost:5173** (quản trị) và **http://localhost:8081** (sinh viên).

---

## Mục lục

1. [Cài phần mềm cần thiết](#1-cài-phần-mềm-cần-thiết)
2. [Mở PowerShell trong thư mục dự án](#2-mở-powershell-trong-thư-mục-dự-án)
3. [Cài thư viện (lần đầu)](#3-cài-thư-viện-lần-đầu)
4. [Khởi động hệ thống](#4-khởi-động-hệ-thống)
5. [Mở trang quản trị](#5-mở-trang-quản-trị)
6. [Mở app sinh viên](#6-mở-app-sinh-viên)
7. [Tài khoản demo](#7-tài-khoản-demo)
8. [Kiểm tra nhanh sau khi chạy](#8-kiểm-tra-nhanh-sau-khi-chạy)
9. [Tắt, chạy lại và đưa dữ liệu về ban đầu](#9-tắt-chạy-lại-và-đưa-dữ-liệu-về-ban-đầu)
10. [Xử lý lỗi thường gặp](#10-xử-lý-lỗi-thường-gặp)
11. [Kịch bản demo theo use case](#11-kịch-bản-demo-theo-use-case)
12. [Cấu trúc thư mục](#12-cấu-trúc-thư-mục)
13. [Kiểm tra mã nguồn](#13-kiểm-tra-mã-nguồn)
14. [Đưa lên web miễn phí (Render + Cloudflare Pages)](#14-đưa-lên-web-miễn-phí-render--cloudflare-pages)

---

## 1. Cài phần mềm cần thiết

Chỉ cần làm một lần trên mỗi máy.

### 1.1. Node.js

1. Vào https://nodejs.org, tải bản **LTS** và cài với các tùy chọn mặc định.
2. Mở một cửa sổ PowerShell **mới**, gõ `node -v`. Kết quả phải là `v20...` trở lên.

### 1.2. Python

1. Vào https://www.python.org/downloads, trong bảng "Looking for a specific release?" bấm **Download** ở dòng **Python 3.14.x** mới nhất.
   - Không chọn 3.15 hoặc 3.16 vì còn quá mới, một số thư viện (như `pydantic-core`) có thể chưa có bản cài sẵn.
   - Các bản 3.11 đến 3.13 cũng chạy được nếu máy đã có sẵn.
2. Ở trang phiên bản, kéo xuống mục **Files**, bấm **Windows installer (64-bit)** (dòng ghi *Recommended*). Không dùng nút "Download Python install manager".
3. Chạy file cài, **tích ô "Add python.exe to PATH"** ở màn hình đầu tiên, rồi bấm **Install Now**.
4. Mở PowerShell **mới**, gõ `python --version`. Kết quả phải là `Python 3.14...`.

Nếu lệnh `python` mở ra Microsoft Store: vào **Settings → Apps → Advanced app settings → App execution aliases**, tắt hai mục `python.exe` và `python3.exe`, rồi mở lại PowerShell.

### 1.3. Điện thoại (không bắt buộc)

- Muốn mở app sinh viên trên điện thoại bằng trình duyệt: không cần cài gì thêm.
- Muốn mở bằng app **Expo Go**: cài Expo Go từ App Store hoặc CH Play, và tạo một tài khoản miễn phí tại https://expo.dev/signup (xem mục 6.3).

---

## 2. Mở PowerShell trong thư mục dự án

1. Mở File Explorer, vào thư mục `e-smarthub` (ví dụ `C:\Users\<tên-bạn>\Documents\e-smarthub`).
2. Bấm vào thanh địa chỉ, gõ `powershell` rồi nhấn Enter. Cửa sổ PowerShell sẽ mở đúng tại thư mục này.

---

## 3. Cài thư viện (lần đầu)

Trong cửa sổ PowerShell vừa mở, chạy:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

Script sẽ kiểm tra phiên bản Node.js và Python, rồi cài lần lượt 4 phần (mất khoảng 5–10 phút tùy mạng). Thấy dòng chữ xanh **"Xong. Chạy .\start-all.ps1…"** là thành công. Các dòng `npm warn` trong lúc cài là bình thường.

<details>
<summary>Cài thủ công từng phần (nếu script báo lỗi)</summary>

```powershell
cd server;            npm install; cd ..
cd operator-portal;   npm install; cd ..
cd student-app;       npm install; cd ..
cd simulation-engine
python -m venv .venv          # nếu không được thì dùng: py -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt -r requirements-dev.txt
cd ..
```

</details>

macOS / Linux: chạy `./setup.sh`.

---

## 4. Khởi động hệ thống

### Cách 1. Một lệnh (khuyên dùng)

```powershell
powershell -ExecutionPolicy Bypass -File .\start-all.ps1
```

Lệnh này mở **4 cửa sổ PowerShell**. Hãy để cả 4 cửa sổ chạy, không đóng:

| Cửa sổ | Dấu hiệu đã chạy được |
|---|---|
| What-if Engine | `Uvicorn running on http://127.0.0.1:8000` |
| Server | có dòng `e-SmartHub Server chạy tại http://localhost:3000/api` |
| Web quản trị | `Local: http://localhost:5173/` |
| App sinh viên (Expo) | hiện mã QR và dòng `Metro waiting on…` |

Nếu Windows hỏi có cho phép **Node.js** hoặc **Python** truy cập mạng không, bấm **Allow** (cần khi dùng điện thoại).

### Cách 2. Chạy tay từng cửa sổ

Mở 4 cửa sổ PowerShell trong thư mục `e-smarthub` và chạy theo đúng thứ tự:

```powershell
# Cửa sổ 1 – What-if Engine
cd simulation-engine
.\.venv\Scripts\uvicorn app.main:app --port 8000

# Cửa sổ 2 – Server
cd server
npm run start:dev

# Cửa sổ 3 – Web quản trị
cd operator-portal
npm run dev

# Cửa sổ 4 – App sinh viên
cd student-app
npx expo start
```

macOS / Linux: chạy `./start-all.sh`.

---

## 5. Mở trang quản trị

1. Mở trình duyệt, vào **http://localhost:5173**.
2. Đăng nhập `admin` / `admin123`.

---

## 6. Mở app sinh viên

Có ba cách. Cách 6.1 nhanh nhất để thử, cách 6.2 và 6.3 dùng khi muốn demo trên điện thoại thật.

### 6.1. Trên trình duyệt của máy tính

1. Bấm vào cửa sổ Expo, nhấn phím **`w`**. Lần đầu mất khoảng 30 giây để tạo bản web.
2. Trình duyệt mở **http://localhost:8081**.
3. Nhấn **F12**, bấm biểu tượng điện thoại (*Toggle device toolbar*) để xem giống màn hình di động.

### 6.2. Trên trình duyệt của điện thoại (không cần đăng nhập Expo)

1. **Điện thoại và máy tính phải cùng một mạng.** Máy tính cắm dây LAN vào modem và điện thoại bắt Wi-Fi của chính modem đó là được.
2. Lấy IP của máy tính: xem dòng `Metro: exp://192.168.x.x:8081` trong cửa sổ Expo, hoặc gõ `ipconfig` và xem dòng **IPv4 Address**.
3. Kiểm tra cùng mạng: trên iPhone vào **Cài đặt → Wi-Fi → (i)**, xem **Địa chỉ IP**. Ba số đầu phải giống máy tính (ví dụ cùng `192.168.1.`).
4. Mở Safari hoặc Chrome trên điện thoại, vào `http://<IP-máy-tính>:8081`, ví dụ `http://192.168.1.70:8081`.

App tự gọi server ở `http://<IP-máy-tính>:3000`. Nếu không vào được, xem lỗi số 5 và số 6 ở mục 10.

### 6.3. Bằng app Expo Go

Từ năm 2026, Expo Go trên iPhone yêu cầu **máy tính và điện thoại đăng nhập cùng một tài khoản Expo**. Nếu chưa đăng nhập, Expo sẽ báo *"You need to be signed in to Expo Go and Expo CLI to open your project"*.

1. Tạo tài khoản miễn phí tại https://expo.dev/signup.
2. Trong cửa sổ Expo, nhấn `Ctrl + C` để dừng, rồi chạy:
   ```powershell
   npx expo login        # đăng ký bằng GitHub thì dùng: npx expo login -b
   npx expo start
   ```
3. Trên điện thoại, mở Expo Go, bấm biểu tượng avatar ở góc trên bên phải, đăng nhập **cùng tài khoản**.
4. Quét mã QR trong cửa sổ Expo (iPhone dùng app Camera, Android dùng Expo Go).
5. Lần đầu mở, iPhone hỏi quyền **Mạng cục bộ (Local Network)**: bấm **Cho phép**.

Nếu Expo Go báo *"Project is incompatible with this version of Expo Go"*: dự án dùng **SDK 58**. Trên iPhone vào https://sign.expo.dev, chọn SDK 58 để cài đúng bản Expo Go. Trên Android vào https://expo.dev/go.

Nếu app trên điện thoại không gọi được server, tạo file `student-app\.env` với nội dung sau rồi chạy lại `npx expo start`:

```
EXPO_PUBLIC_API_URL=http://<IP-máy-tính>:3000/api
```

---

## 7. Tài khoản demo

| Vai trò | Tài khoản | Mật khẩu | Ghi chú |
|---|---|---|---|
| Đơn vị vận hành | `admin`, `operator2` | `admin123` | Chỉ đăng nhập được trang quản trị |
| Sinh viên | `minh.nguyen` | `123456` | Có xe cá nhân, dùng cho UC05, UC06 |
| Sinh viên | `an.le`, `bao.tran`, `chi.pham` | `123456` | |
| Sinh viên | `sv001` … `sv060` | `123456` | |
| Kiểm thử | `tester01` … `tester10` | `123456` | Mỗi tài khoản có 1 xe cá nhân (`DK-T01` … `DK-T10`). Số lẻ là xe máy điện, số chẵn là xe đạp điện |

Tài khoản sinh viên không vào được trang quản trị và ngược lại (UC09 Exception).

Mỗi người kiểm thử nên dùng một tài khoản riêng. Hai thiết bị cùng đăng nhập một tài khoản sẽ thấy chung một chuyến đi, máy nào trả xe trước thì máy còn lại nhận thông báo “Chuyến đi đã kết thúc”.

Mọi giờ trong hai ứng dụng hiển thị theo giờ Việt Nam (UTC+7), kể cả khi điện thoại đặt múi giờ khác.

---

## 8. Kiểm tra nhanh sau khi chạy

1. App sinh viên: Trang chủ → **Đặt xe** → chọn Hub, chọn xe → **Xác nhận đặt xe**.
2. Bấm nút **QR** → chọn xe vừa đặt (hoặc nhập mã xe) → **Xác nhận nhận xe**.
3. Trang quản trị → **Tổng quan**: số xe đang dùng tăng lên trong vòng 2 giây.
4. App sinh viên → **Trả xe** → **Xác nhận trả xe**: chuyến đi kết thúc và có bảng tổng kết.

Bốn bước trên chạy được là cả 4 thành phần đã thông nhau.

---

## 9. Tắt, chạy lại và đưa dữ liệu về ban đầu

- **Tắt:** đóng 4 cửa sổ PowerShell, hoặc nhấn `Ctrl + C` trong từng cửa sổ.
- **Lần sau:** chỉ cần làm lại mục 2 và mục 4. Mục 1 và mục 3 không phải làm lại.
- **Về dữ liệu ban đầu:** trang quản trị → **Cài đặt** → **Nạp lại dữ liệu mẫu**, hoặc khởi động lại cửa sổ Server.

---

## 10. Xử lý lỗi thường gặp

| # | Hiện tượng | Cách xử lý |
|---|---|---|
| 1 | `setup.ps1` báo không tìm thấy Python | Cài Python theo mục 1.2, nhớ tích **Add python.exe to PATH**, mở PowerShell mới rồi chạy lại |
| 2 | `running scripts is disabled on this system` | Chạy script bằng đúng lệnh có `-ExecutionPolicy Bypass` như hướng dẫn |
| 3 | Trang báo "Không kết nối được máy chủ" | Cửa sổ Server chưa chạy xong hoặc có dòng chữ đỏ. Chờ vài giây hoặc chạy lại `npm run start:dev` trong `server` |
| 4 | Trang What-if báo không kết nối được Engine | Cửa sổ What-if Engine đã tắt. Chạy lại lệnh ở Cửa sổ 1 (mục 4, cách 2) |
| 5 | Điện thoại mở `http://<IP>:8081` quay mãi | Kiểm tra cùng mạng (mục 6.2 bước 3). Không dùng mạng Wi-Fi **Khách (Guest)**. Vào **Settings → Network & Internet → Ethernet/Wi-Fi** chọn **Private network** |
| 6 | Điện thoại vào được app nhưng báo lỗi kết nối | Windows Firewall chặn cổng 3000. Vào **Windows Defender Firewall → Allow an app through firewall**, tích **Private** và **Public** cho **Node.js** |
| 7 | `port ... already in use` | Còn tiến trình cũ đang chạy. Đóng hết cửa sổ PowerShell cũ (hoặc khởi động lại máy) rồi chạy lại |
| 8 | Expo hỏi `Use port 8082 instead?` | Gõ `Y` rồi Enter |
| 9 | Expo Go báo cần đăng nhập | Làm theo mục 6.3, hoặc dùng cách 6.2 |
| 10 | Expo Go báo không tương thích phiên bản | Cài Expo Go đúng SDK 58 theo mục 6.3 |
| 11 | Chữ tiếng Việt trong cửa sổ PowerShell bị lỗi font | Chỉ ảnh hưởng hiển thị, không ảnh hưởng chương trình |

---

## 11. Kịch bản demo theo use case

Trang **Cài đặt** của cổng quản trị có bảng điều khiển bộ giả lập IoT (ngắt dữ liệu, tiêm lỗi thiết bị, lấp đầy Hub, lỗi lưu lịch, nạp lại dữ liệu mẫu). Màn **Chuyến đi** của app sinh viên có các nút đặt vị trí xe và gây lỗi khóa.

| UC | Cách trình diễn |
|---|---|
| UC01–UC02 | App SV → Tìm xe / Tìm Hub. Lần đầu hiện hộp thoại xin quyền vị trí. Chọn “Chọn thủ công” để lấy địa điểm trong khu đô thị. Khi không Hub nào trong bán kính còn tài nguyên phù hợp, danh sách hiện Hub xa hơn được gợi ý (AUTO-04). Mở chi tiết một Hub đã hết tài nguyên để thấy Hub thay thế. |
| UC03–UC04 | Trang chủ → Đặt xe → chọn Hub → chọn xe → xác nhận. Đồng hồ giữ xe 15 phút. Đặt lần hai sẽ báo “đã có đơn còn hiệu lực”. |
| UC05 | Trang chủ → Đặt chỗ đỗ. Muốn thấy “Hub đã đầy”: vào Cài đặt (web) → Lấp đầy Hub đó trước khi xác nhận. |
| UC06 | Trang chủ → Đặt trước cổng sạc (tài khoản có xe cá nhân, ví dụ `minh.nguyen` hoặc `tester01`). Đơn ở trạng thái Chờ phê duyệt cho tới khi duyệt lịch ở UC16. |
| UC07 | Nút QR → ở mục “Bạn đang đứng tại Hub nào?” chọn Hub → chọn mã QR quanh bạn hoặc nhập mã xe. Xe đang dùng / cần sạc / pin dưới 20% / ở Hub khác đều bị từ chối kèm xe thay thế. Đã đặt xe A mà quét xe B sẽ hiện hộp chọn (Alt 2). Lỗi mở khóa: Cài đặt → “Lỗi N lệnh kế tiếp” cho `LK-<mã xe>` với N = 2. |
| UC08 | Chuyến đi → chọn “Khóa lỗi lần kế tiếp” rồi Trả xe (Alt 2). “Khóa lỗi 2 lần” để thấy Exception 5. “Ngoài phạm vi Hub” (Exception 2), “Xe mất tín hiệu IoT” (Exception 1). Hub đầy (Exception 3): Cài đặt (web) → Lấp đầy Hub, rồi ở Chuyến đi chọn “Đỗ tại Hub…” đó. Mục “Hiệu ứng đang bật” cho biết lỗi nào đang có, nút “Về bình thường” xóa hết. |
| UC09–UC10 | Đăng nhập ở cả hai cổng. Nút Sáng/Tối và VI/EN trên mọi màn hình, lưu theo tài khoản. |
| UC11–UC13 | Tổng quan cập nhật mỗi 2 giây qua WebSocket. Dữ liệu mẫu có KTX khu A thiếu xe và KTX khu B gần đầy. Cài đặt → “Ngắt dữ liệu IoT” để thấy banner mất kết nối. |
| UC14 | Xử lý sự cố → chọn sự cố → phân loại → xác nhận. Tiêm lỗi `GW-H03` để có sự cố mất kết nối IoT rồi thử “Kiểm tra lại kết nối”. Ghi sự cố thủ công `CS-01` để lịch sạc bị đánh dấu cần điều chỉnh. |
| UC15 | Điều phối → Tạo từ đề xuất → rà soát → xác nhận → trang theo dõi → “Bộ giả lập: xe đã tới Hub đích” → “Kỹ thuật viên báo hoàn tất”. Đánh dấu xe hỏng trước khi báo để thấy hoàn thành một phần. |
| UC16 | Lịch sạc thông minh → (lọc theo Hub nếu cần) → Điều chỉnh (đặt trùng cổng / giờ ngoài ca để thấy lỗi) → Phê duyệt. Cài đặt → “Mô phỏng lỗi lưu lịch” cho Exception 3. |
| UC17–UC21 | Mô phỏng What-if → chọn kịch bản, Hub, khung giờ, mức tăng → Chạy mô phỏng → chọn phương án → Áp dụng. Nhập mức tăng trên 500% để thấy lỗi tham số. Tắt Python Engine để thấy lỗi “không kết nối được Engine”. |

Muốn quay về dữ liệu ban đầu: Cài đặt → **Nạp lại dữ liệu mẫu**, hoặc khởi động lại server.

## 12. Cấu trúc thư mục

```
e-smarthub/
├─ server/                         e-SmartHub Server (Layered + MVC)
│  ├─ scripts/generate-seed.js     sinh dữ liệu mẫu cố định
│  └─ src/
│     ├─ bootstrap/                main-api.ts, app.module.ts, di-config.ts
│     ├─ api/                      routes (REST), dto (request + view), security (guard, token), websocket
│     ├─ controller/               10 controller nghiệp vụ theo use case (Auth, HubSearch, Reservation, Pickup, Return, Monitoring, Incident, Dispatch, ChargingSchedule, Simulation)
│     ├─ service/                  service, interface (IIoTGateway, IChargingScheduler, IHubRecommender…), port, strategy, dto
│     ├─ domain/                   entities (27 lớp), enums, valueobjects
│     ├─ infrastructure/           persistence (in-memory + seed), iot (Simulated/Real gateway), cache (resource lock), scheduling (AUTO jobs), simulation-client
│     └─ common/                   config, exception, util
├─ simulation-engine/              What-if Simulation Engine (FastAPI)
│  ├─ app/models.py · app/main.py
│  ├─ app/engine/                  impact.py, recommendations.py, geo.py
│  └─ tests/
├─ ui-common/src/                  types, api (HttpClient), i18n (vi, en), theme (tokens sáng/tối), map, ui (BaseUI, LoginUI)
├─ operator-portal/src/            core, api, realtime, state, components (layout, ui, charts, map), pages (login, overview, hubs, incidents, dispatch, charging, simulation, settings), styles
├─ student-app/src/                app (Expo Router), screens (auth, home, search, reservation, pickup, trip, account), components, api, realtime, location, state
├─ docs/CHANGES.md                 các điểm khác so với Submission 3
├─ Dockerfile · render.yaml        image chạy chung server và What-if Engine, cấu hình Render
├─ deploy/start.sh                 script khởi động bên trong image
├─ deploy-web.ps1 · deploy-web.sh  build và đưa 2 trang web lên Cloudflare Pages
├─ setup.ps1 · start-all.ps1       cài đặt và chạy trên Windows
└─ setup.sh · start-all.sh         cài đặt và chạy trên macOS / Linux
```

## 13. Kiểm tra mã nguồn

```powershell
npm --prefix server run typecheck
npm --prefix operator-portal run typecheck
npm --prefix student-app run typecheck
cd simulation-engine; .\.venv\Scripts\python -m pytest
```

## 14. Đưa lên web miễn phí (Render + Cloudflare Pages)

Sau khi làm xong phần này, ai có link cũng dùng được hệ thống, dù ở mạng khác hay dùng 4G, không cần bật máy của bạn.

| Thành phần | Nơi chạy | Link sau khi deploy |
|---|---|---|
| Server NestJS + What-if Engine (gộp 1 Docker image) | Render, gói Free, vùng Singapore | `https://ehub-server-xxxx.onrender.com` |
| Web quản trị | Cloudflare Pages | `https://ehub-a01-09-admin.pages.dev` |
| App sinh viên (bản web) | Cloudflare Pages | `https://ehub-a01-09-student.pages.dev` |

Engine chỉ chạy bên trong image ở `127.0.0.1:8000`, bên ngoài không gọi thẳng được. Server gọi Engine nội bộ.

### 14.1. Bước 1: đưa code lên GitHub

1. Tạo tài khoản ở https://github.com nếu chưa có. Bấm **New repository**, đặt tên `e-smarthub`, chọn **Private**, không tick thêm gì, bấm **Create repository**.
2. Cài Git nếu máy chưa có: `winget install Git.Git`, rồi mở lại PowerShell.
3. Trong thư mục dự án chạy (thay `<tên-github>` bằng tên tài khoản của bạn):

```powershell
git init
git add .
git commit -m "Smart E-Mobility Hub - Submission 4"
git branch -M main
git remote add origin https://github.com/<tên-github>/e-smarthub.git
git push -u origin main
```

File `.gitignore` đã loại `node_modules`, `dist`, `.venv` và `.env`, nên không có thư viện hay biến bí mật nào bị đưa lên.

### 14.2. Bước 2: tạo server trên Render

1. Vào https://render.com, bấm **Get Started**, đăng nhập bằng GitHub.
2. Bấm **New** → **Blueprint**, chọn repo `e-smarthub`, bấm **Apply**. Render đọc file `render.yaml` và tự tạo service `ehub-server` (Docker, gói Free, vùng Singapore, health check `/api/health`, múi giờ `Asia/Ho_Chi_Minh`).
3. Chờ build xong (lần đầu khoảng 5 đến 10 phút). Trạng thái chuyển **Live**.
4. Chép link service ở đầu trang, dạng `https://ehub-server-xxxx.onrender.com`. Mở `https://ehub-server-xxxx.onrender.com/api/health`, thấy `{"status":"ok",...}` là xong.

Nếu không dùng Blueprint được, tạo tay: **New** → **Web Service** → chọn repo → Language **Docker**, Region **Singapore**, Instance Type **Free** → mục **Advanced**: Health Check Path `/api/health`, thêm biến `TZ` = `Asia/Ho_Chi_Minh`.

Đôi khi Render yêu cầu nhập thẻ để xác minh tài khoản. Render chỉ tạm giữ 1 USD rồi hoàn lại ngay, gói Free vẫn miễn phí.

### 14.3. Bước 3: giữ server không ngủ

Gói Free của Render tự tắt service sau 15 phút không có truy cập. Khi tắt, dữ liệu trong bộ nhớ mất, lần truy cập sau phải chờ khoảng 1 phút. Để tránh điều này:

1. Vào https://cron-job.org, tạo tài khoản miễn phí.
2. **Create cronjob** → URL `https://ehub-server-xxxx.onrender.com/api/health` → Execution schedule **Every 10 minutes** → **Create**.

Render cho 750 giờ miễn phí mỗi tháng, đủ chạy 1 service suốt 24/7. Vì vậy chỉ nên có **một** service Free trong tài khoản Render này.

### 14.4. Bước 4: đưa giao diện lên Cloudflare Pages

1. Tạo tài khoản miễn phí ở https://dash.cloudflare.com/sign-up.
2. Đăng nhập Cloudflare cho máy (mở trình duyệt để xác nhận, chỉ làm một lần):

```powershell
npx wrangler login
```

3. Build và deploy cả 2 trang, thay link bằng link Render của bạn:

```powershell
.\deploy-web.ps1 -ApiUrl https://ehub-server-xxxx.onrender.com
```

Script tự kiểm tra server, build Web quản trị và App sinh viên với đúng địa chỉ server, rồi đưa lên Cloudflare Pages. Cuối cùng script in ra 2 link `.pages.dev`.

Tên `ehub-a01-09-admin` và `ehub-a01-09-student` dùng chung cho mọi tài khoản Cloudflare. Nếu tên đã bị người khác dùng, chọn tên khác:

```powershell
.\deploy-web.ps1 -ApiUrl https://ehub-server-xxxx.onrender.com -AdminProject ten-khac-admin -StudentProject ten-khac-student
```

### 14.5. Cập nhật khi sửa code

| Sửa phần nào | Làm gì |
|---|---|
| `server/` hoặc `simulation-engine/` | `git add .` → `git commit -m "..."` → `git push`. Render tự build lại (khoảng 5 phút) |
| `operator-portal/`, `student-app/` hoặc `ui-common/` | Chạy lại `.\deploy-web.ps1 -ApiUrl ...` |

Mỗi lần Render build lại hoặc khởi động lại, dữ liệu quay về dữ liệu mẫu.

### 14.6. Lưu ý khi nhiều người dùng chung

- **Mọi người dùng chung một server và một bộ dữ liệu.** Một người đặt xe EV-012 thì người khác thấy xe đó đã được đặt. Nút **Nạp lại dữ liệu mẫu** cũng đưa dữ liệu của tất cả mọi người về ban đầu. Khi test theo file kịch bản, nên phân công mỗi người một nhóm use case.
- **Link công khai.** Ai có link và biết tài khoản demo đều vào được. Không nhập dữ liệu thật hay thông tin cá nhân vào hệ thống.
- **Vị trí trên điện thoại chạy tốt hơn bản LAN.** Trang `.pages.dev` dùng HTTPS, nên trình duyệt cho phép xin quyền vị trí (bản chạy qua `http://192.168...` thường bị chặn).
- **App Expo Go vẫn cần máy bạn.** Expo Go tải code từ Metro trên máy bạn. Để người khác dùng từ xa, hãy gửi link App sinh viên bản web.

### 14.7. Lỗi thường gặp khi deploy

| Hiện tượng | Cách xử lý |
|---|---|
| Render báo build lỗi ở bước `npm ci` | Kiểm tra đã push file `server/package-lock.json` lên GitHub chưa |
| Trang web mở được nhưng đăng nhập báo lỗi mạng | Server đang ngủ hoặc sai link. Mở `/api/health` của server, chờ tới khi thấy `ok` rồi thử lại. Kiểm tra lại link đã truyền cho `deploy-web.ps1` |
| Web quản trị không cập nhật số liệu theo thời gian thực | Chạy lại `deploy-web.ps1` với link Render bắt đầu bằng `https://` |
| `wrangler` báo chưa đăng nhập | Chạy `npx wrangler login` |
| Mô phỏng What-if báo không kết nối được Engine | Xem tab **Logs** trên Render. Nếu Engine chưa kịp khởi động, chờ vài giây rồi chạy lại mô phỏng |
