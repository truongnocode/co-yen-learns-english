# CKI - Ninh Bình · đề cuối học kỳ I · lớp 6, 7, 8, 9 (năm học 2026-2027)

Mục riêng trên web, tách khỏi «Ôn thi giữa kỳ I» và «Đề tháng 11/2026».

| Lớp | Trang danh sách | Thư mục dữ liệu | Mã đề |
| --- | --- | --- | --- |
| 6 | `/grade/6/cki-ninh-binh` | `public/data/grade6-cki-ninhbinh/` | `nb-g6-01` … |
| 7 | `/grade/7/cki-ninh-binh` | `public/data/grade7-cki-ninhbinh/` | `nb-g7-01` … |
| 8 | `/grade/8/cki-ninh-binh` | `public/data/grade8-cki-ninhbinh/` | `nb-g8-01` … |
| 9 | `/grade/9/cki-ninh-binh` | `public/data/grade9-cki-ninhbinh/` | `nb-g9-01` … |

Số đề từng lớp: `NINHBINH_EXAM_COUNTS` trong `src/lib/grade6Exam.ts` (cấu hình `EXAM_COLLECTIONS.ninhbinh`).
Lối vào: trang chủ (khối «CKI - Ninh Bình»), trang lớp, trang Luyện tập. Mở được không cần tạo hồ sơ (`OnboardingGate`).
Trang dùng chung `Grade6TestsPage` với `collection="ninhbinh"`; bài nộp gửi cô với tên «CKI Ninh Bình · Đề NN».

## Nguồn

File Excel cô gửi «E6-7-8-9 đế HK1 năm 2026-2027 - 133 ĐỀ NHÓM 1»: mỗi dòng = lớp (E6…E9) + một đường dẫn
Google Drive tới gói đề của một giáo viên (thường là .rar/.zip gồm đề, đáp án bôi vàng, đáp án ngắn gọn/tapescript,
file nghe). Bản tải về và giải nén nằm ở `tmp/ninhbinh-src/` (không commit):

- `dl/<dòng>` gói gốc tải từ Drive (`tmp/ninhbinh-src/dl.py`), `x/<dòng>` bản giải nén (`extract.py`),
  `inventory.json` danh sách file từng dòng.
- Gói tải trùng (cùng file đề) chỉ lấy một lần; đề được đánh số lại 01, 02… theo thứ tự dòng Excel,
  dòng gốc ghi ở `sourceRow` (vd `E6-07`). Không ghi tên giáo viên vào dữ liệu.

## Quy trình đã dùng

1. `uv run --no-project --with openpyxl python -X utf8 scripts/import-ninhbinh.py prepare tmp/ninhbinh-src`
   → khung JSON + MP3 96 kbps (không cắt) + ảnh, và bản chép chữ đề/đáp án ở `tmp/ninhbinh-import/<mã đề>/`.
   Không ghi đè đề đã có `reviewed: true`.
2. Chép lời bài nghe bằng Whisper large-v3 trên máy (skill `video-subtitles`) vào `tmp/ninhbinh-transcripts/`.
3. Rà từng đề theo `tmp/ninhbinh-import/BRIEF.md`: đủ câu, đúng phần, đáp án (sửa đáp án sai kèm `note`),
   ánh xạ file nghe → phần nghe, lời bài nghe, `scopeHtml`, giải thích tiếng Việt cho mọi câu; `reviewed: true`.
   Ghi chú sửa từng đề ở `tmp/ninhbinh-import/<mã đề>/notes.md`.
4. Kiểm: `uv run --no-project -q python -X utf8 scripts/validate-ck1-2026.py --collection ninhbinh`
   (cũng dựng lại `index.json`), `npm run test` (gồm `src/lib/ninhbinhExam.test.ts`), `npm run lint`, `npm run build`.

**JSON đã rà là bản gốc của bộ này.** Sửa một câu thì sửa thẳng JSON rồi chạy lại bước 4.

## Kết quả (03/12/2026)

| Lớp | Đề | Câu hỏi | File nghe | Câu sửa đáp án / có ghi chú | Câu không tính điểm |
| --- | --- | --- | --- | --- | --- |
| 6 | 31 | 1.148 | 53 | 32 | 1 |
| 7 | 30 | 1.119 | 52 | 31 | 0 |
| 8 | 20 | 747 | 31 | 20 | 15 |
| 9 | 35 | 1.301 | 59 | 44 | 0 |
| Cộng | 116 | 4.315 | 195 | 127 | 16 |

133 dòng Excel → 116 đề:
- 4 dòng có gói rỗng trên Drive (0 byte): E7-10, E7-14, E8-27, E9-20.
- 10 dòng tải trùng đúng file đề → chỉ lấy một lần.
- 3 đề gần như trùng nội dung đề khác (giống ≥ 94 %) → bỏ: E6-28 (trùng E6-27), E8-05 (trùng E8-04), E9-12 (trùng E9-11).
  Đề phía sau được đánh số lại liền mạch.

Xử lý đặc biệt:
- Lớp 8 đề 04, 09, 10: gói gốc gửi nhầm file nghe. Đề 09 và 10 dùng bài nghe «Mountains…» (file đúng, lấy từ gói đề 04)
  cho Task 2; bài hội thoại Minh/Ann/Mi không có file nên các câu đó `unscored`, lời bài nghe theo bản đáp án in ở đầu phần.
  Validator và test cho phép phần nghe mà mọi câu đều `unscored` không gắn file nghe.
- Ảnh biển báo: lớp 7 đề 20 câu 21 (ảnh gốc là ảnh chụp màn hình có đáp án tô đỏ) đã cắt riêng biển;
  lớp 7 đề 18 câu 21 (ảnh .emf trình duyệt không hiện) đã đổi sang PNG.
- Câu ví dụ số 0 đưa vào phần giới thiệu của phần, không tính là câu hỏi.

## Bổ sung lớp 7: bài tập trắc nghiệm Unit 1–6 (14/12/2026)

Cô gửi thêm 3 file Word bài tập trắc nghiệm Global Success 7 (Unit 1–6, có «Mẹo nhớ nhanh» và đáp án),
thêm vào cuối bộ lớp 7 (bảng kết quả ở trên là trước khi bổ sung):

| Mã đề | File gốc | Câu |
| --- | --- | ---: |
| `nb-g7-31` | `Bai_tap_trac_nghiem_co_ban_Tieng_Anh_7_Global_Success_Unit1_6.docx` | 30 (5 câu/Unit) |
| `nb-g7-32` | `Bai_tap_trac_nghiem_Tieng_Anh_7_Global_Success_Unit1_6_120cau.docx` | 120 (20 câu/Unit) |
| `nb-g7-33` | `Bai_tap_trac_nghiem_Tieng_Anh_7_Global_Success_Unit1_6_180cau.docx` | 180 (30 câu/Unit) |

- Mỗi Unit là một phần (LANGUAGE FOCUS), «Mẹo nhớ nhanh» ở phần giới thiệu; không có bài nghe. Tên file gốc ghi ở `sourceFile`.
- Ba file dùng chung câu hỏi (bản 30 câu = 5 câu đầu mỗi Unit của bản 180, bản 120 = 20 câu đầu); đáp án ba file khớp nhau.
  Mọi câu có giải thích tiếng Việt.
- Sửa: Unit 4 câu 5 (*Which do you ___, playing the guitar or singing?*) nhận A/B/C (prefer, like better, love more đều đúng);
  bản 120 câu: Unit 2 câu 16 bỏ chữ «on» in thừa trước chỗ trống, Unit 4 câu 16 phương án A «so / as» → «so» (theo bản 180 câu).
