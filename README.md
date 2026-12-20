# Portfolio Studio

Next.js 16 (App Router), React 19, TypeScript. Portfolio song ngữ Việt–Anh, responsive, logo SVG, toolkit tự cuộn và section fade-in. Nội dung mặc định là hồ sơ Anh Ha được chủ website cung cấp qua bản sao JSON.

## Chạy local

1. npm install
2. npm run dev
3. Chỉnh sửa → Lưu thay đổi → Gửi HR. Website lưu bản sao trên server và trả link /?s=<mã 22 ký tự>.

Bản nháp vẫn ở localStorage. Bản chia sẻ nằm trong .data/shares/, không được commit lên Git. Link dùng được giữa các trình duyệt kết nối cùng server; link localhost không mở được từ máy HR bên ngoài.

Cùng nội dung tạo cùng link. Sửa nội dung tạo link mới; bản chia sẻ cũ giữ nguyên. Các link #p=... cũ vẫn hoạt động. Có thể nhập/xuất bản nháp JSON trong tab Liên kết.

## Chạy production trên máy chủ Node riêng

- Link ngắn cần API server: npm run build, sau đó npm start.
- Đặt SHARE_STORAGE_DIR thành đường dẫn tuyệt đối trên **ổ đĩa bền vững**, giữ lại qua restart/redeploy; các instance phải dùng chung thư mục này.
- Không dùng ổ tạm của serverless hoặc thư mục build để lưu hồ sơ. API production trả 503 khi chưa cấu hình nơi lưu, thay vì tạo link sẽ mất dữ liệu.
- Sao lưu và bảo vệ thư mục lưu trữ. Khôi phục đúng thư mục để giữ link cũ.
- Host phải phục vụ cả trang web và /api/shares cùng origin.
- Cấu hình mẫu: .env.example. Không commit .env.local hoặc dữ liệu hồ sơ.
- Đây là Next.js Node server, không còn là static export. Bản Sites đã xuất bản trước đây vẫn là bản tĩnh cũ; không đóng gói thư mục out/ cũ để phát hành thay đổi này. Vercel được hỗ trợ qua Blob theo hướng dẫn bên dưới; Cloudflare/Sites vẫn cần adapter và kho lưu trữ phù hợp.
- Người nhận phải có quyền truy cập website nếu hosting đang riêng tư.


## Production trên Vercel

1. Deploy phiên bản code có tích hợp @vercel/blob.
2. Vào Vercel Dashboard → project portfolio → Storage → Create Database → Blob.
3. Chọn access **Private**, tạo kho và kết nối đúng project cho môi trường **Production** (thêm Preview nếu cần).
4. Giữ tên biến môi trường mặc định. SDK dùng BLOB_STORE_ID với OIDC do Vercel quản lý, hoặc BLOB_READ_WRITE_TOKEN khi dùng token tĩnh. Không đặt tiền tố NEXT_PUBLIC_.
5. Redeploy để deployment nhận kết nối/biến môi trường mới.
6. Mở website production → Gửi HR → tạo link → mở link trong cửa sổ riêng tư.

Không đặt SHARE_STORAGE_DIR=/tmp trên Vercel: dữ liệu tạm không phải kho bền vững. Khi có kết nối Blob, API tự ưu tiên Blob; local không có kết nối vẫn lưu file như trước. Không tự chuyển sang disk khi Blob lỗi.

Hồ sơ lưu trong kho Private ở portfolio-shares/v1/<id>.json. Website chỉ trả hồ sơ qua API cho người có link; không đưa token hoặc URL kho ra trình duyệt. Các bản local chưa tự chuyển lên Blob; hãy tạo lại link bằng đúng hồ sơ trên website production. Không xóa hoặc đổi kho nếu muốn giữ các link đã gửi.

Tài liệu chính thức: https://vercel.com/docs/vercel-blob/using-blob-sdk
Kiểm tra adapter: node tests/share-blob.cjs (mock SDK; không upload dữ liệu). Cần kiểm tra thật sau khi kết nối kho trên Vercel.
## API

- POST /api/shares: nhận hồ sơ hợp lệ, lưu snapshot bất biến, trả {id,path}.
- GET /api/shares/:id: trả {profile}; 400 cho mã sai, 404 khi không tồn tại, 503 khi kho lưu trữ lỗi.
- Không có API liệt kê, chỉnh sửa hay xóa snapshot. ID là 22 ký tự từ SHA-256 của nội dung; không coi ID là cơ chế xác thực.
- Người có link và quyền truy cập website có thể xem toàn bộ snapshot. Không có tài khoản quản trị riêng; API tạo snapshot phục vụ người có quyền truy cập website.
- Giới hạn request 400 KB, nội dung chữ hồ sơ 40.000 ký tự, 12 dự án và 12 kinh nghiệm; ảnh có giới hạn dung lượng riêng.

