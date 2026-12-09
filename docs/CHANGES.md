# Các điểm khác so với Submission 3

Mã nguồn giữ nguyên kiến trúc Layered + MVC, package diagram, tên lớp trong Phụ lục A và các quyết định kiến trúc AD-1 … AD-10. Một số điểm được đơn giản hóa để chạy được trên một máy (localhost) mà vẫn trình diễn đủ 21 use case. Bảng dưới liệt kê từng điểm và lý do.

| # | Thiết kế ở Sub 3 | Hiện thực ở Sub 4 | Lý do |
|---|---|---|---|
| 1 | Lưu trữ bằng cơ sở dữ liệu quan hệ và bộ đệm | Repository trong bộ nhớ (`InMemoryRepository`) nạp từ `seed-data.json` khi khởi động | Chạy localhost không cần cài CSDL. Tầng service chỉ phụ thuộc interface repository (port) nên thay bằng CSDL thật không phải sửa service. |
| 2 | Kết nối thiết bị IoT qua broker | `SimulatedIoTGateway` là lớp hiện thực thứ hai của `IIoTGateway` (AD-5). `RealIoTGatewayAdapter` được giữ làm khung, chọn bằng biến `IOT_MODE` | Không có thiết bị thật. Bộ giả lập mô phỏng pin, vị trí, khóa, nhịp tín hiệu Hub và cho phép tiêm lỗi để trình diễn các luồng ngoại lệ. |
| 3 | Các job tự động chạy ở tiến trình riêng | AUTO-01 (2 giây), AUTO-05 (30 giây), AUTO-02 (15 phút) và việc bắt đầu các lượt sạc đến giờ chạy ngay trong tiến trình API bằng bộ hẹn giờ của `AutomationJobs` (bật/tắt bằng `RUN_JOBS_IN_API`) | Giảm số tiến trình cần chạy khi demo. |
| 4 | Xác thực bằng token | Token ngẫu nhiên lưu trong bộ nhớ (`TokenStore`), hết hạn sau 12 giờ, mật khẩu băm bằng scrypt | Đủ cho UC09 trên localhost, không cần máy chủ định danh. |
| 5 | Thông báo đẩy tới sinh viên và kỹ thuật viên | Đẩy qua WebSocket (Socket.IO) và ghi nhật ký thông báo đã gửi (xem nút chuông ở cổng quản trị) | Không có dịch vụ push thật. `IPushChannel` vẫn tách riêng để thay thế. |
| 6 | Bản đồ | Bản đồ 2D sơ đồ hóa khu đô thị ĐHQG vẽ bằng SVG, dùng chung phép chiếu tọa độ cho web và mobile | Không cần khóa API bản đồ. Vị trí Hub vẫn theo tọa độ thật trong dữ liệu mẫu. |
| 7 | Quét QR bằng camera | Màn hình quét dùng ảnh camera mô phỏng, danh sách mã QR quanh bạn và nhập mã thủ công | Trình diễn được trên web và máy ảo không có camera. Luồng kiểm tra ở server giống hệt khi quét thật. |
| 8 | Vị trí GPS của sinh viên | `LocationService` dùng GPS nếu được cấp quyền và đang ở trong khu đô thị, ngoài ra dùng địa điểm chọn tay | Khi demo ở ngoài khu ĐHQG, GPS thật không trùng Hub nào. |
| 9 | Không có | Thêm nhóm API `/api/demo/*` và trang Cài đặt / công cụ demo | Phục vụ trình diễn ngoại lệ (mất kết nối IoT, khóa lỗi, Hub đầy, lỗi lưu lịch, xe tới Hub đích). Không thuộc nghiệp vụ. |
| 10 | Điều hướng app sinh viên | Expo Router: các tệp trong `src/app` chỉ khai báo đường dẫn, màn hình thật nằm ở `src/screens` đúng package diagram | Theo cách tổ chức khuyến nghị của Expo. |
| 11 | UC16 khi mở màn hình | Nếu ca kế tiếp đã có lịch được duyệt thì không tự sinh đề xuất mới. Xe đã có lượt sạc trong lịch hiện hành không bị đề xuất lặp lại | Tránh lịch trùng lặp ngay sau khi phê duyệt, khớp Alt 1 “không có lịch mới cần xử lý”. |
| 12 | What-if Engine nhận thời gian | Server gửi thêm `utcOffsetMinutes` để Engine ghi giờ trong câu tóm tắt theo giờ địa phương | Engine và server có thể chạy với múi giờ hệ thống khác nhau. |
| 13 | Lớp giao diện ở Phụ lục A.6 (StudentHomeUI, HubSearchUI, ReservationUI, PickupUI, TripUI, MonitoringDashboardUI, IncidentUI, DispatchUI, ChargingScheduleUI, SimulationUI) với các method `displayX()`, `showX()` | Hiện thực bằng các màn hình React / React Native (xem bảng ánh xạ bên dưới). Mỗi method `displayX()` / `showX()` ứng với một trạng thái hiển thị của màn hình chứ không phải một hàm cùng tên | React vẽ giao diện theo trạng thái (khai báo), không gọi từng hàm hiển thị. Hành vi và thứ tự màn hình vẫn theo Sequence diagram |
| 14 | `HubSearchController` giữ `selectedHub`, `selectedVehicle` và có `resolveOriginLocation()`, `getLandmarks()`, `confirmSelection()`, `getSelectedHub()`, `getSelectedVehicle()`, `cancelSearch()` | Server giữ `startSearch`, `searchHubs`, `getHubDetails`, `getVehicleDetails` và thêm `listHubsAround`, `getBookableVehicles`, `suggestAlternatives`, `isHubDataStale`. Lựa chọn Hub / xe và vị trí xuất phát do app sinh viên giữ | Server REST không giữ trạng thái phiên của từng người dùng (đúng mô tả node appN ở Deployment view: “Không giữ trạng thái riêng”) |
| 15 | `LocationService` (gói service) với `isGpsPermissionGranted()`, `getCurrentCoordinates()`, `getUrbanLandmarks()`, `resolveLandmarkCoordinates()` | Hiện thực ở app sinh viên (`student-app/src/location/location-service.ts`): `requestGps()`, `choose(landmark)`, `getPlace()`, `getPermission()` | GPS chỉ đọc được trên thiết bị của sinh viên |
| 16 | `ChargingScheduleController.adjustScheduleTask(schedule, taskId, newSlot, …)` sửa từng lượt, các method nhận đối tượng `schedule` / `operator` | `adjustScheduleTasks(adjustments[])` nhận cả danh sách thay đổi. `verifyAndRequestApproval()`, `approveSchedule(operator)` làm việc trên lịch đề xuất hiện tại do server giữ | Màn hình UC16-03 cho sửa nhiều lượt rồi bấm “Kiểm tra và cập nhật” một lần (bước 5b đến 5d). Client không gửi cả đối tượng lịch qua mạng |
| 17 | Không có | Khung “Mô phỏng vị trí xe (bộ giả lập IoT)” trên màn hình Chuyến đi của app sinh viên | Công cụ demo đi kèm `SimulatedIoTGateway` để tạo các luồng ngoại lệ UC08 (khóa lỗi, ngoài phạm vi Hub, mất tín hiệu, trả ở Hub khác). Không thuộc nghiệp vụ |
| 18 | Deployment view: Nginx, appN (≥ 2), Worker Server, Simulation Server, Data Server. Bản MVP chạy localhost | Bản demo trực tuyến: một container trên Render chạy `ehub-api-server` và `whatif-simulation-engine` (Engine chỉ nghe 127.0.0.1). `operator-web` và bản web của app sinh viên đặt trên Cloudflare Pages (thay vai trò phục vụ file tĩnh và TLS của Nginx). Thêm `GET /api/health` | Triển khai miễn phí để demo từ xa. Các artifact vẫn tách như Sub 3, chỉ gộp node |
| 19 | Student Mobile App phát hành dạng `.apk` / `.ipa` | Chạy bằng Expo Go, đồng thời build thêm bản web (Expo web) | Người chấm và thành viên nhóm mở bằng trình duyệt điện thoại, không cần cài đặt |
| 20 | Operator Web Portal thiết kế cho màn hình máy tính | Thêm bố cục cho màn hình hẹp: thanh bên thành menu ngăn kéo, các khối xếp một cột | Dùng được trên máy tính bảng và điện thoại khi cần |
| 21 | `IIoTGateway` có `sendLockCommand`, `requestTelemetry`, … | Thêm `onDeviceRepaired(deviceId)`. `IncidentService.resolveIncident()` gọi hàm này khi đóng sự cố để thiết bị hoạt động lại. `RealIoTGatewayAdapter` để trống (thiết bị thật tự báo lại) | Sau khi đóng sự cố IoT, xe trả được ngay. Trước đây bộ giả lập vẫn giữ lỗi nên sinh viên không trả xe được |
| 22 | UC14: xử lý sự cố của xe thì cô lập xe (“Cần kiểm tra”) | Nếu xe đang trong chuyến đi thì chưa cô lập. Sự cố chuyển Đang xử lý, khi sinh viên trả xe về Hub thì xe chuyển “Cần kiểm tra” (`IncidentService.hasPendingInspection`, kiểm tra trong `RentalService.executeReturn`) | Không thể đổi trạng thái xe đang chạy ngoài đường sang “Cần kiểm tra”. Nhật ký và hộp xác nhận ghi đúng tình huống này |
| 23 | Bộ giả lập IoT trên màn hình Chuyến đi (dòng 17) | Trạng thái giả lập đọc từ server (`GET /api/demo/vehicle/:id`), thêm nút “Về bình thường” (`POST /api/demo/vehicle/:id/normal`) và mô tả từng nút gắn với luồng của UC08 | Trạng thái lưu trên điện thoại bị sai khi tải lại trang hoặc khi nhiều người dùng chung một xe |
| 24 | Giờ hiển thị theo máy người dùng | Mọi giờ và ngày hiển thị theo giờ Việt Nam (UTC+7) cố định trong `ui-common/src/format.ts` (`campusParts`, `toDateKey`, `combineDateTime`, `withCampusTime`) | Điện thoại đặt múi giờ khác (ví dụ giờ Nhật) làm lệch giờ chuyến đi, khung giờ sạc và lời chào |
| 25 | `getAvailableTimeSlots`: số cổng trống của khung giờ | Trừ thêm các lượt sạc xe dùng chung trong lịch đã duyệt (`ChargingService` cung cấp cho `ReservationService` qua `setScheduledOccupancyProvider`) | Trước đây chỉ trừ đăng ký của sinh viên nên số cổng trống bị đếm dư |
| 26 | UC07 bước 1–2: xác định Hub hiện tại theo vị trí | Màn hình QR có mục “Bạn đang đứng tại Hub nào?” liệt kê cả 12 Hub theo khoảng cách để chọn lại. Báo trước nếu tài khoản đang có chuyến đi (kiểm tra chính thức vẫn ở bước 4, Exception 3) | Vị trí tự động có thể sai khi demo từ xa. Bỏ thẻ “QR ở Hub khác” vì đã chọn được Hub |
| 27 | UC16 màn hình lịch đề xuất | Thêm bộ lọc theo Hub (chip hoặc bấm tên Hub trong bảng). Thẻ thống kê tính lại theo Hub. Phê duyệt vẫn áp dụng cho toàn bộ lịch | Dễ rà soát khi lịch có nhiều Hub, không đổi bước 8 của use case |
| 28 | `SimulationResult.congestionProbabilityPct` | Công thức ở `simulation-engine/app/engine/impact.py`: lấy Hub có tỷ lệ nhu cầu / nguồn xe cao nhất, p = 100 × (1 − e^(−1,4 × (tỷ lệ − 0,6))) khi tỷ lệ > 0,6, cộng 8 điểm cho mỗi Hub hết chỗ đỗ, tối đa 99. Mức: Thấp < 30, Trung bình 30–59, Cao ≥ 60. Nút ⓘ trên giao diện giải thích công thức | Sub 3 chỉ nêu tên chỉ số. Ngưỡng mức độ trên web được chỉnh cho khớp Engine |
| 29 | Không có | Tài khoản kiểm thử `tester01` … `tester10` (mật khẩu `123456`), mỗi tài khoản có 1 xe cá nhân `DK-T01` … `DK-T10` | Mỗi người kiểm thử dùng tài khoản riêng. Dùng chung một tài khoản làm hai phiên giẫm lên nhau (một máy trả xe thì máy kia báo “Chuyến đi đã kết thúc”) |
| 30 | UC05: giờ đến phải sau thời điểm hiện tại | Thêm giới hạn đặt chỗ trước tối đa 24 giờ (`ReservationController.validateParkingRequest`). App chỉ cho chọn Hôm nay và Ngày mai, giờ của ngày mai không vượt mốc 24 giờ | Không giữ chỗ đỗ quá lâu khi chưa biết sinh viên có tới hay không. Server vẫn kiểm tra lại nên gọi API trực tiếp cũng bị chặn |
| 31 | `IPushChannel` chỉ đẩy khuyến nghị Hub (UC21), cảnh báo và hết hạn giữ xe | Thêm `SelfChangeInterceptor`: sau mỗi thao tác ghi thành công của sinh viên, server gửi sự kiện `self:changed` vào phòng `user:<id>`. App SV dùng `useSelfRefresh` ở Trang chủ, Tài khoản, Chuyến đi để tải lại khi nhận sự kiện hoặc khi quay lại tab. Thẻ đơn giữ xe tự ẩn khi hết giờ | Một tài khoản mở trên nhiều tab hoặc thiết bị không còn thấy đơn đã hủy hay chuyến đã trả ở phiên khác. Dữ liệu ở server vốn đúng, chỉ phần hiển thị bị cũ |

