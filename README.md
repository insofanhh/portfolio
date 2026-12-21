# Portfolio Studio

Next.js 16 (App Router), React 19, TypeScript. Portfolio Việt–Anh, trang sơ yếu lý lịch, tải CV PDF và trang quản trị riêng tại `/admin`.

## Chạy local

1. `npm install`
2. `npm run admin:setup` — nhập mật khẩu từ 10–128 ký tự. Công cụ tạo `ADMIN_PASSWORD_HASH` và `ADMIN_SESSION_SECRET` trong `.env.local`; không lưu mật khẩu gốc.
3. `npm run dev`
4. Mở `http://127.0.0.1:3000/admin`, đăng nhập, chỉnh sửa rồi **Lưu thay đổi**.

Không có mật khẩu mặc định. Nếu đã chạy website trước khi thiết lập, khởi động lại để nạp cấu hình. Đổi mật khẩu bằng `npm run admin:setup -- --rotate`, rồi khởi động lại; các phiên cũ hết hiệu lực.

Dữ liệu đã lưu nằm trong `.data/profile` ở môi trường phát triển, được dùng chung bởi `/`, `/en`, `/so-yeu-ly-lich`, `/en/profile` và các nút tải CV. Người xem nhận nội dung mới khi mở hoặc tải lại trang; không cần push code hay deploy lại sau mỗi lần sửa nội dung. Giao diện công khai không có thanh Chỉnh sửa, Xem trước hay Gửi HR; vào quản trị bằng cách gõ thêm `/admin` sau domain.

## Triển khai Vercel

1. Project → Storage → kết nối **PRIVATE Vercel Blob**. SDK dùng `BLOB_STORE_ID` cùng thông tin OIDC do Vercel cấp, hoặc `BLOB_READ_WRITE_TOKEN` phía máy chủ. Giữ kho đã dùng cho link HR cũ để các link đó tiếp tục hoạt động.
2. Chạy `npm run admin:setup` trên máy cá nhân. Trong Vercel → Settings → Environment Variables, thêm **hai giá trị** `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET` từ `.env.local` cho môi trường Production. Không đặt tiền tố `NEXT_PUBLIC_` cho các biến này.
3. Redeploy để nạp cấu hình. Mở `https://<domain>/admin` và đăng nhập bằng mật khẩu đã chọn ở bước 2.
4. Chỉnh sửa và Lưu thay đổi. Những lần lưu tiếp theo không yêu cầu redeploy.

`NEXT_PUBLIC_SITE_URL` đặt theo domain công khai để tạo canonical/hreflang. Không đặt `PROFILE_STORAGE_DIR` hay `SHARE_STORAGE_DIR` trên Vercel; không dùng ổ tạm serverless. Có thể dùng kho khác cho Preview để việc thử nghiệm không thay đổi nội dung Production.

Nếu chưa thiết lập quản trị, website vẫn hiển thị hồ sơ mặc định từ `lib/profile.ts`. `/admin` hiển thị hướng dẫn và từ chối đăng nhập. Nếu kho đã cấu hình nhưng mất kết nối, website báo lỗi; không tự thay thế dữ liệu bằng hồ sơ mặc định hoặc ghi đè hồ sơ đang lưu.

## Triển khai Node riêng

- Chạy `npm run build`, sau đó `npm start`.
- Thiết lập các biến quản trị như trên và `PROFILE_STORAGE_DIR` là đường dẫn tuyệt đối trên ổ đĩa bền vững, riêng tư, giữ qua restart/redeploy. Có thể dùng Private Vercel Blob thay cho ổ đĩa.
- Giữ `SHARE_STORAGE_DIR` trên ổ đĩa bền vững để đọc các snapshot HR cũ, hoặc tiếp tục dùng kho Blob cũ.
- Sao lưu thư mục dữ liệu/kho lưu trữ, không đặt dữ liệu dưới `public` hoặc trong thư mục build. API cần chạy trên cùng domain với website.
- Xem các biến cấu hình trong `.env.example`. `.env.local`, `.data`, thông tin đăng nhập và ảnh QA không được commit.

