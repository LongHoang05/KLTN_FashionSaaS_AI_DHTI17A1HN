import type { Metadata } from 'next';
import { SuperAdminPlansManager } from '@/components/super-admin/plans-manager';

export const metadata: Metadata = {
  title: 'Gói thuê bao & Hạn mức — Super Admin',
};

export default function SuperAdminPlansPage() {
  return <SuperAdminPlansManager />;
}
