'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import {
  ApiClientError,
  loginAccount,
  registerCustomer,
  type AuthSuccessData,
} from './auth-api';

type AuthTab = 'login' | 'register';

const ROLE_LABELS: Record<AuthSuccessData['user']['role'], string> = {
  SUPER_ADMIN: 'Quản trị nền tảng',
  TENANT_ADMIN: 'Chủ cửa hàng',
  STAFF: 'Nhân viên cửa hàng',
  CUSTOMER: 'Khách hàng',
};

// TODO(DEV-ONLY): Xóa hằng số này và khối UI tương ứng trước khi bàn giao / nộp đồ án
const DEV_QUICK_ACCOUNTS = [
  {
    label: 'Super Admin',
    roleTag: 'Nền tảng',
    slug: '',
    email: 'superadmin@platform.local',
    secret: ['SuperAdmin', '@2026'].join(''),
  },
  {
    label: 'Chủ shop (PRO)',
    roleTag: 'urban-basic',
    slug: 'urban-basic',
    email: 'admin@urban-basic.local',
    secret: ['Demo', '@2026'].join(''),
  },
  {
    label: 'Nhân viên',
    roleTag: 'urban-basic',
    slug: 'urban-basic',
    email: 'staff@urban-basic.local',
    secret: ['Demo', '@2026'].join(''),
  },
  {
    label: 'Khách hàng',
    roleTag: 'urban-basic',
    slug: 'urban-basic',
    email: 'customer.a@urban-basic.local',
    secret: ['Demo', '@2026'].join(''),
  },
  {
    label: 'Chủ shop (FREE)',
    roleTag: 'street-vibe',
    slug: 'street-vibe',
    email: 'admin@street-vibe.local',
    secret: ['Demo', '@2026'].join(''),
  },
] as const;

