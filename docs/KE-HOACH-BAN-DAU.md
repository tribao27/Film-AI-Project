# Bản lưu · Kế hoạch ban đầu cho website làm phim AI

> Tài liệu này ghi lại phương án trước khi triển khai Quỹ đạo. Các mốc, giá tham khảo và mục chưa đánh dấu dưới đây thuộc bản cũ. Theo dõi công việc còn lại trong [kế hoạch hiện hành](../PLAN.md).

**Mục tiêu đầu tiên là tải được một phim ngắn do bạn tự chọn cảnh.** Bạn nhập một ý tưởng bằng tiếng Việt, xem bản chia cảnh, sửa từng cảnh, tạo clip, chọn bản ưng ý rồi ghép thành MP4. Khi mở lại dự án, bạn có thể làm lại riêng cảnh 2 mà vẫn giữ cảnh 1 và 3.

**Đã triển khai Quỹ đạo.** [README](../README.md) mô tả tám trang, PostgreSQL và cách chạy hiện tại. Các mốc bên dưới là kế hoạch ban đầu cho các chức năng tạo clip AI, worker và MP4. Xem [luồng tạo phim](LUONG-TAO-PHIM.md).

## 1. Bản đầu tiên sẽ làm được gì?

Hãy thử với ý tưởng *“Một chiếc thuyền giấy mắc kẹt sau cơn mưa, rồi tìm được đường ra sông.”* Dùng chung mô tả *thuyền giấy màu vàng, phố nhỏ sau mưa, nắng chiều dịu* cho cả ba cảnh. Bạn có thể sửa từng dòng trước khi tốn tiền tạo video.

| Thời gian | Cảnh | Mô tả hình ảnh và chuyển động để tạo clip |
| --- | --- | --- |
| 0–5 giây | Mở đầu | Cận cảnh chiếc thuyền vàng mắc ở một chiếc lá. Máy quay ngang mặt nước. |
| 5–10 giây | Chuyển biến | Một giọt nước rơi làm chiếc lá xoay đi. Máy quay bám theo thuyền vừa thoát ra. |
| 10–15 giây | Kết | Máy quay nâng dần, để lộ con sông rộng phản chiếu nắng chiều. Thuyền trôi về phía xa. |

Đề xuất giới hạn bản thử ở **3 cảnh × 5 giây, khung ngang 16:9, MP4 720p, chưa có âm thanh**. Cắt thẳng giữa các cảnh. Giới hạn này giúp bạn kiểm tra chất lượng hình ảnh và mạch kể chuyện trước khi đầu tư vào công cụ dựng phim. Việc lặp lại mô tả chung giúp định hướng phong cách, nhưng AI vẫn có thể vẽ chiếc thuyền khác nhau giữa các cảnh.

