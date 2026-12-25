# Quy Trình Git & Chống Xung Đột Nhóm (03 Thành Viên)

## 1. Quy Ước Nhánh (Branch Naming)

- Nhánh gốc duy nhất: **`main`** (**CẤM push thẳng lên `main`**).
- Mọi tính năng, sửa lỗi hoặc cấu hình phải tách từ `main` mới nhất theo đúng tiền tố từng thành viên:
  - **Nguyễn Hoàng Long:** `feat/long-<mo-ta-ngan>`, `fix/long-<mo-ta>`, `chore/long-<mo-ta>`
  - **Trương Huy Đồng:** `feat/dong-<mo-ta-ngan>`, `fix/dong-<mo-ta>`, `chore/dong-<mo-ta>`
  - **Nguyễn Đức Linh:** `feat/linh-<mo-ta-ngan>`, `fix/linh-<mo-ta>`, `chore/linh-<mo-ta>`
- Mỗi nhánh chỉ nên giải quyết **1–2 FR hoặc 1 SCR nhỏ**, sống ngắn (`1–2 ngày`) rồi mở PR ngay để tránh lệch nhánh.

## 2. Quy Trình Làm Việc Chuẩn Hằng Ngày

```bash
git checkout main
git pull origin main
git checkout -b feat/dong-storefront-home
# ... code trong đúng thư mục sở hữu, chạy typecheck / lint / test ...
git add -A
git commit -m "feat(web): implement SCR-03 storefront layout & theme preset"
git push -u origin feat/dong-storefront-home
```

Sau khi mở Pull Request trên GitHub:
1. Điền đủ checklist trong `.github/pull_request_template.md`.
2. Đợi 4 job CI (`web`, `api`, `ai`, `secret-scan`) xanh 100%.
3. Xin **>= 1 approve** từ thành viên giữ quyền duyệt (`CODEOWNERS`).
4. Dùng **Squash and merge** để lịch sử `main` gọn sạch, sau đó xóa nhánh phụ.

## 3. Hướng Dẫn Bật GitHub Branch Protection Cho `main`

Nhóm trưởng (`@LongHoang05`) bật một lần ngay sau commit nền Phase 0 tại:
`GitHub Repo -> Settings -> Branches -> Add branch ruleset (hoặc Branch protection rule)` cho nhánh `main`:

1. Bật **Require a pull request before merging**:
   - Required approvals: **`1`**
   - Bật **Dismiss stale pull request approvals when new commits are pushed**
   - Bật **Require review from Code Owners** (áp dụng `.github/CODEOWNERS`)
2. Bật **Require status checks to pass before merging** (chọn 4 check):
   - `Web (typecheck, lint, build)`
   - `API (prisma validate, typecheck, lint, test)`
   - `AI Service (ruff, pytest)`
   - `Secret & Policy Guard`
3. Bật **Do not allow bypassing the above settings** (tùy chọn khuyến nghị) và **Block force pushes**.
