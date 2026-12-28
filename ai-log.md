# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào và quyết gì |
|---|---|---|---|
| 1 | Liệt kê các hành vi của các đường API trong `server/index.js` mà bộ test `tests/booking-basics.test.js` chưa canh. Chưa sửa code. | Liệt kê 6 hành vi chưa được canh: lọc `GET /api/bookings?owner=`, lọc `bookedSlots` trong `GET /api/rooms?date=`, đặt lặp `skipConflicts: true`, kiểm tra `weeks` ngoài `2..12`, đặt lặp trùng toàn bộ tuần, hủy chuỗi `scope: 'following'`. | Tự làm hỏng lọc `owner` trong `GET /api/bookings`, chạy `npm test` thấy vẫn 9/9 xanh -> xác nhận đúng là lỗ hổng test, khôi phục code. |
| 2 | Viết thêm test cho ít nhất 3 hành vi chưa được canh (lọc `owner`, `GET /api/rooms?date=` bỏ qua lịch đã hủy, đặt lặp `skipConflicts: true`, hủy chuỗi `scope: 'following'`) vào `tests/bookings-behavior.test.js` trước khi tách tệp. | Tạo `tests/bookings-behavior.test.js` với 4 test mới; chạy `npm test` đạt 13/13 xanh ngay. | Làm hỏng lần lượt từng chỗ cho cả 4 hành vi để xác nhận mỗi test đều chuyển đỏ (`pass 3, fail 1`), khôi phục về xanh và commit `e2448ce`. |
| 3 | Tách phần xử lý lịch đặt từ `server/index.js` ra `server/bookings.js`, không đổi mã trả về, nội dung trả về hay dữ liệu lưu. Trong lúc tách tuyệt đối không sửa tệp test. Dừng lại sau khi tách. | Tạo `server/bookings.js` chứa `handleBookingRoutes` và rút gọn `server/index.js`. | Chạy `npm test` (13/13 xanh), kiểm `git status` và `git diff --stat -- tests` (trống), build & mở web qua 3 màn hình chụp ảnh, rồi commit `b008d98`. |

## 2. Kết quả test

| Mốc | Lệnh | Dòng tổng kết (tests, pass, fail) | Dòng lỗi chính | Commit |
|---|---|---|---|---|
| Trước khi làm | `npm test` | `tests 9, pass 9, fail 0` | Không có | `1811bf9` |
| Làm hỏng lọc `owner` (chưa thêm test) | `npm test` | `tests 9, pass 9, fail 0` | Không có (test gốc bỏ lọt lỗi) | (khôi phục) |
| Thêm 4 test giữ hành vi | `npm test` | `tests 13, pass 13, fail 0` | Không có | `e2448ce` |
| Đỏ (thử làm hỏng từng chỗ, 4 lần) | `node --test tests/bookings-behavior.test.js` | Mỗi lần `tests 4, pass 3, fail 1` | Từng test tương ứng đều báo lỗi `AssertionError` | (khôi phục) |
| Xanh sau khi tách `server/bookings.js` | `npm test` | `tests 13, pass 13, fail 0` | Không có (`git diff --stat -- tests` trống) | `b008d98` |

## 3. Thử làm hỏng

| Làm hỏng chỗ nào | Test đỏ hay xanh | Mình làm gì tiếp |
|---|---|---|
| Trước khi thêm test: bỏ `WHERE b.owner = ?` trong `GET /api/bookings` | Xanh (`9/9 pass`) | Khôi phục code và bổ sung test canh hành vi này trước khi refactor. |
| Sau khi thêm test: bỏ `WHERE b.owner = ?` trong `GET /api/bookings` | Đỏ (`pass 3, fail 1`) | Xác nhận test 1 hoạt động đúng, khôi phục code. |
| Sau khi thêm test: bỏ `AND status = 'booked'` trong `GET /api/rooms?date=` | Đỏ (`pass 3, fail 1`) | Xác nhận test 2 hoạt động đúng, khôi phục code. |
| Sau khi thêm test: bỏ `&& !skipConflicts` trong `POST /api/bookings` | Đỏ (`pass 3, fail 1`) | Xác nhận test 3 hoạt động đúng, khôi phục code. |
| Sau khi thêm test: đổi `date >= ?` thành `date >= '0000-00-00'` trong hủy `scope: 'following'` | Đỏ (`pass 3, fail 1`) | Xác nhận test 4 hoạt động đúng, khôi phục code. |

## 4. Một chỗ agent làm lệch hoặc làm thiếu

- Không phát hiện chỗ agent làm lệch hoặc sửa nhầm hành vi trong lúc tách tệp.
- Đã kiểm kỹ:
  1. `git diff --stat -- tests` hoàn toàn trống — không tệp test nào bị chỉnh sửa khi tách `server/bookings.js`.
  2. Toàn bộ 13 test (9 test gốc + 4 test hành vi mới) đều xanh sau khi tách.
  3. Build và mở ứng dụng web trên trình duyệt đi qua đủ 3 màn hình (`Đặt phòng`, `Phòng họp`, `Lịch của tôi`), hiển thị và dữ liệu hoàn toàn bình thường.

## 5. Giải thích bằng lời của mình

- **Test nào canh quy tắc, nó gửi gì và mong gì?**
  - `tests/booking-basics.test.js` canh các quy tắc cơ bản: đặt lịch hợp lệ (`201`), giờ kết thúc không sau giờ bắt đầu (`400`), đặt chồng giờ (`409`), hai lịch liền kề (`201`), chuỗi lặp trùng tuần không lưu gì (`409`), đặt lặp 3 tuần cách nhau 7 ngày (`201`), hủy lịch chỉ đổi trạng thái thành `cancelled` (`200`), hủy ID không tồn tại (`404`), hủy lịch quá khứ bị từ chối (`409`).
  - `tests/bookings-behavior.test.js` bổ sung bảo vệ cho 4 hành vi quan trọng trước khi refactor: lọc `GET /api/bookings?owner=Lan` chỉ trả lịch của `Lan`; `GET /api/rooms?date=2099-09-01` chỉ trả `bookedSlots` của lịch `booked` (bỏ lịch đã hủy); `POST /api/bookings` với `repeatWeekly: true, skipConflicts: true` bỏ qua tuần trùng và tạo 2 tuần trống còn lại; `PATCH /api/bookings/:id/cancel` với `scope: 'following'` chỉ hủy từ buổi thứ 2 trở đi và giữ buổi 1 ở trạng thái `booked`.
- **Bộ test còn chưa canh điều gì?**
  - Chưa có test tự động cho trường hợp `POST /api/bookings` lặp hàng tuần với `weeks` ngoài khoảng `2..12` (`400`), trường hợp tất cả các tuần lặp đều trùng (`409`), yêu cầu `POST /api/bookings/:id/cancel` (phương thức `POST` thay cho `PATCH`), và kiểm tra nội dung phục vụ tệp tĩnh của `serveFrontend` (403 traversal / 404).
