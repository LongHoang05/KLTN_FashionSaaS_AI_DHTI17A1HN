# Cài Đặt Project Skills (Frontend `apps/web` & Backend `apps/api`)

Mọi skill chỉ cài ở **project scope** (KHÔNG cài global) để 03 thành viên dùng chung bộ hướng dẫn thống nhất qua Git.

## 1. Frontend Skills (Chạy trong thư mục `apps/web/`)

> **Lưu ý:** KHÔNG cài `UI UX Pro Max` để tránh xung đột với `DESIGN.md` và Tailwind v4 CSS-first.

```bash
cd apps/web
npx skills add https://github.com/anthropics/skills --skill frontend-design -y
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices -y
npx skills add vercel-labs/agent-skills --skill web-design-guidelines -y
npx skills add wshobson/agents@tailwind-design-system -y
```

*Tùy chọn bổ sung cho shadcn/ui (nếu cần):* `npx skills add capraidev/shadcn-claude-skill -y`

## 2. Backend NestJS Skills (Project Scope — Chỉ áp dụng cho `apps/api/**`)

> **TUYỆT ĐỐI BỎ QUA:**
> - `nestjs-data` (dự án dùng Prisma + PG16 FORCE RLS + `PrismaTenantService.runInTenant()` / `SET LOCAL`, không dùng Drizzle/TypeORM).
> - `nestjs-auth` (giữ nguyên luồng JWT 15p + Refresh HttpOnly 7d + `tenant_members` RBAC + SePay HMAC raw body theo `DOC-08`/`DOC-10`).

```bash
# Chạy ở gốc repo (hoặc apps/api tùy công cụ quét .agents/skills/)
npx @nestjs/skills add nestjs nestjs-feature nestjs-testing nestjs-production --agent all
```

Xem quy tắc giới hạn phạm vi trong [AGENTS.md](../../AGENTS.md) mục 3: bộ `nestjs*` chỉ áp dụng khi sửa `apps/api/**`.

## 3. Quy Trình Engineering Skills — Superpowers (`obra/superpowers`, Project Scope)

Đã cài đủ **15 skills** của `obra/superpowers` vào `.agents/skills/` và `.claude/skills/` (dùng chung cho cả 3 thành viên trên toàn monorepo: `brainstorming`, `writing-plans`, `executing-plans`, `test-driven-development`, `systematic-debugging`, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`, `dispatching-parallel-agents`, `subagent-driven-development`, `using-git-worktrees`, `finishing-a-development-branch`, `using-superpowers`, `writing-skills`, `diagnosing-superpowers`).

```bash
npx skills add obra/superpowers -p --copy --no-gitignore -y
```

