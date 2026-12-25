interface ProductDetailPageProps {
  params: Promise<{ slug: string; productSlug: string }>;
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { slug, productSlug } = await params;
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-2xl font-semibold text-primary">
        SCR-05: Chi tiết sản phẩm ({slug} / {productSlug})
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">Phase 0 skeleton — Owner: Trương Huy Đồng.</p>
    </main>
  );
}