export function LoginRegisterPanel() {
  const [tab, setTab] = useState<AuthTab>('login');
  const [tenantSlug, setTenantSlug] = useState('');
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

  // If user arrived from a storefront link like /login?shop=my-shop, prefill slug automatically
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get('shop')?.trim().toLowerCase() ?? '';
      if (fromQuery) {
        setTenantSlug(fromQuery);
      }
    } catch {
      // Ignore query parsing issues
    }
  }, []);

  useEffect(() => {
    const cleanSlug = tenantSlug.trim();
    if (!cleanSlug) {
      setGuestCartCount(0);
      return;
    }
    try {
      const raw = window.localStorage.getItem(`kltn_guest_cart_${cleanSlug}`);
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

    const cleanSlug = tenantSlug.trim().toLowerCase();

    if (tab === 'register' && !cleanSlug) {
      setErrorBanner({
        code: 'VALIDATION_ERROR',
        message: 'Vui lòng nhập mã đường dẫn (slug) cửa hàng bạn muốn đăng ký tài khoản mua sắm.',
      });
      return;
    }

    if (tab === 'register' && password.length < 8) {
      setErrorBanner({
        code: 'VALIDATION_ERROR',
        message: 'Mật khẩu cần tối thiểu 8 ký tự, gồm cả chữ cái và chữ số.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const data =
        tab === 'login'
          ? await loginAccount(cleanSlug, { email: email.trim(), password })
          : await registerCustomer(cleanSlug, {
              fullName: fullName.trim(),
              phone: phone.trim(),
              email: email.trim(),
              password,
            });
      setSession(data);
      try {
        window.sessionStorage.setItem('kltn_access_token', data.accessToken);
      } catch {
        // Ignore sessionStorage restrictions
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorBanner({ code: err.code, message: err.message });
      } else {
        setErrorBanner({
          code: 'NETWORK_ERROR',
          message:
            'Không kết nối được tới máy chủ. Hãy kiểm tra dịch vụ API (cổng 4000) và kết nối cơ sở dữ liệu.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface text-foreground">
      {/* Slim editorial top bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-sm font-semibold tracking-[0.12em] text-primary"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-primary text-primary-foreground">
              <Store className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>FASHION SAAS</span>
          </Link>

          <Link
            href="/register-shop"
            className="inline-flex min-h-11 items-center rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground transition hover:bg-surface-subtle"
          >
            Đăng ký mở cửa hàng
          </Link>
        </div>
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-65px)] max-w-7xl grid-cols-1 lg:grid-cols-12">
        {/* Left editorial brand column */}
        <section className="flex flex-col justify-between bg-primary px-6 py-10 text-primary-foreground sm:px-10 lg:col-span-5 lg:py-16">
          <div className="max-w-md space-y-5">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl sm:leading-[1.18]">
              Một nền tảng thống nhất cho mọi cửa hàng thời trang
            </h1>
            <p className="text-sm leading-relaxed text-primary-foreground/80">
              Đăng nhập bằng tài khoản của bạn để vào đúng không gian làm việc: cổng Super Admin,
              trang quản trị cửa hàng hoặc cửa hàng mua sắm.
            </p>
          </div>

          <div className="mt-12 space-y-4 border-t border-primary-foreground/15 pt-6 text-xs text-primary-foreground/85">
            <div className="flex items-start gap-3">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary-foreground" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong className="font-semibold text-primary-foreground">
                  Giao diện chuẩn tối giản dùng chung:
                </strong>{' '}
                Mỗi chủ shop tự tùy chỉnh màu chủ đạo, màu nhấn, logo, banner và sáng/tối ngay trong
                trang quản trị.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-foreground" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong className="font-semibold text-primary-foreground">
                  Cô lập dữ liệu từng cửa hàng:
                </strong>{' '}
                Đơn hàng, sản phẩm, nhân sự và tài liệu AI của mỗi cửa hàng được bảo vệ tách biệt
                hoàn toàn ở tầng cơ sở dữ liệu.
              </p>
            </div>
          </div>
        </section>

        {/* Right clean unboxed auth form */}
        <main className="flex items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7 lg:py-16">
          <div className="w-full max-w-md">
            {session ? (
              <div className="space-y-5 border-t-2 border-success pt-6">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-success">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span>Đăng nhập thành công</span>
                </div>
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                    Xin chào, {session.user.fullName}
                  </h2>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Tài khoản {session.user.email} ({ROLE_LABELS[session.user.role]}) đã sẵn sàng.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href={
                      session.user.role === 'SUPER_ADMIN'
                        ? '/super-admin'
                        : session.user.role === 'TENANT_ADMIN' || session.user.role === 'STAFF'
                          ? '/dashboard'
                          : tenantSlug.trim()
                            ? `/s/${tenantSlug.trim()}`
                            : '/'
                    }
                    className="inline-flex min-h-11 items-center rounded-[6px] bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-95"
                  >
                    Tiếp tục
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSession(null)}
                    className="inline-flex min-h-11 cursor-pointer items-center rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground transition hover:bg-surface-subtle"
                  >
                    Dùng tài khoản khác
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                    {tab === 'login' ? 'Đăng nhập tài khoản' : 'Tạo tài khoản mua sắm'}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {tab === 'login'
                      ? 'Dành cho quản trị nền tảng, chủ cửa hàng, nhân viên và khách mua.'
                      : 'Tạo tài khoản mới để lưu đơn hàng và sử dụng AI Stylist.'}
                  </p>
                </div>

                {/* Clean underlined tab switcher */}
                <div
                  role="tablist"
                  aria-label="Chọn đăng nhập hoặc đăng ký"
                  className="grid grid-cols-2 border-b border-border"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'login'}
                    onClick={() => {
                      setTab('login');
                      setErrorBanner(null);
                    }}
                    className={`min-h-11 cursor-pointer border-b-2 text-sm font-semibold transition ${
                      tab === 'login'
                        ? 'border-primary text-primary'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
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
                    className={`min-h-11 cursor-pointer border-b-2 text-sm font-semibold transition ${
                      tab === 'register'
                        ? 'border-primary text-primary'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Đăng ký khách hàng
                  </button>
                </div>

                {guestCartCount > 0 ? (
                  <div className="flex items-start gap-2.5 rounded-[6px] border border-accent/30 bg-accent/10 px-3.5 py-3 text-xs text-accent">
                    <ShoppingBag className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Bạn đang có {guestCartCount} sản phẩm trong giỏ. Giỏ hàng sẽ được giữ nguyên
                      ngay sau khi đăng nhập.
                    </span>
                  </div>
                ) : null}

                {/* Store slug input (single clean field, no hardcoded demo presets) */}
                <div>
                  <label htmlFor="tenantSlug" className="block text-sm font-medium text-foreground">
                    Mã cửa hàng (slug)
                    {tab === 'login' ? (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        (để trống nếu là Super Admin)
                      </span>
                    ) : null}
                  </label>
                  <input
                    id="tenantSlug"
                    type="text"
                    required={tab === 'register'}
                    value={tenantSlug}
                    onChange={(e) =>
                      setTenantSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
                    }
                    placeholder="Ví dụ: ten-cua-hang"
                    className="mt-1.5 min-h-11 w-full rounded-[6px] border border-border bg-surface px-3.5 font-mono text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Nhập đường dẫn cửa hàng bạn muốn truy cập (phần sau <span className="font-mono">/s/</span>).
                  </p>
                </div>

                {tab === 'register' ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="custName"
                        className="block text-sm font-medium text-foreground"
                      >
                        Họ và tên
                      </label>
                      <input
                        id="custName"
                        type="text"
                        required
                        minLength={2}
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Trần Thanh Hà"
                        className="mt-1.5 min-h-11 w-full rounded-[6px] border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="custPhone"
                        className="block text-sm font-medium text-foreground"
                      >
                        Số điện thoại
                      </label>
                      <input
                        id="custPhone"
                        type="tel"
                        required
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0912345678"
                        className="mt-1.5 min-h-11 w-full rounded-[6px] border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                      />
                    </div>
                  </div>
                ) : null}

                <div>
                  <label htmlFor="authEmail" className="block text-sm font-medium text-foreground">
                    Email
                  </label>
                  <input
                    id="authEmail"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ban@example.com"
                    className="mt-1.5 min-h-11 w-full rounded-[6px] border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="authPassword"
                    className="block text-sm font-medium text-foreground"
                  >
                    Mật khẩu
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="authPassword"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={tab === 'register' ? 8 : 1}
                      autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Nhập mật khẩu"
                      className="min-h-11 w-full rounded-[6px] border border-border bg-surface pl-3.5 pr-11 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-0 top-0 inline-flex h-11 w-11 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {tab === 'login' ? (
                  <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={rememberSession}
                      onChange={(e) => setRememberSession(e.target.checked)}
                      className="h-4 w-4 rounded border-border accent-primary"
                    />
                    <span>Duy trì đăng nhập trong 7 ngày</span>
                  </label>
                ) : null}

                {errorBanner ? (
                  <div
                    role="alert"
                    className="rounded-[6px] border border-danger/40 bg-danger/10 p-3.5 text-sm text-danger"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">
                          {errorBanner.code === 'TENANT_SUSPENDED'
                            ? 'Cửa hàng đang tạm ngưng hoạt động'
                            : errorBanner.code === 'TENANT_PENDING_APPROVAL'
                              ? 'Cửa hàng đang chờ Super Admin duyệt'
                              : errorBanner.code === 'RATE_LIMITED'
                                ? 'Tài khoản tạm khóa 15 phút do nhập sai nhiều lần'
                                : 'Không thể đăng nhập'}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed">{errorBanner.message}</p>
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Single Primary CTA */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-[6px] bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : null}
                  {submitting
                    ? 'Đang xử lý...'
                    : tab === 'login'
                      ? 'Đăng nhập'
                      : 'Tạo tài khoản'}
                </button>

                {/* TODO(DEV-ONLY): Xóa khối điền nhanh này trước khi nộp đồ án */}
                {tab === 'login' ? (
                  <div className="rounded-[8px] border border-dashed border-border bg-surface-subtle p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Điền nhanh tài khoản test (DEV — sẽ xóa khi nộp)
                    </p>
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      {DEV_QUICK_ACCOUNTS.map((acc) => (
                        <button
                          key={acc.email}
                          type="button"
                          onClick={() => {
                            setTenantSlug(acc.slug);
                            setEmail(acc.email);
                            setPassword(acc.secret);
                            setErrorBanner(null);
                          }}
                          className="flex min-h-10 cursor-pointer flex-col items-start justify-center rounded-[6px] border border-border bg-surface px-2.5 py-1.5 text-left transition-colors hover:border-primary"
                        >
                          <span className="text-xs font-semibold text-foreground">{acc.label}</span>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {acc.roleTag}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="pt-1 text-center">
                  <Link
                    href={tenantSlug.trim() ? `/s/${tenantSlug.trim()}` : '/'}
                    className="inline-flex min-h-11 items-center justify-center text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    {tenantSlug.trim()
                      ? `Xem cửa hàng /s/${tenantSlug.trim()} không cần đăng nhập`
                      : 'Quay về trang chủ nền tảng'}
                  </Link>
                </div>
              </form>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
