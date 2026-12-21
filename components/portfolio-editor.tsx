'use client';
import { useI18n } from '@/components/i18n-provider';
import { useEffect, useState, type ChangeEvent } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Plus, Trash2, Save, Download, Upload } from 'lucide-react';
import { type Profile } from '@/lib/profile';
import { DRAFT_KEY, validateProfile } from '@/lib/sharing';
import { CvExportButton } from '@/components/cv-export';
import { Field } from '@/components/editor-field';
import { BiographyFields } from '@/components/biography-fields';
import { AvatarUpload } from '@/components/avatar-upload';
import { PROFILE_BODY_MAX_BYTES } from '@/lib/profile';
import { ProjectLogoFields } from '@/components/project-logo-fields';
import { ProjectCoverField } from '@/components/project-cover-field';
import { EnglishContentEditor } from './english-content-editor';
import { missingEnglish } from '@/lib/i18n';
import translationStyles from './english-content-editor.module.css';
import { emptyBiography } from '@/lib/profile';
type Props = {
  profile: Profile;
  onSave: (p: Profile) => Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
  disabled?: boolean;
  initialTab?: string;
};
export function Editor({
  profile,
  onSave,
  onDirtyChange,
  disabled,
  initialTab = 'profile',
}: Props) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<Profile>(() => structuredClone(profile));
  const [contentLocale, setContentLocale] = useState<'vi' | 'en'>('vi');
  const missing = missingEnglish(draft);
  const [error, setError] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (!dirty && !saving) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, saving]);
  const field = (k: keyof Profile, v: unknown) =>
    setDraft((p) => ({ ...p, [k]: v }));
  const save = async () => {
    if (photoBusy || logoBusy || coverBusy || saving || disabled) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const next = validateProfile(draft);
      await onSave(next);
      setDraft(next);
      setNotice('Đã lưu thay đổi trên máy chủ.');
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Chưa lưu được. Hãy thử lại hoặc xuất bản sao JSON.',
      );
    } finally {
      setSaving(false);
    }
  };
  const importLocalDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) throw new Error('Không có bản nháp cũ trên trình duyệt này.');
      setDraft(validateProfile(JSON.parse(raw)));
      setError('');
      setNotice(
        'Đã nhập bản nháp cũ. Kiểm tra nội dung và bấm Lưu thay đổi để công khai.',
      );
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Không thể nhập bản nháp.',
      );
    }
  };
  const exportDraft = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], {
      type: 'application/json',
    });
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = 'portfolio-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  };
  const importDraft = async (e: ChangeEvent<HTMLInputElement>) => {
    try {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > PROFILE_BODY_MAX_BYTES)
        throw new Error(t('Tệp quá lớn.'));
      const p = validateProfile(JSON.parse(await file.text()));
      setDraft(p);
      setNotice(
        'Đã nhập bản sao. Kiểm tra nội dung và bấm Lưu thay đổi để công khai.',
      );
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Không thể đọc tệp.'));
    }
    e.target.value = '';
  };
  return (
    <form
      className="admin-form"
      method="post"
      action="/api/admin/profile"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <fieldset disabled={saving || disabled}>
        <div className="editor-body">
          <AvatarUpload
            name={draft.name}
            value={draft.avatar}
            onChange={(v) => field('avatar', v)}
            onBusyChange={setPhotoBusy}
          />
          <div className={translationStyles.selector}>
            <label htmlFor="content-locale">{t('Ngôn ngữ nội dung')}</label>
            <select
              id="content-locale"
              value={contentLocale}
              onChange={(event) =>
                setContentLocale(event.target.value as 'vi' | 'en')
              }
            >
              <option value="vi">{t('Nội dung tiếng Việt')}</option>
              <option value="en">English content</option>
            </select>
          </div>
          <p className={translationStyles.help}>
            {t(
              'Hai bản nội dung được lưu cùng nhau. Tên riêng, ảnh, công nghệ và liên kết dùng chung; thêm hoặc xóa mục trong nội dung tiếng Việt.',
            )}
          </p>
          {missing.length > 0 ? (
            <output className={translationStyles.warning}>
              {t('Còn mục cần bổ sung tiếng Anh:')} {missing.length}.{' '}
              {t('Bản dịch để trống sẽ dùng nội dung gốc.')}
            </output>
          ) : (
            <p className={translationStyles.complete}>
              {t('Nội dung tiếng Anh đã sẵn sàng.')}
            </p>
          )}
          <Tabs defaultValue={initialTab}>
            <TabsList className="editor-tabs">
              <TabsTrigger value="profile">{t('Thông tin')}</TabsTrigger>
              <TabsTrigger value="projects">
                {t('Dự án (')}
                {draft.projects.length})
              </TabsTrigger>
              <TabsTrigger value="experience">{t('Kinh nghiệm')}</TabsTrigger>
              <TabsTrigger value="biography">{t('Sơ yếu lý lịch')}</TabsTrigger>
              <TabsTrigger value="links">{t('Liên kết')}</TabsTrigger>
            </TabsList>
            <div className="editor-scroll">
              <TabsContent value="profile">
                {contentLocale === 'en' ? (
                  <EnglishContentEditor
                    section="profile"
                    profile={draft}
                    onChange={setDraft}
                  />
                ) : (
                  <>
                    <div className="editor-grid">
                      <Field
                        label={t('Họ và tên')}
                        required
                        value={draft.name}
                        onChange={(v) => field('name', v)}
                      />
                      <Field
                        label={t('Vị trí chuyên môn')}
                        required
                        value={draft.role}
                        onChange={(v) => field('role', v)}
                      />
                      <Field
                        label={t('Địa điểm')}
                        value={draft.location}
                        onChange={(v) => field('location', v)}
                      />
                      <Field
                        label={t('Số năm kinh nghiệm')}
                        value={draft.years}
                        onChange={(v) => field('years', v)}
                      />
                    </div>
                    <Field
                      label={t('Giới thiệu ngắn')}
                      multiline
                      value={draft.intro}
                      onChange={(v) => field('intro', v)}
                    />
                    <Field
                      label={t('Về bạn')}
                      multiline
                      value={draft.about}
                      onChange={(v) => field('about', v)}
                    />
                    <Field
                      label={t('Kỹ năng (ngăn cách bằng dấu phẩy)')}
                      value={draft.skills}
                      onChange={(v) => field('skills', v)}
                    />
                    <label className="available-field">
                      <Checkbox
                        checked={draft.available}
                        onCheckedChange={(checked) =>
                          field('available', checked)
                        }
                      />
                      {t('Sẵn sàng cho cơ hội mới')}
                    </label>
                  </>
                )}
              </TabsContent>
              <TabsContent value="projects">
                {contentLocale === 'en' ? (
                  <EnglishContentEditor
                    section="projects"
                    profile={draft}
                    onChange={setDraft}
                  />
                ) : (
                  <>
                    {draft.projects.map((p, i) => (
                      <div className="editor-item" key={i}>
                        <div className="item-heading">
                          <b>
                            {t('Dự án ')}
                            {i + 1}
                          </b>
                          <button
                            type="button"
                            aria-label={t('Xóa dự án ') + (i + 1)}
                            disabled={coverBusy}
                            onClick={() =>
                              field(
                                'projects',
                                draft.projects.filter((_, j) => j !== i),
                              )
                            }
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                        <ProjectCoverField
                          project={p}
                          disabled={photoBusy || logoBusy || coverBusy}
                          onChange={(coverImage) =>
                            field(
                              'projects',
                              draft.projects.map((item, j) =>
                                j === i ? { ...item, coverImage } : item,
                              ),
                            )
                          }
                          onBusyChange={setCoverBusy}
                        />
                        {(
                          [
                            ['title', t('Tên dự án')],
                            ['client', t('Khách hàng')],
                            ['category', t('Vai trò / Loại dự án')],
                            ['description', t('Mô tả đóng góp')],
                            ['tags', t('Công nghệ (dấu phẩy)')],
                            ['result', t('Kết quả / Điểm nổi bật')],
                            ['url', t('Link dự án hoặc GitHub')],
                          ] as const
                        ).map(([k, label]) => (
                          <Field
                            key={k}
                            label={label}
                            type={k === 'url' ? 'url' : 'text'}
                            multiline={k === 'description'}
                            value={p[k] ?? ''}
                            onChange={(v) =>
                              field(
                                'projects',
                                draft.projects.map((item, j) =>
                                  j === i ? { ...item, [k]: v } : item,
                                ),
                              )
                            }
                          />
                        ))}
                      </div>
                    ))}
                    <button
                      type="button"
                      className="btn subtle add-item"
                      disabled={coverBusy || draft.projects.length >= 12}
                      onClick={() =>
                        field('projects', [
                          ...draft.projects,
                          {
                            title: t('Dự án mới'),
                            category: '',
                            client: '',
                            description: '',
                            tags: '',
                            result: '',
                            url: '',
                          },
                        ])
                      }
                    >
                      <Plus size={16} />
                      {t('Thêm dự án')}
                    </button>
                    <ProjectLogoFields
                      profile={draft}
                      onChange={(value) => field('projectLogos', value)}
                      onBusyChange={setLogoBusy}
                    />
                  </>
                )}
              </TabsContent>
              <TabsContent value="experience">
                {contentLocale === 'en' ? (
                  <EnglishContentEditor
                    section="experience"
                    profile={draft}
                    onChange={setDraft}
                  />
                ) : (
                  <>
                    {draft.experience.map((p, i) => (
                      <div className="editor-item" key={i}>
                        <div className="item-heading">
                          <b>
                            {t('Kinh nghiệm ')}
                            {i + 1}
                          </b>
                          <button
                            type="button"
                            aria-label={t('Xóa kinh nghiệm ') + (i + 1)}
                            onClick={() =>
                              field(
                                'experience',
                                draft.experience.filter((_, j) => j !== i),
                              )
                            }
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                        {(
                          [
                            ['company', t('Công ty')],
                            ['role', t('Vị trí')],
                            ['period', t('Thời gian')],
                            ['description', t('Trách nhiệm và thành tựu')],
                          ] as const
                        ).map(([k, label]) => (
                          <Field
                            key={k}
                            label={label}
                            multiline={k === 'description'}
                            value={p[k]}
                            onChange={(v) =>
                              field(
                                'experience',
                                draft.experience.map((item, j) =>
                                  j === i ? { ...item, [k]: v } : item,
                                ),
                              )
                            }
                          />
                        ))}
                      </div>
                    ))}
                    <button
                      type="button"
                      className="btn subtle add-item"
                      disabled={draft.experience.length >= 12}
                      onClick={() =>
                        field('experience', [
                          ...draft.experience,
                          {
                            company: t('Công ty'),
                            role: '',
                            period: '',
                            description: '',
                          },
                        ])
                      }
                    >
                      <Plus size={16} />
                      {t('Thêm kinh nghiệm')}
                    </button>
                  </>
                )}
              </TabsContent>
              <TabsContent value="biography">
                {contentLocale === 'en' ? (
                  <EnglishContentEditor
                    section="biography"
                    profile={draft}
                    onChange={setDraft}
                  />
                ) : (
                  <>
                    <div className="biography-visibility">
                      <div>
                        <label htmlFor="biography-visible">
                          {t('Hiển thị sơ yếu lý lịch')}
                        </label>
                        <p className="field-help">
                          {t(
                            'Bật để hiển thị sơ yếu lý lịch trên website và CV. Khi tắt, dữ liệu vẫn được lưu riêng trong trang quản trị.',
                          )}
                        </p>
                      </div>
                      <Switch
                        id="biography-visible"
                        aria-label={t('Hiển thị sơ yếu lý lịch')}
                        checked={draft.biographyVisible !== false}
                        onCheckedChange={(visible) =>
                          field('biographyVisible', visible)
                        }
                      />
                    </div>
                    <BiographyFields
                      value={draft.biography ?? emptyBiography()}
                      onChange={(v) => field('biography', v)}
                    />
                  </>
                )}
              </TabsContent>
              <TabsContent value="links">
                <Field
                  label={t('Email liên hệ')}
                  type="email"
                  required
                  value={draft.email}
                  onChange={(v) => field('email', v)}
                />
                {(
                  [
                    ['github', 'GitHub'],
                    ['linkedin', 'LinkedIn'],
                    ['cv', t('Link CV (PDF công khai hoặc Google Drive)')],
                  ] as const
                ).map(([k, label]) => (
                  <Field
                    key={k}
                    label={label}
                    type="url"
                    value={draft[k]}
                    onChange={(v) => field(k, v)}
                  />
                ))}
                <p className="field-help">
                  {t(
                    'Để trống liên kết chưa có. Đảm bảo HR được phép xem tệp CV trước khi chia sẻ.',
                  )}
                </p>
                <div className="backup-controls">
                  <button
                    type="button"
                    className="btn subtle"
                    onClick={importLocalDraft}
                  >
                    <Upload size={16} />
                    Nhập bản nháp trên thiết bị
                  </button>
                  <CvExportButton
                    profile={draft}
                    disabled={photoBusy || logoBusy || coverBusy}
                    customize
                  />
                  <button
                    type="button"
                    className="btn subtle"
                    onClick={exportDraft}
                  >
                    <Download size={16} />
                    {t('Xuất bản sao')}
                  </button>
                  <label className="btn subtle import-label">
                    <Upload size={16} />
                    {t('Nhập bản sao')}
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={importDraft}
                    />
                  </label>
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </div>
        {error && (
          <p role="alert" className="form-error">
            {t(error)}
          </p>
        )}
        <div className="editor-footer">
          <span>{t('Lưu để cập nhật nội dung trên toàn bộ website.')}</span>
          <button
            type="submit"
            className="btn primary"
            disabled={photoBusy || logoBusy || coverBusy || saving || disabled}
          >
            <Save size={16} />
            {saving ? 'Đang lưu…' : t('Lưu thay đổi')}
          </button>
        </div>
        {notice && <output className="admin-import-note">{notice}</output>}
      </fieldset>
    </form>
  );
}
