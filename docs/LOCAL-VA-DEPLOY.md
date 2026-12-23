# Cài môi trường Windows và kế hoạch đưa website lên mạng

[Về kế hoạch chính](../PLAN.md) · [Khung source và DB](THIET-KE.md)

## 1. Cài trực tiếp trên Windows 11

**Mốc 0 đã chạy thành công trên máy ngày 20/12/2026.** Mở lại theo [README](../README.md). Giữ nguyên tài khoản và database đã tạo. Dùng các bước dưới đây khi cài mới.

Đã kiểm tra Node.js 24.15.0, npm 11.12.1, Git, VS Code, WinGet, uv 0.14.0, Python 3.12.16 và pip 26.3.1. Sáu thư viện backend đã nạp thành công trong `D:\PhimAI\.venv`. FastAPI đã kết nối PostgreSQL 17.12 trên ổ C với database `phim_ai` và tài khoản `phim_ai_app`. FFmpeg dùng từ mốc tạo clip.

Lúc kiểm tra, ổ C còn khoảng 10,4 GB, D còn 159,3 GB và E còn 3,4 GB. Giữ source ở `E:\phim-AI`, PostgreSQL và dữ liệu bảng trên C, Python và thư viện trên D. Lưu video ở `D:\PhimAI\storage` để tránh làm đầy ổ C.

### Bước 1 · Cài Python 3.12 và các thư viện backend

