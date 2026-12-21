# Khung source và thiết kế dữ liệu

[Về kế hoạch chính](../PLAN.md) · [Chạy local và triển khai](LOCAL-VA-DEPLOY.md)

**Bản phác thảo kỹ thuật ban đầu.** [Schema Quỹ đạo đang dùng](../apps/backend/migrations/versions/0001_studio.py) và [README](../README.md) mô tả bản đã triển khai. Các tên bảng, API và số mốc bên dưới thuộc [kế hoạch ban đầu](KE-HOACH-BAN-DAU.md). Khi triển khai tiếp, theo [PLAN.md](../PLAN.md) để giữ dữ liệu hiện có và thử xuất MP4 bằng tư liệu thật.

## 1. Một thao tác đi qua hệ thống như thế nào?

Khi bạn bấm **Tạo clip** cho cảnh 2, trình duyệt chỉ cần biết yêu cầu đã được lưu và mã công việc là gì. Việc chờ AI và xử lý video giao cho một tiến trình Python riêng, gọi là worker.

```text
Trình duyệt với Next.js  ── gửi yêu cầu, hỏi trạng thái ──►  FastAPI
                                                              │
                                                         đọc và ghi
                                                              ▼
                                                         PostgreSQL
                                                              ▲
                                                     nhận việc, lưu kết quả
                                                              │
AI tạo cảnh hoặc video  ◄──── gọi khi bật chế độ thật ──  Python worker
                                                              │
                                                          FFmpeg
                                                              │
                                                   D:\PhimAI\storage hoặc R2
```

FastAPI đọc thông tin tệp từ PostgreSQL. Khi xem video trên máy, FastAPI phục vụ file từ thư mục dùng chung. Trên mạng, API kiểm tra quyền rồi cấp đường dẫn R2 có thời hạn để trình duyệt phát video trực tiếp.

## 2. Cấu trúc dự kiến của một kho Git

Tạo dần theo từng mốc của [kế hoạch ban đầu](KE-HOACH-BAN-DAU.md). Ngày đầu chỉ cần trang chủ, hàm gọi API, `main.py`, kết nối database và cấu hình môi trường. Các tên dưới đây là đề xuất cho lúc hoàn thành giai đoạn 1.

```text
phim-AI/
├── PLAN.md
├── docs/
├── .gitignore
└── apps/
    ├── web/
    │   ├── package.json
    │   ├── package-lock.json
    │   ├── .env.example
    │   └── src/
    │       ├── app/
    │       │   ├── layout.tsx
    │       │   ├── page.tsx          # Danh sách phim, tạo dự án
    │       │   └── projects/[id]/page.tsx
    │       ├── components/           # Nút, hộp thoại, trình phát dùng chung
    │       ├── features/
    │       │   ├── projects/         # Form ý tưởng và danh sách dự án
    │       │   ├── storyboard/       # Thẻ cảnh, đổi thứ tự, chọn clip
    │       │   └── export/           # Ghép phim, xem và tải kết quả
    │       └── lib/
    │           ├── api.ts            # Gọi FastAPI và xử lý lỗi
    │           └── types.ts          # Kiểu dữ liệu của API
    └── backend/
        ├── Dockerfile                # Thêm khi chuẩn bị deploy trên Render
        ├── requirements.txt
        ├── .env.example
        ├── alembic.ini
        ├── migrations/versions/      # Lịch sử thay đổi cấu trúc DB
        ├── tests/
        └── app/
            ├── main.py               # Khởi tạo FastAPI, CORS, /health
            ├── worker.py             # Chạy bằng python -m app.worker
            ├── config.py             # Đọc cấu hình từ môi trường
            ├── db.py                 # Mở kết nối và giao dịch
            ├── models.py             # Bảng SQLAlchemy
            ├── schemas.py            # Dữ liệu vào, ra với Pydantic
            ├── api/                  # projects.py, scenes.py, jobs.py, assets.py
            ├── services/             # storyboard.py, generation.py, export.py
            ├── providers/            # mock.py, gemini.py, runway.py
            └── storage/              # local.py, r2.py, chỉ chứa mã đọc ghi file
```

