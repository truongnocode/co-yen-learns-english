# Vận hành & triển khai — Học cùng cô Yến

Hướng dẫn deploy, cấu hình hạ tầng, backup và clone instance cho giáo viên/trung tâm khác. Đọc kèm [ARCHITECTURE.md](./ARCHITECTURE.md) (kiến trúc) và [CONTENT-PIPELINE.md](./CONTENT-PIPELINE.md) (nội dung).

---

## Mục lục

1. [Thành phần hạ tầng](#1-thành-phần-hạ-tầng)
2. [Chạy local (dev)](#2-chạy-local-dev)
3. [Deploy frontend (GitHub Pages)](#3-deploy-frontend-github-pages)
4. [Deploy Cloudflare Worker](#4-deploy-cloudflare-worker)
5. [Cấu hình Firebase](#5-cấu-hình-firebase)
6. [Cấp quyền admin cho giáo viên](#6-cấp-quyền-admin-cho-giáo-viên)
7. [Bật lại tính năng AI (Gemini key)](#7-bật-lại-tính-năng-ai-gemini-key)
8. [Backup & Git](#8-backup--git)
9. [Clone instance cho giáo viên/trung tâm khác](#9-clone-instance-cho-giáo-viêntrung-tâm-khác)
10. [Sự cố thường gặp](#10-sự-cố-thường-gặp)

---

## 1. Thành phần hạ tầng

Không có máy chủ luôn chạy. Toàn bộ là dịch vụ managed/serverless:

| Thành phần | Nhà cung cấp | Định danh production | Cách deploy |
|---|---|---|---|
| Frontend (static SPA) | GitHub Pages | `tienganhcoyen.online` (CNAME) | push `main` → GitHub Actions |
| API backend | Cloudflare Workers | `co-yen-content-importer` @ `api.tienganhcoyen.online` | `wrangler deploy` |
| Auth + Database | Firebase / Google Cloud | project `english-class-28f06` | Firebase Console / `firebase deploy` (rules) |
| Source + CI | GitHub | `github.com/truongnocode/co-yen-learns-english` (public) | `git push` |

> Không cần watchdog, scheduled task, Docker hay tunnel cho dự án này. Mọi thứ tự host trên hạ tầng đám mây.

---

## 2. Chạy local (dev)

### Yêu cầu
- [Bun](https://bun.sh) ≥ 1.0 (runtime chính; Node 20+ cũng chạy được phần lớn script).
- Một Firebase project (có thể dùng project hiện tại `english-class-28f06` hoặc tạo riêng).

### Frontend
```bash
bun install
cp .env.example .env.local
# Điền VITE_FIREBASE_* + VITE_API_BASE_URL vào .env.local
bun run dev
```
Mở <http://localhost:5173>.

| Lệnh | Tác dụng |
|---|---|
| `bun run dev` | Vite dev server (HMR), port 5173 |
| `bun run build` | Build production vào `dist/` (đồng thời tạo `404.html` cho SPA routing) |
| `bun run preview` | Xem thử bản build |
| `bun run check` | **Chạy trước mỗi lần push**: typecheck + lint + test |
| `bun run typecheck` | TypeScript (strict) cho app và file cấu hình |
| `bun run lint` | ESLint, cảnh báo cũng tính là lỗi |
| `bun run test` | Vitest: `*.test.ts` chạy Node, `*.test.tsx` chạy jsdom; không đọc `.env.local` nên không chạm Firebase thật |
| `bun run check:bundle` | Sau khi build: báo lỗi nếu JS/CSS lần mở đầu vượt ngân sách |

### Worker (nếu cần test tính năng AI cục bộ)
```bash
cd workers/content-importer
npm install
npm run dev          # wrangler dev trên port 8787
```
Đặt `VITE_API_BASE_URL=http://localhost:8787` trong `.env.local` để frontend gọi Worker local. CORS đã cho phép `localhost:5173` và `localhost:8080`.

---

## 3. Deploy frontend (GitHub Pages)

CI/CD tự động qua `.github/workflows/deploy.yml`:

1. Push lên nhánh `main`.
2. GitHub Actions chạy song song hai việc: **check** (typecheck, lint, test, kiểu của Worker) và **build** (build + `check:bundle`). Cả hai đạt thì mới đưa `dist/` lên GitHub Pages. Pull request cũng chạy hai việc này nhưng không deploy.
3. Pages phục vụ tại custom domain `tienganhcoyen.online` (file `public/CNAME`).

### Secrets cần có trên GitHub repo (Settings → Secrets and variables → Actions)
`deploy.yml` inject các biến build-time từ repo secrets:
```
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
VITE_FIREBASE_MEASUREMENT_ID
VITE_API_BASE_URL          # = https://api.tienganhcoyen.online
```
> Nếu thiếu một secret `VITE_FIREBASE_*` bắt buộc, build vẫn chạy nhưng app sẽ ném lỗi runtime ("Missing environment variable ...") vì `src/lib/firebase.ts::requireEnv`.

### Lưu ý GitHub Pages + SPA
`bun run build` copy `dist/index.html` → `dist/404.html`. Đây là cơ chế bắt buộc để deep link (vd `/grade/10/tests`) không bị 404 — đừng bỏ bước này khỏi script `build`.

### Hỗ trợ iPad / Safari cũ (từ Safari 13, iPadOS 13)
Học sinh còn dùng iPad cũ (iPadOS < 15.4). Giữ các quy tắc sau:
- `vite.config.ts` dùng `@vitejs/plugin-legacy`: `modernTargets` có `safari >= 13` (hạ cú pháp xuống ~ES2019) và `modernPolyfills: true` (chunk `polyfills-*.js` cho `structuredClone`, `Object.hasOwn`, `.at()`, `findLast`, `toSorted`…). Plugin tự ghi đè `build.target`, đừng đặt `build.target` riêng.
- Tạo id luôn dùng `newId()` trong `src/lib/uuid.ts`, không gọi thẳng `crypto.randomUUID()` (chỉ có từ Safari 15.4).
- Không dùng lookbehind trong regex (`(?<!`, `(?<=`): Safari < 16.4 báo lỗi cú pháp và hỏng cả file JS. Kiểm ký tự đứng trước bằng tay (xem `splitExamChoices` trong `src/lib/examChoiceLayout.ts`).
- `src/components/ErrorBoundary.tsx` bọc mọi route (và cả `<App/>` trong `main.tsx`): lỗi khi vẽ trang hiện «Có lỗi xảy ra, vui lòng tải lại trang» + nút «Tải lại» thay vì màn hình trắng.
- Kiểm nhanh sau khi build: `grep -lF '(?<!' dist/assets/*.js` phải không ra file nào.

---

## 4. Deploy Cloudflare Worker

Thư mục: `workers/content-importer/`. Cấu hình: `wrangler.jsonc`.

```bash
cd workers/content-importer
npm install
npm run deploy          # = wrangler deploy
```

### Vars (đã khai báo trong wrangler.jsonc, không phải secret)
```jsonc
"vars": {
  "ALLOWED_ORIGIN": "https://tienganhcoyen.online",
  "FIREBASE_PROJECT_ID": "english-class-28f06"
}
```

### Secret
```bash
npx wrangler secret put GEMINI_API_KEY    # tính năng AI; HIỆN ĐANG TRỐNG/ĐÃ GỠ
```

### Gắn vào domain `api.tienganhcoyen.online` (một lần)
1. Đảm bảo zone `tienganhcoyen.online` đã có trên Cloudflare.
2. Bỏ comment phần `routes` trong `wrangler.jsonc`:
   ```jsonc
   "routes": [
     { "pattern": "api.tienganhcoyen.online/*", "zone_name": "tienganhcoyen.online" }
   ]
   ```
3. `npm run deploy` → wrangler tạo route subdomain.
4. Kiểm tra: `curl https://api.tienganhcoyen.online/health` → `{"ok":true,...}`.

### Lệnh tiện ích
| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Wrangler dev trên :8787 |
| `npm run deploy` | Deploy lên Cloudflare |
| `npm run tail` | Xem log realtime (triage sự cố) |
| `npm run types` | `tsc --noEmit` (type-check, dùng chung schema với frontend) |

Observability đã bật (`observability.enabled = true`) — log hiển thị trong Cloudflare dashboard.

---

## 5. Cấu hình Firebase

Project hiện tại: **`english-class-28f06`**.

### Auth
- Bật **Google** provider và **Anonymous** provider (Firebase Console → Authentication → Sign-in method).
- Thêm domain được uỷ quyền (Authorized domains): `tienganhcoyen.online`, `truongnocode.github.io`, `localhost`.

### Firestore
- Database mode: Native.
- Deploy security rules từ `firestore.rules` (làm bằng tay, push `main` không deploy rules):
  ```bash
  npx firebase-tools login      # lần đầu, bằng tài khoản có quyền trên project
  npx firebase-tools deploy --only firestore:rules --project english-class-28f06
  ```
  (`firebase.json` đã trỏ `firestore.rules`; repo không có `.firebaserc` nên phải ghi `--project`.) Không có CLI thì mở Firebase Console → Firestore Database → Rules, dán toàn bộ `firestore.rules`, bấm Publish. Rules là lớp bảo mật chính — kiểm soát ai đọc/ghi collection nào (xem [ARCHITECTURE.md §6](./ARCHITECTURE.md#6-firebase-auth--firestore)).

### Web API key
Key client trong `.env.local` / repo secrets được giới hạn HTTP referrer (`tienganhcoyen.online`, `truongnocode.github.io`, `localhost:5173`) tại Google Cloud Console → Credentials. Đây là cách Firebase thiết kế — bảo mật thực sự nằm ở Firestore rules, không phải ở việc giấu key.

---

## 6. Cấp quyền admin cho giáo viên

Quyền admin là danh sách email Google, không phải custom claim. Thêm hoặc bớt một giáo viên thì sửa email (chữ thường) ở cả ba nơi:

1. `isAdmin()` trong `firestore.rules`, rồi deploy rules (§5).
2. `ADMIN_EMAILS` trong `src/lib/admin.ts`, rồi push `main`.
3. `ADMIN_EMAILS` trong `workers/content-importer/src/auth.ts`, rồi deploy Worker (§4).

`scripts/grant-admin.mjs` (cấp claim `admin: true`, cần service account) hiện không có tác dụng với cả ba nơi này.

> Lấy service account: Firebase Console → Project settings → Service accounts → Generate new private key. File này CỰC KỲ nhạy cảm, không bao giờ commit.

---

## 7. Bật lại tính năng AI (Gemini key)

Mọi tính năng AI (chấm phát âm, import qua admin, sinh lời giải) dùng **Google Gemini** và cần `GEMINI_API_KEY`. **Key hiện đã gỡ → các tính năng này tạm tắt** (xem [ARCHITECTURE.md §9](./ARCHITECTURE.md#9-tính-năng-ai-hiện-tạm-tắt)). Phần học/luyện tập/đề có sẵn không bị ảnh hưởng.

Để bật lại:
1. Tạo key tại <https://aistudio.google.com/apikey>.
2. Nạp vào Worker:
   ```bash
   cd workers/content-importer
   npx wrangler secret put GEMINI_API_KEY
   npm run deploy
   ```
3. (Tuỳ chọn) chạy script sinh lời giải cục bộ:
   ```bash
   set GEMINI_API_KEY=your-key      # Windows
   node scripts/generate_explanations.cjs
   ```

Sau khi nạp key, các route `/api/grade/speaking`, `/api/import/exam`, `/api/import/sgk` hoạt động lại ngay, không cần đổi code.

> `/api/grade/writing` (chấm viết) là tính năng **chưa triển khai** — route chưa tồn tại trong Worker. Đây là việc làm trong tương lai, không phải cấu hình.

---

## 8. Backup & Git

- **Remote**: `origin` = `https://github.com/truongnocode/co-yen-learns-english.git` (public).
- **Nhánh chính**: `main` (push vào đây trigger deploy).
- Nhánh khác hiện có: `security-key-rotation`, `v2-migration`.

### Quy ước
- Push `main` = deploy production. Chạy `bun run check` trước khi push.
- `.env.local` và `serviceAccount.json` **gitignored** — không bao giờ commit key thật.
- Toàn bộ source + nội dung JSON nằm trong git → bản thân repo public trên GitHub là một bản backup. Để backup riêng: `git clone --mirror` hoặc đẩy thêm remote.
- File lớn: `public/data/grade10_tests.json` ~9 MB — vẫn nằm trong git (không phải LFS). Sửa đề thì sửa file này; học sinh không tải nó mà tải từng đề do build chia ra.

---

## 9. Clone instance cho giáo viên/trung tâm khác

Mỗi instance độc lập gồm **3 thành phần riêng**: 1 Firebase project + 1 Cloudflare Worker + 1 GitHub Pages repo. Các bước:

### Bước 1 — Fork/clone source
```bash
git clone https://github.com/truongnocode/co-yen-learns-english.git ten-trung-tam-english
# Tạo repo GitHub mới (vd github.com/<org>/ten-trung-tam-english), đổi remote origin
```

### Bước 2 — Firebase project mới
1. Tạo project mới ở [Firebase Console](https://console.firebase.google.com).
2. Bật Authentication (Google + Anonymous) + thêm authorized domains (domain mới + `localhost`).
3. Tạo Firestore (Native) + deploy rules: `firebase deploy --only firestore:rules`.
4. Tạo Web App → lấy config, điền vào `.env.local` (dev) và repo secrets (production):
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`.

### Bước 3 — Cloudflare Worker mới
1. Trong `workers/content-importer/wrangler.jsonc`, đổi:
   - `name` (vd `tentrungtam-content-importer`),
   - `vars.ALLOWED_ORIGIN` (domain mới),
   - `vars.FIREBASE_PROJECT_ID` (project id mới),
   - `routes` (subdomain api của domain mới).
2. `npm install && npm run deploy`.
3. (Khi cần AI) `npx wrangler secret put GEMINI_API_KEY`.
4. Đặt `VITE_API_BASE_URL` (repo secret) = URL Worker mới.

### Bước 4 — Domain + GitHub Pages
1. Sửa `public/CNAME` thành domain mới.
2. Cấu hình DNS domain mới trỏ về GitHub Pages.
3. Đặt 8 repo secrets (7 `VITE_FIREBASE_*` + `VITE_API_BASE_URL`).
4. Push `main` → CI deploy.

### Bước 5 — Nội dung + admin
1. Nội dung gốc trong `public/data/*.json` đi kèm sẵn. Để đưa lên Firestore mới: `node scripts/migrate-json-to-firestore.mjs` (cần service account của project mới).
2. Cấp admin cho giáo viên: thay danh sách email ở ba nơi theo §6.

> Điểm cần thay khi clone (checklist nhanh): `wrangler.jsonc` (name/vars/routes), `public/CNAME`, 8 repo secrets, service account + Firebase config của project mới, danh sách email giáo viên (§6).

---

## 10. Sự cố thường gặp

| Triệu chứng | Nguyên nhân khả dĩ | Cách xử lý |
|---|---|---|
| App trắng trang, console "Missing environment variable VITE_FIREBASE_*" | Thiếu repo secret / `.env.local` | Điền đủ biến `VITE_FIREBASE_*` |
| Deep link (vd `/grade/10/tests`) bị 404 trên Pages | Thiếu `dist/404.html` | Đảm bảo script `build` chạy bước copy `index.html → 404.html` |
| Đăng nhập Google báo `auth/unauthorized-domain` | Domain chưa nằm trong authorized domains | Thêm domain vào Firebase Auth |
| Trang admin báo "Tài khoản này chưa có quyền" | Email không có trong `src/lib/admin.ts` | Thêm email theo §6 |
| Import file / chấm phát âm báo lỗi "Gemini API key không hợp lệ" | `GEMINI_API_KEY` trống/đã gỡ (trạng thái hiện tại) | Nạp lại key (xem [§7](#7-bật-lại-tính-năng-ai-gemini-key)) — đây là tính năng tạm tắt, không phải bug |
| Ghi Firestore bị từ chối (permission denied) | Rules trên production cũ hơn repo, hoặc email không có trong `isAdmin()` | Deploy lại `firestore.rules` (§5); kiểm tra danh sách email (§6) |
| `batch-import.ts` không gọi được Claude | `CLAUDE_EXE` trỏ sai phiên bản | Sửa đường dẫn `CLAUDE_EXE` ở `scripts/batch-import.ts` cho khớp phiên bản Claude Code đã cài |
| `curl api.../health` không trả về | Worker chưa deploy / route chưa gắn | `npm run deploy` + kiểm tra `routes` trong `wrangler.jsonc` |

## Cô dặn học sinh

Khu cô giáo → Hôm nay → «Dặn học sinh» ghi `teacher_notes/{khối}` (tối đa 200 chữ). Học sinh khối đó thấy ở đầu «Đường đi» trong 14 ngày. Quyền nằm ở `firestore.rules`; đổi luật thì deploy lại rules (§5).