Mở **Start**, gõ **PowerShell** và mở cửa sổ bình thường. Chỉ sao chép nội dung bên trong từng khung lệnh. Dùng [WinGet cài uv](https://docs.astral.sh/uv/getting-started/installation/#winget), công cụ tải Python và tạo môi trường riêng cho dự án.

```powershell
winget install --id astral-sh.uv --exact --source winget
```

Khi cài xong, **đóng PowerShell rồi mở lại từ Start** để Windows nhận lệnh mới. Nếu đang dùng terminal trong VS Code, đóng và mở lại cả VS Code. Chạy `uv --version`.

Nếu WinGet báo `Successfully installed` nhưng cửa sổ cũ báo `uv is not recognized`, có thể nạp thêm PATH của người dùng cho riêng cửa sổ đó. Hai lệnh sau không thay đổi cấu hình Windows lâu dài.

```powershell
$env:Path = $env:Path + ';' + [Environment]::GetEnvironmentVariable('Path','User')
uv --version
```

Khi thấy số phiên bản, chạy cả khối sau trong cùng cửa sổ nếu cần tạo môi trường lần đầu.

```powershell
New-Item -ItemType Directory -Path 'D:\PhimAI' -Force | Out-Null
$env:UV_PYTHON_INSTALL_DIR = 'D:\PhimAI\python'
$env:UV_CACHE_DIR = 'D:\PhimAI\uv-cache'
if (-not (Test-Path -LiteralPath 'D:\PhimAI\.venv')) {
    uv venv --managed-python --python 3.12 --seed 'D:\PhimAI\.venv'
}
& 'D:\PhimAI\.venv\Scripts\python.exe' --version
```

Kết quả mong đợi là **Python 3.12.x**. [uv tự tải phiên bản Python còn thiếu](https://docs.astral.sh/uv/guides/install-python/). Hai biến `UV_...` chỉ áp dụng trong cửa sổ đang mở. [Thư mục cài Python](https://docs.astral.sh/uv/reference/environment/#uv_python_install_dir) và thư mục `.venv` vẫn ở trên ổ D sau khi đóng. Giữ cả hai thư mục. Nếu có lỗi, dừng ở bước đó và xem thông báo trước khi tiếp tục.

Cài thư viện vào đúng môi trường vừa tạo. Dòng cuối kiểm tra Python có nạp được các thư viện không.

```powershell
$python = 'D:\PhimAI\.venv\Scripts\python.exe'
& $python -m pip install --cache-dir 'D:\PhimAI\pip-cache' -r 'E:\phim-AI\apps\backend\requirements.txt'
& $python -c "import fastapi, uvicorn, sqlalchemy, psycopg, alembic, pydantic_settings; print('Backend OK')"
```

Khi thấy **Backend OK**, môi trường Python đã sẵn sàng. [Psycopg](https://www.psycopg.org/psycopg3/docs/basic/install.html) là thư viện để Python kết nối PostgreSQL.

**Trong VS Code**, mở thư mục `E:\phim-AI`, nhấn `Ctrl+Shift+X`, tìm extension **Python** của Microsoft và cài nếu còn thiếu. Nhấn `Ctrl+Shift+P`, chọn [Python: Select Interpreter](https://code.visualstudio.com/docs/python/environments) → **Enter interpreter path** rồi nhập `D:\PhimAI\.venv\Scripts\python.exe`. Các lệnh trên dùng đường dẫn đầy đủ nên vẫn hoạt động khi gõ riêng `python` lại mở Microsoft Store.

### Bước 2 · Cài PostgreSQL 17

1. Vào [PostgreSQL cho Windows](https://www.postgresql.org/download/windows/), bấm **Download the installer**. Chọn bản **17.x** mới nhất ở cột **Windows x86-64** trên [trang EDB](https://www.enterprisedb.com/downloads/postgres-postgresql-downloads).
2. Mở file cài đặt. Windows có thể hỏi quyền quản trị. Kiểm tra nhà phát hành rồi làm theo [trình cài đặt EDB](https://www.enterprisedb.com/docs/supported-open-source/postgresql/installing/windows/).
3. Dùng các lựa chọn sau cho một bản cài mới. Nếu trình cài đặt báo đã có server hoặc thư mục dữ liệu cũ, hãy kiểm tra trước khi thay đổi.

| Màn hình | Lựa chọn |
| --- | --- |
| Installation Directory | `C:\Program Files\PostgreSQL\17` |
| Select Components | Chọn **PostgreSQL Server** và **Command Line Tools**. **pgAdmin 4** tùy chọn nếu muốn xem bảng bằng giao diện. Bỏ chọn **Stack Builder**. |
| Data Directory | `C:\Program Files\PostgreSQL\17\data` |
| Password | Tự đặt và lưu mật khẩu quản trị `postgres` trong trình quản lý mật khẩu. Giữ riêng, tránh đưa vào chat hoặc Git. |
| Port | Giữ `5432` nếu cổng còn trống |
| Locale | Giữ lựa chọn mặc định |

Bấm **Next** đến khi hoàn tất. Bỏ chọn mở Stack Builder nếu được hỏi. Mở PowerShell rồi kiểm tra dịch vụ và thử đăng nhập.

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\pg_isready.exe' -h 127.0.0.1 -p 5432 -U postgres -d postgres
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -h 127.0.0.1 -p 5432 -U postgres -d postgres -W -c 'SELECT version();'
```

Dòng đầu cần hiện [**accepting connections**](https://www.postgresql.org/docs/17/app-pg-isready.html). Dòng thứ hai hỏi mật khẩu `postgres`. Khi gõ, màn hình có thể không hiện ký tự. Nhấn Enter và kiểm tra có dòng **PostgreSQL 17.x**. Nếu đổi thư mục cài hoặc cổng, thay tương ứng trong hai lệnh.

### Bước 3 · Tạo database riêng cho ứng dụng

**Chọn một trong hai lệnh bên dưới.** Nếu đã thấy `CREATE ROLE` rồi gặp lỗi `Passwords didn't match.`, dùng ngay lệnh A.

**A · Tiếp tục sau khi nhập sai mật khẩu xác nhận.** Tài khoản `phim_ai_app` đã được tạo. Chạy lại lệnh tạo tài khoản sẽ gặp `role "phim_ai_app" already exists`. Lệnh này chỉ đặt mật khẩu và tạo database còn thiếu. Nếu hai lần nhập vẫn không khớp, bạn có thể chạy lại lệnh A.

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -X -h 127.0.0.1 -p 5432 -U postgres -d postgres -W -v ON_ERROR_STOP=1 -c '\password phim_ai_app' -c 'CREATE DATABASE phim_ai OWNER phim_ai_app'
```

**B · Chỉ dùng khi cài mới và chưa tạo tài khoản.** Lệnh [psql](https://www.postgresql.org/docs/17/app-psql.html) này tạo tài khoản `phim_ai_app`, hỏi mật khẩu mới rồi tạo database `phim_ai` thuộc tài khoản này.

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -X -h 127.0.0.1 -p 5432 -U postgres -d postgres -W -v ON_ERROR_STOP=1 -c 'CREATE ROLE phim_ai_app LOGIN' -c '\password phim_ai_app' -c 'CREATE DATABASE phim_ai OWNER phim_ai_app'
```

**Nhập mật khẩu và kiểm tra kết nối**

1. Lần đầu nhập mật khẩu quản trị `postgres` đã đặt khi cài PostgreSQL.
2. Hai lần tiếp theo nhập và xác nhận một mật khẩu mới cho `phim_ai_app`. Lưu mật khẩu này để kết nối backend. Khi gõ, PowerShell có thể không hiện ký tự.
3. Khi thấy `CREATE DATABASE` hoặc `database "phim_ai" already exists`, chuyển sang kiểm tra đăng nhập.

#### Kiểm tra đăng nhập

Chạy lệnh sau trong PowerShell. Nhập mật khẩu mới của **phim_ai_app** tại dòng `Password`. Lệnh chỉ đọc trạng thái và quyền, không tạo bảng.

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -X -h 127.0.0.1 -p 5432 -U phim_ai_app -d phim_ai -W -c "SELECT current_database(), current_user, has_schema_privilege(current_user, 'public', 'CREATE') AS can_create_tables;"
```

Nếu thấy `phim_ai | phim_ai_app | t`, tài khoản ứng dụng đăng nhập thành công và có quyền tạo bảng trong schema `public`. Nếu cột cuối là `f`, kiểm tra quyền trước khi chạy migration. Nếu mật khẩu không đúng, hãy kiểm tra lại mật khẩu của tài khoản ứng dụng. Không cần tạo lại database.

### Bước 4 · Cài FFmpeg và FFprobe cho worker

1. Vào [trang tải FFmpeg](https://ffmpeg.org/download.html) → Windows → [Windows builds from gyan.dev](https://www.gyan.dev/ffmpeg/builds/). Ở phần **release builds**, tải **ffmpeg-release-essentials.zip**.
2. Giải nén, mở thư mục có chứa `bin`. Đặt thư mục đó tại `D:\PhimAI\ffmpeg`. Kiểm tra file `D:\PhimAI\ffmpeg\bin\ffmpeg.exe` tồn tại. Tránh lồng thêm một cấp thư mục mang số phiên bản.
3. Worker tự tìm `D:\PhimAI\ffmpeg\bin\ffprobe.exe` và `ffmpeg.exe` cạnh nhau. Nếu dùng vị trí khác, khai báo `FFPROBE_PATH` và `FFMPEG_PATH` trong `apps/backend/.env` hoặc thêm thư mục chứa hai tệp vào PATH. Để xuất MP4, dùng bản có bộ mã hóa `libx264` và bộ lọc `scale` hỗ trợ `reset_sar`.
4. Chạy hai lệnh sau để kiểm tra khi dùng đường dẫn mặc định.

```powershell
& 'D:\PhimAI\ffmpeg\bin\ffmpeg.exe' -version
& 'D:\PhimAI\ffmpeg\bin\ffprobe.exe' -version
```

### Chạy bản hiện tại

Nếu mới tải dự án về máy, chạy `npm ci --cache D:\PhimAI\npm-cache` trong CMD ở `E:\phim-AI\apps\web`. Trong `apps/backend`, sao chép `.env.example` thành `.env` nếu chưa có rồi điền `DB_PASSWORD` của tài khoản ứng dụng. Giữ nguyên bản mẫu để tránh đưa mật khẩu lên Git.

Mở hai cửa sổ CMD theo [hướng dẫn chạy và xem dữ liệu trong pgAdmin](../README.md). Trong `apps/web`, chạy `npm run dev` rồi mở [giao diện local](http://127.0.0.1:3000). Trong `apps/backend`, chạy `D:\PhimAI\.venv\Scripts\uvicorn.exe app.main:app --reload` rồi mở [Swagger UI](http://127.0.0.1:8000/docs).

Mở cửa sổ CMD thứ ba trong `apps/backend`, chạy `D:\PhimAI\.venv\Scripts\python.exe -m app.worker` và xem trạng thái tại [Tác vụ](http://127.0.0.1:3000/tasks). Mỗi schema PostgreSQL chỉ nhận một worker. Khởi động lại worker khi sửa cấu hình.

| Thành phần | Cấu hình local |
| --- | --- |
| Next.js | API mặc định ở `http://127.0.0.1:8000`. Đổi bằng `NEXT_PUBLIC_API_BASE_URL` trong `apps/web/.env.local` nếu cần. [Biến NEXT_PUBLIC_ có thể được đọc từ trình duyệt](https://nextjs.org/docs/app/guides/environment-variables), chỉ dùng cho thông tin công khai. |
| FastAPI | Mặc định CORS cho phép `http://127.0.0.1:3000` và `http://localhost:3000`. Có thể tùy chỉnh qua `CORS_ORIGINS`. |
| PostgreSQL | Host `127.0.0.1`, port `5432`, DB `phim_ai`, user `phim_ai_app`. FastAPI đọc mật khẩu từ `DB_PASSWORD` trong `apps/backend/.env` hoặc từ biến môi trường. Dùng SQLAlchemy với driver `postgresql+psycopg`. |
| Git | Loại `.env`, `.env.local`, `.venv/`, `__pycache__/`, `.next/`, `node_modules/` và `/storage/` ở gốc khỏi Git. Chỉ lưu `.env.example` với giá trị minh họa. |

Uvicorn với `--reload` nạp lại khi sửa tệp Python. Khi sửa `.env`, nhấn `Ctrl+C` rồi chạy lại lệnh Uvicorn. Next.js tự cập nhật khi sửa giao diện. Chạy Alembic theo [README](../README.md) trước khi mở trang dự án và chạy worker. Theo dõi dung lượng ổ E vì `node_modules` và `.next` nằm cùng source.

Dockerfile cho Render có thể viết khi chuẩn bị triển khai. Máy phát triển không cần Docker để chạy các bước ở trên.

## 2. Khi nào nên triển khai?

Chỉ cần triển khai khi bạn đã ghép, tải và mở lại được một phim local, đồng thời muốn dùng từ máy khác hoặc chia sẻ bản thử. Đề xuất **Vercel cho Next.js, Render cho hai tiến trình Python cùng PostgreSQL, Cloudflare R2 cho video**. Render cho phép dùng cùng một [Dockerfile](https://render.com/docs/docker) cho [API](https://render.com/docs/deploy-fastapi) và [worker chạy nền](https://render.com/docs/background-workers).

**Dự trù chi phí trước khi tạo dịch vụ.** [Render miễn phí](https://render.com/docs/free) không bao gồm Background Worker. Web Service miễn phí ngủ sau 15 phút không nhận truy cập, PostgreSQL miễn phí hết hạn sau 30 ngày và tệp lưu tại máy chủ có thể mất khi khởi động lại. Hãy tính riêng [API, worker, database](https://render.com/pricing), [dung lượng và thao tác trên R2](https://developers.cloudflare.com/r2/pricing/) và lượt gọi AI. Đo RAM và thời gian ghép phim trước khi chọn cấu hình worker.

## 3. Các bước triển khai sau này

1. **Chuẩn bị bản thử riêng tư.** Đẩy một repo riêng lên GitHub sau khi kiểm tra không chứa khóa và video. Thêm đăng nhập cho tài khoản của bạn trước khi mở API qua Internet. FastAPI xác minh danh tính, kiểm tra quyền trên từng dự án, tệp và job, giới hạn số yêu cầu cùng ngân sách AI. Tham khảo [hướng dẫn kiểm soát truy cập API của OWASP](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html).
2. **Tạo [Render Postgres](https://render.com/docs/postgresql-creating-connecting).** Chọn cùng khu vực với API và worker, ưu tiên khu vực gần người dùng. Đặt URL nội bộ vào `DATABASE_URL` của hai dịch vụ. Cấu hình ứng dụng dùng driver psycopg 3. Lần đầu nên dùng DB thử nghiệm trống và giữ nguyên bản local.
3. **Tạo R2 bucket riêng tư.** Đặt `STORAGE_BACKEND=r2`, endpoint, tên bucket và khóa có quyền phù hợp trên backend. Worker tải file lên R2. API cấp [URL đọc có thời hạn](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) cho người có quyền. Cấu hình [CORS của bucket](https://developers.cloudflare.com/r2/buckets/cors/) cho domain web nếu trình duyệt đọc trực tiếp. Dùng ổ đĩa worker cho tệp tạm trong lúc ghép.
4. **Tạo Web Service trên Render.** Kết nối repo, chọn Docker, đặt [Root Directory](https://render.com/docs/monorepo-support) là `apps/backend`, Dockerfile là `./Dockerfile`. Đặt lệnh chạy trong Dockerfile là `CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port $PORT"]`. Đặt đường dẫn kiểm tra sức khỏe `/health`. Trên gói hỗ trợ, cấu hình [Pre-Deploy Command](https://render.com/docs/deploys) là `alembic upgrade head` cho riêng API.
5. **Tạo Background Worker trên Render.** Dùng cùng repo, thư mục và Dockerfile. Ghi đè Docker Command thành `python -m app.worker`. Sau khi migration thành công, chạy một worker với hai nhà cung cấp ở chế độ mẫu. Kiểm tra nhật ký nhận việc.
6. **Đưa frontend lên Vercel.** Import cùng repo, chọn Next.js và đặt [Root Directory](https://vercel.com/docs/monorepos) là `apps/web`. Đặt `NEXT_PUBLIC_API_BASE_URL` bằng địa chỉ HTTPS của API Render, rồi deploy. Thêm đúng địa chỉ web vào [CORS của FastAPI](https://fastapi.tiangolo.com/tutorial/cors/). Nếu đổi URL API, build lại frontend.
7. **Kiểm tra trên mạng bằng clip mẫu.** Thử truy cập khi chưa đăng nhập, tạo và ghép ba clip khi đã đăng nhập, khởi động lại worker rồi tải phim cũ. Kiểm tra file còn nguyên trên R2. Chỉ bật dịch vụ AI thật sau khi đã thử giới hạn chi phí và xử lý bấm trùng.

Nếu muốn đưa phim cũ từ local lên mạng, hãy sao lưu PostgreSQL và thư mục `D:\PhimAI\storage`, khôi phục vào database trống rồi tải tệp lên R2 theo đúng `storage_key`. Đối chiếu số file và mở thử từng phim trước khi quyết định xử lý bản local.
