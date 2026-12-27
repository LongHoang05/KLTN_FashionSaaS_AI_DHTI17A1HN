import type { Metadata } from 'next';
import { SuperAdminOverviewDashboard } from '@/components/super-admin/overview-dashboard';

export const metadata: Metadata = {
  title: 'Tổng quan Super Admin — Fashion SaaS AI',
};

export default function SuperAdminOverviewPage() {
  return <SuperAdminOverviewDashboard />;
}