## Quản lý nội dung

Trang `/admin` có các tab Thông tin, Dự án, Kinh nghiệm, Sơ yếu lý lịch, Liên kết. Nội dung tiếng Việt và tiếng Anh được lưu cùng nhau. Tên riêng, ảnh, công nghệ và liên kết dùng chung. Bản dịch trống dùng nội dung gốc; công cụ báo các mục còn thiếu bản dịch.

Ảnh đại diện, ảnh website dự án và logo được xử lý trước khi lưu. JPG/PNG/WebP tối đa 8 MB mỗi tệp; có giới hạn tổng dung lượng ảnh và hồ sơ. Nút lưu bị khóa trong lúc xử lý ảnh hoặc đang gửi dữ liệu.

Thông tin trống được ẩn trên giao diện công khai. Sơ yếu lý lịch hỗ trợ học vấn (thời gian, chuyên ngành, xếp loại), chứng chỉ, sở thích, đam mê, tính cách, sức khỏe, hôn nhân, gia đình và mục tùy chỉnh. Tắt Hiển thị sơ yếu lý lịch sẽ giữ dữ liệu trong quản trị và bản sao riêng, nhưng loại khỏi HTML, API công khai và dữ liệu dùng để tạo CV. Các snapshot cũ vẫn phản ánh trạng thái tại thời điểm tạo.

Dự án hỗ trợ vai trò, khách hàng, mô tả, công nghệ, kết quả, liên kết và ảnh website. Trên 3 dự án chuyển thành carousel: desktop 3, tablet 2, mobile 1; mũi tên phía dưới, dot ở giữa, mobile có thể vuốt. Hàng logo và toolkit tự cuộn khi tràn. Hiệu ứng xuất hiện khi cuộn tôn trọng thiết lập giảm chuyển động.

HR tải CV PDF trực tiếp từ thanh điều hướng, không mở trình chỉnh sửa. CV A4 có văn bản chọn được, font tiếng Việt, link bấm được và phân trang tự động; tiếng Anh dùng nội dung tương ứng. Thứ tự: giới thiệu → kỹ năng → kinh nghiệm → học vấn → chứng chỉ → dự án. Sức khỏe, hôn nhân và gia đình không đưa vào CV. Chủ sở hữu tùy chỉnh PDF ở tab Liên kết.

## Nhập dữ liệu, sao lưu và khôi phục

- Tab Liên kết → **Nhập bản sao** để nhập JSON; hoặc **Nhập bản nháp trên thiết bị** để chuyển bản nháp localStorage cũ. Hai thao tác chỉ điền biểu mẫu; kiểm tra rồi bấm **Lưu thay đổi** mới công khai. Không tự động lấy bản nháp cũ khi truy cập homepage.
- **Xuất bản sao** tải toàn bộ dữ liệu biểu mẫu, kể cả thay đổi chưa lưu và thông tin riêng đang ẩn. Có thể dùng khi lỗi lưu hoặc xung đột phiên bản.
- Mỗi lần lưu giữ lại 5 phiên bản trước đó, bao gồm dữ liệu riêng. Chọn phiên bản ở Lịch sử & khôi phục để phục hồi; thao tác tạo phiên bản mới và giữ bản vừa thay thế trong lịch sử.
- Nếu hai tab cùng sửa, phiên cũ nhận thông báo xung đột và giữ nguyên biểu mẫu. Xuất bản sao nếu cần rồi bấm Tải dữ liệu mới nhất.
- Có cảnh báo khi đóng/tải lại trang đang sửa dở. Nếu phiên đăng nhập hết hạn, đăng nhập lại ngay trên trang để tiếp tục lưu biểu mẫu đang nhập.

