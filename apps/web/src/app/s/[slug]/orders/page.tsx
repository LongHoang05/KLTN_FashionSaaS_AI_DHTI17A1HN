import Link from 'next/link';
import { OrdersClient } from '@/components/storefront';
import { Button, EmptyState } from '@/components/ui';
import { fetchStoreConfig } from '@/lib/storefront-client';

interface OrdersPageProps {
  params: Promise<{ slug: string }>;
}

export default async function OrdersPage({ params }: OrdersPageProps) {
  const { slug } = await params;
  const { config } = await fetchStoreConfig(slug);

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

  return <OrdersClient store={config} />;
}
