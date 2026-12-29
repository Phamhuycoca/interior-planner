# Orbit · Quản lý xưởng và thiết kế nội thất

## Backend NestJS

Backend sử dụng NestJS 11 với Express, cung cấp API tại `POST /api/orbit`: khởi tạo quản trị,
đăng nhập/đăng xuất, phân quyền, đọc/ghi chứng từ, lưu thiết kế và sao lưu SQLite.
Máy chủ NestJS phục vụ luôn giao diện trong `dist`, nên frontend gọi API cùng nguồn.

```bash
npm install
# Sao chép .env.example thành .env.local rồi chỉnh cấu hình nếu cần.
npm run build
npm start
# Kiểm thử backend NestJS
npm run test:server
```

Mở `http://127.0.0.1:3000` và tạo tài khoản đầu tiên. Khi phát triển dùng
`npm run dev`: Vite gắn ứng dụng NestJS vào `/api`, giữ hot reload cho frontend.
Sau khi sửa backend, khởi động lại lệnh dev. `npm run build:server` chỉ biên dịch backend; `npm run typecheck`
kiểm tra cả frontend và backend. Trên PowerShell chặn script npm, dùng `npm.cmd`.

| Biến môi trường | Ý nghĩa |
| --- | --- |
| `HOST` | Mặc định `127.0.0.1`; đặt `0.0.0.0` khi cần nhận kết nối từ mạng hoặc container. |
| `PORT` | Cổng HTTP, mặc định `3000`. |
| `ORBIT_SETUP_KEY` | Mã tạo quản trị đầu tiên; bắt buộc khi dùng cơ sở dữ liệu cấu hình riêng hoặc tên miền ngoài localhost. |
| `ORBIT_DB_URL`, `ORBIT_DB_TOKEN` | SQLite dạng `file:/.../orbit.sqlite` hoặc libSQL/Turso; URL từ xa cần token. Thư mục chứa SQLite tự chỉ định phải tồn tại. |
| `ORBIT_SECURE_COOKIE` | Đặt `true` khi truy cập qua HTTPS để cookie chỉ gửi qua HTTPS. |

Không cấu hình URL thì dữ liệu nằm ở `~/.orbit-planner/orbit.sqlite`.
Không có tài khoản hoặc mật khẩu mặc định. `.env.local` không được đưa vào Git.
Khi triển khai, chạy từ thư mục dự án với Node.js 24, giữ `dist`, `dist-server`,
`package.json` và các dependency production. Đặt reverse proxy HTTPS phía trước
Node, giữ nguyên header `Host`, và đặt `ORBIT_SECURE_COOKIE=true`.
NestJS đóng kết nối và cơ sở dữ liệu qua lifecycle hook khi nhận SIGINT/SIGTERM.

Cấu trúc backend:

- `server/app.module.ts`: module gốc, đăng ký API và giao diện.
- `server/orbit/`: `OrbitModule`, `OrbitController`, `OrbitService` xử lý phiên,
  phân quyền và nghiệp vụ. Controller chuyển yêu cầu cho service; service giữ giao thức JSON hiện tại.
- `server/database/`: `DatabaseModule`, `DatabaseService` quản lý kết nối SQLite/libSQL
  theo vòng đời ứng dụng, khởi tạo bảng và đóng kết nối.
- `server/health.controller.ts`: liveness và readiness.
- `server/frontend.module.ts`, `server/frontend.controller.ts`: tài nguyên tĩnh và SPA fallback.
- `server/bootstrap.ts`: tạo ứng dụng dùng chung cho production, Vite và kiểm thử.
- `server/index.ts`: entry point chạy máy chủ độc lập.
- `api/orbit.ts`: adapter Vercel, tái sử dụng ứng dụng NestJS giữa các request.

Endpoint vận hành:

- `GET /api/health`: kiểm tra tiến trình HTTP, trả `{ "status": "ok" }`.
- `GET /api/ready`: kiểm tra kết nối cơ sở dữ liệu; trả 503 nếu không khả dụng.
- `POST /api/orbit`: JSON có `op`, header `x-orbit: 1`; phiên dùng cookie HttpOnly.
  Ví dụ đọc dữ liệu: `{ "op": "read" }`. Các thao tác ghi chứng từ phải gửi `rev`
  lấy từ phản hồi trước để phát hiện cập nhật đồng thời. Giao diện đã xử lý giao thức này.

