# Từ cốt truyện đến phim ngắn

**Mục tiêu của bản đầu** là để một người có ý tưởng xem được nhịp kể của ba cảnh, sửa riêng cảnh chưa ổn và mang bản dựng về máy. Chọn sẵn **15 giây, 16:9, phong cách điện ảnh**. Khi mở lần đầu, người dùng chỉ cần viết vài dòng và nhấn **Tạo phân cảnh**.

[Thử trên máy](http://127.0.0.1:3000) · [Cách chạy](../README.md) · [Thiết kế PostgreSQL và API](THIET-KE.md) · [Hình minh họa](HINH-ANH.md)

## 1. Trải nghiệm có thể thử ngay

| Người dùng muốn | Thao tác | Kết quả |
| --- | --- | --- |
| Có ý tưởng ban đầu | Xem một phim ở **Cảm hứng sáng tạo**, chọn **Dùng cốt truyện** hoặc bấm **Gợi ý cho tôi** | Truyện mẫu được đưa vào ô nhập, vẫn sửa được trước khi tạo. Mục **Khám phá** cho phép lọc theo yêu thích. |
| Viết truyện riêng | Dán tối đa 4.000 ký tự hoặc nhập tệp TXT, Markdown | Chọn mô hình viết, phong cách, tỉ lệ 16:9, 9:16 hoặc 1:1 và thời lượng 9, 15 hoặc 30 giây. Có thể nhấn Ctrl+Enter. |
| Lên kịch bản | Chọn **Bản mẫu** hoặc **GPT-OSS** rồi bấm **Tạo phân cảnh** | Tạo một dự án mới với tên phim và ba cảnh. Mỗi cảnh có mô tả, góc máy, thời lượng và ảnh minh họa có sẵn. |
| Làm việc với trợ lý | Chọn một cảnh, nhập yêu cầu hoặc chọn gợi ý nhanh | Đọc đề xuất, chọn **Áp dụng** hoặc **Bỏ qua**. Nếu đã sửa cảnh trong lúc chờ, yêu cầu đề xuất mới. |
| Dựng lại | Sửa trực tiếp tên, hành động, góc máy, thời lượng từ 2 đến 15 giây mỗi cảnh. Dùng mũi tên để đổi vị trí. | Có thể hoàn tác một lần sửa cảnh trong phiên. **Thay ảnh** nhận JPG, PNG, WebP tối đa 12 MB và lưu bản thu gọn. |
| Thử một kết thúc khác | Vào **Dự án của tôi**, nhân bản rồi sửa cảnh cuối | Bản gốc được giữ riêng. Trong **Cốt truyện**, chọn **Lưu cốt truyện** để chỉ sửa phần truyện, hoặc **Tạo lại** để về ô nhập và tạo dự án khác. |
| Xem và lưu kết quả | Phát thử, tua, bật phụ đề, xem toàn màn hình rồi chọn **Xuất phim** | Tải kịch bản TXT hoặc WebM ghép ảnh tĩnh, có tùy chọn phụ đề, chưa có tiếng. Giữ tab hiển thị đến khi tải xong. |

**Hai chế độ viết.** Bản mẫu chạy bằng quy tắc trong trình duyệt. Với truyện tự nhập, công cụ chia câu và thêm gợi ý khi thiếu cảnh. Cảnh có thể rút ngắn còn 600 ký tự, bản truyện gốc vẫn được giữ trong dự án. Các nút như **Thêm mưa** áp dụng mẫu dựng sẵn. Văn bản tự nhập không khớp quy tắc trở thành lời cảnh đề xuất. GPT-OSS dùng Groq để viết, hiểu yêu cầu tự do và phản hồi theo ngữ cảnh. Cả hai chế độ đều dùng ảnh minh họa từ thư viện có sẵn cho đến khi bạn thay ảnh.

**Lưu bản nháp.** Dự án bắt đầu tự lưu vào IndexedDB sau khi tạo phân cảnh. Trước khi rời trang, chờ **Đã lưu trên máy**. Dùng lại cùng trình duyệt, hồ sơ và địa chỉ `http://127.0.0.1:3000`. Truy cập qua `localhost`, chuyển máy hoặc xóa dữ liệu trang có thể khiến bản cũ không còn hiển thị. TXT và WebM là đầu ra để đọc hoặc xem. Chúng chưa phải bản sao lưu đầy đủ có thể nhập lại. PostgreSQL hiện chỉ phục vụ kiểm tra kết nối.

## 2. Một buổi dựng thử với “Tín hiệu cuối cùng”

> Giữa Sài Gòn năm 2089, một nữ giao liên nhận được cuộn băng từ chính mình trong tương lai. Cô có đến bình minh để phát đi tín hiệu cuối cùng.

| Mốc | Người xem thấy gì | Câu hỏi để duyệt |
| --- | --- | --- |
| 0–5 giây | An mặc áo đỏ, dừng xe giữa phố đêm khi nghe tiếng gọi. | Khán giả nhận ra nhân vật chính chưa? |
| 5–10 giây | Ánh xanh từ cuộn băng soi lên mắt An. Cô nghe lời nhắc phải lên mái nhà. | Chi tiết nào khiến cô phải hành động ngay? |
| 10–15 giây | Trên mái nhà, An bấm nút khi trời vừa sáng. | Khung cuối có trả lời câu hỏi mở đầu không? |

**Thử với Bản mẫu.** Chọn cảnh 2 → **Cận cảnh** → **Áp dụng**. Đổi thời lượng cảnh 2 thành 4 giây, cảnh 3 thành 6 giây. Chọn lại cảnh 1 để phát từ đầu. Xuất TXT để kiểm tra lời cảnh và góc máy, xuất WebM để kiểm tra nhịp cắt.

**Thử với GPT-OSS.** Chọn cảnh 2 và nhắn “Giữ áo đỏ và cuộn băng. Bỏ lời thoại. Để khán giả hiểu thời hạn qua một đồng hồ đếm ngược.” Sau khi duyệt, nhắn tiếp “Rút mô tả vừa rồi xuống 12 từ, giữ góc máy.” Cảnh 1 và 3 phải giữ nguyên. Thay đổi mô tả hiện chỉ cập nhật kịch bản và phụ đề. Cần thay ảnh để hình ảnh phản ánh nội dung mới.

## 3. Luồng mở rộng nên làm theo thứ tự nào?

```mermaid
flowchart TD
  A[Nhập truyện và chọn mô hình viết] --> B[Chia thành 3 cảnh]
  B --> C[Chat hoặc sửa trực tiếp từng cảnh]
  C --> D{Duyệt kịch bản?}
  D -->|Sửa tiếp| C
  D -->|Đồng ý| E[Chọn hình tham chiếu cho nhân vật và cảnh]
  E --> F[Xem bản dựng ảnh tĩnh]
  F --> G{Cần chuyển động?}
  G -->|Để sau| H[Lưu bản nháp hoặc tải bản thử]
  G -->|Có| I[Duyệt hạn mức và tạo một clip thử]
  I --> J{Chọn phiên bản clip}
  J -->|Thử lại cảnh này| I
  J -->|Dùng bản này| K[Tạo các cảnh còn lại rồi ghép phim]
  K --> L[Xem toàn bộ và xuất MP4]
  L -->|Muốn thay một cảnh| C
```

### Mốc 1 · Lưu dự án bền vững

Làm trước khi thêm nhiều nhà cung cấp AI. Bổ sung **Lưu lên máy chủ** cho từng bản nháp. Người dùng chủ động chọn dự án cần chuyển. Giữ bản trình duyệt cho đến khi tải lại từ API và đối chiếu đủ ba cảnh. Bổ sung thông báo **Đang lưu**, **Đã đồng bộ**, **Lưu trên thiết bị** và **Thử lại** khi mất kết nối.

- Dùng Alembic tạo `projects` và `scenes` theo [thiết kế dữ liệu](THIET-KE.md). Bổ sung `projects.script_model`, `projects.revision`, `scenes.camera`. Mỗi cảnh có UUID cố định độc lập với vị trí. Dùng `revision` để phát hiện một tab khác vừa lưu.
- Lưu hội thoại vào `messages(id, project_id, scene_id, role, body, model, created_at)`. Lưu quyết định áp dụng hoặc bỏ qua cùng phiên bản cảnh tương ứng. Chỉ gửi phần ngữ cảnh cần thiết cho lần chat tiếp theo.
- Ưu tiên `POST /projects`, `GET /projects/{id}`, `PUT /projects/{id}/scenes` và `PATCH /scenes/{id}` dưới `/api/v1`. Với ảnh người dùng, cần lưu tệp và tham chiếu `assets` trước khi báo đồng bộ xong.
- **Đạt khi** mở lại bằng hồ sơ trình duyệt khác trên máy local vẫn thấy đúng ảnh, thứ tự, thời lượng, hội thoại và dự án gốc. Tắt PostgreSQL rồi sửa thử, bật lại và đồng bộ không mất nội dung.

### Mốc 2 · Duyệt hình trước khi sinh chuyển động

Tạo một mục **Nhân vật và bối cảnh** dùng chung cho phim. Cho phép chốt tên, trang phục, đạo cụ, màu sắc và ảnh tham chiếu. Mỗi cảnh chỉ mô tả điều thay đổi. Gợi ý để biên kịch trả thêm mô tả hình ảnh và chuyển động tách riêng. Dùng ảnh do người dùng cung cấp hoặc thử tạo ảnh cho riêng cảnh đã chọn.

- Thêm nút **Tạo ảnh** bên cạnh **Thay ảnh**, nút **Giữ ảnh này** và chế độ so sánh A/B. Khi sửa truyện, đánh dấu ảnh có thể đã cũ và giữ bản được chọn đến khi người dùng thay thế.
- Cho phép **Tải clip lên** để người làm phim dùng được cả tệp lấy từ công cụ bên ngoài. Chuẩn hóa định dạng và kiểm tra thời lượng bằng FFmpeg trước khi ghép.
- **Đạt khi** cả ba cảnh giữ nhận diện nhân vật ở mức người dùng chấp nhận. Thử lại cảnh 2 không phát sinh yêu cầu mới cho cảnh 1 và 3.

### Mốc 3 · Tạo một clip AI thật

Tách bộ chọn **Mô hình video** khỏi **Mô hình kịch bản**. Người dùng chọn ảnh, chuyển động máy, thời lượng và xem giới hạn trước khi xác nhận. Thử một cảnh 3–5 giây ở độ phân giải thấp nhất mà dịch vụ hỗ trợ. Với ngân sách 0, khi hết lượt hãy dừng và cho phép dùng ảnh tĩnh hoặc clip tải lên.

- FastAPI tạo `jobs` và trả HTTP 202 kèm mã việc. Một tiến trình Python xử lý lần lượt, lưu mã tác vụ của nhà cung cấp và cập nhật trạng thái. Giao diện đọc `GET /api/v1/jobs/{id}`. Tránh bấm hai lần tạo ra hai yêu cầu bằng một `request_key` cho mỗi thao tác.
- Hiển thị **Đang chờ → Đang tạo → Sẵn sàng** hoặc **Thất bại**. Nếu mất kết nối sau khi gửi, kiểm tra trạng thái cũ trước khi thử lại. Hiển thị nguyên nhân và nút thử lại ngay tại cảnh lỗi.
- Mỗi kết quả tạo một dòng `assets` và một tệp riêng ở `D:\PhimAI\storage`. Khi người dùng chọn bản B mới đổi `selected_asset_id`. Giữ thông tin mô hình, phiên bản kịch bản, prompt và chi phí ước tính trên từng lần tạo.
- **Đạt khi** có thể đóng tab, mở lại, xem clip và chọn phiên bản cũ. Tắt dịch vụ giữa chừng không làm mất tệp đã chọn.

### Mốc 4 · Ghép, chỉnh âm thanh và xuất

Chốt danh sách mã clip theo đúng thứ tự tại lúc nhấn **Xuất**. Dùng FFmpeg đưa các clip về cùng kích thước, tốc độ khung hình và định dạng rồi ghép thành MP4. Khởi đầu bằng ba đoạn 5 giây, 720p, cắt thẳng. Sau khi khớp hình, thêm lời dẫn, phụ đề riêng có thể sửa, nhạc có quyền sử dụng và điều chỉnh âm lượng. Lưu lịch sử bản xuất để tải lại.

**Đạt khi** thay cảnh 2 và xuất lại tạo được phim thứ hai, phim cũ vẫn xem được. Mở bằng trình phát ngoài trình duyệt, kiểm tra đúng thứ tự, không méo khung và thời lượng khớp bản dựng.

### Sau khi có phim hoàn chỉnh

Ưu tiên thêm cảnh, tách hoặc gộp cảnh, khóa cảnh đã duyệt và chat toàn phim để so sánh hai kết thúc. Trước khi mở cho người khác, thêm đăng nhập, quyền sở hữu dự án, hạn mức từng tài khoản và cơ chế xóa dữ liệu. Chặn các yêu cầu AI vượt ngân sách ngay trên backend. Có thể triển khai Next.js trên Vercel, FastAPI và worker trên Render theo [kế hoạch deploy](LOCAL-VA-DEPLOY.md). Bản hiện tại dành cho local.

## 4. Chọn dịch vụ khi muốn thử miễn phí

Đối chiếu tài liệu ngày **20/12/2026**. Kiểm tra lại hạn mức tài khoản trước khi dùng. Hạn mức có thể thay đổi và không bảo đảm hoàn thành cả phim trong ngày.

| Nhu cầu | Gợi ý và giới hạn | Tình trạng trong dự án |
| --- | --- | --- |
| Viết truyện, chia cảnh và chat tiếng Việt | [Groq Free Plan](https://console.groq.com/docs/rate-limits) liệt kê GPT-OSS 20B và 120B. Bắt đầu với 20B, thử 120B trên cùng câu chuyện nếu cần so sánh. Tài liệu nêu 10 yêu cầu/phút và 100 yêu cầu/ngày cho mỗi dòng, kèm giới hạn token. | Đã có kết nối qua FastAPI. Cần khóa riêng để gọi thật. |
| Tạo ảnh cho từng cảnh | [FLUX.1 schnell](https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/) trên [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) có phần dùng miễn phí 10.000 Neurons mỗi ngày dùng chung. Neuron là đơn vị tính tài nguyên, số ảnh tùy kích thước và mô hình. | Đề xuất cho mốc 2. |
| Tạo chuyển động từ ảnh | Thử [Wan 2.2 I2V rCM trên Hugging Face](https://huggingface.co/spaces/linoyts/wan2-2-i2v-rCM). [ZeroGPU](https://huggingface.co/docs/hub/spaces-zerogpu) cấp tài khoản Free 5 phút GPU mỗi ngày. Con số này tính thời gian xử lý, độ dài video đầu ra có thể ngắn hơn rất nhiều. Có hàng chờ, Space có thể tạm dừng. | Thử nghiệm ở ngoài website trước. Chưa tích hợp tạo video thật. |
| Dùng GPU máy cá nhân | [Wan 2.1 T2V 1.3B](https://huggingface.co/Wan-AI/Wan2.1-T2V-1.3B) công bố cần 8,19 GB VRAM ở cấu hình tham chiếu. Máy đang phát triển có 4 GB VRAM. | Ưu tiên dùng GPU từ xa, dành máy cho lập trình, xem và ghép phim. |

**Thử gọi API video.** Chọn một ảnh tự tạo, không nhạy cảm. Mở Space, chạy thủ công một lần và xem video có giữ được nhân vật không. Nếu phù hợp, mở **Use via API**, lấy tên hàm và tham số của chính Space đó, dùng `gradio_client` trong worker Python theo [hướng dẫn chính thức](https://huggingface.co/docs/hub/spaces-api-endpoints). Dùng token Hugging Face ở backend khi cần. Kiểm tra quyền sử dụng đầu ra và điều kiện vận hành trước khi đưa vào sản phẩm. [Inference Providers](https://huggingface.co/docs/inference-providers/pricing) có chính sách thanh toán riêng, tài khoản Free hiện không kèm tín dụng tháng.

**Bật AI viết kịch bản.** Lấy [khóa Groq](https://console.groq.com/keys), đặt `GROQ_API_KEY` trong `apps/backend/.env` rồi khởi động lại Uvicorn. Mở `GET /api/v1/storyboard/models` để kiểm tra backend đã đọc cấu hình. Giá trị `true` chỉ cho biết đã có khóa. Lần tạo thật mới xác nhận dịch vụ chấp nhận khóa. Khi chọn GPT-OSS và nhấn gửi, Groq nhận văn bản truyện, cài đặt, các cảnh, chỉ dẫn và tối đa bốn tin gần đây của cùng mô hình khi biên tập. Ảnh cá nhân không nằm trong yêu cầu này. Giữ khóa ở backend và tránh ghi nội dung truyện vào log.

## 5. Đánh giá trước khi làm thêm tính năng

Thử ba truyện gồm một truyện có sẵn, một ý tưởng một câu và một truyện tự viết dài. Quan sát xem người dùng có thể tự tạo bản nháp, hiểu ảnh nào là mẫu, sửa riêng cảnh 2, quay lại bản cũ, mở dự án sau khi tải lại trang và tải tệp xem được hay không. Chỉ mở rộng số cảnh khi sáu thao tác này đủ rõ. Với video AI, ghi thêm thời gian chờ, số lần phải tạo lại và chi phí cho mỗi clip được giữ.