**Cách tìm chỗ sửa code** · Muốn đổi giao diện chọn bản thì sửa `features/storyboard/`. Muốn đổi điều kiện cho phép ghép phim thì sửa `services/export.py`. Muốn đổi hãng tạo video thì thêm một tệp trong `providers/`. API và worker cùng dùng các hàm trong `services/`, cùng một bộ bảng và một lịch sử migration.

## 3. Lưu những gì trong PostgreSQL?

Dùng bốn bảng. Tạo `projects` và `scenes` ở mốc 1. Thêm `jobs`, `assets` và liên kết chọn clip ở mốc 3. Mỗi bảng dùng `id` kiểu UUID làm khóa chính và có `created_at`. Dùng `timestamptz` cho thời điểm, `text` cho mô tả, số nguyên cho thứ tự và thời lượng tính theo mili giây.

| Bảng | Trường chính ngoài khóa và thời điểm tạo | Ý nghĩa |
| --- | --- | --- |
| `projects` | `title`, `idea`, `style_prompt`, `aspect_ratio`, `updated_at` | Một phim. Phong cách chung chứa chi tiết nhân vật, bối cảnh và màu sắc cần giữ giữa các cảnh. |
| `scenes` | `project_id`, `position`, `title`, `prompt`, `duration_ms`, `selected_asset_id` có thể trống, `updated_at` | Mỗi dòng là một cảnh có thể sửa. Con trỏ tới clip đang dùng độc lập với các lần sinh clip. |
| `jobs` | `project_id`, `scene_id` có thể trống, `kind`, `status`, `request_key`, `provider`, `provider_task_id`, `input_json`, `result_json`, `error_message`, `updated_at` | Mỗi lần yêu cầu AI chia cảnh, tạo clip hoặc ghép phim. Lưu đầu vào tại lúc bấm. Kết quả chia cảnh là bản nháp JSON. |
| `assets` | `project_id`, `scene_id` có thể trống, `job_id`, `kind`, `storage_key`, `mime_type`, `duration_ms`, `size_bytes` | Mỗi dòng là một tệp đã hoàn tất. Clip gắn với cảnh. Phim xuất ra gắn với dự án, để trống `scene_id`. |

**Các quan hệ cần giữ**

- Một dự án có nhiều cảnh, công việc và tệp. Dùng khóa ngoại và ràng buộc duy nhất `(project_id, position)`. Đổi thứ tự cả ba cảnh trong một giao dịch, kiểm tra trùng vị trí khi kết thúc giao dịch.
- Một cảnh có nhiều clip nhưng chỉ chọn tối đa một clip. Chỉ cho chọn `asset` loại `clip` thuộc đúng dự án và đúng cảnh. Thêm khóa ngoại `selected_asset_id` sau khi tạo bảng `assets`.
- Một công việc có thể chưa tạo file hoặc tạo một file. Đặt `UNIQUE(job_id)` trên `assets`. Bản nháp chia cảnh không cần file. Lưu `input_json` và `result_json` kiểu JSONB. Không lưu khóa API hay URL ký tạm vào đó.
- Tạo chỉ mục cho `jobs(status, created_at)` và `assets(scene_id, created_at)`. Đặt `UNIQUE(project_id, request_key)` để cùng một thao tác gửi lại trả về cùng công việc.
- Khi bật AI trả phí, thêm `estimated_cost_usd` và `actual_cost_usd` kiểu `numeric` vào `jobs`. Trước khi nhận yêu cầu, cộng chi phí đã biết với phần dự trù cho các việc chưa chốt phí trong ngày. Kiểm tra và giữ ngân sách trong cùng giao dịch tạo job. Từ chối nếu vượt trần đã cấu hình hoặc chưa biết cách ước tính giá.

### Ví dụ làm lại cảnh 2

Các mã ngắn bên dưới dùng để minh họa. Giả sử ba cảnh đã chọn clip A, B và C. Bạn tạo thêm bản D cho cảnh 2.