Link `?s=...` và `#p=...` đã gửi trước đây vẫn đọc được, giữ nội dung riêng của snapshot; cập nhật hồ sơ hiện tại không thay đổi chúng. API tạo link mới `/api/shares` trả 410. Dữ liệu canonical được lưu riêng ở `portfolio-admin/v1/current-profile.json`; snapshot cũ vẫn ở `portfolio-shares/v1/`.

## Quyền truy cập

Quản trị chỉ tải hồ sơ riêng sau khi xác thực phía máy chủ; mọi API đọc riêng và ghi dữ liệu đều kiểm tra phiên. Phiên cookie HttpOnly, SameSite Strict, Secure trên HTTPS, hết hạn sau 8 giờ. Đổi mật khẩu hoặc khóa phiên sẽ vô hiệu hóa phiên cũ. Yêu cầu ghi phải cùng origin. Giới hạn chung 20 lần thử đăng nhập mỗi 15 phút lưu trong kho để áp dụng giữa các instance. `/admin` không được lập chỉ mục, không nằm trong menu công khai.

Biểu mẫu đăng nhập gửi bằng POST cả khi JavaScript chưa tải, bị chặn hoặc đang tắt. Mật khẩu không đưa vào URL. Các URL `?password=...` do biểu mẫu cũ tạo được chuyển về `/admin`. Cần bật JavaScript để sử dụng các tab và lưu thông tin trong trình chỉnh sửa; trang hiển thị hướng dẫn nếu JavaScript đang tắt.

Ghi Blob dùng ETag từ metadata của tệp, kiểm tra trước và sau khi đọc nội dung để tránh ghép dữ liệu cũ với phiên bản mới. Mã ETag yếu/thiếu/khác của phản hồi tải JSON không dùng để ghi đè. Ghi có điều kiện vẫn chặn các phiên đã cũ; lỗi quyền hoặc kết nối được giữ riêng và ghi log đã che thông tin xác thực. Đọc private Blob bỏ qua cache CDN. Lưu ổ đĩa dùng khóa và đổi tên tệp nguyên tử. Các trang công khai dựng động, API trả no-store; không có bước xuất bản hay link HR mới.

## Kiểm thử

Sau `npm run build`:

- `node tests/admin-store.cjs`: lưu bền vững, restart, Blob giả lập, ghi đồng thời, dữ liệu ẩn, lịch sử và phục hồi.
- `node tests/blob-update.cjs`: ETag tải JSON yếu/thiếu/khác metadata, lưu lặp hồ sơ lớn, xung đột thật, lỗi quyền, tạo tệp đồng thời và giữ nguyên tốc độ đọc công khai.
- `node tests/admin-setup.cjs`: tạo/đổi mật khẩu, giữ cấu hình có sẵn và không lưu mật khẩu gốc.
- `node tests/admin-ui.cjs`: khởi động production server riêng ở cổng 3035; kiểm thử đăng nhập, quyền truy cập, lưu giữa trình duyệt, VI/EN, nhập/xuất JSON, upload ảnh, xung đột, hết phiên, phục hồi, mobile, CV, link cũ và restart. Dữ liệu thử nằm trong `.data`; không thay đổi hồ sơ thật. Yêu cầu Playwright và Chrome; có thể đặt `PLAYWRIGHT_MODULE` đến module Playwright, `ADMIN_TEST_PORT` đến cổng trống.
- `node tests/sharing.cjs`, `node tests/share-store.cjs`, `node tests/share-blob.cjs`, `node tests/i18n.cjs`, `node tests/cv-pdf.cjs`: hồi quy schema, snapshot, dịch thuật và CV.
- `npx tsc --noEmit`: kiểm tra kiểu dữ liệu.

Trên Windows/OneDrive nếu thư mục build đang khóa, dùng thư mục output mới: đặt `NEXT_BUILD_DIR=.next-admin-production` rồi chạy build/start hoặc admin-ui với cùng biến. Bỏ trống biến này trên Vercel.
