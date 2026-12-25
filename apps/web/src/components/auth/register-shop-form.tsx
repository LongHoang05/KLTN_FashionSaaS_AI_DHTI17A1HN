'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck, Store } from 'lucide-react';
import {
  ApiClientError,
  checkTenantSlug,
  registerShop,
  type CheckSlugData,
  type RegisterShopSuccessData,
  type ThemePresetKey,
} from './auth-api';

const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'www',
  'app',
  'auth',
  'login',
  'register',
  'register-shop',
  'dashboard',
  'super-admin',
  'static',
  'cdn',
  'mail',
  'localhost',
]);

const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;

const PRESETS: Array<{
  key: ThemePresetKey;
  label: string;
  subtitle: string;
  primary: string;
  accent: string;
  surface: string;
  foreground: string;
}> = [
  {
    key: 'minimal_navy',
    label: 'Tối giản (Urban Basic)',
    subtitle: 'Công sở thanh lịch · Nền sáng',
    primary: '#1B365D',
    accent: '#0F766E',
    surface: '#FFFFFF',
    foreground: '#0F172A',
  },
  {
    key: 'street_red',
    label: 'Đen – Đỏ (Street Vibe)',
    subtitle: 'Streetwear cá tính · Nền tối',
    primary: '#18181B',
    accent: '#B91C1C',
    surface: '#111827',
    foreground: '#F9FAFB',
  },
  {
    key: 'earth_beige',
    label: 'Be Đất (Linen Studio)',
    subtitle: 'Nhẹ nhàng, tự nhiên · Nền ấm',
    primary: '#78350F',
    accent: '#0F766E',
    surface: '#FAF8F5',
    foreground: '#1C1917',
  },
];