| Thao tác | Clip được chọn theo thứ tự | Điều xảy ra |
| --- | --- | --- |
| Tạo lại cảnh 2 | A, B, C | Thêm một job. Khi thành công, thêm tệp D. Nếu thất bại, vẫn xem được B. |
| Bấm **Dùng bản D** | A, D, C | Chỉ cập nhật `selected_asset_id` của cảnh 2. |
| Bấm **Ghép phim** | A, D, C | Ghi danh sách mã tệp A, D, C theo thứ tự vào `jobs.input_json`. |
| Đổi lại B trong lúc ghép | A, B, C | Lần xuất đang chạy vẫn dùng A, D, C. Muốn có phim A, B, C thì xuất một bản mới. |

Khi sửa prompt, hiển thị cảnh báo nếu clip đã chọn được tạo từ mô tả cũ. Mỗi lần tạo dùng một đường dẫn mới. Không ghi đè file chỉ vì số thứ tự cảnh thay đổi.

```text
projects/{project_id}/scenes/{scene_id}/{asset_id}.mp4
projects/{project_id}/exports/{asset_id}.mp4
```

Đó là giá trị `storage_key`. Khi chạy local, nối khóa này với thư mục `D:\PhimAI\storage` lấy từ `STORAGE_ROOT`. Trên R2 dùng nguyên khóa đối tượng. PostgreSQL chỉ giữ thông tin mô tả tệp. Khi sao lưu cần cả dữ liệu PostgreSQL và các tệp video.

## 4. API tối thiểu

Dùng tiền tố `/api/v1` cho các đường dẫn trong bảng. Riêng `GET /health` ở cấp gốc để báo API và DB sẵn sàng. Mở `/docs` của FastAPI để thử từng thao tác trước khi nối giao diện.

| Phương thức và đường dẫn | Hành vi |
| --- | --- |
| `POST /projects`, `GET /projects` | Tạo phim từ tên và ý tưởng, xem danh sách phim |
| `GET /projects/{id}`, `PATCH /projects/{id}` | Mở lại phim gồm cảnh, các bản clip, job hiện tại, bản xuất. Sửa tên, ý tưởng hoặc phong cách chung |
| `POST /projects/{id}/drafts` | Gợi ý ba cảnh. Trả mã job để xem bản nháp trước khi lưu |
| `PUT /projects/{id}/scenes` | Lưu ba cảnh lần đầu hoặc đổi thứ tự bằng ID hiện có. Không tự xóa clip cũ khi sửa |
| `PATCH /scenes/{id}` | Sửa prompt, tiêu đề hoặc chọn clip đã tạo |
| `POST /scenes/{id}/clips` | Tạo một phiên bản clip từ nội dung đã lưu của cảnh và phong cách chung |
| `POST /projects/{id}/exports` | Kiểm tra đủ clip, lưu danh sách đã chọn theo thứ tự và đưa việc ghép vào hàng đợi |
| `GET /jobs/{id}` | Trả trạng thái, lỗi dễ hiểu hoặc kết quả. Bản nháp có ba cảnh, việc tạo file có mã tệp |
| `GET /assets/{id}/content` | Đọc file local hỗ trợ tua video, hoặc chuyển hướng tới URL tạm trên R2 |

## 5. Từ ý tưởng đến ba cảnh

Ở mốc 2, Next.js hiển thị ba ô trống để tự viết và lưu trực tiếp bằng `PUT /projects/{id}/scenes`. Đến mốc 3, thêm nút **Gợi ý 3 cảnh** và thử với bản nháp cố định trong `mock.py`. Đến mốc 5, thay nguồn bản nháp bằng AI. Cả hai cách đều cho phép sửa trước khi lưu.

Ví dụ yêu cầu gửi cho AI chia cảnh khi đã bật dịch vụ thật

> Hãy chuyển ý tưởng của tôi thành đúng ba cảnh nối tiếp, mỗi cảnh quay liên tục trong 5 giây. Cảnh đầu giới thiệu tình huống, cảnh hai có một thay đổi nhìn thấy được, cảnh ba thể hiện kết quả. Giữ nguyên đặc điểm chủ thể, thời điểm và phong cách chung. Mỗi cảnh có một hành động chính, một góc máy và một chuyển động máy. Không dùng lời thoại hay chữ trên hình.