Backend tiếp tục dùng mô hình một tài liệu JSON trong SQLite/libSQL, phù hợp
nhóm nhỏ. Việc chuyển NestJS chưa thay đổi mô hình dữ liệu, thêm phân trang
hay lưu tệp GLB tập trung.

Dùng **Node.js 24.15+** (nhánh 24). Vite chạy cả ứng dụng và API khi phát triển.

```bash
npm install
npm run dev        # chạy thử
npm test           # kiểm thử Orbit và trình thiết kế
npm run build      # typecheck + build
```

## Bắt đầu

1. Mở địa chỉ Vite in ra và tạo tài khoản quản trị đầu tiên tại `/login`. Dùng mật khẩu riêng từ 8 đến 256 ký tự. Khi chạy local trên localhost hoặc 127.0.0.1 với SQLite mặc định, để trống mã khởi tạo. Không có mật khẩu mặc định.
2. Mở **Hệ thống → Tài khoản** để cấp quyền. Bảng **Vai trò & phân quyền** phản ánh 6 vai trò trong workbook. Để đặt lại mật khẩu, sửa tài khoản và nhập mật khẩu mới. Để trống nếu muốn giữ mật khẩu hiện tại.
3. Tạo **Kinh doanh → Khách hàng**, chọn **Tạo tiếp → Công trình**. Mở **2D/3D** từ công trình hoặc menu chính. Chọn **Lưu vào công trình** để ghi thiết kế hiện tại, **Mở bản lưu** để thay phiên vẽ bằng dữ liệu từ máy chủ. Mỗi công trình có một bản JSON hiện hành, hãy xuất tệp nếu cần giữ phiên bản cũ. Mục **Thiết kế & bản vẽ** ghi nhận phiên bản, đường dẫn tài liệu và trạng thái duyệt riêng.
4. Khai báo sản phẩm và bảng giá, lập báo giá rồi dùng **Tạo tiếp** để kế thừa hạng mục sang hợp đồng và đơn hàng. Nhấn nút mở rộng dòng để xem chi tiết. Với đơn nhiều sản phẩm, tạo lệnh riêng và chọn sản phẩm tương ứng.
5. Khai báo kho, vật tư rồi nhập tồn đầu bằng phiếu nhập. Khi kiểm kê, chọn **Điều chỉnh** để tạo phiếu bù chênh lệch với tồn hiện tại. Lượng đã giữ chỉ được xuất một lần hoặc giải phóng. Kiểm tra tồn khả dụng được thực hiện trên tổng lượng hiện tại, không tái dựng số dư từng ngày khi nhập lùi ngày.
6. **Kỹ thuật → Danh sách cắt** có tệp Excel mẫu. Điền tên duy nhất hoặc mã đầy đủ của vật tư và công trình. Nhập tối đa 2.000 dòng mỗi tệp .xlsx, 3 MB. Ký hiệu chỉ cạnh `2D1R` là hai cạnh dài và một cạnh rộng, `4` là cả bốn cạnh. Sơ đồ xếp theo hàng, không xoay chi tiết. Kiểm tra vân, khổ tấm và mạch cưa trước khi sử dụng.

## Dữ liệu và triển khai

