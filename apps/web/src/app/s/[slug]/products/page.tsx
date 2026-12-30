import Link from 'next/link';
import { ProductsSearchClient } from '@/components/storefront';
import { Button, EmptyState } from '@/components/ui';
import { fetchStoreConfig, fetchStorefrontCatalog } from '@/lib/storefront-client';

interface ProductsPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; category?: string; arReady?: string }>;
}

export default async function ProductsPage({ params, searchParams }: ProductsPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const [{ config }, catalog] = await Promise.all([
    fetchStoreConfig(slug),
    fetchStorefrontCatalog(slug),
  ]);

  if (!config) {
    return (
      <EmptyState
        title={`Không tìm thấy cửa hàng "${slug}"`}
        description="Đường dẫn cửa hàng không tồn tại hoặc chưa được kích hoạt."
        action={
          <Link href="/s/urban-basic">
            <Button variant="primary">Mở cửa hàng mẫu</Button>
          </Link>
        }
      />
    );
  }

  return (
    <ProductsSearchClient
      store={config}
      categories={catalog.categories}
      products={catalog.products}
      initialQuery={query.q ?? ''}
      initialCategory={query.category ?? ''}
      initialArReady={query.arReady === 'true'}
      dataSource={catalog.source}
    />
  );
}
