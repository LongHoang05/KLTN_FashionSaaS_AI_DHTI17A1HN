import type { Metadata } from 'next';
import { RegisterShopForm } from '@/components/auth/register-shop-form';

export const metadata: Metadata = {
  title: 'Đăng ký mở cửa hàng — Fashion SaaS AI',
};

export default function RegisterShopPage() {
  return <RegisterShopForm />;
}
