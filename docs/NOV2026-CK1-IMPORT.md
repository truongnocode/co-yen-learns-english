# Đề tháng 11/2026 · Cuối học kỳ I · lớp 6–9

Mục riêng trên web, tách khỏi bộ «Ôn thi giữa kỳ I».

| Lớp | Trang danh sách | Số đề | Thư mục dữ liệu | Mã đề |
| --- | --- | ---: | --- | --- |
| 6 | `/grade/6/de-thang-11-2026` | 14 | `public/data/grade6-ck1-2026/` | `ck1-g6-2026-01` … `14` |
| 7 | `/grade/7/de-thang-11-2026` | 13 | `public/data/grade7-ck1-2026/` | `ck1-g7-2026-01` … `13` |
| 8 | `/grade/8/de-thang-11-2026` | 15 | `public/data/grade8-ck1-2026/` | `ck1-g8-2026-01` … `15` |
| 9 | `/grade/9/de-thang-11-2026` | 14 | `public/data/grade9-ck1-2026/` | `ck1-g9-2026-01` … `14` |

Lối vào: trang chủ (khối «Đề tháng 11/2026 · Ôn thi cuối kỳ I»), trang lớp, trang Luyện tập.
Đường dẫn đề mở được không cần tạo hồ sơ, như bộ giữa kỳ (`OnboardingGate`).
Cấu hình bộ đề nằm ở `EXAM_COLLECTIONS` trong `src/lib/grade6Exam.ts`; trang dùng chung
`Grade6TestsPage` với `collection="nov2026"`.

## Nguồn

Thư mục cô gửi trên Desktop (không sửa, không commit):

- `BỘ ĐỀ THAM KHẢO ANH 6 - CK1 - VEDEC - V3` (14 thư mục đề, đánh số nguồn 02–16, thiếu 01 và 05)
- `BỘ ĐỀ THAM KHẢO ANH 7 - CK1 - VEDEC - V2` (13 thư mục 01–13, thêm ngày 11/12/2026; file nghe gồm mp3, wav, wma)
- `BỘ ĐỀ THAM KHẢO ANH 8 - CK1 - VEDEC - V3` (15 thư mục, thiếu 10 và 14)
- `BỘ ĐỀ THAM KHẢO ANH 9 - CK1 - VEDEC - V2 (1)` (14 thư mục)

Mỗi thư mục có «1. NỘI DUNG KIỂM TRA», «2. ĐỀ», «3. ĐÁP ÁN» và file nghe (nếu có).
Đề được đánh số lại liên tục 01, 02… cho học sinh; tên thư mục gốc ghi ở `sourceFolder`.
Nguồn không có file video nào; file nghe được dùng đủ, đổi sang MP3 96 kbps, không cắt.

## Quy trình đã dùng

1. Bản nháp + bản chép chữ để rà:
   `py -X utf8 scripts/import-grade6-vedec.py "<thư mục chứa 01.,02.…>" --grade 6 --collection ck1 --audio --dump`
   Ghi JSON nháp, ảnh, MP3 vào `public/data/gradeN-ck1-2026/`; chữ thô của đề/đáp án/nội dung
   kiểm tra ở `tmp/gradeN-ck1-import/dump/NN/`.
2. Chép lời bài nghe bằng Whisper large-v3 chạy trên máy (skill `video-subtitles`) vào
   `tmp/ck1-transcripts/gradeN/`.
3. Rà từng đề với bản đề/đáp án gốc: đủ câu, đúng số câu, đúng phần, đáp án, ánh xạ file nghe
   → phần nghe (`sectionIds`, `audioStart`), lời bài nghe đã sửa lỗi nghe nhầm (`transcript`),
   tóm tắt nội dung kiểm tra (`scopeHtml`), giải thích tiếng Việt cho từng câu (`explanation`)
   theo trình độ từng lớp. Đề rà xong có `"reviewed": true`.
4. Kiểm: `py -X utf8 scripts/validate-ck1-2026.py` (cũng dựng lại `index.json`), `npm run test`
   (gồm `src/lib/nov2026Exam.test.ts`), `npm run lint`, `npm run build`.

**JSON đã rà là bản gốc của bộ này.** Chạy lại bước 1 không ghi đè đề có `reviewed: true`
(trừ khi thêm `--overwrite-reviewed`), nên chỉ dùng bước 1 để lấy lại ảnh/MP3/bản chép chữ.
Sửa nội dung một câu thì sửa thẳng JSON rồi chạy lại bước 4.

## Hiển thị cho học sinh

- Hai chế độ như bộ giữa kỳ: Luyện tập (chấm ngay) và Kiểm tra (chấm sau khi nộp).
- Sau khi câu được chấm/nộp: đáp án, khung «Giải thích» (bài viết/nói: «Gợi ý làm bài»),
  và đối chiếu đáp án gốc.
- «Xem lời bài nghe» chỉ hiện khi mọi câu của phần nghe đó đã được chấm (Luyện tập) hoặc
  sau khi nộp bài (Kiểm tra).
- «Nội dung kiểm tra của đề» thu gọn ở đầu bài.
- Bài nộp gửi cho cô với tên đề «Tháng 11/2026 · Đề NN» để bảng xếp hạng và trang kết quả
  không lẫn với «Đề NN» của bộ giữa kỳ. Bài lưu trên máy tách riêng theo mã đề `ck1-…`.

## Số liệu sau khi rà (26/11/2026)

