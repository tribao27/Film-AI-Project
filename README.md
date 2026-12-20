# Phim AI

Mốc 0 đã có trang Next.js gọi FastAPI và kiểm tra kết nối tới PostgreSQL. Trang chủ hiển thị tình trạng của ba thành phần. Mốc tiếp theo sẽ bổ sung chức năng tạo và mở lại một dự án phim.

## Chạy bằng hai cửa sổ CMD trên Windows

**Cấu hình một lần.** Trong VS Code, mở `apps/backend/.env` và điền mật khẩu của `phim_ai_app` vào dòng `DB_PASSWORD=`. Nhấn `Ctrl+S`. Mật khẩu nằm trong tệp văn bản trên máy. Git đã bỏ qua `.env`. Giữ [tệp mẫu](apps/backend/.env.example) trống ở dòng mật khẩu. Khi vừa clone dự án, hãy sao chép tệp mẫu thành `.env` nếu chưa có.

### CMD 1 · Frontend

```bat
cd /d E:\phim-AI\apps\web
npm run dev
```

Chờ dòng `Ready` rồi mở [Phim AI](http://127.0.0.1:3000). Trang sẽ báo đang chờ API nếu backend chưa chạy.

### CMD 2 · Backend

```bat
cd /d E:\phim-AI\apps\backend
D:\PhimAI\.venv\Scripts\activate
uvicorn app.main:app --reload
```

Chỉ cần kích hoạt môi trường một lần trong mỗi CMD mới. Nếu muốn chạy bằng một lệnh sau khi vào thư mục backend, dùng `D:\PhimAI\.venv\Scripts\uvicorn.exe app.main:app --reload` thay cho hai dòng cuối.

Mở [Swagger UI tại /docs](http://127.0.0.1:8000/docs) → **GET /health** → **Try it out** → **Execute**. Bạn cũng có thể [mở trực tiếp /health](http://127.0.0.1:8000/health). Khi nhận `{"api":"ok","database":"connected"}`, trang chủ sẽ hiện **Studio sẵn sàng**. Dù chưa nhập mật khẩu PostgreSQL, bạn vẫn mở được tài liệu API.

Giữ hai cửa sổ mở khi làm việc. Nhấn `Ctrl+C` ở từng cửa sổ để dừng. Khi sửa `.env`, khởi động lại Uvicorn để nạp cấu hình mới. Các thay đổi trong file Python hoặc Next.js được nạp lại tự động.

| Trạng thái | Cần kiểm tra |
| --- | --- |
| Chờ kết nối API | Kiểm tra cửa sổ CMD 2 và mở thử `http://127.0.0.1:8000/docs`. |
| Chờ dữ liệu | Kiểm tra dịch vụ Windows `postgresql-x64-17` và cổng 5432. |
| Chưa kết nối | Kiểm tra `DB_PASSWORD` trong `apps/backend/.env`, lưu và chạy lại Uvicorn. |
| Thiếu quyền | Kiểm tra quyền tạo bảng trong schema `public` cho tài khoản ứng dụng. |

## Xem database bằng pgAdmin 4

Mở **Start → pgAdmin 4**. Nếu đã có kết nối PostgreSQL 17, mở **Databases → phim_ai**. Để tạo kết nối riêng cho ứng dụng, nhấp phải **Servers → Register → Server…** rồi điền theo [hướng dẫn kết nối pgAdmin](https://www.pgadmin.org/docs/pgadmin4/latest/server_dialog.html).

| Tab | Ô | Giá trị |
| --- | --- | --- |
| General | Name | Phim AI Local |
| Connection | Host name/address | `127.0.0.1` |
| Connection | Port | `5432` |
| Connection | Maintenance database | `phim_ai` |
| Connection | Username | `phim_ai_app` |
| Connection | Password | Mật khẩu của `phim_ai_app` |

Nhấn **Save**, mở **Databases → phim_ai → Schemas → public → Tables**. Ở mốc 0, dự án chưa tạo bảng nghiệp vụ. Sau khi chạy migration ở mốc 1, nhấp phải **Tables → Refresh**.

- **Xem cột và kiểu dữ liệu** bằng cách mở tên bảng → **Columns**.
- **Xem hoặc sửa dữ liệu** bằng cách nhấp phải tên bảng → **View/Edit Data → All Rows**. Bấm đúp vào ô để sửa rồi chọn **Save Data**. Với bảng thiếu khóa chính, [pgAdmin có thể chỉ cho đọc](https://www.pgadmin.org/docs/pgadmin4/latest/editgrid.html).
- **Xem khóa và quan hệ** bằng cách mở tên bảng → **Constraints**. Để giữ cấu trúc đồng bộ với code, thực hiện thay đổi cấu trúc bảng qua Alembic.

## Cấu trúc

| Vị trí | Vai trò |
| --- | --- |
| [apps/web/src/app/page.tsx](apps/web/src/app/page.tsx) | Trang trạng thái, hướng dẫn và nút kiểm tra kết nối |
| [apps/web/src/lib/api.ts](apps/web/src/lib/api.ts) | Gọi API từ trình duyệt và phân biệt lỗi mạng với lỗi database |
| [apps/backend/app/main.py](apps/backend/app/main.py) | FastAPI, CORS và `GET /health` |
| [apps/backend/app/db.py](apps/backend/app/db.py) | SQLAlchemy và kiểm tra quyền PostgreSQL bằng truy vấn chỉ đọc |
| [apps/backend/app/config.py](apps/backend/app/config.py) | Đọc cấu hình từ biến môi trường và `apps/backend/.env` |

## Cài lại và kiểm thử

Nếu cần cài lại, đọc [hướng dẫn Windows](docs/LOCAL-VA-DEPLOY.md). Trên máy khác, thay `D:\PhimAI\.venv` trong lệnh bằng đường dẫn tới môi trường Python của bạn. Chạy `npm ci` trong `apps/web` để cài đúng phiên bản đã khóa.

Kiểm thử backend trong CMD.

```bat
cd /d E:\phim-AI\apps\backend
D:\PhimAI\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Kiểm thử frontend trên Edge. Với `LIVE_DB=1`, cần chạy Uvicorn và kết nối PostgreSQL trước. Bỏ dòng gán biến nếu chỉ kiểm tra các trạng thái giả lập. Các bài thử không thay đổi database.

```bat
cd /d E:\phim-AI\apps\web
npm run lint
npm run typecheck
npm run build
set "LIVE_DB=1"
npm test
```

Xem [kế hoạch từng mốc](PLAN.md) và [thiết kế dữ liệu dự kiến](docs/THIET-KE.md).
