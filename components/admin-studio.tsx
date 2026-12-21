'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, LogOut, RotateCcw, CheckCircle2 } from 'lucide-react';
import { Editor } from './portfolio-editor';
import { AdminLogin } from './admin-login';
import type { Profile } from '@/lib/profile';
export type AdminData = {
  profile: Profile;
  revision: string;
  updatedAt: string | null;
  history: { revision: string; updatedAt: string | null }[];
};
const time = (value: string | null) =>
  value
    ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
    : 'Hồ sơ mặc định';
export function AdminStudio({ initial }: { initial: AdminData }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [restore, setRestore] = useState('');
  async function write(input: { profile?: Profile; restore?: string }) {
    const response = await fetch('/api/admin/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, revision: data.revision }),
    });
    const result = await response.json();
    if (response.status === 401) setNeedsLogin(true);
    if (!response.ok) throw new Error(result.error || 'Không thể lưu hồ sơ.');
    setData(result);
    setNotice(
      'Đã lưu trên máy chủ. Nội dung mới đã sẵn sàng trên các trang công khai.',
    );
  }
  async function restoreVersion() {
    if (
      !restore ||
      (dirty &&
        !window.confirm(
          'Khôi phục sẽ thay thế nội dung chưa lưu trên trang. Tiếp tục?',
        ))
    )
      return;
    setBusy(true);
    setError('');
    try {
      await write({ restore });
      setEditorKey((key) => key + 1);
      setRestore('');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không thể khôi phục.');
    } finally {
      setBusy(false);
    }
  }
  async function reload() {
    if (
      dirty &&
      !window.confirm(
        'Tải lại sẽ bỏ nội dung chưa lưu. Bạn có thể xuất bản sao JSON trước. Tiếp tục?',
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/profile', { cache: 'no-store' });
      const result = await response.json();
      if (response.status === 401) setNeedsLogin(true);
      if (!response.ok) throw new Error(result.error);
      setData(result);
      setEditorKey((key) => key + 1);
      setNotice('Đã tải dữ liệu mới nhất.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không thể tải hồ sơ.');
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    if (saving) return;
    if (
      dirty &&
      !window.confirm(
        'Bạn còn thay đổi chưa lưu. Đăng xuất và bỏ các thay đổi này?',
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/session', { method: 'DELETE' });
      if (!response.ok) throw new Error('Chưa đăng xuất được. Hãy thử lại.');
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Chưa đăng xuất được.');
      setBusy(false);
    }
  }
  return (
    <main className="admin-shell">
      <noscript>
        <p className="admin-notice">
          Đăng nhập thành công. Hãy bật JavaScript trong trình duyệt để chỉnh
          sửa và lưu thông tin.
        </p>
      </noscript>
      <header className="admin-header">
        <div>
          <p className="eyebrow">PORTFOLIO STUDIO / ADMIN</p>
          <h1>Viết câu chuyện của bạn.</h1>
          <p>Nội dung tiếng Việt và tiếng Anh, cùng một nơi quản lý.</p>
        </div>
        <div className="admin-actions">
          <a className="btn subtle" href="/" target="_blank" rel="noreferrer">
            Mở website
            <ArrowUpRight size={16} />
          </a>
          <button
            className="btn subtle"
            disabled={busy || saving}
            onClick={logout}
          >
            <LogOut size={16} />
            Đăng xuất
          </button>
        </div>
      </header>
      <div className="admin-status">
        <span>
          <CheckCircle2 size={16} />
          {dirty ? 'Có thay đổi chưa lưu' : 'Nội dung đã đồng bộ'}
        </span>
        <span>Lưu gần nhất: {time(data.updatedAt)}</span>
      </div>
      {notice && <output className="admin-notice">{notice}</output>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {needsLogin && (
        <AdminLogin
          onAuthenticated={() => {
            setNeedsLogin(false);
            setNotice('Đã đăng nhập lại. Bạn có thể tiếp tục lưu thay đổi.');
          }}
        />
      )}
      <Editor
        key={editorKey}
        profile={data.profile}
        onSave={async (profile) => {
          setSaving(true);
          try {
            await write({ profile });
          } finally {
            setSaving(false);
          }
        }}
        onDirtyChange={setDirty}
        disabled={busy}
      />
      <section className="admin-recovery" aria-label="Khôi phục dữ liệu">
        <div>
          <h2>Lịch sử & khôi phục</h2>
          <p>
            Giữ 5 phiên bản trước mỗi lần lưu. Khôi phục tạo một phiên bản mới.
          </p>
        </div>
        <div className="admin-recovery-actions">
          <select
            aria-label="Phiên bản cần khôi phục"
            value={restore}
            onChange={(event) => setRestore(event.target.value)}
            disabled={busy}
          >
            <option value="">Chọn bản lưu trước</option>
            {data.history.map((item) => (
              <option value={item.revision} key={item.revision}>
                {time(item.updatedAt)}
              </option>
            ))}
          </select>
          <button
            className="btn subtle"
            onClick={restoreVersion}
            disabled={!restore || busy || saving || needsLogin}
          >
            <RotateCcw size={16} />
            Khôi phục
          </button>
          <button
            className="btn subtle"
            onClick={reload}
            disabled={busy || saving}
          >
            Tải dữ liệu mới nhất
          </button>
        </div>
      </section>
    </main>
  );
}