Ý tưởng tham khảo từ [Dreamina](https://dreamina.capcut.com/tools/text-to-video-ai) là nhập mô tả, tạo một đoạn video và xem các kết quả. Điểm cần tập trung cho dự án này là quản lý **cả phim** và chọn phiên bản từng cảnh.

## 2. Chỉ cần hai màn hình

1. **Dự án của tôi** tại `/` hiển thị tên phim, lần sửa gần nhất, số cảnh đã có clip và nút **Tạo phim mới**. Mở lại một phim sẽ đi thẳng vào phòng dựng.
2. **Phòng dựng** tại `/projects/[id]` chứa ý tưởng, phong cách chung, ba thẻ cảnh, vùng xem thử và nút xuất phim. Trên màn hình nhỏ, xếp các phần theo chiều dọc.

```text
Phim của tôi  /  Thuyền giấy                            Đã lưu
Ý tưởng      [ Một chiếc thuyền giấy... ]     [ Gợi ý 3 cảnh ]
Phong cách   [ Thuyền vàng, phố nhỏ sau mưa, nắng chiều dịu ]

Danh sách cảnh                 Cảnh 2 · Chuyển biến
1  Mở đầu       ✓ Bản 1        [           Xem clip          ]
2  Chuyển biến  ● Đang tạo     [ Mô tả cảnh và chuyển động... ]
3  Kết          ○ Chưa tạo     [ Lưu ]  [ Tạo clip 5 giây ]
                               Các bản đã tạo  [ Bản 1 ] [...]

Đã chọn 1/3 cảnh                    [ Ghép phim ]  [ Tải MP4 ]
```

- **Gợi ý 3 cảnh** trả về bản nháp. Người dùng xem, sửa rồi bấm **Dùng bản nháp**. Có thể tự viết nếu AI chia cảnh chưa tốt.
- **Tạo clip** chỉ chạy cho cảnh đang mở. Khi có bản mới, cho xem trước và chọn **Dùng bản này**. Giữ bản đã chọn cho tới khi người dùng đổi.
- **Ghép phim** chỉ bật khi đủ ba clip đã chọn. Hiển thị lý do nếu còn thiếu, chẳng hạn *“Hãy chọn clip cho cảnh 3”*. Sau khi ghép thành công, bật **Tải MP4**.

## 3. Công nghệ nên chọn

| Phần | Chạy trên máy | Khi cần đưa lên mạng |
| --- | --- | --- |
| Giao diện | Next.js App Router, TypeScript, Tailwind CSS, npm | Vercel, thư mục `apps/web` |
| API lưu dữ liệu và nhận yêu cầu | Python, FastAPI, Pydantic | Render Web Service |
| Tiến trình xử lý nền (worker) | Cùng source Python với API, chạy riêng, dùng FFmpeg để tạo clip mẫu và ghép phim | Render Background Worker |
| Cơ sở dữ liệu | PostgreSQL 17 cài trực tiếp trên Windows, SQLAlchemy để đọc ghi, Alembic để quản lý thay đổi bảng | Render Postgres |
| Tệp video | Thư mục `D:\PhimAI\storage` dùng chung cho API và worker | Cloudflare R2, bucket riêng tư |

Chỉ dùng **một kho Git**. Next.js gọi FastAPI. FastAPI lưu yêu cầu vào PostgreSQL rồi trả mã công việc cho giao diện. Worker nhận việc, tạo video và lưu tệp. Nhờ vậy bạn có thể đóng tab rồi mở lại xem kết quả. Với một người dùng và một worker, chưa cần thêm Redis, Celery hay WebSocket.

## 4. Thứ tự thực hiện

Mỗi buổi ước tính 2–3 giờ. Đây là mốc tham khảo để chia việc, có thể dài hơn nếu bạn vừa học Python hoặc PostgreSQL vừa làm. Xong mỗi hàng hãy chạy thử điều kiện ở cột cuối rồi mới đi tiếp.

| Mốc | Dự kiến | Việc cần làm theo thứ tự | Điều kiện hoàn thành |
| --- | --- | --- | --- |
| 0 · Khởi động | 1–2 buổi | Cài Python và PostgreSQL trên Windows, tạo kho Git và hai thư mục ứng dụng, chạy Next.js và FastAPI | Trang web gọi được API và hiện “Đã kết nối cơ sở dữ liệu” |
| 1 · Lưu dự án | 2–3 buổi | Tạo bảng dự án và cảnh, làm màn hình danh sách, form tạo phim và phòng dựng | Nhập ý tưởng, lưu, khởi động lại rồi mở đúng phim cũ |
| 2 · Chia cảnh | 1–2 buổi | Hiện ba ô mở đầu, chuyển biến, kết trên giao diện. Nhập thủ công, lưu và đổi thứ tự | Sửa riêng cảnh 2, đổi thứ tự rồi tải lại trang vẫn đúng |
| 3 · Tạo clip mẫu | 2–3 buổi | Thêm bảng công việc và tệp, chạy worker. Dùng FFmpeg tạo clip màu có mã cảnh và số phiên bản | Tạo hai bản cho cảnh 2, chọn lại bản đầu. Cảnh 1 và 3 giữ nguyên |
| 4 · Xuất phim local | 1–2 buổi | Chuẩn hóa clip, ghép đúng thứ tự, xem thử và tải MP4 | Mở tệp bằng trình phát ngoài trình duyệt, thấy đủ ba cảnh, dài khoảng 15 giây |
| 5 · Nối AI thật | 2–4 buổi | Nối AI chia cảnh trước. Sau đó thử tạo một clip thật, kiểm tra giá và chất lượng rồi mới thử cả phim | Một ý tưởng mới tạo được bản chia cảnh và ba clip AI, có thể chọn lại từng bản rồi xuất phim |
| 6 · Kiểm thử | 1–2 buổi | Thử lỗi mạng, bấm hai lần, tắt worker, mở lại dự án, kiểm tra giới hạn chi phí | Không mất bản đã chọn, không tự gửi lại yêu cầu có thể bị tính phí hai lần |

**Mốc 0–4 mất khoảng 7–12 buổi** để có bản chạy từ đầu đến cuối với clip mẫu. **Cả giai đoạn dự kiến 10–18 buổi**, chưa tính thời gian đưa lên mạng. Chế độ mẫu chỉ kiểm tra quy trình. Chất lượng phim AI được đánh giá ở mốc 5.

## 5. Cách kiểm soát chi phí AI

- Mặc định dùng chế độ mẫu. Sau khi tải đủ công cụ và thư viện, có thể chạy thử mà không cần khóa API, GPU chuyên dụng hay tài khoản cloud.
- Khi đã ghép được phim, thử [Gemini với đầu ra có cấu trúc](https://ai.google.dev/gemini-api/docs/structured-output) để nhận ba cảnh và [Runway Text to Video](https://docs.dev.runwayml.com/guides/using-the-api/) để tạo clip. Đây là hai lựa chọn đề xuất, có thể thay riêng từng dịch vụ. Ứng dụng vẫn chạy trên máy nhưng nội dung gửi cho AI thật sẽ đi qua Internet.
- Ví dụ với `seedance2_5` 720p chỉ nhập văn bản, [bảng giá Runway](https://docs.dev.runwayml.com/guides/pricing/) niêm yết 30 credit mỗi giây, 0,01 USD mỗi credit khi lập kế hoạch ngày 20/12/2026. Một clip 5 giây khoảng **1,50 USD**, ba clip khoảng **4,50 USD**. Làm lại một cảnh thêm khoảng **1,50 USD**. Chưa gồm AI chia cảnh, thuế, lưu trữ và hosting. Kiểm tra lại model, quyền truy cập và giá trước khi bật.
- Chỉ bật chế độ thật khi đã đặt hạn mức. Hiện giá dự tính trước khi bấm, thử một cảnh, kiểm tra chi phí thực tế. Nút **Ghép phim** chỉ dùng các file đã có, không gọi AI lần nữa.

## 6. Tiến độ thực hiện

- [x] Cài môi trường Windows. Tạo `apps/web` và `apps/backend`.
- [x] Chạy PostgreSQL và FastAPI. Tạo `GET /health` kiểm tra kết nối và quyền tạo bảng.
- [x] Hiển thị kết quả thật trên Next.js. Mô phỏng mất kết nối và khôi phục trong kiểm thử trình duyệt.
- [x] Khởi tạo Git để lưu phiên bản đầu.
- [ ] Mốc 1 · Thêm migration và chức năng **tạo và mở lại một dự án**.

**Các tính năng có thể để sau** gồm đăng nhập nhiều người, thanh toán, thư viện cộng đồng, tạo nhân vật từ ảnh tham chiếu, lồng tiếng, phụ đề và trình dựng kéo thả. Trước khi mở ứng dụng qua Internet, cần bổ sung xác thực và giới hạn truy cập như trong [kế hoạch triển khai](LOCAL-VA-DEPLOY.md).