## Kiểm tra

- node tests/sharing.cjs: tương thích link dài, Unicode và validation.
- node tests/share-store.cjs: lưu bền qua process mới, snapshot bất biến, ghi đồng thời, cấu hình production.
- node tests/share-api.cjs http://127.0.0.1:3000: kiểm tra API trên server đang chạy bằng hồ sơ mẫu tổng hợp (tạo hai bản ghi thử trong kho).
- npm run build: compile và TypeScript.
- Chưa kiểm thử tương tác trình duyệt. WebMCP start_portfolio_editing chỉ bật trên trình duyệt hỗ trợ.

## Sơ yếu lý lịch

Trang `/so-yeu-ly-lich` liên kết từ footer, dùng chung bản nháp với portfolio. Chọn Chỉnh sửa → Sơ yếu lý lịch để nhập thông tin cá nhân, sở thích, đam mê, tính cách, giá trị sống, hôn nhân, sức khỏe, gia đình và tối đa 12 mục tùy chỉnh. Mọi trường đều tùy chọn; thông tin, thành viên và nhóm mục trống luôn được ẩn trên trang hiển thị. Thành viên gia đình có thêm trường Học vấn.

Xuất/nhập JSON bao gồm sơ yếu lý lịch. Gửi HR tạo bản chụp của cả hai trang; liên kết qua lại giữ nguyên mã chia sẻ. Những thay đổi sau đó chỉ xuất hiện ở link mới. Hồ sơ và link cũ không có sơ yếu lý lịch vẫn hoạt động.

Ảnh đại diện: chọn Tải ảnh lên trong trình chỉnh sửa (JPG/PNG/WebP tối đa 8 MB). Ảnh được cắt vuông, thu nhỏ và lưu cùng bản nháp, bản sao JSON và snapshot HR. Xóa ảnh để trở lại chữ viết tắt.

Hồ sơ mặc định nằm trong `lib/profile.ts`, bao gồm thông tin liên hệ, dự án, kinh nghiệm và ảnh từ bản sao của chủ website. Người truy cập lần đầu ở cả hai trang dùng hồ sơ này; bản nháp đã lưu trên thiết bị và link HR tiếp tục dùng dữ liệu riêng. Bản sao hiện không có sơ yếu lý lịch nên phần đó để trống.

Logo dự án: Chỉnh sửa → Dự án → Logo các dự án đã góp mặt. Thêm tối đa 12 logo, tải ảnh JPG/PNG/WebP hoặc dán link ảnh, thêm link dự án tùy chọn và đổi thứ tự. Ảnh upload giữ tỉ lệ và nền trong suốt. Hàng logo nằm trong mục 02, chỉ chạy liên tục từ phải qua trái khi tràn chiều rộng; hover/focus dừng để bấm link, người dùng giảm chuyển động có thể cuộn ngang. Hàng chỉ hiển thị ảnh logo trên nền tối đồng bộ với website, có đường phân cách giữa các logo; tên dự án và icon link không hiển thị. Nếu chưa cấu hình riêng, danh sách chỉnh sửa lấy tên/link từ các dự án nổi bật. Mục chưa có ảnh hoặc ảnh lỗi sẽ được ẩn; xóa hết sẽ ẩn hàng. Logo đi cùng bản sao JSON và link HR.

Bật/tắt sơ yếu lý lịch: Chỉnh sửa → Sơ yếu lý lịch → Hiển thị sơ yếu lý lịch. Mặc định bật cho hồ sơ cũ. Tắt sẽ ẩn link footer và nội dung trang, giữ dữ liệu trong bản nháp/JSON để bật lại; link HR mới không chứa dữ liệu sơ yếu lý lịch khi tắt. Các link HR đã tạo giữ nguyên bản chụp tại thời điểm chia sẻ.

Ảnh hero trong khung developer.ts dùng chung ảnh đại diện đã upload, bo góc và nghiêng sang phải; trên điện thoại nhỏ ảnh chuyển xuống sau đoạn code để không đè nội dung. PHP, WordPress (kể cả cách nhập Wordpress/WP) và MySQL dùng SVG Simple Icons CC0 chung cho toolkit và kỹ năng.

