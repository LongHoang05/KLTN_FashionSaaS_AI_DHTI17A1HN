import Link from 'next/link';
import { PdpClient } from '@/components/storefront';
import { Button, EmptyState } from '@/components/ui';
import { fetchStoreConfig, fetchStorefrontProductDetail } from '@/lib/storefront-client';

interface ProductDetailPageProps {
  params: Promise<{ slug: string; productSlug: string }>;
  searchParams: Promise<{ state?: string }>;
}

export default async function ProductDetailPage({ params, searchParams }: ProductDetailPageProps) {
  const [{ slug, productSlug }, query] = await Promise.all([params, searchParams]);
  const [{ config }, { product }] = await Promise.all([
    fetchStoreConfig(slug),
    fetchStorefrontProductDetail(slug, productSlug),
  ]);

  if (!config || !product) {
    return (
      <EmptyState
        title="Không tìm thấy sản phẩm trong cửa hàng này"
        description={`Sản phẩm "${productSlug}" không tồn tại hoặc đã ngừng bán tại cửa hàng "${slug}".`}
        action={
          <Link href={`/s/${slug}`}>
            <Button variant="primary">Quay lại trang chủ cửa hàng</Button>
          </Link>
        }
      />
    );
  }

  return <PdpClient store={config} product={product} previewState={query.state} />;
}
