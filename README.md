# Interior Planner — Editor 2D + View 3D

Yêu cầu **Node 18+** (khuyên dùng 20).

```bash
npm install
npm run dev        # chạy thử
npm test           # test hàm hình học (snap, va chạm, phòng chữ L)
npm run build      # typecheck + build
```

- Kéo module từ thư viện vào mặt bằng (hoặc nhấp để thêm).
- Kéo để di chuyển: tự hút vào tường, cạnh module khác, lưới 50 mm. Vị trí sai (va chạm/ra ngoài) sẽ hoàn về chỗ cũ.
- Phím tắt: `R` xoay 90°, `Delete` xóa, `Ctrl+Z` / `Ctrl+Shift+Z` hoàn tác/làm lại, `Esc` bỏ chọn.
- Cuộn chuột để zoom, kéo nền để di chuyển khung nhìn.
- Nút **2D / 2D + 3D / 3D** trên thanh công cụ. 2D và 3D đọc chung một scene: chọn ở bên nào, bên kia sáng theo.
- 3D: kéo chuột xoay, cuộn để zoom, chuột phải để di chuyển; tường nhìn từ ngoài vào là trong suốt. Nhấp module để chọn.
- **Panel phải**: chọn **mẫu phòng** (chữ nhật, chữ L, chữ U...) và nhập dài/rộng/cao trần bằng số; chọn một module để nhập **Dài / Rộng / Cao** (mm), có kiểm tra dải cho phép theo catalog.
- Đổi phòng thì module ngoài phòng được tự dời vào chỗ trống gần nhất (một mốc hoàn tác).
- **Mẫu của tôi** (panel phải): đặt tên rồi bấm Lưu để lưu layout hiện tại (có thể kèm nội thất đã bày); nhấp vào mẫu để áp dụng (Ctrl+Z hoàn tác). Lưu trong trình duyệt; **Xuất/Nhập JSON** để chia sẻ giữa các máy.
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
- **Thêm module**: nút **＋ Thêm module** ở thư viện bên trái. Nhập tên, nhóm, cách lắp (đứng sàn/treo tường), Dài × Rộng × Cao, giá, và tải ảnh mặt trước (tự thu nhỏ, dán lên mặt trước khối 3D). Module "Của tôi" sửa/xóa được, xuất/nhập JSON để chia sẻ. Module có sẵn nằm ở `src/catalog/mock.json`.
- **Mô hình 3D (.glb)**: trong hộp thoại Thêm/Sửa module, tải file `.glb` (một file, tối đa 50 MB) để 3D hiện đúng hình dáng thật thay vì khối hộp. Mô hình tự co giãn cho vừa Dài × Rộng × Cao, đáy chạm sàn, mặt trước quay về +Z (đổi "Hướng mặt trước" nếu lệch). File lưu ở IndexedDB của trình duyệt và không nằm trong file JSON xuất ra. Module có sẵn: đặt file vào `public/models/` rồi thêm `"model": "/models/ten-file.glb"` (và `"modelRotation"` nếu cần) vào `src/catalog/mock.json`.
- Thêm mẫu phòng có sẵn trong code: sửa `src/scene/roomTemplates.ts`.
- Logic nằm ở `src/scene/` (thuần TS, không dính React) để dùng lại cho 3D và backend.

Quy ước 2D -> 3D (có test): `src/scene/to3d.ts`. Hiện module 3D là hộp đúng kích thước; nhánh GLB/texture thay ở `view3d/ItemMesh.tsx`.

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
