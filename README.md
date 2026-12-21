# Phim AI · Quỹ đạo

[Studio](http://127.0.0.1:3000) · [Dự án](http://127.0.0.1:3000/projects) · [Thư viện](http://127.0.0.1:3000/library) · [Cài đặt AI](http://127.0.0.1:3000/settings/ai) · [Trạng thái](http://127.0.0.1:3000/system) · [Swagger](http://127.0.0.1:8000/docs)

Bản local dành cho một người. Ba thành phần gồm Next.js, FastAPI và PostgreSQL. Giữ các dịch vụ ở `127.0.0.1`. Chưa có xác thực, phân quyền, giới hạn chi tiêu hoặc tài khoản cho nhiều người.

## Khởi động trong PowerShell

Trong hai cửa sổ PowerShell, chạy lần lượt hai nhóm lệnh sau. Với CMD, dùng `cd /d` và gọi đường dẫn `python.exe` trực tiếp.

**Backend** · Mở `apps/backend/.env` một lần, điền `DB_PASSWORD` của `phim_ai_app`. Nếu vừa clone, sao chép `.env.example` thành `.env` trước khi điền. `alembic upgrade head` áp dụng các migration còn thiếu, an toàn khi DB đã ở bản mới nhất.

```powershell
Set-Location 'E:\phim-AI\apps\backend'
& 'D:\PhimAI\.venv\Scripts\python.exe' -m alembic upgrade head
& 'D:\PhimAI\.venv\Scripts\python.exe' -m uvicorn app.main:app --reload
```

**Frontend** · Cài `npm ci` sau khi clone hoặc khi cập nhật file khóa dependency. Chạy mỗi lần làm việc bằng lệnh dưới đây.

```powershell
Set-Location 'E:\phim-AI\apps\web'
npm.cmd run dev
```

Mở [Quỹ đạo](http://127.0.0.1:3000). Để bật biên kịch qua Groq, đặt `GROQ_API_KEY` vào `apps/backend/.env`, khởi động lại Uvicorn rồi chọn GPT-OSS trong cài đặt hoặc ngay tại dự án. Không đưa khóa vào biến của Next.js. Viết tay hoạt động khi chưa có khóa. Trang `/system` kiểm tra kết nối và quyền DB. Nếu API dự án báo thiếu bảng, kiểm tra `alembic current` trong thư mục backend.

## Thử dự án đầu tiên

1. Gõ hai câu hoặc nhập TXT/Markdown, chọn **Viết tay** rồi **Tạo phân cảnh**. Website tách theo câu và dòng, lưu tối đa 24 cảnh và toàn bộ cốt truyện trong giới hạn 4.000 ký tự.
2. Sửa truyện ở **Kịch bản**, đợi **Đã lưu**, thử mở **Lịch sử** để khôi phục đoạn truyện cũ. Trợ lý dùng GPT-OSS khi được cấu hình. Người dùng có quyền duyệt hoặc bỏ qua từng đề xuất.
3. Thêm hồ sơ **Nhân vật**, gắn ảnh tùy chọn. Trong **Phân cảnh**, chọn nhân vật, đặt thời lượng, gắn ảnh hoặc clip và kéo thả để sắp xếp.
4. Xem **Tổng quan**, nhấn **Xuất phim** để tải TXT hoặc WebM không tiếng. Mỗi cảnh cần ảnh hoặc clip để xuất WebM. Giữ tab hiển thị khi xuất. Chưa có dịch vụ tạo video bằng AI hay trộn âm thanh.
5. Mở **Dự án của tôi** để tìm kiếm, nhân bản, đánh dấu yêu thích hoặc đưa vào thùng rác rồi khôi phục.

**Bản cũ** · Trong **Dự án của tôi → Nhập bản nháp cũ**, mở cùng hồ sơ trình duyệt và cùng địa chỉ bạn từng dùng (localhost và 127.0.0.1 tách biệt). Chọn từng dự án muốn nhập. Dữ liệu gốc trong IndexedDB được giữ nguyên. Ảnh do người dùng thêm hoặc clip từng cảnh sẽ được sao chép, hình minh họa của mẫu cũ được bỏ qua. Không gửi bản nháp cũ tới Groq khi nhập.

## Dữ liệu thật trên máy

- `projects` lưu tên, cốt truyện, lựa chọn model, phong cách, tỉ lệ, phiên bản và ngày chuyển vào thùng rác.
- `characters`, `scenes` và `scene_characters` lưu hồ sơ, nội dung, thời lượng, thứ tự, trạng thái khóa và quan hệ nhiều-nhiều.
- `messages` lưu các lượt trò chuyện hoàn tất. `script_versions` lưu lịch sử văn bản cốt truyện. Khôi phục văn bản giữ nguyên các cảnh.
- `assets` lưu metadata tệp ảnh, video và âm thanh. File thực nằm ở `D:\PhimAI\storage` theo UUID, cấu hình bằng `STORAGE_ROOT`. Mỗi tệp tối đa 25 MB. Chỉ xóa tệp khi không còn cảnh hay nhân vật sử dụng, kể cả trong thùng rác. Sao lưu cả thư mục và PostgreSQL.
- `studio_settings` lưu mặc định khi tạo dự án. `alembic_version` do Alembic quản lý.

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

Nhấn **Save**, mở **Databases → phim_ai → Schemas → public → Tables**. Nhấp phải **Tables → Refresh** sau khi chạy migration.

- **Xem cột và kiểu dữ liệu** bằng cách mở tên bảng → **Columns**.
- **Xem hoặc sửa dữ liệu** bằng cách nhấp phải tên bảng → **View/Edit Data → All Rows**. Bấm đúp vào ô để sửa rồi chọn **Save Data**. Với bảng thiếu khóa chính, [pgAdmin có thể chỉ cho đọc](https://www.pgadmin.org/docs/pgadmin4/latest/editgrid.html).
- **Xem khóa và quan hệ** bằng cách mở tên bảng → **Constraints**. Để giữ cấu trúc đồng bộ với code, thực hiện thay đổi cấu trúc bảng qua Alembic.


## Kiểm thử và cấu trúc

- `apps/backend/app/studio.py` xử lý cập nhật đồng thời, giao dịch và lưu từng phiên bản. `media.py` quản lý tệp. `storyboard.py` gọi Groq. [Schema thực tế](apps/backend/migrations/versions/0001_studio.py) và [Swagger](http://127.0.0.1:8000/docs) mô tả những gì đang chạy.
- `apps/web/src/app` chứa các trang. `components/workspace.tsx` phụ trách lưu tuần tự khi biên tập. `lib/orbit.js` dựng hành tinh khi WebGL khả dụng.
- Chạy frontend và backend trên cổng 3000 và 8000 trước khi kiểm thử toàn luồng. `check_studio.py` tách riêng dữ liệu vào một schema PostgreSQL có tên ngẫu nhiên và thư mục tạm. Tài khoản cần có quyền tạo schema trên DB local. Quy trình này tắt khóa AI trong API kiểm thử rồi dọn schema thử sau khi chạy.

```powershell
Set-Location 'E:\phim-AI\apps\backend'
& 'D:\PhimAI\.venv\Scripts\python.exe' -m unittest discover -s tests -v
& 'D:\PhimAI\.venv\Scripts\python.exe' check_studio.py

Set-Location 'E:\phim-AI\apps\web'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

Xem [kế hoạch phần còn thiếu và việc cần làm ở mốc 1A](PLAN.md), [luồng tạo phim](docs/LUONG-TAO-PHIM.md) và [hướng dẫn môi trường](docs/LOCAL-VA-DEPLOY.md).