- `src/modules/*/pages.ts` và `src/routers/roles.ts` lưu cấu hình 65 màn hình và phân quyền trích từ hai sheet của `Orbit-Mo-ta-chuc-nang.xlsx`. Chỉnh workbook không tự thay đổi cấu hình. `server/orbit/orbit.service.ts` xử lý phiên, phân quyền và ghi dữ liệu. Vite gắn ứng dụng NestJS tại `/api`. Chỉ phục vụ thư mục dist bằng máy chủ tĩnh sẽ thiếu API.
- Mặc định SQLite nằm tại `~/.orbit-planner/orbit.sqlite` trong thư mục người dùng chạy Node. Nút **Hệ thống → Nhật ký hệ thống → Sao lưu SQLite** tải dữ liệu và tài khoản, loại bỏ phiên đăng nhập. Giữ tệp ở nơi riêng tư. Để khôi phục local, dừng máy chủ, giữ bản sao tệp hiện tại rồi thay bằng tệp sao lưu và khởi động lại.
- Trên Vercel, đặt `TURSO_DATABASE_URL` và `TURSO_AUTH_TOKEN` (quyền đọc ghi) cùng `ORBIT_SETUP_KEY` (mã bí mật để tạo quản trị viên đầu tiên) cho Production rồi triển khai lại. Có thể dùng cặp `ORBIT_DB_URL` và `ORBIT_DB_TOKEN` thay cho cặp Turso. Nếu có `ORBIT_DB_URL`, Orbit chỉ dùng cặp ORBIT. Không ghép hai cặp hoặc dùng tiền tố VITE. Dùng cơ sở dữ liệu riêng cho preview. Vite đọc các biến này từ `.env.local` khi chạy trên máy. Khởi động lại Vite sau khi sửa tệp.
- Bản hiện tại lưu toàn bộ dữ liệu nghiệp vụ dưới dạng một tài liệu JSON có kiểm tra phiên bản trong SQLite. Phù hợp thử nghiệm nhóm nhỏ. Nếu có cập nhật đồng thời, tải lại trước khi lưu. Chưa có phân trang phía máy chủ, lưu trữ tệp đính kèm tập trung hoặc đồng bộ GLB. Ảnh tham khảo, bản vẽ và biên bản có thể ghi bằng đường dẫn. Module tùy chỉnh, mẫu cá nhân và GLB của trình vẽ vẫn phụ thuộc trình duyệt. Không dùng chung hồ sơ trình duyệt giữa những người cần cách ly các dữ liệu này.

## Quy ước tính toán

- Giá dòng bằng đơn giá nhân số lượng và hệ số kích thước. Kích thước nhập bằng mm. Hệ số cho m, m², m³ lần lượt là dài, dài × rộng, dài × rộng × dày sau khi đổi sang mét. Đơn vị khác tính theo số lượng. Tổng tiền được làm tròn đến đồng sau khi trừ chiết khấu, cộng phụ phí rồi tính VAT.
- Công nợ trừ phiếu đã thanh toán và giá trị trả hàng. Lãi dự kiến bằng giá trị đơn trừ chi phí gắn trực tiếp với công trình.
- Lương tháng theo ngày trên bảng lương, gồm số công × đơn giá ngày, giờ tăng ca × đơn giá tăng ca, tiền khoán và phụ cấp, trừ tạm ứng và khấu trừ. Lương tính lại theo dữ liệu hiện tại, chưa khóa sổ kỳ đã duyệt.

## Trình thiết kế nội thất

- Kéo module từ thư viện vào mặt bằng (hoặc nhấp để thêm).
- Kéo để di chuyển: tự hút vào tường, cạnh module khác, lưới 50 mm. Vị trí sai (va chạm/ra ngoài) sẽ hoàn về chỗ cũ.
- Phím tắt: `R` xoay 90°, `Delete` xóa, `Ctrl+Z` / `Ctrl+Shift+Z` hoàn tác/làm lại, `Esc` bỏ chọn.
- Cuộn chuột để zoom, kéo nền để di chuyển khung nhìn.
- Nút **2D / 2D + 3D / 3D** trên thanh công cụ. 2D và 3D đọc chung một scene: chọn ở bên nào, bên kia sáng theo.
- 3D: kéo chuột xoay, cuộn để zoom, chuột phải để di chuyển; tường nhìn từ ngoài vào là trong suốt. Nhấp module để chọn.
- **Panel phải**: chọn **mẫu phòng** (chữ nhật, chữ L, chữ U...) và nhập dài/rộng/cao trần bằng số; chọn một module để nhập **Dài / Rộng / Cao** (mm), có kiểm tra dải cho phép theo catalog.
- Đổi phòng thì module ngoài phòng được tự dời vào chỗ trống gần nhất (một mốc hoàn tác).
- **Mẫu của tôi** (panel phải): đặt tên rồi bấm Lưu để lưu layout hiện tại (có thể kèm nội thất đã bày); nhấp vào mẫu để áp dụng (Ctrl+Z hoàn tác). Lưu trong trình duyệt; **Xuất/Nhập JSON** để chia sẻ giữa các máy.
- **Đổi chế độ xem 2D / 2D + 3D / 3D** mượt: hai khung được **giữ nguyên** sau lần hiển thị đầu (không hủy rồi dựng lại ngữ cảnh WebGL), chỉ trượt và mờ dần bằng CSS (~0,28 s; tắt nếu hệ điều hành bật "giảm chuyển động"). Trong lúc trượt, canvas không bị đổi kích thước từng khung hình mà đổi một lần khi đã ổn định; khung 3D đang ẩn dừng vẽ hẳn; khung 2D tự căn lại khung nhìn một lần sau khi đổi chế độ. Khung chưa từng dùng (ví dụ 3D khi chỉ làm việc ở 2D) thì không được dựng, nên lần đầu mở 3D vẫn mất một nhịp để khởi tạo.
- **Lưu và mở dự án**:
  - **Tự lưu nháp**: mọi thay đổi được lưu vào trình duyệt sau chưa đến 1 giây (và ngay khi đóng/ẩn tab). Mở lại trang thì **tự khôi phục** bản thiết kế gần nhất. Bản nháp hỏng thì bị bỏ qua, không làm lỗi ứng dụng.
  - Menu **Dự án** (đầu thanh công cụ): **Dự án mới**, **Mở dự án từ file…**, **Lưu dự án ra file** (hoặc `Ctrl+S`), **Đặt tên dự án…**. Tên dự án hiện trên nút, trên tiêu đề tab và thành tên file (bỏ dấu, ví dụ `can-ho-q7.json`).
  - File dự án (.json) chứa phòng, vách, nội thất, cửa, người, màu, và **các module tự tạo mà thiết kế đang dùng**, nên chuyển sang máy khác mở được. Khi mở, module tự tạo chưa có được thêm vào thư viện, còn module đã có thì **không bị ghi đè**. File GLB của mô hình 3D **không đi kèm** (cần tải lại ở máy mới; trong lúc chưa có, module hiện bằng hình hộp).
  - Mở/tạo mới khi thiết kế đang có nội dung sẽ hỏi xác nhận; lịch sử hoàn tác được xóa sau khi mở.
  - File sai (không phải JSON, là file mẫu/module, lưu bằng phiên bản mới hơn) bị từ chối kèm lý do; chỉ phần dữ liệu sai bị bỏ, phần đúng giữ nguyên.
