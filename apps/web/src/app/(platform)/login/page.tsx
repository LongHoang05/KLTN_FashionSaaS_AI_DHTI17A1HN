import type { Metadata } from 'next';
import { LoginRegisterPanel } from '@/components/auth/login-register-panel';

export const metadata: Metadata = {
  title: 'Đăng nhập & Đăng ký — Fashion SaaS AI',
};

export default function LoginPage() {
  return <LoginRegisterPanel />;
}