Scroll-in: tiêu đề và nội dung trượt nhẹ kèm fade-in, thẻ dự án/thống kê/kỹ năng xuất hiện lần lượt trong cùng một hàng. Hook dùng chung IntersectionObserver cho portfolio và sơ yếu lý lịch; mỗi mục chạy một lần, không can thiệp cuộn trang. CSS mặc định không ẩn nội dung; hỗ trợ trình duyệt không có IntersectionObserver hoặc bật giảm chuyển động; keyboard focus làm mục xuất hiện ngay.

Xuất CV PDF: tải trực tiếp từ icon trên thanh điều hướng hoặc thẻ hồ sơ; chủ hồ sơ tùy chỉnh tại Chỉnh sửa → Liên kết → Xuất CV PDF. Bố cục A4 một cột, chữ Unicode chọn được, font Noto Sans nhúng cục bộ, link bấm được, số trang và ngắt trang tự động. Có thể chỉnh vị trí ứng tuyển/tóm tắt/link portfolio riêng cho PDF, kèm ảnh tùy chọn, học vấn và dự án khác. PDF gồm thông tin chuyên môn; không xuất thông tin gia đình, hôn nhân, sức khỏe. Khi sơ yếu lý lịch đang ẩn, không lấy điện thoại/học vấn từ phần đó. Xuất ngay trên trình duyệt từ hồ sơ đang hiển thị (hoặc bản nháp chưa lưu trong editor), không dùng dịch vụ chuyển đổi hay API server. PDF/fontkit chỉ được tải khi xuất.

Chế độ tải cho HR: nút ở thanh điều hướng, hero và thẻ hồ sơ tải PDF trực tiếp từ nội dung đang hiển thị, không mở form hay cho sửa tùy chọn. Chỉ nút Xuất CV PDF trong Chỉnh sửa → Liên kết mở hộp tùy chỉnh dành cho chủ hồ sơ. Khi tải lỗi, hiển thị thông báo và cho bấm lại.

Học vấn: Sơ yếu lý lịch có các mục Học vấn (trường/cơ sở đào tạo), Thời gian học, Chuyên ngành và Xếp loại. Các mục tùy chọn đi cùng bản sao/link HR và phần học vấn trong PDF; dữ liệu cũ vẫn dùng được. CV A4 dùng bố cục gọn, tận dụng trang trước rồi mới sang trang tiếp theo; chỉ giữ tiêu đề cùng vài dòng đầu, không đẩy nguyên dự án/kinh nghiệm dài sang trang mới.

Chứng chỉ: thêm/xóa tối đa 12 mục trong Chỉnh sửa → Sơ yếu lý lịch, gồm tên, đơn vị cấp, thời gian cấp (ví dụ 07/2024) và link minh chứng HTTP/HTTPS tùy chọn. Chứng chỉ hiện ngay dưới học vấn trên trang sơ yếu lý lịch và CV PDF; mục/trường trống được ẩn. Dữ liệu được lưu cùng bản nháp, JSON và snapshot HR. Chủ hồ sơ có thể bỏ kèm chứng chỉ tại Chỉnh sửa → Liên kết → Xuất CV PDF. Nút tải CV công khai vẫn tải trực tiếp; khi ẩn sơ yếu lý lịch, chứng chỉ không được xuất hay đưa vào link HR mới.

Khách hàng dự án: nhập tại Chỉnh sửa → Dự án → Khách hàng. Trường tùy chọn hiển thị dưới tên dự án nổi bật trên website và trong phần dự án của CV PDF, tự ẩn khi để trống. Nội dung được lưu cùng bản nháp, JSON và snapshot HR; hồ sơ cũ không cần bổ sung trường này.

Thông tin mặc định đã cập nhật theo bản sao JSON mới do chủ website cung cấp, gồm ảnh, dự án/khách hàng, logo, kinh nghiệm, học vấn/xếp loại, chứng chỉ và sơ yếu lý lịch. Bản nháp đã lưu trên thiết bị vẫn được ưu tiên; trình duyệt chưa có bản nháp sử dụng dữ liệu mặc định này.

Header dùng CSS Module gắn trực tiếp với component để cụm tải CV/Kết nối luôn nằm cùng hàng, cùng chiều cao trên desktop và mobile. Hero khôi phục nút Xem CV khi có link hoặc Xem kinh nghiệm khi chưa có link; tải PDF trực tiếp vẫn nằm trên thanh điều hướng.

