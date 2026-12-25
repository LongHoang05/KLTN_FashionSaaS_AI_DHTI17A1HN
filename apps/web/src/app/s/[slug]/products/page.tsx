interface ProductsPageProps {
  params: Promise<{ slug: string }>;
}

export default async function ProductsPage({ params }: ProductsPageProps) {
  const { slug } = await params;
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-2xl font-semibold text-primary">SCR-04: Tìm kiếm kép &amp; Danh mục ({slug})</h1>
      <p className="mt-2 text-sm text-muted-foreground">Phase 0 skeleton — Owner: Trương Huy Đồng.</p>
    </main>
  );
}