- **Tô màu theo vùng** (như tô màu tranh): bấm **Tô màu** trên thanh công cụ, chọn màu (hoặc **Tẩy**) ở bảng nổi trên khung 3D rồi bấm thẳng vào từng phần để tô:
  - nội thất dạng hộp có 4 vùng: **thân, mặt trước, mặt trên, chân đế** (vùng chưa tô theo màu thân);
  - mô hình GLB: mỗi **vật liệu** là một vùng (tên vật liệu của mô hình); màu nhân với màu/texture gốc;
  - cửa: cánh, khung, kính; người: áo, quần, da;
  - căn phòng: **sàn, từng bức tường, từng vách ngăn**;
  - panel phải, mục Màu sắc: chuyển **Theo vùng** để chọn vùng bằng nút rồi chọn màu, có "Bỏ màu vùng này" / "Bỏ hết màu vùng"; mục **Màu sàn và tường** để sơn cả sàn / mọi tường bằng số;
  - mỗi lần bấm là một lần hoàn tác; đổi màu **Cả module** thì xóa màu từng vùng; đổi số cạnh của phòng thì bỏ màu riêng từng tường (chỉ số cạnh không còn khớp); màu theo vùng được lưu trong mẫu của tôi.
- **Chọn màu module**: chọn một module rồi dùng mục **Màu sắc** ở panel phải: 17 ô màu gợi ý (gỗ, trung tính, màu nhấn), chọn màu tùy ý bằng bảng màu, **Màu mặc định** để quay về màu gốc, và **Áp dụng cho cả N …** để đổi màu mọi module cùng loại trong phòng (một lần hoàn tác). Màu hiện ở cả 2D (nền nhạt của ô nội thất) và 3D. Với mô hình GLB, màu được nhân với màu/texture gốc của mô hình (nên mô hình đã có texture sẽ ngả màu chứ không đổi hẳn). Cửa đi đổi màu cánh, cửa sổ đổi màu khung, người đổi màu áo. Màu riêng được lưu trong mẫu của tôi; **Thêm module** có ô "Màu mặc định" cho module tự tạo.
- **Cửa đi và cửa sổ** (nhóm "Cửa" trong thư viện): 1 cánh, 2 cánh, trượt, lối đi không cánh, cửa sổ trượt/cố định.
  - kéo thả hoặc nhấp: cửa tự hút vào tường (hoặc vách ngăn) gần nhất, xoay mặt trước vào trong phòng, và chỉ nằm trọn trong một đoạn tường, không chồng cửa khác;
  - 2D vẽ ký hiệu chuẩn (cánh mở 90° và cung quét); 3D đục lỗ trên tường, có khung, cánh, kính và bệ cửa sổ;
  - cửa có cánh mở chừa **vùng quét**: nội thất không được chắn (chân đồ cao hơn đỉnh cửa thì không tính), và không đặt được cửa vào chỗ đã có đồ chắn;
  - panel phải: **Lật mặt** (cánh mở sang phía kia), **Đổi bản lề**, rộng cửa, cao, bệ cửa sổ; phím `R` = lật mặt;
  - cửa trên vách ngăn đi theo vách khi kéo đầu vách; xóa vách thì xóa cửa trên vách; đổi hình phòng thì cửa bám theo tường.
