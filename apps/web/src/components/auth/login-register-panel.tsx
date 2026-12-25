'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, ShieldCheck, ShoppingBag, Store } from 'lucide-react';
import {
  ApiClientError,
  loginAccount,
  registerCustomer,
  type AuthSuccessData,
} from './auth-api';

type AuthTab = 'login' | 'register';

export function LoginRegisterPanel() {
  const [tab, setTab] = useState<AuthTab>('login');
  const [tenantSlug, setTenantSlug] = useState('urban-basic');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);

  const [guestCartCount, setGuestCartCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{ code: string; message: string } | null>(null);
  const [session, setSession] = useState<AuthSuccessData | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`kltn_guest_cart_${tenantSlug}`);
      if (!raw) {
        setGuestCartCount(0);
        return;
      }
      const parsed = JSON.parse(raw) as unknown;
      setGuestCartCount(Array.isArray(parsed) ? parsed.length : 0);
    } catch {
      setGuestCartCount(0);
    }
  }, [tenantSlug]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorBanner(null);
    setSubmitting(true);

    try {
      const data =
        tab === 'login'
          ? await loginAccount(tenantSlug.trim(), { email: email.trim(), password })
          : await registerCustomer(tenantSlug.trim(), {
              fullName: fullName.trim(),
              phone: phone.trim(),
              email: email.trim(),
              password,
            });
      setSession(data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorBanner({ code: err.code, message: err.message });
      } else {
        setErrorBanner({
          code: 'NETWORK_ERROR',
          message: 'Không kết nối được API NestJS hoặc PostgreSQL chưa khởi chạy.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface-subtle text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold text-primary">
            <Store className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>Fashion SaaS AI</span>
          </Link>
          <Link
            href="/register-shop"
            className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 text-sm font-medium text-foreground transition hover:bg-surface-subtle"
          >
            Mở cửa hàng mới
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-border bg-surface lg:grid-cols-12">
          {/* Brand Column (Left) */}
          <section className="flex flex-col justify-between bg-primary p-8 text-primary-foreground lg:col-span-5">
            <div className="space-y-4">
              <span className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                SCR-02 · JWT 15p &amp; Refresh HttpOnly 7 ngày
              </span>
              <h1 className="text-2xl font-semibold tracking-tight">
                Đăng nhập &amp; trải nghiệm thử đồ AI cá nhân hóa
              </h1>
              <p className="text-sm leading-relaxed opacity-85">
                Giữ nguyên giỏ hàng phiên Guest khi đăng nhập, mở khóa đặt hàng VietQR động, theo
                dõi đơn cá nhân và FASHN VTON v1.5 tự host.
              </p>
            </div>

            <div className="mt-8 space-y-3 rounded-lg bg-white/10 p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Bảo vệ đa lớp (UC-01..04)</span>
              </div>
              <ul className="space-y-1 opacity-90">
                <li>• Chống brute-force: sai &gt;= 5 lần/15p trả HTTP 429.</li>
                <li>• Tenant SUSPENDED tự động chặn với HTTP 403.</li>
                <li>• Cô lập cứng theo cửa hàng (PostgreSQL FORCE RLS).</li>
              </ul>
            </div>
          </section>

          {/* Auth Form Column (Right) */}
          <section className="p-6 sm:p-8 lg:col-span-7">
            {session ? (
              <div className="space-y-4">
                <span className="inline-flex rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success">
                  Đăng nhập thành công · Vai trò: {session.user.role}
                </span>
                <h2 className="text-xl font-semibold text-foreground">
                  Xin chào, {session.user.fullName}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Phiên Access JWT ({session.expiresIn}s) và Refresh Token cookie HttpOnly đã sẵn
                  sàng cho tài khoản <code className="font-mono text-foreground">{session.user.email}</code>.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href={
                      session.user.role === 'SUPER_ADMIN'
                        ? '/super-admin'
                        : session.user.role === 'TENANT_ADMIN' || session.user.role === 'STAFF'
                          ? '/dashboard'
                          : `/s/${tenantSlug || 'urban-basic'}`
                    }
                    className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground"
                  >
                    Tiếp tục vào hệ thống
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSession(null)}
                    className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 text-sm font-medium text-foreground"
                  >
                    Đổi tài khoản khác
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Tab Switcher (Callout #5) */}
                <div
                  role="tablist"
                  aria-label="Chế độ xác thực"
                  className="grid grid-cols-2 gap-1.5 rounded-lg bg-surface-subtle p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'login'}
                    onClick={() => {
                      setTab('login');
                      setErrorBanner(null);
                    }}
                    className={`min-h-11 rounded-md text-sm font-semibold transition ${
                      tab === 'login'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'register'}
                    onClick={() => {
                      setTab('register');
                      setErrorBanner(null);
                    }}
                    className={`min-h-11 rounded-md text-sm font-semibold transition ${
                      tab === 'register'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Đăng ký khách hàng
                  </button>
                </div>

                {/* Guest Cart Auto-Merge Notice (Callout #6) */}
                <div className="flex items-start gap-2.5 rounded-lg border border-accent/30 bg-accent/5 px-3.5 py-2.5 text-xs text-accent">
                  <ShoppingBag className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {guestCartCount > 0
                      ? `Đang có ${guestCartCount} sản phẩm trong giỏ phiên Guest — sẽ tự động gộp vào tài khoản ngay sau khi đăng nhập.`
                      : 'Tự động gộp giỏ hàng phiên (localStorage) vào CSDL khi chuyển từ Guest sang Customer.'}
                  </span>
                </div>

                {errorBanner && (
                  <div
                    role="alert"
                    className="rounded-lg border border-danger/30 bg-danger/5 p-3.5 text-sm text-danger"
                  >
                    <p className="font-semibold">
                      {errorBanner.code === 'TENANT_SUSPENDED'
                        ? 'Cửa hàng đang tạm ngưng hoạt động'
                        : errorBanner.code === 'RATE_LIMITED'
                          ? 'Tài khoản tạm khóa bảo vệ (HTTP 429)'
                          : 'Không thể xác thực'}
                    </p>
                    <p className="mt-0.5 text-xs">{errorBanner.message}</p>
                  </div>
                )}

                <div>
                  <label htmlFor="tenantSlug" className="block text-sm font-medium text-foreground">
                    Cửa hàng ngữ cảnh (X-Tenant-Slug)
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="tenantSlug"
                      type="text"
                      value={tenantSlug}
                      onChange={(e) => setTenantSlug(e.target.value.toLowerCase())}
                      placeholder="urban-basic (để trống nếu Super Admin)"
                      className="min-h-11 flex-1 rounded-md border border-border bg-surface px-3.5 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setTenantSlug('urban-basic')}
                      className="min-h-11 rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-surface-subtle"
                    >
                      Shop A
                    </button>
                    <button
                      type="button"
                      onClick={() => setTenantSlug('street-vibe')}
                      className="min-h-11 rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-surface-subtle"
                    >
                      Shop B
                    </button>
                  </div>
                </div>

                {tab === 'register' && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="custName" className="block text-sm font-medium text-foreground">
                        Họ tên *
                      </label>
                      <input
                        id="custName"
                        type="text"
                        required
                        minLength={2}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Trần Khách Hàng"
                        className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="custPhone" className="block text-sm font-medium text-foreground">
                        Số điện thoại *
                      </label>
                      <input
                        id="custPhone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0912345678"
                        className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="authEmail" className="block text-sm font-medium text-foreground">
                    Email tài khoản *
                  </label>
                  <input
                    id="authEmail"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="customer.a@urban-basic.local"
                    className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="authPassword" className="block text-sm font-medium text-foreground">
                    Mật khẩu *
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="authPassword"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={tab === 'register' ? 8 : 1}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="min-h-11 w-full rounded-md border border-border bg-surface pl-3.5 pr-11 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-0 top-0 inline-flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {tab === 'login' && (
                  <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={rememberSession}
                      onChange={(e) => setRememberSession(e.target.checked)}
                      className="h-4 w-4 rounded border-border accent-primary"
                    />
                    <span>Ghi nhớ phiên làm việc (Refresh Token HttpOnly 7 ngày)</span>
                  </label>
                )}

                {/* Single Primary CTA */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {submitting
                    ? 'Đang xác thực...'
                    : tab === 'login'
                      ? 'Đăng nhập hệ thống'
                      : 'Tạo tài khoản khách hàng'}
                </button>

                <Link
                  href={`/s/${tenantSlug || 'urban-basic'}`}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-border bg-surface px-4 text-sm font-medium text-foreground transition hover:bg-surface-subtle"
                >
                  Quay lại mua sắm (Guest)
                </Link>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
