import Link from 'next/link';
import { StorefrontHomeClient } from '@/components/storefront';
import { Button, EmptyState } from '@/components/ui';
import { fetchStoreConfig, fetchStorefrontCatalog } from '@/lib/storefront-client';

interface StoreHomePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ state?: string }>;
}

export default async function StoreHomePage({ params, searchParams }: StoreHomePageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const [{ config }, catalog] = await Promise.all([
    fetchStoreConfig(slug),
    fetchStorefrontCatalog(slug),
  ]);

  if (!config) {
    return (
      <EmptyState
        title={`Không tìm thấy cửa hàng "${slug}"`}
        description="Đường dẫn cửa hàng không tồn tại hoặc chưa được kích hoạt. Bạn có thể trải nghiệm 02 cửa hàng mẫu Urban Basic hoặc Street Vibe."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/s/urban-basic">
              <Button variant="primary">Mở Urban Basic</Button>
            </Link>
            <Link href="/s/street-vibe">
              <Button variant="outline">Mở Street Vibe</Button>
            </Link>
          </div>
        }
      />
    );
  }

  return (
    <StorefrontHomeClient
      store={config}
      categories={catalog.categories}
      products={catalog.products}
      dataSource={catalog.source}
      previewState={query.state}
    />
  );
}
