import Link from 'next/link';
import { ArrowRight, Camera, ShieldCheck, Sparkles, Store } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';

export default function PlatformLandingPage() {
  return (
    <div className="min-h-screen bg-surface text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
              FS
            </span>
            <span>Fashion SaaS AI</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="outline" size="sm">
                Đăng nhập
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-12 px-4 py-12">
        {/* Hero — 1 Primary CTA */}
        <section className="max-w-3xl space-y-4">
          <Badge variant="accent">
            <Sparkles className="h-3.5 w-3.5" />
            100% AI Mã Nguồn Mở Tự Host · Multi-Tenant FORCE RLS
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Nền tảng SaaS bán hàng thời trang tích hợp AI phối đồ & thử đồ thời gian thực
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Mỗi cửa hàng sở hữu giao diện Storefront riêng theo Theme JSONB, thử đồ AR 100% cục bộ
            trên trình duyệt, FASHN VTON v1.5 tự triển khai và thanh toán VietQR tự động.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link href="/register-shop">
              <Button variant="primary" size="lg">
                <span>Mở cửa hàng miễn phí</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/s/urban-basic">
              <Button variant="outline" size="lg">
                Xem Demo Storefront
              </Button>
            </Link>
          </div>
        </section>

        {/* Two Seed Storefronts Preview */}
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-foreground">
              Trải nghiệm 02 cửa hàng mẫu (Cô lập Multi-Tenant)
            </h2>
            <p className="text-sm text-muted-foreground">
              Cùng một codebase Storefront, tự động đổi bảng màu & font theo preset JSONB của từng shop.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="primary">Shop A · PRO</Badge>
                  <span className="font-mono text-xs text-muted-foreground">/s/urban-basic</span>
                </div>
                <CardTitle className="mt-2">Urban Basic — Công sở tối giản</CardTitle>
                <CardDescription>
                  Theme sáng (#1B365D / #0F766E / #FFFFFF), font Inter. Áo sơ mi Linen Trắng Ngà &
                  Quần tây ống đứng màu Be.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Link href="/s/urban-basic">
                  <Button variant="outline">
                    <Store className="h-4 w-4 text-accent" />
                    <span>Vào trang chủ Urban Basic</span>
                  </Button>
                </Link>
                <Link href="/s/urban-basic/products/ao-so-mi-linen-trang">
                  <Button variant="ghost">Xem PDP mẫu</Button>
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="danger">Shop B · FREE</Badge>
                  <span className="font-mono text-xs text-muted-foreground">/s/street-vibe</span>
                </div>
                <CardTitle className="mt-2">Street Vibe — Streetwear cá tính</CardTitle>
                <CardDescription>
                  Theme tối (#18181B / #B91C1C / #111827), font Space Grotesk. Hoodie nỉ bông Street
                  Đen & Quần Cargo túi hộp.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Link href="/s/street-vibe">
                  <Button variant="outline">
                    <Store className="h-4 w-4 text-accent" />
                    <span>Vào trang chủ Street Vibe</span>
                  </Button>
                </Link>
                <Link href="/s/street-vibe/products/hoodie-ni-bong-den">
                  <Button variant="ghost">Xem PDP mẫu</Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Core Pillars */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="p-5 space-y-2">
            <Camera className="h-5 w-5 text-accent" />
            <h3 className="text-base font-semibold text-foreground">Hybrid Try-On (AR + VTON)</h3>
            <p className="text-sm text-muted-foreground">
              AR Overlay cục bộ 0 byte video gửi server và FASHN VTON v1.5 tự host kèm nhãn minh bạch AI.
            </p>
          </Card>

          <Card className="p-5 space-y-2">
            <ShieldCheck className="h-5 w-5 text-accent" />
            <h3 className="text-base font-semibold text-foreground">Tuân thủ 03 Consent AI</h3>
            <p className="text-sm text-muted-foreground">
              Không tích sẵn bất kỳ lựa chọn nào; lưu vết điện tử đầy đủ theo Luật 91/2025/QH15 &
              Luật 134/2025/QH15.
            </p>
          </Card>

          <Card className="p-5 space-y-2">
            <Sparkles className="h-5 w-5 text-accent" />
            <h3 className="text-base font-semibold text-foreground">Gói Free & Pro linh hoạt</h3>
            <p className="text-sm text-muted-foreground">
              Khởi tạo cửa hàng 1-click, cô lập cứng bằng PostgreSQL 16 FORCE RLS và quản trị quota
              compute minh bạch.
            </p>
          </Card>
        </section>
      </main>
    </div>
  );
}
