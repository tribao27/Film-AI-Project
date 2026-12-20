# Phim AI

Mốc 0 đã có trang Next.js gọi FastAPI và kiểm tra kết nối tới PostgreSQL. Trang chủ hiển thị tình trạng của ba thành phần. Mốc tiếp theo sẽ bổ sung chức năng tạo và mở lại một dự án phim.

## Mở lại trên máy Windows đã cài đặt

1. Vào `E:\phim-AI` và nhấp đúp **`start-api.cmd`**.
2. Nhập mật khẩu PostgreSQL của **`phim_ai_app`**, nhấn Enter và chờ dòng `Uvicorn running`. Màn hình ẩn ký tự khi gõ. Trình khởi động không ghi mật khẩu vào tệp.
3. Nhấp đúp **`start-web.cmd`**, chờ dòng `Ready` rồi mở [Phim AI trên máy](http://127.0.0.1:3000).
4. Giữ hai cửa sổ mở trong lúc làm việc. Khi cần dừng, nhấn `Ctrl+C` ở mỗi cửa sổ. Nếu trang đã chạy thì không cần mở thêm bản thứ hai.

Bạn sẽ thấy **Studio sẵn sàng** khi cả ba thành phần hoạt động. Có thể kiểm tra [trực tiếp phản hồi API](http://127.0.0.1:8000/health) hoặc mở [tài liệu FastAPI](http://127.0.0.1:8000/docs). Trang kiểm tra lại mỗi 15 giây khi tab đang hiển thị. Bấm **Kiểm tra lại** để cập nhật ngay.

| Trạng thái | Cần kiểm tra |
| --- | --- |
| Chờ kết nối API | Xem cửa sổ `start-api.cmd` đã nhận mật khẩu chưa. Nếu đã đóng, mở lại. |
| Chờ dữ liệu | Kiểm tra dịch vụ Windows `postgresql-x64-17` và cổng 5432. |
| Chưa kết nối | API đã chạy nhưng chưa nhận mật khẩu. Khởi động lại bằng `start-api.cmd`. |
| Thiếu quyền | Kiểm tra quyền tạo bảng trong schema `public` cho tài khoản ứng dụng. |

## Cấu trúc

| Vị trí | Vai trò |
| --- | --- |
| [apps/web/src/app/page.tsx](apps/web/src/app/page.tsx) | Trang trạng thái, hướng dẫn và nút kiểm tra kết nối |
| [apps/web/src/lib/api.ts](apps/web/src/lib/api.ts) | Gọi API từ trình duyệt và phân biệt lỗi mạng với lỗi database |
| [apps/backend/app/main.py](apps/backend/app/main.py) | FastAPI, CORS và `GET /health` |
| [apps/backend/app/db.py](apps/backend/app/db.py) | SQLAlchemy và kiểm tra quyền PostgreSQL bằng truy vấn chỉ đọc |
| [apps/backend/run_local.py](apps/backend/run_local.py) | Nhập mật khẩu cục bộ và khởi động backend |

## Cài lại và kiểm thử

Nếu cần cài lại, đọc [hướng dẫn Windows](docs/LOCAL-VA-DEPLOY.md). Trên máy khác, đặt biến `PHIM_AI_PYTHON` trỏ tới Python của môi trường riêng nếu đường dẫn khác `D:\PhimAI\.venv\Scripts\python.exe`. Dùng `npm.cmd ci` trong `apps/web` để cài đúng phiên bản đã khóa. Các tệp `.env.example` mô tả cấu hình tùy chọn.

Kiểm thử backend trong PowerShell từ thư mục dự án.

```powershell
Set-Location -LiteralPath 'E:\phim-AI\apps\backend'
& 'D:\PhimAI\.venv\Scripts\python.exe' -m unittest discover -s tests -v
```

Kiểm thử frontend trên Edge. Với `LIVE_DB=1`, cần mở API bằng `start-api.cmd` trước. Bỏ dòng gán biến này nếu chỉ kiểm tra các trạng thái giả lập. Các bài thử không thay đổi database.

```powershell
Set-Location -LiteralPath 'E:\phim-AI\apps\web'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
$env:LIVE_DB = '1'
npm.cmd test
```

Xem [kế hoạch từng mốc](PLAN.md) và [thiết kế dữ liệu dự kiến](docs/THIET-KE.md).
