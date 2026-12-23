# Phim AI · Quỹ đạo

[Studio](http://127.0.0.1:3000) · [Dự án](http://127.0.0.1:3000/projects) · [Thư viện](http://127.0.0.1:3000/library) · [Tác vụ](http://127.0.0.1:3000/tasks) · [Cài đặt AI](http://127.0.0.1:3000/settings/ai) · [Trạng thái](http://127.0.0.1:3000/system) · [Swagger](http://127.0.0.1:8000/docs)

Bản local dành cho một người, dùng Next.js, FastAPI, PostgreSQL và một worker Python. Giữ các dịch vụ ở `127.0.0.1`. Chưa có xác thực, phân quyền, giới hạn chi tiêu hoặc tài khoản cho nhiều người.

## Khởi động trong PowerShell

Dùng hai cửa sổ PowerShell cho API và web. Mở thêm một cửa sổ cho worker khi muốn kiểm tra video hoặc xuất MP4. Với CMD, dùng `cd /d` và gọi đường dẫn `python.exe` trực tiếp.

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

**Worker** · Từ cửa sổ PowerShell thứ ba, chạy lệnh dưới đây. Có thể đóng tab web, giữ PostgreSQL và worker chạy để xử lý hàng đợi.

```powershell
Set-Location 'E:\phim-AI\apps\backend'
& 'D:\PhimAI\.venv\Scripts\python.exe' -m app.worker
```

Trong CMD tại `apps\backend`, gõ `D:\PhimAI\.venv\Scripts\python.exe -m app.worker`. Thêm `--once` để xử lý tối đa một việc rồi thoát. Nhấn Ctrl+C để dừng. Worker dùng `FFPROBE_PATH` từ `.env` nếu có, sau đó tìm ở `D:\PhimAI\ffmpeg\bin\ffprobe.exe` hoặc PATH. Khi chuyển máy, xem [cách cài FFmpeg và FFprobe](docs/LOCAL-VA-DEPLOY.md).

## Kiểm tra clip trong nền

1. Vào **Phân cảnh**, gắn video MP4 hoặc WebM, chờ **Đã lưu** rồi chọn **Kiểm tra clip**. Worker đọc kích thước khung hình, codec và thời lượng trên máy. Với WebM thiếu thời lượng, dấu ≈ cho biết kết quả ước tính từ các mốc thời gian của video.
2. Mở [Tác vụ](http://127.0.0.1:3000/tasks), lọc theo phim hoặc trạng thái. **Mở cảnh** dẫn về đúng mã cảnh sau khi đổi vị trí. Kết quả luôn thuộc clip đã chọn lúc gửi. Nếu cảnh dùng clip khác, trang sẽ báo để tránh nhầm.
3. Khi worker tắt, yêu cầu vẫn được lưu và bạn có thể hủy việc đang chờ. Khởi động lại worker sẽ tiếp tục xử lý lần lượt. Chỉ thử lại tác vụ kiểm tra local đã lỗi hoặc đã hủy. Lần thử lại dùng đúng tệp cũ, tạo một dòng mới trong lịch sử.

Worker xử lý lần lượt các tác vụ local. Nếu gặp tác vụ bên ngoài chưa thể xác minh, worker chuyển sang **Cần kiểm tra** và giữ mã dịch vụ để đối chiếu.

## Xuất MP4 trong nền

1. Mở [Dự án](http://127.0.0.1:3000/projects) → một phim → **Phân cảnh**. Gắn một clip MP4 hoặc WebM vào mỗi cảnh và đặt số giây cần dùng. Chờ **Đã lưu**.
2. Vào **Tổng quan → Phim MP4** dưới khung xem trước. Bấm **Kiểm tra … clip** nếu có clip chưa được đọc. Chọn tên cảnh trong danh sách cảnh báo để sửa tệp thiếu hoặc lỗi. Khi có clip ngắn, giảm số giây của cảnh hoặc xác nhận giữ khung hình cuối cho phần còn thiếu.
3. Bấm **Xuất MP4**. Lúc này có thể sửa phim hoặc đóng tab. Để worker và PostgreSQL chạy. Theo dõi tại [Tác vụ](http://127.0.0.1:3000/tasks). Mỗi dự án có tối đa một lần xuất đang chờ hoặc đang ghép. Có thể hủy lúc còn chờ. **Thử lại bản này** dùng đúng danh sách clip của lần đã hủy hoặc bị lỗi.
4. Vào **Bản đã xuất**, chọn tên phim để xem hoặc **Tải MP4**. Thay clip rồi bấm **Xuất MP4** lần nữa để lưu bản mới. Mỗi bản có tệp riêng. Không gọi AI hay gửi video ra ngoài máy.

Worker dùng FFmpeg cạnh FFprobe hoặc theo `FFMPEG_PATH`. Video bắt đầu từ đầu mỗi clip, cắt thẳng, giữ tỉ lệ bằng viền đen nếu cần. Đầu ra H.264, 24 hình/giây, 1280×720 ngang, 720×1280 dọc hoặc 720×720 vuông, chưa có tiếng hay phụ đề. Khi xuất, cần đủ chỗ trên ổ chứa `STORAGE_ROOT` cho các đoạn chuẩn hóa và phim hoàn chỉnh. Worker kiểm tra số khung hình giải mã được, kích thước, codec và thời lượng trước khi lưu.

## Thử dự án đầu tiên

1. Gõ hai câu hoặc nhập TXT/Markdown, chọn **Viết tay** rồi **Tạo phân cảnh**. Website tách theo câu và dòng, lưu tối đa 24 cảnh và toàn bộ cốt truyện trong giới hạn 4.000 ký tự.
2. Sửa truyện ở **Kịch bản**, đợi **Đã lưu**, thử mở **Lịch sử** để khôi phục đoạn truyện cũ. Trợ lý dùng GPT-OSS khi được cấu hình. Người dùng có quyền duyệt hoặc bỏ qua từng đề xuất.
3. Thêm hồ sơ **Nhân vật**, gắn ảnh tùy chọn. Trong **Phân cảnh**, chọn nhân vật, đặt thời lượng, gắn ảnh hoặc clip và kéo thả để sắp xếp.
4. Ở **Tổng quan**, [xuất MP4](#xuất-mp4-trong-nền) nếu đã có đủ clip. Nút **Xuất phim** cũng cho tải TXT hoặc WebM không tiếng. WebM chấp nhận ảnh hoặc clip ở mỗi cảnh và cần giữ tab hiển thị khi xuất.
5. Mở **Dự án của tôi** để tìm kiếm, nhân bản, đánh dấu yêu thích hoặc đưa vào thùng rác rồi khôi phục.

**Bản cũ** · Trong **Dự án của tôi → Nhập bản nháp cũ**, mở cùng hồ sơ trình duyệt và cùng địa chỉ bạn từng dùng (localhost và 127.0.0.1 tách biệt). Chọn từng dự án muốn nhập. Dữ liệu gốc trong IndexedDB được giữ nguyên. Ảnh do người dùng thêm hoặc clip từng cảnh sẽ được sao chép, hình minh họa của mẫu cũ được bỏ qua. Không gửi bản nháp cũ tới Groq khi nhập.

## So sánh và khôi phục tư liệu của một cảnh

1. Mở **Dự án của tôi → một phim → Phân cảnh**. Chọn cảnh rồi **Gắn ảnh hoặc clip**. Chờ **Đã lưu**.
2. Nhấn **Thay tư liệu** và chọn tệp thứ hai. Mở **Phiên bản tư liệu**. Hai cột A và B có bộ chọn riêng, nhãn **Đang dùng** chỉ bản đang gắn trong phim.
3. Nếu cả hai là video, nhấn **Phát cả hai từ đầu** để xem cùng lúc, tắt tiếng. Nhấn **Dùng bản này** để chuyển sang bản muốn giữ. Cảnh đã khóa vẫn xem được lịch sử, cần mở khóa để đổi bản.
4. **Gỡ khỏi cảnh** bỏ lựa chọn hiện tại và giữ lịch sử. Mở lại **Phiên bản tư liệu** để chọn lại. Sau khi xóa một cảnh, dùng **Hoàn tác** ngay trong phiên biên tập để đưa cảnh cùng lịch sử trở lại.

Mỗi tệp trong thư viện chỉ có một số phiên bản trên mỗi cảnh. Chọn lại cùng tệp giữ nguyên số cũ. Tải tệp lên lần nữa tạo mã tệp mới. **Nhân bản** dự án sao chép lịch sử của các cảnh còn trong phim. Hai phim dùng chung tệp trên đĩa và chọn bản độc lập.

## Dữ liệu thật trên máy

- `projects` lưu tên, cốt truyện, lựa chọn model, phong cách, tỉ lệ, phiên bản và ngày chuyển vào thùng rác.
- `characters`, `scenes` và `scene_characters` lưu hồ sơ, nội dung, thời lượng, thứ tự, trạng thái khóa và quan hệ nhiều-nhiều.
- `messages` lưu các lượt trò chuyện hoàn tất. `script_versions` lưu lịch sử văn bản cốt truyện. Khôi phục văn bản giữ nguyên các cảnh.
- `scene_versions` liên kết dự án, mã cảnh, số phiên bản và tệp. `scenes.asset_id` là lựa chọn hiện tại. Migration [0002](apps/backend/migrations/versions/0002_scene_versions.py) đưa tư liệu đang gắn vào bản 1. Những lần thay trước khi có lịch sử không thể dựng lại tự động.
- `assets` lưu thông tin tệp ảnh, video và âm thanh. Tệp nằm ở `D:\PhimAI\storage` theo UUID, cấu hình bằng `STORAGE_ROOT`. Mỗi tệp tải lên tối đa 25 MB. Thư viện chặn xóa tệp còn gắn với cảnh, nhân vật, lịch sử, tác vụ hoặc bản xuất, kể cả cảnh đã xóa và phim trong thùng rác. Hiện chưa có thao tác xóa vĩnh viễn lịch sử. Sao lưu cả thư mục và PostgreSQL.
- `studio_settings` lưu mặc định khi tạo dự án. `alembic_version` do Alembic quản lý.
- `generation_jobs` lưu trạng thái, mã yêu cầu, dự án, cảnh, tệp, đầu vào lúc bấm, kết quả và lỗi. [Migration 0003](apps/backend/migrations/versions/0003_generation_jobs.py) giữ khóa duy nhất theo dự án và mã yêu cầu. Khi gửi lại cùng thao tác, dùng lại `request_key`.
- [Migration 0004](apps/backend/migrations/versions/0004_mp4_exports.py) cho phép tác vụ xuất ở cấp phim. `export_inputs` giữ mã tệp theo vị trí, `generation_jobs.input_json` chốt thời lượng và tỉ lệ. `exports` liên kết mỗi lần ghép thành công với dự án, tác vụ và tệp đầu ra trong `assets`.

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

- `apps/backend/app/studio.py` xử lý cập nhật đồng thời, giao dịch và lưu từng phiên bản. `media.py` quản lý tệp. `storyboard.py` gọi Groq. Xem [các migration](apps/backend/migrations/versions/) và [Swagger](http://127.0.0.1:8000/docs).
- `GET /api/v1/projects/{pid}/scenes/{sid}/versions` đọc lịch sử. `PUT /api/v1/projects/{pid}` lưu lựa chọn cùng phiên bản dự án. `POST /api/v1/projects/{pid}/copy?revision=…` nhân bản trong một giao dịch.
- Trong Swagger, nhóm **Tác vụ** có `POST /api/v1/jobs` nhận `project_id`, `scene_id`, `asset_id`, `request_key` và trả HTTP 202. Dùng `GET /api/v1/jobs?project_id=…` hoặc `GET /api/v1/jobs/{job_id}`. Gửi POST tới `/api/v1/jobs/{job_id}/cancel` để hủy hoặc `/api/v1/jobs/{job_id}/retry` với mã yêu cầu mới để thử lại.
- Nhóm **Xuất MP4** có `GET /api/v1/exports?project_id=…` để đọc tình trạng mỗi cảnh và lịch sử. `POST /api/v1/exports/check` nhận `project_id` và `revision`. `POST /api/v1/exports` nhận thêm `request_key` và `hold_last_frame` khi chấp nhận giữ hình. Tải qua `GET /api/v1/assets/{output_asset_id}/content?download=true`.
- `apps/web/src/app` chứa các trang. `components/workspace.tsx` phụ trách lưu tuần tự khi biên tập. `lib/orbit.js` dựng hành tinh khi WebGL khả dụng.
- Chạy backend trên cổng 8000 trước khi kiểm thử toàn luồng. Playwright dùng lại frontend ở cổng 3000 hoặc khởi động nếu cần. `check_studio.py` kiểm tra nâng cấp từ 0001 và chạy các luồng trên schema PostgreSQL ngẫu nhiên cùng thư mục tạm. Tài khoản cần có quyền tạo schema trên DB local. Quy trình này tắt khóa AI trong API kiểm thử rồi dọn schema thử sau khi chạy.
- Chạy `check_studio.py --jobs-only` để thử hàng đợi, khôi phục sau gián đoạn và [xuất MP4](apps/backend/check_exports.py). Bộ thử dùng worker riêng, FFmpeg và FFprobe để tạo, tải và giải mã video kiểm thử.

```powershell
Set-Location 'E:\phim-AI\apps\backend'
& 'D:\PhimAI\.venv\Scripts\python.exe' -m unittest discover -s tests -v
& 'D:\PhimAI\.venv\Scripts\python.exe' check_studio.py

Set-Location 'E:\phim-AI\apps\web'
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

Xem [kế hoạch phát triển](PLAN.md), [luồng tạo phim](docs/LUONG-TAO-PHIM.md) và [hướng dẫn môi trường](docs/LOCAL-VA-DEPLOY.md).
