# Bài tập Ex09: Dọn máy chủ mà không đổi hành vi

## 1. Các hành vi của đường API chưa được bộ test gốc canh

Đối chiếu mã nguồn `server/index.js` với bộ test ban đầu `tests/booking-basics.test.js` (9 test):

| STT | Đường API | Hành vi hiện có trong `server/index.js` | Trạng thái ở bộ test gốc |
|---|---|---|---|
| 1 | `GET /api/bookings?owner=<tên>` | Lọc danh sách lịch theo `owner`, trả kèm `roomName`, `seriesId`, sắp xếp theo `date ASC, start_time ASC, id ASC`. | Chưa có test |
| 2 | `GET /api/rooms?date=YYYY-MM-DD` | Trả danh sách phòng kèm `bookedSlots` chỉ chứa lịch `status = 'booked'` (loại bỏ lịch `cancelled`), sắp xếp `start_time ASC`. | Chưa có test |
| 3 | `POST /api/bookings` (`repeatWeekly: true, skipConflicts: true`) | Bỏ qua tuần trùng, chỉ tạo các tuần còn trống trong một transaction và trả `201` với `createdCount`, `seriesId`, `dates`. | Chưa có test |
| 4 | `POST /api/bookings` (`repeatWeekly: true`, `weeks` ngoài `2..12`) | Từ chối với mã `400` (`Số tuần lặp phải là số nguyên từ 2 đến 12`). | Chưa có test |
| 5 | `POST /api/bookings` (`repeatWeekly: true`, mọi tuần đều trùng) | Từ chối với mã `409` (`Tất cả các tuần được chọn đều đã có lịch đặt`). | Chưa có test |
| 6 | `PATCH /api/bookings/:id/cancel` (`scope: 'following'`) | Hủy buổi được chọn và các buổi sau chưa bắt đầu trong cùng `seriesId`, giữ nguyên buổi trước đó và trả danh sách `cancelledIds`. | Chưa có test |

### Kiểm lại một chỗ bằng cách làm hỏng (trước khi thêm test)
- **Chỗ làm hỏng:** Trong `GET /api/bookings` ở `server/index.js`, tạm bỏ điều kiện lọc `WHERE b.owner = ?` để luôn trả toàn bộ lịch của mọi người.
- **Kết quả chạy `npm test`:** `tests 9, pass 9, fail 0` — bộ test gốc **vẫn xanh hoàn toàn**, chứng minh hành vi lọc theo `owner` chưa được canh.
- **Xử lý:** Khôi phục lại `server/index.js` bằng `git checkout -- server/index.js`.
- Chi tiết lưu tại `evidence/02-break-uncovered-still-green.txt`.

---

## 2. Bổ sung test giữ hành vi trước khi tách tệp

Đã tạo `tests/bookings-behavior.test.js` gồm **4 test** canh 4 hành vi chưa được bảo vệ (mục 1, 2, 3, 6 ở bảng trên). Khi chạy `npm test`, cả **13/13 test** đều xanh ngay.

### Kiểm chứng từng test mới bằng cách làm hỏng từng chỗ

| STT | Chỗ làm hỏng tạm trong `server/index.js` | Kết quả `node --test tests/bookings-behavior.test.js` | Test nào bắt được lỗi |
|---|---|---|---|
| 1 | Bỏ nhánh `WHERE b.owner = ?` trong `GET /api/bookings` | **Đỏ** (`tests 4, pass 3, fail 1`) | `GET /api/bookings?owner= lọc đúng lịch theo người đặt` |
| 2 | Bỏ `AND status = 'booked'` trong truy vấn `bookedSlots` của `GET /api/rooms?date=` | **Đỏ** (`tests 4, pass 3, fail 1`) | `GET /api/rooms?date= chỉ trả bookedSlots của lịch đang đặt, bỏ qua lịch đã hủy` |
| 3 | Bỏ `&& !skipConflicts` trong `POST /api/bookings` lặp hàng tuần | **Đỏ** (`tests 4, pass 3, fail 1`) | `POST /api/bookings lặp hàng tuần với skipConflicts: true bỏ qua tuần trùng và tạo các tuần trống` |
| 4 | Đổi `date >= ?` thành `date >= '0000-00-00'` trong `PATCH /api/bookings/:id/cancel` (`scope: 'following'`) | **Đỏ** (`tests 4, pass 3, fail 1`) | `PATCH /api/bookings/:id/cancel với scope following chỉ hủy từ buổi đó trở đi trong chuỗi` |

Sau khi khôi phục lại mã nguồn, toàn bộ **13/13 test** xanh trở lại và đã commit trước khi tách tệp (`e2448ce`: `Add behavior tests before refactoring server`).
Chi tiết lưu tại `evidence/03-behavior-tests-green-and-mutations.txt`.

---

## 3. Tách phần xử lý lịch đặt sang `server/bookings.js` và kiểm tra

- **Thay đổi mã nguồn:** Tách toàn bộ logic `GET /api/bookings`, `POST /api/bookings`, `PATCH|POST /api/bookings/:id/cancel` cùng các hàm phụ (`getCurrentLocalDateTime`, `isBookingNotStarted`, `readBody`) sang `server/bookings.js` với điểm vào `handleBookingRoutes(request, response, url, send)`. `server/index.js` chỉ còn giữ `/api/health`, `/api/rooms`, phục vụ tệp tĩnh frontend và gọi `handleBookingRoutes`.
- **Kiểm tra ở điểm dừng sau khi tách:**
  1. `npm test`: **13 tests, 13 pass, 0 fail**.
  2. `git status`: chỉ có `modified: server/index.js` và `server/bookings.js` (tệp mới).
  3. `git diff --stat -- tests`: **trống hoàn toàn** (không sửa bất kỳ tệp test nào trong lúc tách).
- **Commit tách tệp:** `b008d98` (`Extract bookings handlers to server/bookings.js without changing behavior`).
- Chi tiết lưu tại `evidence/04-refactor-checkpoint-test-and-git.txt`.

---

## 4. Kiểm tra thực tế trên trình duyệt qua 3 màn hình

Đã build giao diện (`npm run build`), khởi chạy máy chủ `node server/index.js` tại `http://localhost:5191`, đi qua đủ 3 màn hình và chụp ảnh kiểm chứng:

| Màn hình | Quan sát thực tế | Ảnh chụp |
|---|---|---|
| **1. Đặt phòng** | Thanh điều hướng 3 mục với màu chủ đạo `#b3121b`, biểu mẫu chọn phòng (`Phòng Sen`), nhập nội dung, ngày định dạng `DD/MM/YYYY`, khung giờ `Từ`–`Đến`, tùy chọn `Lặp hàng tuần`, nút `Đặt phòng`. | `evidence/screen-1-dat-phong.png` |
| **2. Phòng họp** | Bộ lọc ngày `14/12/2026`, hiển thị 3 thẻ phòng (`Phòng Sen`, `Phòng Trúc`, `Phòng Mai`) kèm sức chứa, khung giờ đã đặt / `Còn trống cả ngày` và nút `Đặt phòng này`. | `evidence/screen-2-phong-hop.png` |
| **3. Lịch của tôi** | Hiển thị danh sách thẻ lịch của `Nam` (`Họp nhóm tuần`, `Demo cho khách`) với phòng, ngày `DD/MM/YYYY · HH:MM–HH:MM`, nhãn `Đã đặt` và nút `Hủy lịch`. | `evidence/screen-3-lich-cua-toi.png` |
