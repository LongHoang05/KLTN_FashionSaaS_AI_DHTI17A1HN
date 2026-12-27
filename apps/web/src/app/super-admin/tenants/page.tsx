import type { Metadata } from 'next';
import { SuperAdminTenantsManager } from '@/components/super-admin/tenants-manager';

export const metadata: Metadata = {
  title: 'Quản lý cửa hàng (Tenants) — Super Admin',
};

export default function SuperAdminTenantsPage() {
  return <SuperAdminTenantsManager />;
}
