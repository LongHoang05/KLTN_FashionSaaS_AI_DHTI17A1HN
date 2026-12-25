interface CheckoutPageProps {
  params: Promise<{ slug: string }>;
}

export default async function CheckoutPage({ params }: CheckoutPageProps) {
  const { slug } = await params;
  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-2xl font-semibold text-primary">SCR-06: Giỏ hàng &amp; VietQR ({slug})</h1>
      <p className="mt-2 text-sm text-muted-foreground">Phase 0 skeleton — Owner: Trương Huy Đồng.</p>
    </main>
  );
}
