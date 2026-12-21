import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import {
  adminLoginErrors,
  type AdminLoginError,
} from '@/lib/admin-login-errors';
import { authConfigured, isOwner } from '@/lib/admin-auth';
import { readCurrentProfile, adminProfile } from '@/lib/current-profile';
import { AdminLogin } from '@/components/admin-login';
import { AdminStudio } from '@/components/admin-studio';
import './admin.css';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const metadata: Metadata = {
  title: 'Quản trị portfolio',
  robots: { index: false, follow: false },
};
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const query = await searchParams;
  // Clean URLs produced by the former GET form without rendering credentials.
  if (Object.hasOwn(query, 'password')) redirect('/admin');
  const initialError =
    typeof query.login === 'string' &&
    Object.hasOwn(adminLoginErrors, query.login)
      ? adminLoginErrors[query.login as AdminLoginError]
      : '';
  if (!(await isOwner()))
    return (
      <main className="admin-shell">
        <AdminLogin configured={authConfigured()} initialError={initialError} />
      </main>
    );
  let data;
  try {
    data = adminProfile(await readCurrentProfile());
  } catch {
    data = null;
  }
  if (!data) {
    return (
      <main className="admin-shell">
        <h1>Chưa đọc được hồ sơ.</h1>
        <p>
          Kiểm tra cấu hình Private Blob hoặc PROFILE_STORAGE_DIR rồi tải lại
          trang. Dữ liệu hiện tại sẽ không bị ghi đè.
        </p>
        <form action="/admin" method="get">
          <button className="btn subtle" type="submit">
            Thử lại
          </button>
        </form>
      </main>
    );
  }
  return <AdminStudio initial={data} />;
}