export function RegisterShopForm() {
  const [shopName, setShopName] = useState('');
  const [slug, setSlug] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [themePreset, setThemePreset] = useState<ThemePresetKey>('minimal_navy');

  const [slugCheck, setSlugCheck] = useState<CheckSlugData | null>(null);
  const [checkingSlug, setCheckingSlug] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [created, setCreated] = useState<RegisterShopSuccessData | null>(null);

  const selectedPreset = PRESETS.find((p) => p.key === themePreset) ?? PRESETS[0];
  const activeStep = created ? 3 : shopName && slug ? 2 : 1;

  // Debounced 400ms realtime slug validation (BA-DOC-06 SCR-01 Callout #2)
  useEffect(() => {
    const clean = slug.trim().toLowerCase();
    if (!clean) {
      setSlugCheck(null);
      return;
    }
    if (!SLUG_REGEX.test(clean)) {
      setSlugCheck({
        slug: clean,
        available: false,
        reason: 'INVALID_FORMAT',
        suggestions: [],
      });
      return;
    }
    if (RESERVED_SLUGS.has(clean)) {
      setSlugCheck({
        slug: clean,
        available: false,
        reason: 'RESERVED_KEYWORD',
        suggestions: [`${clean}-shop`, `${clean}-vn`, `${clean}-2026`],
      });
      return;
    }

    const timer = setTimeout(async () => {
      setCheckingSlug(true);
      try {
        const result = await checkTenantSlug(clean);
        setSlugCheck(result);
      } catch {
        // Graceful fallback when backend/DB is offline: client format check already passed
        setSlugCheck({ slug: clean, available: true, suggestions: [] });
      } finally {
        setCheckingSlug(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [slug]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setSuggestions([]);

    const cleanSlug = slug.trim().toLowerCase();
    if (!SLUG_REGEX.test(cleanSlug) || RESERVED_SLUGS.has(cleanSlug)) {
      setErrorMsg('Slug không hợp lệ hoặc thuộc từ khóa hệ thống cấm (admin, api, www...).');
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerShop({
        shopName: shopName.trim(),
        slug: cleanSlug,
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password,
        themePreset,
      });
      setCreated(result);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
        const sug = err.details?.suggestions;
        if (Array.isArray(sug)) {
          setSuggestions(sug.filter((x): x is string => typeof x === 'string'));
        }
      } else {
        setErrorMsg('Không thể kết nối máy chủ API hoặc CSDL PostgreSQL chưa khởi chạy.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface-subtle text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold text-primary">
            <Store className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>Fashion SaaS AI</span>
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 text-sm font-medium text-foreground transition hover:bg-surface-subtle"
          >
            Đã có TK? Đăng nhập
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Stepper 3 bước (Callout #1) */}
        <ol className="mb-8 grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-3">
          {[
            { num: 1, title: '1. Thông tin & Slug' },
            { num: 2, title: '2. Chọn Theme JSONB' },
            { num: 3, title: '3. Hoàn tất FORCE RLS' },
          ].map((st) => {
            const active = activeStep >= st.num;
            return (
              <li
                key={st.num}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-surface-subtle text-muted-foreground'
                }`}
              >
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-xs">
                  {st.num}
                </span>
                <span>{st.title}</span>
              </li>
            );
          })}
        </ol>

        {created ? (
          <section className="mx-auto max-w-2xl rounded-xl border border-border bg-surface p-8">
            <div className="flex items-center gap-3 text-success">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              <h1 className="text-xl font-semibold">Khởi tạo cửa hàng thành công!</h1>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Cửa hàng <strong className="text-foreground">{created.tenant.name}</strong> đã được
              cô lập PostgreSQL FORCE RLS, kích hoạt gói <strong className="text-foreground">FREE</strong>{' '}
              và tạo sẵn tiền tố đơn <code className="font-mono text-primary">{created.tenant.orderPrefix}</code>.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={`/s/${created.tenant.slug}`}
                className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground"
              >
                Mở Storefront (/s/{created.tenant.slug})
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-5 text-sm font-medium text-foreground"
              >
                Vào Merchant Dashboard
              </Link>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Form (7 cols) */}
            <form
              onSubmit={handleSubmit}
              className="space-y-5 rounded-xl border border-border bg-surface p-6 lg:col-span-7"
            >
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Đăng ký mở cửa hàng thời trang AI
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Khởi tạo cửa hàng đa tenant nguyên tử trong 1 bước, tự động cô lập dữ liệu theo RLS.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-danger/30 bg-danger/5 p-3.5 text-sm text-danger"
                >
                  <p className="font-medium">{errorMsg}</p>
                  {suggestions.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-muted-foreground">Gợi ý slug khác:</span>
                      {suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSlug(s)}
                          className="rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs font-medium text-primary hover:bg-surface-subtle"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="shopName" className="block text-sm font-medium text-foreground">
                  Tên cửa hàng *
                </label>
                <input
                  id="shopName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={150}
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="Ví dụ: Urban Basic Studio"
                  className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              {/* Slug realtime check (Callout #2) */}
              <div>
                <label htmlFor="slug" className="block text-sm font-medium text-foreground">
                  Slug đường dẫn cửa hàng *
                </label>
                <div className="mt-1.5 flex items-stretch overflow-hidden rounded-md border border-border focus-within:border-primary">
                  <input
                    id="slug"
                    type="text"
                    required
                    minLength={3}
                    maxLength={63}
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                    placeholder="urban-basic"
                    className="min-h-11 flex-1 bg-surface px-3.5 font-mono text-sm text-foreground focus:outline-none"
                  />
                  <span className="flex items-center border-l border-border bg-surface-subtle px-3 font-mono text-xs text-muted-foreground">
                    .platform.vn
                  </span>
                </div>
                <div className="mt-1.5 min-h-5 text-xs">
                  {checkingSlug ? (
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Đang kiểm tra slug...
                    </span>
                  ) : slugCheck?.available ? (
                    <span className="font-medium text-success">
                      ✓ Slug hợp lệ và sẵn sàng khởi tạo RLS
                    </span>
                  ) : slugCheck && !slugCheck.available ? (
                    <div className="space-y-1 text-danger">
                      <p>
                        {slugCheck.reason === 'RESERVED_KEYWORD'
                          ? 'Từ khóa hệ thống bị cấm (admin, api, www...).'
                          : slugCheck.reason === 'ALREADY_EXISTS'
                            ? 'Slug đã tồn tại trên hệ thống.'
                            : 'Chỉ dùng chữ thường, số và dấu gạch ngang (3–63 ký tự).'}
                      </p>
                      {slugCheck.suggestions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {slugCheck.suggestions.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => setSlug(sug)}
                              className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-xs text-primary"
                            >
                              Dùng: {sug}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">
                      Regex: <code>^[a-z0-9-]+$</code> · Cấm từ khóa <code>admin</code>, <code>api</code>,{' '}
                      <code>www</code>.
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="fullName" className="block text-sm font-medium text-foreground">
                    Họ tên chủ shop *
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-foreground">
                    Số điện thoại liên hệ *
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0912345678"
                    className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-foreground">
                    Email quản trị *
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@myshop.vn"
                    className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-foreground">
                    Mật khẩu (&gt;= 8 ký tự, chữ + số) *
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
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
              </div>

              {/* Single Primary CTA (Callout #4) */}
              <button
                type="submit"
                disabled={submitting || (slugCheck !== null && !slugCheck.available)}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {submitting
                  ? 'Đang khởi tạo Tenant & PostgreSQL RLS...'
                  : 'Tạo cửa hàng & Khởi tạo RLS tự động'}
              </button>
            </form>

            {/* Right Theme Preset Picker & Live Preview (Callout #3) */}
            <aside className="space-y-5 rounded-xl border border-border bg-surface p-6 lg:col-span-5">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  Xem trước nhanh Theme JSONB
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Lưu trực tiếp vào cột <code className="font-mono">tenants.theme_config</code> và có
                  thể đổi lại bất kỳ lúc nào tại SCR-14.
                </p>
              </div>

              {/* Mini Storefront Live Preview */}
              <div
                className="overflow-hidden rounded-lg border border-border"
                style={{
                  backgroundColor: selectedPreset.surface,
                  color: selectedPreset.foreground,
                }}
              >
                <div
                  className="flex items-center justify-between px-4 py-3 text-xs font-semibold text-white"
                  style={{ backgroundColor: selectedPreset.primary }}
                >
                  <span>{shopName.trim() || 'TÊN CỬA HÀNG CỦA BẠN'}</span>
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px]"
                    style={{ backgroundColor: selectedPreset.accent }}
                  >
                    AR + AI
                  </span>
                </div>
                <div className="space-y-3 p-4">
                  <p className="text-sm font-semibold">
                    {selectedPreset.label}
                  </p>
                  <p className="text-xs opacity-75">
                    Storefront tại <span className="font-mono">/s/{slug || 'your-slug'}</span> ·
                    Gói mặc định: FREE (20 lượt VTON/tháng, AR cục bộ không giới hạn).
                  </p>
                  <div className="flex gap-2">
                    <span
                      className="inline-block rounded-md px-3 py-1.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: selectedPreset.primary }}
                    >
                      CTA Chính
                    </span>
                    <span
                      className="inline-block rounded-md px-3 py-1.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: selectedPreset.accent }}
                    >
                      AI Stylist
                    </span>
                  </div>
                </div>
              </div>

              {/* 3 Preset Options */}
              <div className="space-y-2.5" role="radiogroup" aria-label="Chọn bảng màu cửa hàng">
                {PRESETS.map((preset) => {
                  const isSelected = preset.key === themePreset;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setThemePreset(preset.key)}
                      className={`flex min-h-14 w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition ${
                        isSelected
                          ? 'border-accent bg-surface-subtle ring-1 ring-accent'
                          : 'border-border bg-surface hover:bg-surface-subtle'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">{preset.label}</p>
                        <p className="text-xs text-muted-foreground">{preset.subtitle}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {[preset.primary, preset.accent, preset.surface].map((hex) => (
                          <span
                            key={hex}
                            className="h-5 w-5 rounded-full border border-border"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-subtle p-3 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>
                  Bảo đảm giao dịch nguyên tử: nếu lỗi seed dữ liệu mặc định, hệ thống tự động
                  rollback 100% không để lại dữ liệu rác.
                </span>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
