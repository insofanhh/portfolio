"use client";
import { useI18n } from "@/components/i18n-provider";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Plus, Trash2, Upload, ArrowUp, ArrowDown } from "lucide-react";
import { Field } from "@/components/editor-field";
import { ProjectLogoMark } from "@/components/project-logo-strip";
import { projectLogosFor, PROJECT_LOGO_MAX_LENGTH, type Profile, type ProjectLogo } from "@/lib/profile";
async function prepareLogo(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
        throw new Error("Chọn logo JPG, PNG hoặc WebP.");
    if (file.size > 8 * 1024 * 1024)
        throw new Error("Logo cần nhỏ hơn 8 MB.");
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        try {
            await image.decode();
        }
        catch {
            throw new Error("Không đọc được ảnh logo.");
        }
        if (!image.naturalWidth || !image.naturalHeight)
            throw new Error("Ảnh logo không hợp lệ.");
        const canvas = document.createElement("canvas");
        for (const max of [400, 280, 180]) {
            const ratio = Math.min(1, max / image.naturalWidth, 160 / image.naturalHeight);
            canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
            const ctx = canvas.getContext("2d");
            if (!ctx)
                throw new Error("Trình duyệt chưa hỗ trợ xử lý ảnh.");
            ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
            const png = canvas.toDataURL("image/png");
            if (png.length <= PROJECT_LOGO_MAX_LENGTH)
                return png;
            for (const quality of [.85, .65, .45]) {
                const data = canvas.toDataURL("image/webp", quality);
                if (data.length <= PROJECT_LOGO_MAX_LENGTH)
                    return data;
            }
        }
        throw new Error("Logo quá lớn. Hãy chọn ảnh nhỏ hơn hoặc dùng link ảnh.");
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
export function ProjectLogoFields({ profile, onChange, onBusyChange }: {
    profile: Profile;
    onChange: (items: ProjectLogo[]) => void;
    onBusyChange: (busy: boolean) => void;
}) {
    const { t, locale } = useI18n();
    const items = projectLogosFor(profile);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const request = useRef(0);
    useEffect(() => () => { request.current++; onBusyChange(false); }, [onBusyChange]);
    const update = (index: number, changes: Partial<ProjectLogo>) => onChange(items.map((item, i) => i === index ? { ...item, ...changes } : item));
    const upload = async (event: ChangeEvent<HTMLInputElement>, index: number) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file)
            return;
        const current = ++request.current;
        setBusy(true);
        onBusyChange(true);
        setError("");
        try {
            const image = await prepareLogo(file);
            if (current === request.current)
                update(index, { image });
        }
        catch (err) {
            if (current === request.current)
                setError(err instanceof Error ? err.message : t("Không thể tải logo."));
        }
        finally {
            if (current === request.current) {
                setBusy(false);
                onBusyChange(false);
            }
        }
    };
    const move = (index: number, offset: number) => { const next = [...items]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; onChange(next); };
    return <div className="project-logo-editor"><h3>{t("Logo các dự án đã góp mặt")}</h3><p className="field-help">{t("Hiển thị thành một hàng bên dưới dự án nổi bật. Tự chạy khi không đủ chỗ. Tải ảnh hoặc dán link ảnh; có thể để trống link dự án. Mục chưa có ảnh sẽ được ẩn; tên dự án dùng để mô tả logo và link.")}</p><fieldset disabled={busy} className="project-logo-fieldset">
 {items.map((item, index) => <div className="editor-item" key={index}><div className="item-heading"><b>Logo {index + 1}</b><div className="project-logo-order"><button type="button" aria-label={t("Đưa logo ") + (index + 1) + t(" lên")} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={15}/></button><button type="button" aria-label={t("Đưa logo ") + (index + 1) + t(" xuống")} disabled={index === items.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15}/></button><button type="button" aria-label={t("Xóa logo ") + (index + 1)} onClick={() => onChange(items.filter((_, i) => i !== index))}><Trash2 size={16}/></button></div></div>
 <div className="project-logo-edit-image"><ProjectLogoMark item={item}/><label className="btn subtle import-label"><Upload size={16}/>{item.image ? t("Đổi logo") : t("Tải logo")}<input type="file" aria-label={t("Tải logo ") + (index + 1)} accept="image/jpeg,image/png,image/webp" onChange={event => upload(event, index)}/></label>{item.image && <button className="btn subtle" type="button" onClick={() => update(index, { image: "" })}>{t("Gỡ ảnh")}</button>}</div>
 <div className="editor-grid"><Field label={t("Tên dự án")} value={item.name} onChange={name => update(index, { name })}/><Field label={t("Link dự án (không bắt buộc)")} type="url" value={item.url} onChange={url => update(index, { url })}/></div>
 <Field label={t("Link ảnh logo (không bắt buộc)")} type="url" value={item.image.startsWith("data:") ? "" : item.image} onChange={image => update(index, { image })}/>
 </div>)}
 <button className="btn subtle add-item" type="button" disabled={items.length >= 12} onClick={() => onChange([...items, { name: "", image: "", url: "" }])}><Plus size={16}/>{t("Thêm logo dự án")}</button></fieldset>
 {busy && <output className="field-help">{t("Đang xử lý logo…")}</output>}{error && <p role="alert" className="form-error">{t(error)}</p>}</div>;
}
