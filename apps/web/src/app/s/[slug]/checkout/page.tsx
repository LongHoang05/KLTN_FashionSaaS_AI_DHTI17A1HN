import Link from 'next/link';
import { CheckoutClient } from '@/components/storefront';
import { Button, EmptyState } from '@/components/ui';
import { fetchStoreConfig, fetchStorefrontCatalog } from '@/lib/storefront-client';

interface CheckoutPageProps {
  params: Promise<{ slug: string }>;
}

export default async function CheckoutPage({ params }: CheckoutPageProps) {
  const { slug } = await params;
  const [{ config }, { products }] = await Promise.all([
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

  return <CheckoutClient store={config} catalogProducts={products} />;
}
