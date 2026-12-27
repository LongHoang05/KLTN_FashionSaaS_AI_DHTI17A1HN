'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Sparkles,
  Store,
} from 'lucide-react';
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
const PHONE_REGEX = /^[0-9+\-\s]{9,20}$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

interface ThemePresetOption {
  key: ThemePresetKey;
  label: string;
  tagline: string;
  primary: string;
  accent: string;
  surface: string;
  surfaceSubtle: string;
  foreground: string;
  muted: string;
  border: string;
  headingClass: string;
  sampleItems: Array<{ name: string; price: string; tag: string }>;
}

const PRESETS: ThemePresetOption[] = [
  {
    key: 'minimal_navy',
    label: 'Urban Basic',
    tagline: 'Thanh lịch công sở, nền sáng tối giản',
    primary: '#1B365D',
    accent: '#0F766E',
    surface: '#FFFFFF',
    surfaceSubtle: '#F8FAFC',
    foreground: '#0F172A',
    muted: '#475569',
    border: '#E2E8F0',
    headingClass: 'font-sans',
    sampleItems: [
      { name: 'Áo sơ mi Linen cổ đứng', price: '420.000 ₫', tag: 'Thử AR' },
      { name: 'Quần âu xếp ly ống suông', price: '540.000 ₫', tag: 'Mới' },
    ],
  },
  {
    key: 'street_red',
    label: 'Street Vibe',
    tagline: 'Đường phố cá tính, nền tối tương phản mạnh',
    primary: '#18181B',
    accent: '#B91C1C',
    surface: '#111827',
    surfaceSubtle: '#1F2937',
    foreground: '#F9FAFB',
    muted: '#D1D5DB',
    border: '#374151',
    headingClass: 'font-display',
    sampleItems: [
      { name: 'Hoodie Boxy Heavyweight 420gsm', price: '680.000 ₫', tag: 'Thử AR' },
      { name: 'Quần Cargo túi hộp Wash đen', price: '590.000 ₫', tag: 'Drop mới' },
    ],
  },
  {
    key: 'earth_beige',
    label: 'Linen Studio',
    tagline: 'Chất liệu mộc mạc, tông ấm tự nhiên',
    primary: '#78350F',
    accent: '#0F766E',
    surface: '#FAF8F5',
    surfaceSubtle: '#F2ECE4',
    foreground: '#1C1917',
    muted: '#57534E',
    border: '#E7DDD2',
    headingClass: 'font-sans',
    sampleItems: [
      { name: 'Áo khoác đũi dáng rộng', price: '490.000 ₫', tag: 'Thử AR' },
      { name: 'Chân váy midi cotton màu cát', price: '380.000 ₫', tag: 'Mới' },
    ],
  },
];

const STEPS = [
  { num: 1, label: 'Thông tin cửa hàng' },
  { num: 2, label: 'Chọn phong cách' },
  { num: 3, label: 'Chờ duyệt kích hoạt' },
] as const;

function slugifyShopName(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);
}

type SlugStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'available'; slug: string }
  | { state: 'offline_format_ok'; slug: string }
  | { state: 'invalid'; data: CheckSlugData };