| Lớp | Đề | Câu / bài | Viết, nói (cô chấm) | Không chấm tự động | File nghe (có lời bài nghe) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 6 | 14 | 538 | 34 | 1 | 23 |
| 8 | 15 | 580 | 28 | 1 | 25 |
| 9 | 14 | 525 | 15 | 1 | 7 |
| 7 (11/12/2026) | 13 | 500 | 20 | 2 | 19 (61 phút) |
| Cộng | 56 | 2.143 | 97 | 5 | 74 (189 phút) |

Mọi câu đều có giải thích. Thời lượng 55 MP3 lệch < 1 giây so với file gốc.
Lớp 9 các đề 01, 03, 04, 05, 08, 09, 11–14 không có phần nghe trong đề gốc.

## Sửa đáp án và câu không chấm tự động

Mỗi câu có `note` hiện cho học sinh. «Key» = file đáp án của cô.

**Lớp 6**
- Đề 01: dựng lại toàn bộ (thêm câu 37–40); câu 20 key không đánh dấu → D theo nội dung.
- Đề 02: câu 30 → A (biển cấm điện thoại); câu 31 đề gõ «rearest», nhận cả «nearest».
- Đề 03: câu biển báo PLEASE DO NOT PICK THE FLOWERS → D; nghe câu 4 đề in «They goes», giữ nguyên.
- Đề 04: câu 30 key không đánh dấu → A theo bài.
- Đề 06: câu 11 → C. Đề 07: câu 21 → C, câu 22 → B. Đề 08: câu 12 nhận A/B; câu 20 → D.
- Đề 09: câu 5–9 key (A, A, B, C, A) trái lời bài nghe → B, C, C, B, C; câu 26 nhận A/B; câu 30 → A.
- Đề 10: câu 27 → C (Venezuela), 28 → C (3,212 feet), 34 → C (twenty); câu 5 nhận A/C.
- Đề 11: câu tìm từ trái nghĩa với *beautiful* không chấm (không phương án nào trái nghĩa; key chọn *nice*).
- Đề 12: viết lại câu 4 key thiếu *more* → «more expensive than this bike/one»; nghe Part 2 key lệch số → F, T, T, F.
- Đề 14: 10 câu Ngôn ngữ key không đánh dấu → 1B 2C 3B 4C 5C 6B 7C 8A 9C 10B (mỗi câu chỉ một phương án đúng).

**Lớp 7** (thêm 11/12/2026; lời bài nghe chép bằng Whisper large-v3 ở `tmp/ck1-transcripts/grade7/`)
- Đề 02: câu 5 nghe → T (bài nghe: ăn trái cây, uống trà xanh sau bữa tối); câu 14 → C (*as*); câu 31 → C (*My favorite room is the living room.*).
- Đề 04: câu 7 → *11.30*; câu 8 → *Dinner* (theo bài nghe); câu 4 không chấm (bài nghe không kể tên nhạc cụ Mozart chơi); câu 5 giữ T (bài nghe: mất lúc 35 tuổi).
- Đề 05: câu 2 → B (*difficult*, theo bài nghe).
- Đề 06: câu 9 không chấm (bài nghe không nói hoạt động tình nguyện «thường» làm theo nhóm).
- Đề 07: câu B.II.2 key không đánh dấu → A (*actress*).
- Đề 08: câu 31 → C (*in a notebook*); đề gốc in sẵn lời bài nghe trên giấy, web chỉ hiện lời sau khi chấm.
- Đề 12: câu 9 nghe → T (cùng lý do đề 02).
- Đề 13: Đọc hiểu câu 1 → D (bài: tranh vẽ trên vỉa hè, không ở phòng tranh).
- Đề 01, 05, 08, 10 không có phần Nói trong đề in; đề 05 có phần Nói trong bảng nội dung kiểm tra nhưng đề không in, không tạo bài nói giả.

**Lớp 8**
- Đề 02: câu 6 → B (*classmates*, theo bài nghe); câu 16 → A (*Where*); câu 29 → D (*the river bank*); câu 31 thêm *very*.
- Đề 03: «havest» → *harvest*. Đề 04: câu 15 → B; câu 33 → «… than Nam (does)».
- Đề 06: Đọc I câu 2 → B (*around*).
- Đề 08: câu nghe 5 chỉ có trong key, thêm để luyện, không chấm; câu 33 → «If you study hard, you will pass your exam.»; câu 39 → *don't come*.
- Đề 09: phần Nói không in trong đề, lấy từ key. Đề 10: «takes» → *took* (last Saturday).
- Đề 13: câu 13 → A (*load*). Đề 15: câu 12 → A (*promise*); câu 16 nhận B/C; câu 30 nhận A/C.

**Lớp 9**
- Đề 04: thêm 10 câu 1–10 bị thiếu trong bản nháp; câu 13 key bỏ trống → D theo biển báo.
- Đề 05: câu 24 → B (bài nói cách cả hai người quản lý thời gian).
- Đề 06: câu 15 nhận thêm B (*passed on*).
- Đề 07: hai file nghe tên ngược thứ tự, đã gắn đúng; câu 12 (âm /w/) không chấm vì cả 4 từ đều đọc /w/.
- Đề 09: câu 33 → «The harder she studies, the better she will get.» (vẫn nhận câu của key).
- Đề 10: câu 26 → B; câu 28 nhận A/B; câu 8 nhận *officedesks* / *officedesk*.
- Đề 11: sắp xếp đoạn văn câu 1 → D (e-c-a-b-d).
- Đề 13, 14: lấy lại đáp án câu 13–14 từ chỗ tô vàng trong file Word; đề 14 bỏ 9 mục giả («8 TIPS»).