- **Người** (nhóm "Người"): đứng nam/nữ, trẻ em, ngồi, để so tỉ lệ với nội thất. Không va chạm với nội thất (ngồi lên ghế được), chỉ cần nằm trong phòng và không chạm vách; xoay tự do để đổi hướng nhìn.
- Thêm cửa/người của riêng mình: **Thêm module** → chọn **Loại module** (Cửa đi / Cửa sổ / Người).
- **Xoay module theo góc bất kỳ** (chéo, lệch): module là hình chữ nhật cứng, xoay không làm đổi dài/rộng/cao.
  - kéo ● phía sau module trên 2D (tự hút về bội 15° và góc song song các bức tường gần đó), hoặc nhập **Góc xoay** / bấm ±15° ở panel phải; `R` xoay 90°, `Shift+R` xoay ngược;
  - **Căn tường** (thanh công cụ, mặc định bật): kéo hoặc thả module sát tường (kể cả tường xiên và vách ngăn) thì tự xoay song song và áp sát; ưu tiên lưng module sát tường, không quay mặt trước vào tường nếu còn lựa chọn khác;
  - nút **Căn theo tường gần nhất** ở panel phải căn module đang chọn vào tường trong tầm 2 m;
  - va chạm, kiểm tra nằm trong phòng và vách ngăn đều tính theo hình thật đã xoay.
- **Hình dạng phòng tự do**: bấm **Sửa phòng** (thanh công cụ hoặc panel phải) để chỉnh trên 2D:
  - kéo ● để dời đỉnh (tự hút thẳng hàng với đỉnh khác và vào lưới 50 mm); bấm ⊕ giữa cạnh để thêm đỉnh; chọn đỉnh rồi `Delete` để xóa; `Esc` để thoát;
  - phòng bất kỳ: 3–40 đỉnh, cạnh xiên, miễn các cạnh không cắt nhau (hình sai bị từ chối kèm thông báo);
  - panel phải: nhập tọa độ X/Y từng đỉnh, **bán kính bo góc R** (mm), và chiều dài từng cạnh;
  - mẫu tham số (chữ nhật, L, U) bấm **Chuyển sang vẽ tự do** để thêm đỉnh/bo góc, giữ nguyên hình hiện tại.
- **Vách ngăn**: **Thêm vách** tạo một vách chia đôi phòng; kéo hai đầu (tự dính vào tường), hoặc nhập độ dài, độ dày (20–500 mm), chiều cao (thấp hơn trần = vách lửng), tọa độ hai đầu. Vách chặn nội thất (kể cả vách xiên) và hiện ở 3D. Mẫu "Phòng chia đôi bằng vách" và "Căn hộ 2 phòng" có sẵn vách.
- Mẫu của tôi lưu cả hình phòng tự do và vách ngăn.
- **Thêm module**: nút **＋ Thêm module** ở thư viện bên trái. Nhập tên, nhóm, cách lắp (đứng sàn/treo tường), Dài × Rộng × Cao, giá, và tải ảnh mặt trước (tự thu nhỏ, dán lên mặt trước khối 3D). Module "Của tôi" sửa/xóa được, xuất/nhập JSON để chia sẻ. Module có sẵn nằm ở `src/modules/planner/catalog/mock.json`.
- **Mô hình 3D (.glb)**: trong hộp thoại Thêm/Sửa module, tải file `.glb` (một file, tối đa 50 MB) để 3D hiện đúng hình dáng thật thay vì khối hộp. Mô hình tự co giãn cho vừa Dài × Rộng × Cao, đáy chạm sàn, mặt trước quay về +Z (đổi "Hướng mặt trước" nếu lệch). File lưu ở IndexedDB của trình duyệt và không nằm trong file JSON xuất ra. Module có sẵn: đặt file vào `public/models/` rồi thêm `"model": "/models/ten-file.glb"` (và `"modelRotation"` nếu cần) vào `src/modules/planner/catalog/mock.json`.
- Thêm mẫu phòng có sẵn trong `src/modules/planner/templates/roomTemplates.ts`.