Ảnh nền dự án: đầu mỗi thẻ dự án nổi bật hiển thị ảnh chụp website, có sẵn ảnh Zrooom, Cotoom và Hulmac được lưu trong public/project-previews. Chỉnh sửa → Dự án → Ảnh website dự án để tải ảnh (JPG/PNG/WebP tối đa 8 MB, tự nén), nhập link ảnh HTTP/HTTPS hoặc gỡ ảnh. Ảnh tải lên giới hạn 32.000 ký tự/mục, tổng 96.000 ký tự; đi cùng bản nháp, JSON và link HR. Ảnh không hiển thị trong CV PDF. Khi chưa có ảnh hoặc ảnh lỗi, thẻ dùng nền dự phòng. Hồ sơ cũ vẫn dùng ảnh website mặc định cho ba URL dự án có sẵn; thao tác gỡ ảnh được lưu rõ ràng để không tự thêm lại.


## Song ngữ Việt–Anh

- Portfolio: `/` (VI), `/en` (EN). Sơ yếu lý lịch: `/so-yeu-ly-lich` (VI), `/en/profile` (EN). Nút VI/EN giữ query/hash, link HR và ngôn ngữ khi chuyển trang; URL được ưu tiên. Lựa chọn ngôn ngữ được ghi trên thiết bị.
- Chỉnh sửa → Ngôn ngữ nội dung → English content để sửa bản tiếng Anh của thông tin, dự án, kinh nghiệm và sơ yếu lý lịch. Tên riêng, ảnh, công nghệ và các liên kết dùng chung; link CV ngoài có thể cấu hình riêng trong nội dung tiếng Anh. Thêm/xóa mục bằng bản nội dung tiếng Việt; bản dịch đi cùng từng mục.
- Các trường `en` tùy chọn được lưu cùng JSON và snapshot HR. Bản nháp/link cũ giữ nguyên cấu trúc; khi thiếu bản dịch, bản tiếng Anh dùng nội dung gốc và trình chỉnh sửa báo số trường còn thiếu. Thông tin mặc định đã có bản tiếng Anh.
- HR xem trang tiếng Anh bấm Download CV sẽ nhận PDF tiếng Anh trực tiếp, không có form chỉnh sửa. Chủ hồ sơ chọn ngôn ngữ CV trong Chỉnh sửa → Liên kết → Xuất CV PDF. Nội dung chuyên môn, tiêu đề, ngày tháng và đường dẫn portfolio trong PDF theo ngôn ngữ đã chọn; sơ yếu lý lịch ẩn vẫn bị loại khỏi PDF/link HR.
- UI dùng từ điển `lib/en.json`, dữ liệu hiển thị qua `localizedProfile`, context ở các root layout theo ngôn ngữ. Nội dung gốc không bị thay đổi khi chuyển ngôn ngữ. Không cần API dịch hoặc dịch vụ ngoài.
- `NEXT_PUBLIC_SITE_URL` tùy chọn để đặt domain canonical/hreflang (mặc định `https://anhhv-dev.vercel.app`). HTML có thuộc tính lang đúng ngay từ server.
- Kiểm tra: `node tests/i18n.cjs`; `node tests/i18n-ui.cjs` (Playwright, TEST_BASE_URL); `node tests/cv-pdf.cjs`; các kiểm thử sharing/storage và UI tiếng Việt hiện có.

Kiểm thử production riêng trên Windows/OneDrive: đặt `NEXT_BUILD_DIR=.next-i18n-production` khi chạy `npm run build` và dùng cùng giá trị khi chạy `npm start`. Có thể chọn thư mục output mới nếu cache OneDrive bị khóa; output QA được Git bỏ qua. Mặc định khi không đặt biến này vẫn dùng `.next`.


## Carousel dự án nổi bật

Tối đa 3 dự án giữ bố cục lưới hiện tại. Khi có hơn 3 dự án, danh sách chuyển thành một hàng trượt: desktop 3 thẻ, tablet 2, mobile 1; mỗi lần chuyển một thẻ, dừng tại đầu/cuối và không tự chạy. Hai mũi tên đặt dưới dãy thẻ, dot và bộ đếm nằm giữa; mobile ẩn mũi tên, vẫn có dot/vuốt ngang và không chặn cuộn dọc. Hỗ trợ kéo chuột, phím trái/phải/Home/End, giảm chuyển động và giữ chiều cao theo nội dung đầy đủ. Thẻ ngoài vùng xem được inert để bàn phím không đi vào nội dung bị khuất.

Component `FeaturedProjects` dùng Embla có sẵn và CSS Module riêng. Ảnh, vai trò, khách hàng, thứ tự, bản dịch Việt/Anh và hàng logo được giữ nguyên. CV PDF vẫn lấy toàn bộ dự án từ hồ sơ. Kiểm thử tương tác: `node tests/featured-projects-ui.cjs` (Playwright và TEST_BASE_URL), gồm các danh sách 0–12 mục, responsive, nút/dot, chuột/cảm ứng, bàn phím, trạng thái thêm/xóa, link HR và PDF.