## Ánh xạ lớp giao diện (Phụ lục A.6) sang màn hình

| Lớp ở Sub 3 | Tệp hiện thực |
|---|---|
| BaseUI | `ui-common/src/ui/base-ui.ts` (dùng chung cho cả hai ứng dụng) |
| LoginUI | `ui-common/src/ui/login-ui.ts`, `operator-portal/src/pages/login/LoginPage.tsx`, `student-app/src/screens/auth/LoginScreen.tsx` |
| StudentMobileUI | `student-app/src/state/base-ui.ts`, `student-app/src/components/TabBar.tsx`, `student-app/src/app/_layout.tsx` |
| StudentHomeUI | `screens/home/HomeScreen.tsx` |
| HubSearchUI | `screens/search/SearchScreen.tsx`, `SearchResultsScreen.tsx`, `HubDetailScreen.tsx` |
| ReservationUI | `screens/reservation/VehicleReservationScreen.tsx`, `ParkingReservationScreen.tsx`, `ChargingRegistrationScreen.tsx` |
| PickupUI | `screens/pickup/PickupScreen.tsx` |
| TripUI | `screens/trip/TripScreen.tsx`, `ReturnScreen.tsx`, `TripsScreen.tsx` |
| OperatorWebUI | `operator-portal/src/components/layout/AppLayout.tsx`, `operator-portal/src/core/base-ui.ts` |
| MonitoringDashboardUI | `pages/overview/OverviewPage.tsx`, `pages/hubs/HubsPage.tsx` |
| IncidentUI | `pages/incidents/IncidentsPage.tsx`, `IncidentDetailPage.tsx` |
| DispatchUI | `pages/dispatch/DispatchPage.tsx`, `TransferWizard.tsx`, `TransferDetailPage.tsx` |
| ChargingScheduleUI | `pages/charging/ChargingPage.tsx` |
| SimulationUI | `pages/simulation/SimulationPage.tsx` |

## Kết quả đối chiếu tên với Sub 3 (kiểm tra tự động)

- Phụ lục A có 70 lớp. 59 lớp có lớp cùng tên trong mã nguồn. 11 lớp còn lại gồm 10 lớp giao diện (dòng 13) và `LocationService` (dòng 15).
- Trong 59 lớp cùng tên, chỉ 8 method không có hàm cùng tên: 6 method của `HubSearchController` (dòng 14), `ChargingScheduleController.adjustScheduleTask` (dòng 16) và `StudentMobileUI.navigateToTab` (thanh tab của Expo Router đảm nhận).
- Bảng 0.3 (Message Sub 2 sang method Sub 3) có 172 cặp Lớp.method. Tất cả method thuộc controller, service, entity và interface đều có trong mã, trừ các method ở dòng 14, 15, 16. Các method còn thiếu tên là method hiển thị của lớp giao diện (dòng 13).
