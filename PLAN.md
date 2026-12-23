# Quỹ đạo · Kế hoạch hoàn thiện website làm phim AI

**Cập nhật ngày 23/12/2026** · Một người phát triển trên Windows · Next.js, FastAPI và PostgreSQL.

**Đã có lịch sử tư liệu, hàng đợi local và [xuất MP4 trong nền](README.md#xuất-mp4-trong-nền).** Xem [cách so sánh phiên bản](README.md#so-sánh-và-khôi-phục-tư-liệu-của-một-cảnh) và [cách kiểm tra clip](README.md#kiểm-tra-clip-trong-nền). Mốc kế tiếp là 1D, trợ lý kịch bản và lựa chọn mô hình.

**Mục tiêu tiếp theo là duyệt và khôi phục các thay đổi kịch bản trên toàn phim.** Sau đó, thay từng công đoạn thủ công bằng AI. Bạn có thể thử một cảnh, quyết định chất lượng có đáng để làm tiếp rồi mới tạo cả phim.

**Bài thử xuyên suốt** dùng một truyện tiếng Việt, ba cảnh mỗi cảnh 5 giây, khung ngang 16:9 và MP4 720p. Xuất bản thứ nhất, làm lại riêng cảnh 2 và xuất bản thứ hai. Cả hai phim phải tải lại được, cảnh 1 và 3 giữ nguyên. Ba cảnh là ví dụ nghiệm thu. Trình biên tập vẫn hỗ trợ 1–24 cảnh.

## 1. Đang có gì và còn thiếu gì?

| Công đoạn | Đã có trong mã nguồn | Phần còn thiếu |
| --- | --- | --- |
| Viết | Nhập truyện, TXT/Markdown, viết tay, tạo ba cảnh qua Groq khi có khóa, chat sửa một cảnh | Chat toàn phim, so sánh hai hướng kể, lưu đề xuất chưa duyệt, khôi phục cả phân cảnh |
| Quản lý phim | Tự lưu, phát hiện xung đột giữa hai tab, nhân bản, thùng rác, lịch sử văn bản, tư liệu và bản xuất | Khôi phục toàn bộ danh sách cảnh theo phiên bản |
| Chuẩn bị cảnh | Hồ sơ nhân vật, gắn ảnh chân dung, thêm, sao chép, khóa và kéo thả cảnh | Tách/gộp cảnh, bối cảnh dùng chung, AI gợi ý nhân vật, hình ảnh nhất quán |
| Sản xuất | Thư viện ảnh, video và âm thanh, so sánh A/B, worker kiểm tra clip, trang Tác vụ | Tạo ảnh và clip AI, theo dõi chi phí |
| Dựng | Xem trước, tải TXT và WebM trong trình duyệt, xuất MP4 không tiếng trong nền, xem và tải lại từng bản | Cắt ghép nhiều lớp, âm thanh và phụ đề |
| Vận hành | Cài đặt AI, kiểm tra hệ thống, dữ liệu local một người | Tài khoản, tách dữ liệu, triển khai, chia sẻ và thanh toán |

Đối chiếu với [cách chạy hiện tại](README.md), [các migration](apps/backend/migrations/versions/) và [luồng thao tác](docs/LUONG-TAO-PHIM.md). Chỉ đánh dấu một tính năng AI hoàn tất sau khi đã nhận và mở được kết quả thật từ dịch vụ.

## 2. Đường đi ngắn nhất tới phim đầu tiên

| Mốc | Thứ bạn có thể dùng ngay sau mốc này | Ước tính |
| --- | --- | --- |
| 1A · Lưu an toàn | Đổi vị trí cảnh mà vẫn giữ đúng tư liệu và phiên bản | Đã hoàn thành |
| 1B · Tác vụ nền | Đóng tab rồi mở lại để xem kết quả kiểm tra clip | Đã hoàn thành trên local |
| 1C · MP4 đầu tiên | Ghép ba clip thật đã tải lên và tải lại các bản xuất | Đã hoàn thành trên local |
| 1D · Trợ lý kịch bản | Chat toàn phim, duyệt thay đổi và quay về bản trước | 4–7 buổi |
| 2 · Hình ảnh | Duyệt nhân vật, bối cảnh và ảnh từng cảnh trước khi tạo video | 7–12 buổi |
| 3 · Video AI | Tạo clip từng cảnh, chọn bản ưng ý và xuất phim AI | 6–10 buổi |

Ước tính cho một người, mỗi buổi 2–3 giờ, gồm kiểm thử cơ bản. **Từ 1D đến phim dùng AI từ kịch bản đến clip còn khoảng 17–29 buổi**, khoảng 4–6 tuần nếu làm 5 buổi/tuần. Đánh giá lại sau lần gọi video thật đầu tiên. Thời gian học thêm, chờ cấp quyền dịch vụ và phần mở rộng ở mục 4 tính riêng.

## 3. Các việc cần làm cho bản local

### 1A · Bảo vệ dữ liệu khi biên tập

- [x] Sao lưu PostgreSQL và thư mục tư liệu. Khôi phục thử dữ liệu của 9 bảng trước nâng cấp vào schema riêng và so sánh tệp với bản gốc.
- [x] [Lưu dự án](apps/backend/app/studio.py) theo cặp `(project_id, id)`. Chỉ xóa bản ghi đã bỏ, cho phép đổi chỗ hai cảnh trong một giao dịch, giữ kiểm tra `revision`.
- [x] Áp dụng [migration 0002](apps/backend/migrations/versions/0002_scene_versions.py) cho `scene_versions`. Tư liệu đang gắn ở dự án cũ thành bản 1. `scenes.asset_id` giữ lựa chọn hiện tại. [Thư viện](apps/backend/app/media.py) chặn xóa tệp đã lưu trong lịch sử.
- [x] So sánh A/B, phát hai clip cùng lúc và **Dùng bản này**. Giữ lịch sử khi gỡ tư liệu, đổi thứ tự hoặc hoàn tác xóa cảnh. Khi nhân bản dự án, hai phim chọn phiên bản độc lập.

**Đã kiểm chứng** trong [bộ thử trình duyệt](apps/web/tests/studio.spec.ts) với PostgreSQL riêng. Thay clip B bằng D ở cảnh 2, chuyển cảnh lên đầu, sửa tên, tải lại rồi chọn lại B. Hai cảnh còn lại giữ nguyên. Bài thử với ảnh kiểm tra bản sao độc lập, cảnh khóa, xung đột giữa hai tab và tệp được bảo vệ sau khi xóa cảnh.

### 1B · Một tiến trình Python nhận việc từ PostgreSQL

- [x] [Migration 0003](apps/backend/migrations/versions/0003_generation_jobs.py) tạo bảng `generation_jobs`. Một [worker Python](apps/backend/app/worker.py) chạy riêng với FastAPI, mỗi lần xử lý một clip bằng FFprobe.
- [x] [API tác vụ](apps/backend/app/jobs.py) tạo, đọc, hủy và thử lại. Cùng một `request_key` trong dự án trả về cùng công việc. Lưu đầu vào lúc bấm, mã tác vụ bên ngoài, kết quả và lỗi.
- [x] Trang [Tác vụ](http://127.0.0.1:3000/tasks) và trạng thái tại từng cảnh. Lọc theo phim, quay về cảnh gốc, hủy việc đang chờ, thử lại khi an toàn. FFprobe chỉ báo trạng thái vì không cung cấp phần trăm hoàn thành.
- [x] Worker tự nhận lại việc kiểm tra clip khi khởi động lại. Với việc bên ngoài, chỉ cho phép tra cứu theo mã đã lưu. Chuyển sang **Cần kiểm tra** khi thiếu mã hoặc chưa có tích hợp. Không tự gửi yêu cầu tính phí.

**Kiểm thử** · [Bộ thử hàng đợi](apps/backend/check_jobs.py) dùng MP4 thật và PostgreSQL tạm để kiểm tra gửi trùng, hủy, thử lại, đổi tư liệu và gián đoạn sau khi nhận việc. [Bộ thử trình duyệt](apps/web/tests/studio.spec.ts) dùng WebM, đóng tab rồi mở lại kết quả. Quy tắc tra cứu mã bên ngoài được thử với hàm kiểm thử, chưa gọi dịch vụ AI trả phí.

### 1C · Xuất MP4 cơ bản trước khi tích hợp AI video

- [x] [Tổng quan](apps/web/src/components/export-panel.tsx) có kiểm tra hàng loạt, tên cảnh thiếu clip hoặc lỗi, nút **Xuất MP4** và danh sách xem, tải lại. Giữ tùy chọn TXT và WebM.
- [x] [API](apps/backend/app/exports.py) chốt thứ tự, mã tệp, tỉ lệ và thời lượng khi bấm xuất. Clip ngắn cần xác nhận giữ khung hình cuối. [Worker FFmpeg](apps/backend/app/render.py) chuẩn hóa và ghép cắt thẳng thành MP4 H.264, 720p, 24 hình/giây, không tiếng.
- [x] [Migration 0004](apps/backend/migrations/versions/0004_mp4_exports.py) tạo `exports` cho kết quả đã kiểm tra, liên kết công việc và tệp trong `assets`. Worker giải mã để đếm khung hình trước khi lưu và dọn tệp tạm khi lỗi hoặc hết chỗ.
- [x] `export_inputs` và `exports` bảo vệ tệp nguồn và bản xuất trong [Thư viện](apps/backend/app/media.py), kể cả khi người dùng thay hoặc bỏ cảnh.

**Đã kiểm chứng** bằng [bộ thử MP4](apps/backend/check_exports.py) với tệp video và PostgreSQL tạm. Đổi cảnh 2 và tỉ lệ khi worker đang ghép. Tải và giải mã hai phim 15 giây, so sánh màu từng giây và kiểm tra bản đầu vẫn nguyên vẹn. Thử thêm khung vuông, tệp hỏng, giữ hình, hủy, thử lại, khôi phục việc bị gián đoạn và giả lập hết dung lượng. Không gọi AI.

**Phát lại** · Windows MediaPlayer mở được bản ngang 1280×720, nhận đúng thời lượng 15 giây. [Bộ thử Edge](apps/web/tests/studio.spec.ts) kiểm tra đóng tab ngay sau khi gửi WebM ngắn để ghép, mở lại dự án, xem và tải MP4 trên màn hình rộng 375 px. Bản sao dự án dùng chung tư liệu và có lịch sử xuất riêng.

### 1D · Trợ lý kịch bản và lựa chọn mô hình

- [ ] Trong **Kịch bản**, cho chọn phạm vi **Cảnh này** hoặc **Toàn phim**. Tách, gộp cảnh và đề xuất hai kết thúc. Hiển thị phần nào sẽ thay đổi trước khi áp dụng, bỏ qua cảnh đã khóa, kiểm tra lại trên server khi duyệt.
- [ ] Mở rộng `script_versions` để lưu cả danh sách cảnh ở các lần người dùng chốt bản. Lịch sử văn bản cũ vẫn khôi phục được. Lưu đề xuất đang chờ duyệt sau khi đóng tab. Thêm `conversations` khi tách các cuộc trò chuyện, giữ các tin nhắn hiện có.
- [ ] Mở rộng `/settings/ai` cho từng nhu cầu viết, ảnh, video và giọng đọc. Phân biệt **Chưa cấu hình**, **Đã có khóa** và **Đã gọi thành công**. Bắt đầu với Groq cho phần viết. Khóa chỉ nằm ở backend.
- [ ] Thêm `usage_logs` để phân biệt chi phí dự kiến và chi phí đã xác nhận. Mặc định ngân sách trả phí bằng 0. Nếu bật trả phí, giữ phần dự toán trong cùng giao dịch nhận việc và chặn yêu cầu vượt trần. Khi chưa biết giá, không coi là miễn phí.

**Đạt khi** yêu cầu “Đổi đoạn kết thành một cuộc đoàn tụ, giữ nguyên cảnh mở đầu”, xem phần khác biệt, duyệt, mở lại và phục hồi được bản trước. Khi hết hạn mức, vẫn viết và lưu bằng tay được.

### 2 · Duyệt hình trước khi tạo chuyển động

- [ ] **Nhân vật** · AI đọc kịch bản, đề xuất danh sách nhân vật và cảnh xuất hiện. Duyệt trước khi thêm hồ sơ. Cho nhập hoặc tạo ảnh tham chiếu, chọn ảnh chuẩn, cố định trang phục và các đặc điểm cần giữ.
- [ ] **Bối cảnh** · Thêm `/projects/[id]/environments`, bảng `environments` và liên kết với cảnh. Dùng chung địa điểm, ánh sáng, đạo cụ và phong cách. Chỉ thay hành động, góc máy và chi tiết riêng của từng cảnh.
- [ ] **Phân cảnh** · Thử một dịch vụ tạo ảnh từ mô tả. Chỉ bật ảnh tham chiếu khi mô hình hỗ trợ. Cho xem nội dung và ảnh sắp gửi, tạo thử cảnh 2, so sánh A/B rồi chốt. Lưu mô hình, mô tả và tư liệu đầu vào của mỗi lần tạo.
- [ ] Khi kịch bản thay đổi trong lúc AI chạy, đánh dấu kết quả có thể đã cũ. Giữ bản người dùng đang chọn. Sau khi duyệt một ảnh, cho tạo lần lượt các cảnh còn thiếu trong hạn mức.

**Đạt khi** có ba ảnh đã duyệt, người dùng nhận ra cùng nhân vật và bối cảnh qua ba cảnh. Thử lại cảnh 2 chỉ sinh một yêu cầu mới. Nếu nhận diện chưa ổn, có thể thay bằng ảnh tự tải lên.

### 3 · Tạo clip AI và hoàn thành phim

- [ ] Nối chức năng tra cứu mã tác vụ với API của dịch vụ đã chọn. Thử khởi động lại khi dịch vụ đang tạo clip, xác nhận không gửi lệnh tạo lần hai.

- [ ] **Thử một cảnh trước** · Chọn dịch vụ có API phù hợp với tài khoản. Thử chuyển một ảnh đã duyệt thành clip 3–5 giây. Ghi lại thời gian chờ, chi phí, khả năng tải kết quả và mức độ giữ nhân vật. Nếu chưa đạt, tiếp tục dùng clip tải lên.
- [ ] **Tạo video** · Thêm `/projects/[id]/generate`. Chọn ảnh đầu, mô tả chuyển động, góc máy, mô hình và thời lượng được hỗ trợ. Hiện số cảnh và dự toán trước khi gửi. Bổ sung tạo trực tiếp từ văn bản nếu dịch vụ hỗ trợ.
- [ ] **Chọn phiên bản** · Lưu clip về ổ D, kiểm tra tệp, cho so sánh và chọn lại như ở 1A. Kết quả đến muộn không tự thay cảnh đã khóa, đã sửa hoặc đã xóa.
- [ ] **Hoàn thành phim** · Cho chọn những cảnh cần tạo tiếp, theo dõi từng cảnh trong **Tác vụ**, thử lại riêng cảnh lỗi rồi xuất qua 1C. Khi hủy một việc đã gửi, hiển thị trạng thái thực tế do dịch vụ trả về.

**Đạt khi** dùng một truyện mới để tạo và duyệt ba clip AI thật, tải hai bản MP4 theo bài thử đầu tài liệu. Nếu mới ghép được clip tải lên, chỉ đánh dấu hoàn thành 1C.

## 4. Sau khi đã có phim AI đầu tiên

Làm theo thứ tự dưới đây. Ước tính lại sau khi đo thời gian xuất, dung lượng và chi phí thực của một phim.

| Giai đoạn | Việc thực hiện | Điều kiện hoàn thành |
| --- | --- | --- |
| 4A · Dựng | `/projects/[id]/editor` có dòng thời gian nhiều lớp. Cắt đầu/cuối, di chuyển, chuyển cảnh và hoàn tác. Lưu `timeline_tracks`, `timeline_clips`. | Đổi thứ tự và cắt ngắn một cảnh. Mở lại vẫn đúng bản dựng. |
| 4B · Âm thanh | `/projects/[id]/audio` cho thu hoặc tải lời dẫn, tạo giọng AI, ghép nhạc, chỉnh âm lượng và sửa phụ đề. Thêm `voices`, `subtitles`. | Xuất MP4 có tiếng và phụ đề tiếng Việt đúng thời điểm, không bị lệch sau khi cắt cảnh. |
| 4C · Xem và xuất | Tách `/projects/[id]/preview` và `/projects/[id]/export` khi cần toàn màn hình, nhiều tỉ lệ, chất lượng và lịch sử bản dựng. Dùng lại bộ xuất 1C. | Cùng một bản dựng cho hình, tiếng và phụ đề khớp giữa xem thử và MP4. |
| 5A · Tài khoản | Đăng nhập, đăng xuất, hồ sơ `/settings`, vai trò, `users`, chủ sở hữu và hạn mức riêng. Gán dữ liệu local cho tài khoản chủ sau khi sao lưu. | Hai tài khoản thử không thể xem, sửa hoặc tải tệp, tác vụ và phim riêng của nhau kể cả khi biết ID. |
| 5B · Đưa lên mạng | Thử riêng tư với Next.js trên Vercel, FastAPI và worker trên Render, PostgreSQL và kho tệp riêng trên R2. Đo chi phí, tập khôi phục bản sao lưu trước khi mở rộng. | Máy khác đăng nhập, tạo và tải phim được. Khởi động lại dịch vụ vẫn còn đủ dữ liệu và tệp. |
| 6A · Khám phá | `/explore` và `/explore/[id]` cho chủ phim chủ động công khai, thu hồi, chia sẻ và báo cáo nội dung. Thêm lưu yêu thích, sao chép mẫu khi được cho phép. | Dự án mới mặc định riêng tư. Thu hồi chia sẻ sẽ chặn truy cập công khai. |
| 6B · Thu phí nếu cần | Ví lượt dùng, lịch sử nạp/trừ/hoàn với `credits` và `transactions`. Thử giao dịch trong môi trường kiểm thử của đơn vị thanh toán. | Nhận lại cùng thông báo thanh toán vẫn chỉ ghi nhận một lần. Đối soát được từng khoản. |

**Các cải tiến tùy nhu cầu** · Sau mốc 2, thêm bộ ảnh nhân vật chính diện, nghiêng, toàn thân và dùng lại hồ sơ giữa các phim. Khi đã có nhiều lựa chọn, bổ sung kho mô tả mẫu `prompt_templates` và trang quản lý `ai_providers`, `ai_models`. Không cần tạo sẵn các bảng này để tích hợp dịch vụ đầu tiên.

## 5. Kiểm tra trước khi đánh dấu xong từng mốc

- [ ] Thử trên dự án mới và bản sao dự án cũ. Thay đổi schema bằng migration mới, giữ nguyên `0001_studio`. Kiểm tra cả tệp thật và dữ liệu trong PostgreSQL.
- [ ] Chạy [kiểm thử backend và giao diện](README.md#kiểm-thử-và-cấu-trúc). Tách schema, thư mục tạm và vô hiệu hóa khóa dịch vụ trong thử nghiệm tự động. Chạy thử dịch vụ thật riêng với hạn mức đã chọn.
- [ ] Trên máy tính và điện thoại, kiểm tra màn hình trống, đang xử lý, mất mạng, lỗi và thành công. Duy trì giao diện Quỹ đạo. Chỉ hiện tác vụ, chi phí và tiến độ dựa trên dữ liệu thật.
- [ ] Cập nhật README về cách dùng, ghi kết quả nghiệm thu và đánh dấu những việc đã kiểm chứng trong tài liệu này.

**Tài liệu liên quan** · [Cài môi trường và dự kiến triển khai](docs/LOCAL-VA-DEPLOY.md) · [Phác thảo kỹ thuật ban đầu](docs/THIET-KE.md) · [Kế hoạch cũ để đối chiếu](docs/KE-HOACH-BAN-DAU.md).
