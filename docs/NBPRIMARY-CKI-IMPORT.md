# CKI - Ninh Bình · Cấp 1 · bài ôn tập và đề luyện cuối học kỳ I · lớp 3, 4, 5 (năm học 2026-2027)

Mục riêng trên web cho khối tiểu học, cùng tên với mục «CKI - Ninh Bình» của lớp 6–9 nhưng mỗi mục một khối
trên trang chủ. Khi có thêm khối khác, thêm vào `NBPRIMARY_EXAM_COUNTS`, route trong `App.tsx`, khối trang chủ
(`Index.tsx`), danh sách lớp ở bảng xếp hạng / trang kết quả, `firestore.rules` và `validate-ck1-2026.py`.

| Lớp | Trang danh sách | Thư mục dữ liệu | Mã bài | Số bài |
| --- | --- | --- | --- | --- |
| 3 | `/grade/3/cki-ninh-binh` | `public/data/grade3-cki-ninhbinh/` | `nb-g3-01` … `nb-g3-20` | 20 |
| 4 | `/grade/4/cki-ninh-binh` | `public/data/grade4-cki-ninhbinh/` | `nb-g4-01` … `nb-g4-11` | 11 |
| 5 | `/grade/5/cki-ninh-binh` | `public/data/grade5-cki-ninhbinh/` | `nb-g5-01` … `nb-g5-16` | 16 |

- Cấu hình: `EXAM_COLLECTIONS.nbprimary` trong `src/lib/grade6Exam.ts` (`noun: 'bài'`, `hasAudio: false`), dùng chung
  `Grade6TestsPage` với `collection="nbprimary"`. Tiêu đề mỗi mục là «Bài NN», phụ đề là tên Unit / dạng bài.
- Lối vào: trang chủ (khối «CKI - Ninh Bình · Cấp 1»), trang lớp 3 / 4 / 5, trang Luyện tập. Mở được không cần tạo hồ sơ.
- Bài nộp gửi cô với tên «CKI Ninh Bình · Bài NN», khối 3, 4 hoặc 5. Firestore rules nhận `grade` 3, 4, 5
  (`exam_submissions`); bảng xếp hạng và trang kết quả của cô có thêm Lớp 3, 4, 5.

## Nguồn

- **Lớp 3:** «[GS3] ĐỀ CƯƠNG CK 1.pdf» (English 3 Global Success · First-term review · Units 1–10): 20 bài tập × 10 câu,
  có đáp án chính thức ở trang 12–14. Mỗi Exercise = một bài. Tranh cắt thẳng từ ảnh gốc trong PDF (PyMuPDF),
  `images/nb-g3-NN-qK.png`.
- **Lớp 4:** 29 ảnh chụp sách «Ôn tập hè Tiếng Anh 4» (Global Success, trang 3–30 + trang mã QR đáp án). Mỗi Unit 1–10
  = một bài, Bài 11 = «Final Test 1» ở cuối sách. Sách không in đáp án (chỉ có mã QR), nên đáp án tự làm và soát lại.
- **Lớp 5** (đề 40 phút theo mẫu «Khảo sát chất lượng học sinh lớp 5 · Ninh Bình»: Reading Q1–Q4 + Writing Q1–Q4, mỗi
  câu 1,25 điểm, 36 câu/đề gồm 1 đoạn văn cô chấm; không có phần nghe):
  - Bài 01–05 = «Đề HKI số 1–5.docx» (đề tham khảo theo mẫu, không có đáp án → tự làm). Tranh lấy từ file docx.
  - Bài 06 = đề khảo sát thật năm học 2025-2026, chép từ 2 ảnh chụp 4 trang đề; tranh cắt từ ảnh và nắn thẳng.
  - Bài 07–16 = «Đề luyện 01–10» tự soạn theo đúng mẫu đó, Global Success 5 Unit 1–10, tranh là emoji (không dùng ảnh tạo).
  - Brief: `tmp/primary-import/BRIEF-G5.md`; nguồn ở `tmp/primary-import/g5-src/` (không commit).
