import type { Metadata } from 'next';
import { SuperAdminAiLogsViewer } from '@/components/super-admin/ai-logs-viewer';

export const metadata: Metadata = {
  title: 'Nhật ký AI & Kiểm toán — Super Admin',
};

export default function SuperAdminAiLogsPage() {
  return <SuperAdminAiLogsViewer />;
}
