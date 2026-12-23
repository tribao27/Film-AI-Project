# Quỹ đạo · Từ cốt truyện đến phim ngắn

Tài liệu này mô tả thứ tự thao tác khi làm phim. Xem [kế hoạch thực hiện](../PLAN.md) để biết thứ tự phát triển, ước tính và cách nghiệm thu.

## 1. Bản đang chạy

[Quỹ đạo](../README.md) đã có quản lý phim, biên tập, hồ sơ nhân vật, lưu tư liệu và cài đặt. Chọn viết tay để dựng từ chính câu chữ của mình, hoặc GPT-OSS để tạo ba cảnh và chat sau khi cấu hình Groq. Ảnh và clip do bạn chọn từ thư viện. Có thể tải kịch bản TXT, tạo WebM từ ảnh và clip hoặc ghép MP4 từ clip. Cả hai loại video đều chưa có tiếng.

Ở **Phân cảnh**, gắn MP4 hoặc WebM và bấm **Kiểm tra clip**. [Worker local](../README.md#kiểm-tra-clip-trong-nền) đọc kích thước, thời lượng và codec của tệp. Theo dõi trong **Tác vụ** và chọn **Mở cảnh** để quay lại cảnh gốc.

Ở **Tổng quan → Phim MP4**, kiểm tra các clip còn lại trong một lần bấm. Sửa cảnh bị thiếu clip hoặc lỗi tệp. Xác nhận giữ khung hình cuối nếu clip ngắn. Chọn [Xuất MP4](../README.md#xuất-mp4-trong-nền) rồi xem và tải lại ở **Bản đã xuất**. Muốn dùng clip khác, thay ở **Phân cảnh** và xuất thêm một bản.

## 2. Thử nghiệm

Gõ “An bước ra phố khi trời vừa tạnh. Cô nghe thấy giọng mình trong một cuộn băng. An mở máy phát khi trời sáng.” Chọn Viết tay và 15 giây để nhận ba cảnh. Tạo nhân vật An, gắn vào các cảnh rồi chọn ảnh hoặc video. Thử đổi thời lượng cảnh 2 thành 4 giây, cảnh 3 thành 6 giây. Kiểm tra thứ tự và thời lượng bản xuất.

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

### Mốc 1 · Đã có cơ sở dữ liệu và giao diện

Mỗi dự án mới được lưu trực tiếp qua FastAPI. Nhập dự án cũ từ trình duyệt là tùy chọn. Các endpoint dùng tiền tố /api/v1. Khi hai tab chỉnh sửa trùng dự án, máy chủ từ chối phiên bản cũ và cho phép tải lại.

Trong **Phân cảnh**, gắn ảnh hoặc clip rồi chọn **Thay tư liệu**. Mở **Phiên bản tư liệu** để so sánh hai bản A/B và chọn **Dùng bản này**. Bạn có thể đổi thứ tự cảnh hoặc nhân bản phim mà vẫn giữ được các bản của từng cảnh. Xem [hướng dẫn thao tác](../README.md#so-sánh-và-khôi-phục-tư-liệu-của-một-cảnh).

### Mốc 2 · Duyệt hình trước khi sinh chuyển động

Tạo một mục **Nhân vật và bối cảnh** dùng chung cho phim. Cho phép chốt tên, trang phục, đạo cụ, màu sắc và ảnh tham chiếu. Mỗi cảnh chỉ mô tả điều thay đổi. Gợi ý để biên kịch trả thêm mô tả hình ảnh và chuyển động tách riêng. Dùng ảnh do người dùng cung cấp hoặc thử tạo ảnh cho riêng cảnh đã chọn.

- Thêm nút **Tạo ảnh** bên cạnh **Thay tư liệu** và đưa ảnh tạo được vào danh sách phiên bản để so sánh A/B. Khi sửa truyện, đánh dấu ảnh có thể đã cũ và giữ bản được chọn đến khi người dùng thay thế.
- Đã có thể tải clip lên từ công cụ bên ngoài. Chuẩn hóa định dạng và kiểm tra thời lượng bằng FFmpeg trước khi ghép.
- **Đạt khi** cả ba cảnh giữ nhận diện nhân vật ở mức người dùng chấp nhận. Thử lại cảnh 2 không phát sinh yêu cầu mới cho cảnh 1 và 3.

### Mốc 3 · Tạo một clip AI thật

Tách bộ chọn **Mô hình video** khỏi **Mô hình kịch bản**. Người dùng chọn ảnh, chuyển động máy, thời lượng và xem giới hạn trước khi xác nhận. Thử một cảnh 3–5 giây ở độ phân giải thấp nhất mà dịch vụ hỗ trợ. Với ngân sách 0, khi hết lượt hãy dừng và cho phép dùng ảnh tĩnh hoặc clip tải lên.

- FastAPI ghi vào `generation_jobs` và trả HTTP 202 kèm mã việc. Một tiến trình Python xử lý lần lượt, lưu mã tác vụ của nhà cung cấp và cập nhật trạng thái. Giao diện đọc `GET /api/v1/jobs/{id}`. Tránh bấm hai lần tạo ra hai yêu cầu bằng một `request_key` cho mỗi thao tác.
- Hiển thị **Đang chờ → Đang tạo → Sẵn sàng** hoặc **Thất bại**. Nếu mất kết nối sau khi gửi, kiểm tra trạng thái cũ trước khi thử lại. Hiển thị nguyên nhân và nút thử lại ngay tại cảnh lỗi.
- Mỗi kết quả tạo một dòng `assets` và một tệp riêng ở `D:\PhimAI\storage`. Khi người dùng chọn bản B mới đổi `scenes.asset_id`. Giữ thông tin mô hình, phiên bản kịch bản, prompt và chi phí ước tính trên từng lần tạo.
- **Đạt khi** có thể đóng tab, mở lại, xem clip và chọn phiên bản cũ. Tắt dịch vụ giữa chừng không làm mất tệp đã chọn.

### Mốc 4 · Ghép, chỉnh âm thanh và xuất

Chốt danh sách mã clip theo đúng thứ tự tại lúc nhấn **Xuất**. Dùng FFmpeg đưa các clip về cùng kích thước, tốc độ khung hình và định dạng rồi ghép thành MP4. Khởi đầu bằng ba đoạn 5 giây, 720p, cắt thẳng. Sau khi khớp hình, thêm lời dẫn, phụ đề riêng có thể sửa, nhạc có quyền sử dụng và điều chỉnh âm lượng. Lưu lịch sử bản xuất để tải lại.

**Đạt khi** thay cảnh 2 và xuất lại tạo được phim thứ hai, phim cũ vẫn xem được. Mở bằng trình phát ngoài trình duyệt, kiểm tra đúng thứ tự, không méo khung và thời lượng khớp bản dựng.

### Sau khi có phim hoàn chỉnh

Người dùng đã có thể thêm và khóa cảnh. Tách hoặc gộp cảnh và chat toàn phim để so sánh hai kết thúc nằm ở mốc 1D. Trước khi mở cho người khác, thêm đăng nhập, quyền sở hữu dự án, hạn mức từng tài khoản và cơ chế xóa dữ liệu. Chặn các yêu cầu AI vượt ngân sách ngay trên backend. Có thể triển khai Next.js trên Vercel, FastAPI và worker trên Render theo [kế hoạch deploy](LOCAL-VA-DEPLOY.md). Bản hiện tại dành cho local.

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
