'use client';
import { useState, type SubmitEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LockKeyhole, ArrowRight } from 'lucide-react';
export function AdminLogin({
  configured = true,
  onAuthenticated,
  initialError = '',
}: {
  configured?: boolean;
  onAuthenticated?: () => void;
  initialError?: string;
}) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  async function login(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: new FormData(event.currentTarget).get('password'),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setPassword('');
      if (onAuthenticated) onAuthenticated();
      else router.refresh();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Không thể đăng nhập. Hãy thử lại.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="admin-login">
      <div className="admin-icon">
        <LockKeyhole size={24} />
      </div>
      <p className="eyebrow">PORTFOLIO STUDIO</p>
      <h1>Không gian của bạn.</h1>
      <p>Đăng nhập để cập nhật nội dung trên toàn bộ website.</p>
      {configured ? (
        <form method="post" action="/api/admin/session" onSubmit={login}>
          <noscript>
            <p className="form-error">
              JavaScript đang tắt hoặc bị chặn. Bạn vẫn có thể đăng nhập; hãy
              bật JavaScript để sử dụng trình chỉnh sửa.
            </p>
          </noscript>
          <label className="editor-field">
            <span>Mật khẩu quản trị</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={1024}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy}
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="btn primary" type="submit" disabled={busy}>
            {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
            <ArrowRight size={17} />
          </button>
        </form>
      ) : (
        <div className="admin-setup">
          <p>Chưa thiết lập tài khoản quản trị.</p>
          <p>
            Chạy <code>npm run admin:setup</code> trong dự án để tạo mật khẩu và
            cấu hình. Khi triển khai, thêm các biến quản trị và kết nối Private
            Blob theo README.
          </p>
        </div>
      )}
      {!onAuthenticated && (
        <Link href="/" className="admin-home">
          ← Về portfolio
        </Link>
      )}
    </section>
  );
}
