import { notFound } from 'next/navigation';
import { VtonTryonClient } from '@/components/tryon';
import { supportsVirtualTryOn } from '@/lib/format';
import {
  fetchStoreConfig,
  fetchStorefrontCatalog,
  fetchStorefrontProductDetail,
} from '@/lib/storefront-client';

interface VtonTryonPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ product?: string }>;
}

export default async function VtonTryonPage({ params, searchParams }: VtonTryonPageProps) {
  const { slug } = await params;
  const { product: productSlug } = await searchParams;

  const { config: store } = await fetchStoreConfig(slug);
  if (!store) notFound();

  const [catalogResult, requestedResult] = await Promise.all([
    fetchStorefrontCatalog(slug),
    productSlug ? fetchStorefrontProductDetail(slug, productSlug) : Promise.resolve({ product: null }),
  ]);

  const tryonProducts = catalogResult.products.filter((item) => supportsVirtualTryOn(item));
  let initialProduct =
    requestedResult.product && supportsVirtualTryOn(requestedResult.product)
      ? requestedResult.product
      : null;

  if (!initialProduct && tryonProducts[0]) {
    const firstDetail = await fetchStorefrontProductDetail(slug, tryonProducts[0].slug);
    initialProduct = firstDetail.product;
  }

  return (
    <VtonTryonClient
      store={store}
      initialProduct={initialProduct}
      tryonProducts={tryonProducts}
    />
  );
}