Gửi kèm `idea` và `style_prompt` từ dự án. Yêu cầu trả về danh sách có `position`, `title`, `prompt` và `duration_ms` cho từng cảnh. Backend dùng Pydantic kiểm tra đủ ba vị trí 1, 2, 3, nội dung có chữ và thời lượng mỗi cảnh là 5.000 mili giây. Bản nháp lỗi không ghi đè nội dung đã lưu.

Ở bước tạo clip, ghép mô tả chung và prompt của đúng cảnh được chọn. Lưu cả nội dung cuối cùng đã gửi, tên model, thời lượng và khung hình vào `jobs.input_json` để có thể so sánh hai phiên bản sau này.

## 6. Xử lý video và lỗi

1. Giao diện lưu thay đổi rồi tạo một `request_key` cho lần bấm. Khóa nút khi yêu cầu đang gửi. Nếu mạng lỗi, gửi lại cùng khóa. Bấm chủ động **Tạo bản mới** sẽ có khóa mới.
2. API xác thực dữ liệu, ghi job `queued`, trả HTTP `202` kèm `job_id`. Giao diện hỏi lại FastAPI mỗi 2–3 giây khi có việc đang chạy và dừng khi hoàn tất. Mở lại dự án thì đọc job từ DB.
3. Một worker nhận lần lượt từng job, đổi sang `running` trong giao dịch ngắn rồi kết thúc giao dịch trước khi xử lý video. Có thể dùng [khóa hàng của PostgreSQL](https://www.postgresql.org/docs/current/sql-select.html) với `FOR UPDATE SKIP LOCKED` nếu có nhiều tiến trình nhận việc.
4. Khi dùng AI thật, lưu mã tác vụ của hãng ngay khi nhận được. Theo [hướng dẫn Runway](https://docs.dev.runwayml.com/api-details/sdks/), kiểm tra tác vụ cách nhau ít nhất 5 giây và tăng khoảng chờ khi gặp lỗi. [Link kết quả Runway có hạn](https://docs.dev.runwayml.com/assets/outputs/), nên tải ngay về kho riêng.
5. Khi ghép, dùng `ffprobe` kiểm tra đầu vào. FFmpeg đưa từng clip về H.264, yuv420p, 1280×720, 24 hình/giây, cùng cơ sở thời gian, bỏ âm thanh, giữ tỉ lệ bằng cách thêm viền nếu cần. Sau đó [ghép các file cùng định dạng](https://ffmpeg.org/ffmpeg-formats.html#concat). Kiểm tra thời lượng và khả năng phát trước khi ghi `assets` và chuyển job sang `succeeded`.
6. Khi lỗi, lưu `failed` cùng lý do. Nếu worker khởi động lại, tiếp tục kiểm tra tác vụ đã có mã. Nếu có khả năng hãng đã nhận yêu cầu tính phí nhưng chưa lưu được mã, đánh dấu `needs_review` để kiểm tra lịch sử trước khi gửi mới. Không tự gọi lại lệnh tạo video trong trường hợp này.

## 7. Các ca kiểm thử nên có

- [ ] Ý tưởng trống hoặc bản nháp thiếu cảnh bị từ chối. Có thể sửa ba cảnh thủ công khi AI gặp lỗi.
- [ ] Đổi vị trí hai cảnh rồi tải lại trang. Thứ tự và các bản clip đi theo đúng ID cảnh.
- [ ] Gửi cùng `request_key` hai lần chỉ có một job. Chọn clip của phim khác bị từ chối.
- [ ] Cố tình làm hỏng lần tạo thứ hai của cảnh 2. Clip cũ vẫn phát và vẫn xuất phim được.
- [ ] Không ghép khi thiếu clip. Khi đủ clip, xác nhận đúng thứ tự và thời lượng khoảng 15 giây, kể cả khi thay lựa chọn giữa lúc xuất.
- [ ] Chạy bộ kiểm thử tự động với nhà cung cấp giả lập. Các bài thử này không phát sinh phí AI.
