# Hệ giao diện «Đêm tuyết» (owner duyệt 10/12/2026)

Thay hẳn hệ «Sân trường». Bản mẫu owner đã duyệt: `D:\ECM Global\Apps\artifacts\coyen-redesign-20261210\demo` (mã) và `…\shots\*.png` (ảnh từng màn).

## Nguyên tắc
1. **Không dùng thẻ.** Không xếp các hộp bo góc có viền + bóng thành lưới. Nội dung nằm thẳng trên cảnh đêm; chia khối bằng khoảng trống, cỡ chữ, đường kẻ mảnh (`.rowlist`, `border-hair`). Chỉ dùng mảng nền (`.nx-panel`, không viền không bóng) khi chữ dài cần tách khỏi cảnh (bài đọc, bảng).
2. **Thứ bấm được có hình khối vui:** quả châu 3D (`orn()`), quả cầu tuyết, nút vàng tròn (`.go`), nút viền tròn (`.ghost`, `.round`, `.pill`), hàng (`.rowlist`).
3. **Chi tiết mở bằng ngăn kéo** (`<Sheet>`), hạn chế nhảy trang.
4. **Ít chữ.** Một màn một việc chính, một nút vàng `.go`. Câu ngắn, xưng «em», «cô».
5. **Đọc dài / làm bài thì nền sáng:** bọc `.nx-light` (đổi toàn bộ màu Tailwind sang nền sáng) + `.play play--light`.
6. Bấm không làm bố cục nhảy. Vùng chạm ≥ 44 px. Màu trạng thái luôn kèm chữ hoặc số.
7. **Máy iPad cũ (Safari 13):** không `backdrop-filter`, chỉ hoạt ảnh `transform`/`opacity`, không `aspect-ratio`, `inset`, `color-mix`, `:where/:is`; `min()/clamp()` phải có dòng dự phòng trước; `gap` của flex được dùng nhưng thiếu nó vẫn phải đọc được. Không regex lookbehind, không gọi thẳng `crypto.randomUUID` (dùng `newId()`).
8. Gấu · Thỏ · Cà Rốt là linh vật cố định (ảnh Fluent 3D), không vẽ lại. Ảnh mới chỉ do Codex tạo.

## Tệp
| Tệp | Việc |
|---|---|
| `src/index.css` | Màu Tailwind (nền đêm mặc định, `.nx-light` nền sáng), phông chữ |
| `src/noel/noel.css` | Kiểu dáng bản mẫu, mọi luật nằm dưới `.nx` |
| `src/noel/shell.css` | Khung trang thật, thanh dưới, ngăn kéo, lớp `nx-*` |
| `src/noel/ui.tsx` | `Pic` (hình 3D), `Emo` (Fluent), `Bear`, `orn()`, `Sheet`, `Say`, `Waiting`, `vnNumber` |
| `src/noel/pics.ts` | Danh sách hình; WebP chính, PNG dự phòng cho Safari < 14 |
| `src/components/PageShell.tsx` | Khung mọi trang học sinh (`scene` = full / dim / none, `withNavbar`) |
| `src/components/AppNav.tsx` + `src/data/nav.ts` | Góc trên + thanh dưới 4 khu: Đường đi · Sách · Chơi · Của em |
| `src/components/PageBack.tsx` | Nút «Quay lại» duy nhất |

## Màu (Tailwind)
`bg-background` trời đêm · `text-foreground` trắng · `text-muted-foreground` #BCC5F4 · `primary` vàng #FFC83D (chữ nâu đậm) · `accent` hồng · `accent2` tím · `success` xanh lá #19CF8F · `destructive` đỏ #FF616E · `border` xanh tím. Dưới `.nx-light`: `primary` xanh chàm, nền trắng, chữ #101650. Màu CSS của `.nx`: `--gold --red --pine --ice --pink --violet --panel --dim --hair --line --fill`.

## Phông
Tiêu đề Bricolage Grotesque 700–800 (`font-display`), thân Be Vietnam Pro, bài đọc dài Lexend (`font-reading`).

## Khung một trang con
```tsx
<PageShell>
  <main className="nx-wrap">
    <PageBack />
    <h1 className="nx-title">Tên màn</h1>
    <p className="nx-lead">Một câu ngắn.</p>
    <div className="rowlist mt-6">…</div>
  </main>
</PageShell>
```
Luật `.nx .x` có độ ưu tiên cao hơn lớp Tailwind đơn lẻ: cần ghi đè thì dùng `style` hoặc `!`.

## Bản đồ màn (học sinh)
| Khu (thanh dưới) | Đường dẫn | Nội dung |
|---|---|---|
| Cổng vào | `/`, `/grades` | Cây thông, mỗi lớp một quả châu. Chạm = ngăn kéo: vào đường đi, hoặc vào thẳng bộ đề (không cần ghi tên). Em đã ghi tên mở `/` thì sang `/dashboard`; `/?cong=1` để xem lại cổng. |
| Đường đi | `/dashboard` | Các chặng dựng từ dữ liệu thật (`src/lib/trail.ts`): bài đang dở → từ sắp quên → unit kế tiếp → đề kế tiếp → trò chơi. Có lời cô dặn (`teacher_notes/{lớp}`, hết hiệu lực sau 14 ngày). |
| Sách | `/grade/:lớp` | Mỗi unit một quả cầu tuyết; ba bước Từ vựng → Ngữ pháp → Bài tập. Lớp 10: sáu quả châu ôn thi. |
| Chơi | `/practice` | Mười trò, mỗi trò một quả châu. |
| Của em | `/progress`, `/pet`, `/leaderboard` | Cây thông treo điểm đề đã nộp, nhật ký kèm lời cô (đọc `exam_submissions` của chính em), bạn đồng hành, đường đua. |
| Làm đề | `/grade/:lớp/{tests,de-thang-11-2026,cki-ninh-binh}/:đề` | Mỗi màn một câu, nền sáng, có đèn đổi sang nền đêm; bản đồ câu; màn ăn mừng rồi xem lại. |

## Bản đồ màn (cô giáo)
`/admin` Hôm nay · `/admin/grading` Chấm bài · `/admin/scores` Bảng điểm · `/admin/students` Học sinh · `/admin/library` Kho đề. Các trang cũ (thêm đề, đề đã thêm, kết quả, thống kê, video) vẫn mở từ Kho đề.

## Mùa
Nền đêm tuyết dùng quanh năm. Mũ Giáng sinh, tuyết rơi, số đêm chờ Giáng sinh chỉ hiện trong mùa (`src/lib/season.ts`).

## Thứ tự nạp kiểu

`src/main.tsx` nạp `index.css` → `noel/noel.css` → `noel/shell.css` **trước** `App`. Kiểu riêng của từng trang (`admin.css`, `learn.css`, `grade10.css`, `grade6-tests.css`) đi theo trang nên luôn đứng sau. Đảo thứ tự này là khu cô giáo vỡ bố cục.