- Ảnh chụp đã xoay đứng, xếp theo số trang ở `tmp/primary-import/g4-pages/` (không commit); brief soạn bài ở
  `tmp/primary-import/BRIEF.md`.

## Quy tắc soạn

- Giải thích tiếng Việt 1–3 câu ngắn, giọng cô giáo, giải nghĩa từ và chỉ dấu hiệu nhận biết.
- Câu nối có tới 10 lựa chọn (A–J) là câu bấm chọn; validator nhận chữ cái A–J.
- Điền chữ còn thiếu / xếp chữ: học sinh gõ cả từ. Sắp xếp câu, sửa lỗi, viết câu: gõ cả câu; đáp án liệt kê các cách viết
  tương đương (I'm / I am, It's / It is, câu trả lời ngắn và đủ).
- Câu sách in sai được sửa cho có một đáp án đúng, kèm `note` hiện cho học sinh.

## Kiểm

`uv run --no-project -q python -X utf8 scripts/validate-ck1-2026.py --collection nbprimary` (cũng dựng lại `index.json`),
`npm run test` (gồm `src/lib/nbprimaryExam.test.ts`), `npm run lint`, `npm run build`.

**JSON đã rà là bản gốc của bộ này.** Sửa một câu thì sửa thẳng JSON rồi chạy lại bước kiểm.

## Kết quả (09/12/2026)

| Lớp | Bài | Câu | Bấm chọn | Đúng/Sai | Gõ chữ | Tự viết (cô chấm) | Tranh |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 20 | 200 | 70 | 10 | 120 | 0 | 109 |
| 4 | 11 | 414 | 114 | 9 | 282 | 9 | 6 |
| 5 | 16 | 576 | 80 | 80 | 400 | 16 | 98 (+ emoji ở đề 07–16) |

Chỗ sách lớp 4 in sai đã sửa (có ghi chú cho học sinh): Unit 1 bài 1 câu 2 (nhận cả A và C), Unit 4 bài 1 câu 2 (thiếu chữ y
trong «February»), Unit 6 bài 5 câu 2 và 5 (hai đáp án đúng), Unit 8 bài 4 câu 7–8, Unit 10 bài 5 («River Thame» → «Thames»,
«is hot» → «was hot»). Final Test bài 6 câu 3 («she does her housework at 5:00») chấm Đúng theo bài đọc.

Đề lớp 5 đã sửa (có ghi chú): Đề HKI số 3 Reading Q3 (ví dụ là B, không phải C), Writing Q2 câu 1 (thừa «a»), câu 2 (thiếu
«like», «he»); Đề HKI số 5 Reading Q1 câu 3 (khung ghi «read books», sau «enjoys» phải là «reading books», nhận cả hai).
Đề HKI số 1 và 2 Reading Q3 có hai thứ tự hội thoại đều hợp lý → nhận cả hai.

## Trong cùng đợt

- Màn «Em là học sinh nào?» có nút **Làm lại từ đầu** khi học sinh đã có bài đang làm hoặc đã nộp (dùng chung cho mọi bộ đề,
  cả lớp 10). Trong bài và sau khi nộp cũng có nút «Làm lại từ đầu». Bài đã nộp vẫn giữ ở chỗ cô.
- Trang trí Giáng sinh toàn trang (`src/components/Christmas.tsx`, `src/lib/season.ts`): tuyết rơi nhẹ, mũ Noel cho Gấu,
  dây đèn dưới thanh menu, lời chúc ở trang chủ, trang danh sách đề và màn kết quả, hộp quà khi trả lời đúng.
  Tự bật từ 1/12 đến 6/1 theo giờ máy, tự tắt sau đó; `?noel=1` / `?noel=0` để xem trước hoặc tắt. Ẩn tuyết khi máy
  bật «giảm chuyển động».