export function RegisterShopForm() {
  const [shopName, setShopName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [themePreset, setThemePreset] = useState<ThemePresetKey>('minimal_navy');

  const [slugStatus, setSlugStatus] = useState<SlugStatus>({ state: 'idle' });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [created, setCreated] = useState<RegisterShopSuccessData | null>(null);

  const errorRef = useRef<HTMLDivElement>(null);

  const selectedPreset = PRESETS.find((p) => p.key === themePreset) ?? PRESETS[0];
  const passwordValid = PASSWORD_REGEX.test(password);
  const activeStep = created ? 3 : shopName.trim().length >= 2 && slug.trim().length >= 3 ? 2 : 1;

  // Realtime debounced slug availability check (400ms)
  useEffect(() => {
    const clean = slug.trim().toLowerCase();
    if (!clean) {
      setSlugStatus({ state: 'idle' });
      return;
    }
    if (!SLUG_REGEX.test(clean)) {
      setSlugStatus({
        state: 'invalid',
        data: { slug: clean, available: false, reason: 'INVALID_FORMAT', suggestions: [] },
      });
      return;
    }
    if (RESERVED_SLUGS.has(clean)) {
      setSlugStatus({
        state: 'invalid',
        data: {
          slug: clean,
          available: false,
          reason: 'RESERVED_KEYWORD',
          suggestions: [`${clean}-shop`, `${clean}-vn`, `${clean}-studio`],
        },
      });
      return;
    }

    let cancelled = false;
    setSlugStatus({ state: 'checking' });

    const timer = setTimeout(async () => {
      try {
        const result = await checkTenantSlug(clean);
        if (cancelled) return;
        if (result.available) {
          setSlugStatus({ state: 'available', slug: result.slug });
        } else {
          setSlugStatus({ state: 'invalid', data: result });
        }
      } catch {
        if (cancelled) return;
        setSlugStatus({ state: 'offline_format_ok', slug: clean });
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug]);

  function handleShopNameChange(nextName: string) {
    setShopName(nextName);
    if (!slugTouched) {
      setSlug(slugifyShopName(nextName));
    }
  }

  function applySuggestion(nextSlug: string) {
    setSlugTouched(true);
    setSlug(nextSlug);
    setErrorMsg(null);
    setSuggestions([]);
  }

  function showError(message: string, nextSuggestions: string[] = []) {
    setErrorMsg(message);
    setSuggestions(nextSuggestions);
    requestAnimationFrame(() => {
      errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setSuggestions([]);

    const cleanShopName = shopName.trim();
    const cleanSlug = slug.trim().toLowerCase();
    const cleanFullName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim();

    if (cleanShopName.length < 2) {
      showError('Vui lòng nhập tên cửa hàng từ 2 ký tự trở lên.');
      return;
    }
    if (!SLUG_REGEX.test(cleanSlug) || RESERVED_SLUGS.has(cleanSlug)) {
      showError(
        'Đường dẫn cửa hàng cần từ 3 đến 63 ký tự (chữ thường không dấu, số, dấu gạch ngang) và không trùng từ khóa hệ thống.',
      );
      return;
    }
    if (cleanFullName.length < 2) {
      showError('Vui lòng nhập họ tên chủ cửa hàng.');
      return;
    }
    if (!PHONE_REGEX.test(cleanPhone)) {
      showError('Số điện thoại cần từ 9 đến 20 chữ số (ví dụ: 0912345678).');
      return;
    }
    if (!PASSWORD_REGEX.test(password)) {
      showError('Mật khẩu cần ít nhất 8 ký tự, bao gồm cả chữ cái và chữ số (ví dụ: Shop2026).');
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerShop({
        shopName: cleanShopName,
        slug: cleanSlug,
        fullName: cleanFullName,
        phone: cleanPhone,
        email: cleanEmail,
        password,
        themePreset,
      });
      setCreated(result);
    } catch (err) {
      if (err instanceof ApiClientError) {
        const sug = err.details?.suggestions;
        const parsedSuggestions = Array.isArray(sug)
          ? sug.filter((x): x is string => typeof x === 'string')
          : [];
        showError(err.message, parsedSuggestions);
      } else {
        showError(
          'Không kết nối được tới máy chủ. Hãy kiểm tra dịch vụ API (cổng 4000) và cơ sở dữ liệu PostgreSQL đã bật chưa.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface text-foreground">
      {/* Slim editorial top bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex h-15 max-w-7xl items-center justify-between px-4 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-base font-semibold tracking-tight text-primary"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Store className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Fashion SaaS</span>
          </Link>

          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-muted-foreground sm:inline">
              Đã có cửa hàng?
            </span>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 text-sm font-medium text-foreground transition hover:bg-surface-subtle"
            >
              Đăng nhập
            </Link>
          </div>
        </div>
      </header>

      {created ? (
        <main className="mx-auto max-w-2xl px-4 py-16 sm:px-8">
          <div className="border-t-2 border-warning pt-8">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-warning">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span>Yêu cầu mở cửa hàng đã được gửi — Đang chờ Super Admin duyệt</span>
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
              Đã tiếp nhận hồ sơ {created.tenant.name}
            </h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">
              Đường dẫn{' '}
              <span className="font-mono text-sm font-medium text-foreground">
                /s/{created.tenant.slug}
              </span>{' '}
              và tài khoản chủ cửa hàng{' '}
              <span className="font-mono text-sm font-medium text-foreground">
                {created.owner.email}
              </span>{' '}
              đã được giữ chỗ ở trạng thái <strong className="text-foreground">Chờ xét duyệt</strong>.
              Sau khi quản trị nền tảng duyệt &amp; kích hoạt, bạn có thể đăng nhập để mở bán ngay.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-95"
              >
                Tới trang đăng nhập
              </Link>
              <Link
                href="/"
                className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-6 text-sm font-medium text-foreground transition hover:bg-surface-subtle"
              >
                Quay về trang chủ
              </Link>
            </div>
          </div>
        </main>
      ) : (
        <div className="mx-auto grid min-h-[calc(100vh-61px)] max-w-7xl grid-cols-1 lg:grid-cols-12">
          {/* Left column: Architectural form canvas */}
          <main className="px-4 py-8 sm:px-8 lg:col-span-7 lg:py-12 lg:pr-12">
            {/* Minimal sequence rail */}
            <ol
              aria-label="Tiến trình mở cửa hàng"
              className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border pb-5 text-sm"
            >
              {STEPS.map((step) => {
                const isDone = activeStep > step.num;
                const isCurrent = activeStep === step.num;
                return (
                  <li
                    key={step.num}
                    className={`flex items-center gap-2 ${
                      isCurrent
                        ? 'font-semibold text-primary'
                        : isDone
                          ? 'font-medium text-foreground'
                          : 'text-muted-foreground'
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isDone
                          ? 'bg-accent text-accent-foreground'
                          : isCurrent
                            ? 'bg-primary text-primary-foreground'
                            : 'border border-border bg-surface-subtle text-muted-foreground'
                      }`}
                    >
                      {isDone ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : step.num}
                    </span>
                    <span>{step.label}</span>
                  </li>
                );
              })}
            </ol>

            <div className="max-w-xl">
              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-[34px] sm:leading-[1.2]">
                Mở cửa hàng thời trang của riêng bạn
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                Hoàn tất thông tin bên dưới để có ngay gian hàng riêng, sẵn sàng đăng sản phẩm và
                bật tính năng thử đồ AI cho khách mua.
              </p>

              <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-8">
                {/* Group 1: Store Identity */}
                <section className="space-y-4">
                  <h2 className="text-sm font-semibold text-foreground">
                    1. Thương hiệu và đường dẫn
                  </h2>

                  <div>
                    <label
                      htmlFor="shopName"
                      className="block text-sm font-medium text-foreground"
                    >
                      Tên cửa hàng
                    </label>
                    <input
                      id="shopName"
                      name="shopName"
                      type="text"
                      required
                      minLength={2}
                      maxLength={150}
                      autoComplete="organization"
                      value={shopName}
                      onChange={(e) => handleShopNameChange(e.target.value)}
                      placeholder="Ví dụ: Urban Basic Studio"
                      className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="slug" className="block text-sm font-medium text-foreground">
                      Đường dẫn cửa hàng
                    </label>
                    <div className="mt-1.5 flex items-stretch overflow-hidden rounded-md border border-border bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
                      <input
                        id="slug"
                        name="slug"
                        type="text"
                        required
                        minLength={3}
                        maxLength={63}
                        value={slug}
                        onChange={(e) => {
                          setSlugTouched(true);
                          setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                        }}
                        placeholder="urban-basic"
                        className="min-h-11 flex-1 bg-transparent px-3.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                      />
                      <span className="flex items-center border-l border-border bg-surface-subtle px-3 font-mono text-xs text-muted-foreground">
                        .platform.vn
                      </span>
                    </div>

                    <div className="mt-2 min-h-5 text-xs">
                      {slugStatus.state === 'checking' ? (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          Đang kiểm tra đường dẫn...
                        </span>
                      ) : slugStatus.state === 'available' ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-success">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Đường dẫn khả dụng
                        </span>
                      ) : slugStatus.state === 'offline_format_ok' ? (
                        <span className="text-muted-foreground">
                          Định dạng đường dẫn hợp lệ. Hệ thống sẽ kiểm tra trùng tên khi bạn bấm tạo
                          cửa hàng.
                        </span>
                      ) : slugStatus.state === 'invalid' ? (
                        <div className="space-y-2 text-danger">
                          <p>
                            {slugStatus.data.reason === 'RESERVED_KEYWORD'
                              ? 'Tên đường dẫn này thuộc danh sách dành riêng của hệ thống. Hãy chọn tên khác.'
                              : slugStatus.data.reason === 'ALREADY_EXISTS'
                                ? 'Đường dẫn này đã có cửa hàng sử dụng.'
                                : 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang (từ 3 đến 63 ký tự).'}
                          </p>
                          {slugStatus.data.suggestions.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {slugStatus.data.suggestions.map((sug) => (
                                <button
                                  key={sug}
                                  type="button"
                                  onClick={() => applySuggestion(sug)}
                                  className="min-h-8 rounded-full border border-border bg-surface-subtle px-3 font-mono text-xs font-medium text-primary transition hover:border-primary"
                                >
                                  {sug}
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">
                          Khách hàng sẽ truy cập gian hàng qua địa chỉ này. Tự động tạo theo tên cửa
                          hàng.
                        </span>
                      )}
                    </div>
                  </div>
                </section>

                {/* Group 2: Owner Account */}
                <section className="space-y-4 border-t border-border pt-6">
                  <h2 className="text-sm font-semibold text-foreground">
                    2. Tài khoản chủ cửa hàng
                  </h2>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="fullName"
                        className="block text-sm font-medium text-foreground"
                      >
                        Họ và tên
                      </label>
                      <input
                        id="fullName"
                        name="fullName"
                        type="text"
                        required
                        minLength={2}
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nguyễn Minh Anh"
                        className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="phone" className="block text-sm font-medium text-foreground">
                        Số điện thoại
                      </label>
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        required
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0912345678"
                        className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="email" className="block text-sm font-medium text-foreground">
                        Email đăng nhập
                      </label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="chushop@thuonghieu.vn"
                        className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="password"
                        className="block text-sm font-medium text-foreground"
                      >
                        Mật khẩu
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          id="password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Tối thiểu 8 ký tự"
                          className="min-h-11 w-full rounded-md border border-border bg-surface pl-3.5 pr-11 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                          className="absolute right-0 top-0 inline-flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <p
                        className={`mt-1.5 text-xs ${
                          password.length === 0
                            ? 'text-muted-foreground'
                            : passwordValid
                              ? 'text-success'
                              : 'text-warning'
                        }`}
                      >
                        {password.length === 0
                          ? 'Gồm ít nhất 8 ký tự, có cả chữ cái và chữ số.'
                          : passwordValid
                            ? 'Mật khẩu đạt yêu cầu bảo mật.'
                            : 'Cần tối thiểu 8 ký tự, gồm cả chữ cái và chữ số.'}
                      </p>
                    </div>
                  </div>
                </section>

                {/* Mobile Theme Selector (visible on < lg) */}
                <section className="space-y-3 border-t border-border pt-6 lg:hidden">
                  <h2 className="text-sm font-semibold text-foreground">
                    3. Phong cách gian hàng
                  </h2>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3" role="radiogroup">
                    {PRESETS.map((preset) => {
                      const active = preset.key === themePreset;
                      return (
                        <button
                          key={preset.key}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setThemePreset(preset.key)}
                          className={`flex min-h-11 items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition ${
                            active
                              ? 'border-primary bg-surface-subtle ring-1 ring-primary'
                              : 'border-border bg-surface'
                          }`}
                        >
                          <span className="text-sm font-medium text-foreground">
                            {preset.label}
                          </span>
                          <span className="flex items-center gap-1">
                            <span
                              className="h-4 w-4 rounded-full border border-border"
                              style={{ backgroundColor: preset.primary }}
                            />
                            <span
                              className="h-4 w-4 rounded-full border border-border"
                              style={{ backgroundColor: preset.accent }}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Prominent inline error banner placed right above the submit CTA */}
                {errorMsg ? (
                  <div
                    ref={errorRef}
                    role="alert"
                    className="rounded-lg border border-danger/40 bg-danger/10 p-4 text-sm text-danger"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div className="space-y-2">
                        <p className="font-medium leading-snug">{errorMsg}</p>
                        {suggestions.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-xs text-foreground">Thử đường dẫn khác:</span>
                            {suggestions.map((s) => (
                              <button
                                key={s}
                                type="button"
                                onClick={() => applySuggestion(s)}
                                className="min-h-8 rounded-full border border-border bg-surface px-3 font-mono text-xs font-medium text-primary hover:border-primary"
                              >
                                {s}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Single Primary CTA */}
                <div className="space-y-3 pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : null}
                    {submitting ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu mở cửa hàng'}
                  </button>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Hồ sơ sẽ được quản trị nền tảng xét duyệt và kích hoạt gói phù hợp trước khi mở
                    bán công khai.
                  </p>
                </div>
              </form>
            </div>
          </main>

          {/* Right column: Focal Live Storefront Lookbook Preview */}
          <aside className="border-t border-border bg-surface-subtle px-4 py-8 sm:px-8 lg:col-span-5 lg:border-l lg:border-t-0 lg:py-12">
            <div className="lg:sticky lg:top-24">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">
                  Xem trước giao diện gian hàng
                </h2>
                <span className="text-xs text-muted-foreground">
                  Có thể đổi lại bất kỳ lúc nào
                </span>
              </div>

              {/* Realistic browser storefront preview */}
              <div
                className="mt-4 overflow-hidden rounded-xl border border-border transition-colors duration-200"
                style={{
                  backgroundColor: selectedPreset.surface,
                  color: selectedPreset.foreground,
                }}
              >
                {/* Fake browser address chrome */}
                <div
                  className="flex items-center justify-between border-b px-4 py-2.5 text-xs"
                  style={{
                    backgroundColor: selectedPreset.surfaceSubtle,
                    borderColor: selectedPreset.border,
                    color: selectedPreset.muted,
                  }}
                >
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-current opacity-25" />
                    <span className="h-2.5 w-2.5 rounded-full bg-current opacity-25" />
                    <span className="h-2.5 w-2.5 rounded-full bg-current opacity-25" />
                  </div>
                  <span className="truncate font-mono text-[11px]">
                    {slug || 'ten-cua-hang'}.platform.vn
                  </span>
                </div>

                {/* Preview Store Header */}
                <div
                  className="flex items-center justify-between px-5 py-3.5 text-white"
                  style={{ backgroundColor: selectedPreset.primary }}
                >
                  <span
                    className={`truncate text-sm font-semibold tracking-tight ${selectedPreset.headingClass}`}
                  >
                    {shopName.trim() || selectedPreset.label}
                  </span>
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-white"
                    style={{ backgroundColor: selectedPreset.accent }}
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Tư vấn phối đồ
                  </span>
                </div>

                {/* Preview Lookbook Hero + 2 Product Silhouettes */}
                <div className="space-y-4 p-5">
                  <div>
                    <p
                      className={`text-lg font-semibold tracking-tight ${selectedPreset.headingClass}`}
                    >
                      Bộ sưu tập mới nhất
                    </p>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: selectedPreset.muted }}>
                      {selectedPreset.tagline}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {selectedPreset.sampleItems.map((item) => (
                      <div
                        key={item.name}
                        className="overflow-hidden rounded-lg border"
                        style={{
                          borderColor: selectedPreset.border,
                          backgroundColor: selectedPreset.surfaceSubtle,
                        }}
                      >
                        <div className="relative flex aspect-[4/3] items-end p-2.5">
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                            style={{ backgroundColor: selectedPreset.accent }}
                          >
                            {item.tag}
                          </span>
                        </div>
                        <div
                          className="border-t p-2.5"
                          style={{
                            borderColor: selectedPreset.border,
                            backgroundColor: selectedPreset.surface,
                          }}
                        >
                          <p className="truncate text-xs font-medium">{item.name}</p>
                          <p
                            className="mt-0.5 text-xs font-semibold tabular-nums"
                            style={{ color: selectedPreset.primary }}
                          >
                            {item.price}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Desktop Theme Preset Picker */}
              <div className="mt-6 hidden space-y-2.5 lg:block" role="radiogroup" aria-label="Chọn phong cách gian hàng">
                {PRESETS.map((preset) => {
                  const active = preset.key === themePreset;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setThemePreset(preset.key)}
                      className={`flex min-h-14 w-full cursor-pointer items-center justify-between rounded-lg border px-4 py-3 text-left transition ${
                        active
                          ? 'border-primary bg-surface ring-1 ring-primary'
                          : 'border-border bg-surface/60 hover:bg-surface'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">{preset.label}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{preset.tagline}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 pl-3">
                        <span
                          className="h-5 w-5 rounded-full border border-border"
                          style={{ backgroundColor: preset.primary }}
                        />
                        <span
                          className="h-5 w-5 rounded-full border border-border"
                          style={{ backgroundColor: preset.accent }}
                        />
                        <span
                          className="h-5 w-5 rounded-full border border-border"
                          style={{ backgroundColor: preset.surface }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
