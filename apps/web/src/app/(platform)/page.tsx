import Link from 'next/link';
import { Camera, LayoutDashboard, ShieldCheck, Sparkles, Store } from 'lucide-react';

const PORTALS = [
  {
    title: 'Cửa hàng mua sắm (Storefront)',
    description:
      'Trải nghiệm 01 giao diện tối giản trung tính dùng chung cho 5 ngành hàng thời trang, hỗ trợ tìm kiếm bằng ảnh, AI Stylist và thử đồ AR/AI cho quần áo.',
    href: '/s/urban-basic',
    cta: 'Xem Storefront mẫu',
    icon: Store,
  },
  {
    title: 'Quản trị cửa hàng (Merchant)',
    description:
      'Chủ shop tự tùy chỉnh màu chủ đạo, màu nhấn, logo, banner, chế độ sáng/tối, quản lý sản phẩm đa ngành hàng, đơn VietQR và phân tích K-Means.',
    href: '/dashboard',
    cta: 'Mở trang quản lý shop',
    icon: LayoutDashboard,
  },
  {
    title: 'Quản trị hệ thống (Super Admin)',
    description:
      'Giám sát toàn bộ cửa hàng trên nền tảng, gói Free/Pro, hạn mức GPU FASHN VTON v1.5, hàng đợi Redis và nhật ký sử dụng AI.',
    href: '/super-admin',
    cta: 'Mở trang Super Admin',
    icon: ShieldCheck,
  },
] as const;

const CATEGORIES = [
  { name: 'Áo', tryon: true },
  { name: 'Quần & Váy', tryon: true },
  { name: 'Giày dép', tryon: false },
  { name: 'Túi xách', tryon: false },
  { name: 'Trang sức & Đồng hồ', tryon: false },
] as const;

export default function PlatformLandingPage() {
  return (
    <div className="min-h-screen bg-surface text-foreground">
      {/* Slim editorial top bar */}
      <header className="sticky top-0 z-20 h-16 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2.5 text-sm font-semibold tracking-[0.14em] text-primary"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-primary text-xs font-semibold tracking-normal text-primary-foreground">
              FS
            </span>
            <span>FASHION SAAS</span>
          </Link>

          <nav aria-label="Điều hướng nền tảng" className="flex items-center gap-3">
            <Link
              href="/s/urban-basic"
              className="hidden min-h-11 items-center px-3 text-sm text-muted-foreground transition-colors hover:text-primary sm:inline-flex"
            >
              Xem Storefront
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-[6px] border border-border bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle"
            >
              Đăng nhập
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        {/* Hero — Single Primary CTA */}
        <section className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
            AI mã nguồn mở tự vận hành cho thời trang đa ngành hàng
          </span>

          <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-[-0.02em] text-foreground sm:text-5xl">
            Khởi tạo cửa hàng thời trang riêng, tùy biến giao diện trong vài phút.
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground">
            Mọi cửa hàng khởi đầu từ một giao diện tối giản tinh gọn và có thể tự đổi màu sắc, logo,
            banner, sáng/tối ngay trong trang quản trị — tích hợp sẵn AI phối đồ, thử đồ AR/AI cho
            quần áo và thanh toán VietQR tự động.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-6">
            <Link
              href="/register-shop"
              className="inline-flex min-h-12 items-center justify-center rounded-[6px] bg-primary px-7 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-92"
            >
              Mở cửa hàng miễn phí
            </Link>
            <Link
              href="/s/urban-basic"
              className="inline-flex min-h-11 items-center text-sm font-medium text-foreground underline decoration-foreground/40 underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
            >
              Trải nghiệm cửa hàng mẫu
            </Link>
          </div>
        </section>

        {/* 5 Fashion Categories + supports_tryon clarity */}
        <section
          aria-labelledby="categories-heading"
          className="mt-16 border-t border-border pt-12"
        >
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
            <h2 id="categories-heading" className="text-xl font-semibold text-foreground">
              Hỗ trợ trọn vẹn 05 nhóm ngành hàng thời trang
            </h2>
            <p className="text-xs text-muted-foreground">
              Thử đồ AR &amp; AI áp dụng cho quần áo; toàn bộ 05 nhóm đều hỗ trợ tìm kiếm ảnh và AI
              Stylist phối đồ.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {CATEGORIES.map((cat) => (
              <div
                key={cat.name}
                className="flex flex-col justify-between rounded-[6px] border border-border bg-surface-subtle p-4"
              >
                <span className="text-sm font-medium text-foreground">{cat.name}</span>
                <span className="mt-2 inline-flex w-fit items-center gap-1 text-xs text-muted-foreground">
                  {cat.tryon ? (
                    <span className="rounded-[4px] bg-accent px-1.5 py-0.5 text-[11px] font-medium text-accent-foreground">
                      Hỗ trợ thử đồ AR / AI
                    </span>
                  ) : (
                    <span>Tìm kiếm ảnh &amp; Phối đồ AI</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 3 Portals Overview */}
        <section aria-labelledby="portals-heading" className="mt-16 border-t border-border pt-12">
          <h2 id="portals-heading" className="text-xl font-semibold text-foreground">
            03 cổng vận hành tách biệt trên cùng một nền tảng
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {PORTALS.map((portal) => {
              const Icon = portal.icon;
              return (
                <div
                  key={portal.title}
                  className="flex flex-col justify-between rounded-[8px] border border-border bg-surface p-6"
                >
                  <div>
                    <Icon className="h-5 w-5 text-accent" strokeWidth={1.7} aria-hidden="true" />
                    <h3 className="mt-4 text-base font-semibold text-foreground">{portal.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {portal.description}
                    </p>
                  </div>
                  <div className="mt-6">
                    <Link
                      href={portal.href}
                      className="inline-flex min-h-11 items-center rounded-[6px] border border-border bg-surface-subtle px-4 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
                    >
                      {portal.cta}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Highlights Strip */}
        <section className="mt-16 grid grid-cols-1 gap-6 border-t border-border pt-12 md:grid-cols-3">
          <div className="space-y-1.5">
            <Camera className="h-5 w-5 text-accent" strokeWidth={1.7} aria-hidden="true" />
            <h3 className="text-sm font-semibold text-foreground">Thử đồ AR cục bộ &amp; VTON AI</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              AR chạy 100% trên trình duyệt không gửi video lên máy chủ; ảnh thử đồ AI có nhãn minh
              bạch và tự động xóa sau 24 giờ.
            </p>
          </div>
          <div className="space-y-1.5">
            <ShieldCheck className="h-5 w-5 text-accent" strokeWidth={1.7} aria-hidden="true" />
            <h3 className="text-sm font-semibold text-foreground">Minh bạch 03 đồng thuận người dùng</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Mọi quyền ghi nhận phiên, bật camera và gửi ảnh thử đồ đều để trống mặc định để khách
              chủ động quyết định.
            </p>
          </div>
          <div className="space-y-1.5">
            <Sparkles className="h-5 w-5 text-accent" strokeWidth={1.7} aria-hidden="true" />
            <h3 className="text-sm font-semibold text-foreground">Cô lập dữ liệu từng cửa hàng</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Mỗi cửa hàng có đường dẫn, danh mục, đơn hàng, tài liệu chính sách và báo cáo riêng
              biệt hoàn toàn.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