## Cấu trúc mã nguồn

Ứng dụng khởi động từ `src/main.tsx`. Các đường dẫn dưới đây tính từ `src/`.

| Thư mục | Chức năng |
| --- | --- |
| `components/` | Thành phần giao diện dùng lại như `Grid` và `ResponsivePanel`. Truyền dữ liệu qua props để component độc lập với nghiệp vụ. |
| `modules/` | Mỗi phân hệ có thư mục riêng. `pages.ts` khai báo màn hình, đường dẫn, trạng thái, trường dữ liệu và liên kết tạo tiếp. `reports.ts` chứa công thức báo cáo của phân hệ nếu có. |
| `modules/auth/`, `modules/dashboard/` | Đăng nhập, khởi tạo quản trị và tổng quan. |
| `modules/records/` | Danh sách, biểu mẫu, kiểm tra chứng từ dùng chung giữa các phân hệ. |
| `modules/reports/` | Đăng ký báo cáo và cung cấp hàm lọc, tổng hợp dùng chung. |
| `modules/planner/` | Trình bố trí 2D/3D. Mã vẽ ở `editor2d/`, `view3d/`, logic hình học ở `scene/`, bố cục và SCSS ở `app/`. |
| `routers/` | Định tuyến, menu và quyền theo vai trò. |
| `shared/` | Hook và tiện ích tệp, lưu trữ dùng chung. |
| `styles/` | SCSS toàn cục và các hook `createStyles` cho Ant Design. |
| `test/` | Cấu hình Vitest, test tích hợp Orbit và dữ liệu đối chiếu từ workbook. |

### Thêm màn hình và phân quyền

1. Khai báo màn hình trong `modules/<phân hệ>/pages.ts` với `key` và `path` duy nhất. Với phân hệ mới, thêm vào `routers/routes.ts` và khai báo quyền trong `routers/roles.ts`.
2. Màn hình CRUD dùng `modules/records/Records.tsx` và `Editor.tsx`. Với giao diện riêng, thêm component vào phân hệ và ánh xạ trong `routers/ModuleRouter.tsx`. Với báo cáo, đăng ký hàm trong `modules/reports/reports.ts`.
3. `routers/RoleMenu.tsx` lấy menu theo quyền từ `routesFor`. `resolveRoute` chuyển người chưa đăng nhập về `/login` và người không có quyền về `/admin`. API kiểm tra bằng `allowed` trên máy chủ. `routers/navigation.ts` xử lý URL và tham số truy vấn.
4. Khi yêu cầu nghiệp vụ thay đổi, cập nhật dữ liệu đối chiếu trong `test/fixtures/workbook.json` theo workbook và chạy `npm test`. Ứng dụng không đọc tệp đối chiếu khi chạy.

Đặt tệp `*.test.ts` hoặc `*.test.tsx` cạnh phần mã được kiểm thử. Chạy `npm test` để kiểm thử và `npm run build` để kiểm tra kiểu dữ liệu và tạo bản phát hành.

## Tối ưu file GLB

Khi tải GLB lên, app **tự tối ưu ngay trong trình duyệt** (mặc định bật, có ô chọn tắt):

- dọn dữ liệu thừa, hàn đỉnh trùng;
- mô hình quá nặng (> 150.000 tam giác) thì giảm bớt đa giác;
- thu nhỏ texture về tối đa 1024 px và nén WebP;
- nén hình học bằng Meshopt.

File tải lên tối đa 150 MB khi bật tự tối ưu (50 MB khi tắt); file lưu lại luôn ≤ 50 MB. Bản đã tối ưu được kiểm tra mở được trước khi dùng, nếu tối ưu thất bại thì dùng file gốc (khi gốc ≤ 50 MB).

Nếu muốn tự nén bằng dòng lệnh (cần Node 18+):

```bash
npx -y @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024
```
