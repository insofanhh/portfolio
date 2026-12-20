"use client";
import { useI18n } from "@/components/i18n-provider";
import Image from "next/image";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { Upload, Trash2 } from "lucide-react";
import { Field } from "@/components/editor-field";
import { PROJECT_COVER_MAX_LENGTH, projectCoverFor, validProjectCover, type Project } from "@/lib/profile";
import styles from "./project-cover-field.module.css";
async function prepareCover(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
        throw new Error("Chọn ảnh JPG, PNG hoặc WebP.");
    if (file.size > 8 * 1024 * 1024)
        throw new Error("Ảnh cần nhỏ hơn 8 MB.");
    const url = URL.createObjectURL(file);
    try {
        const image = new window.Image();
        image.src = url;
        try {
            await image.decode();
        }
        catch {
            throw new Error("Không đọc được ảnh website.");
        }
        if (!image.naturalWidth || !image.naturalHeight)
            throw new Error("Ảnh website không hợp lệ.");
        const canvas = document.createElement("canvas");
        for (const width of [1024, 800, 640]) {
            const ratio = Math.min(1, width / image.naturalWidth, 720 / image.naturalHeight);
            canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
            const context = canvas.getContext("2d");
            if (!context)
                throw new Error("Trình duyệt chưa hỗ trợ xử lý ảnh.");
            context.fillStyle = "#101b15";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            for (const quality of [.82, .65, .48]) {
                const data = canvas.toDataURL("image/webp", quality);
                if (data.length <= PROJECT_COVER_MAX_LENGTH)
                    return data;
            }
        }
        throw new Error("Ảnh còn quá lớn. Hãy chọn ảnh đơn giản hơn hoặc dùng link ảnh.");
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
export function ProjectCoverField({ project, disabled, onChange, onBusyChange }: {
    project: Project;
    disabled: boolean;
    onChange: (image: string) => void;
    onBusyChange: (busy: boolean) => void;
}) {
    const { t, locale } = useI18n();
    const id = useId(), request = useRef(0), inFlight = useRef(false), changeRef = useRef(onChange);
    const [busy, setBusy] = useState(false), [error, setError] = useState("");
    useEffect(() => { changeRef.current = onChange; }, [onChange]);
    useEffect(() => () => { request.current++; if (inFlight.current) {
        inFlight.current = false;
        onBusyChange(false);
    } }, [onBusyChange]);
    const image = projectCoverFor(project);
    const upload = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file)
            return;
        const current = ++request.current;
        inFlight.current = true;
        setBusy(true);
        onBusyChange(true);
        setError("");
        try {
            const data = await prepareCover(file);
            if (current === request.current)
                changeRef.current(data);
        }
        catch (err) {
            if (current === request.current)
                setError(err instanceof Error ? err.message : t("Không tải được ảnh website."));
        }
        finally {
            if (current === request.current) {
                inFlight.current = false;
                setBusy(false);
                onBusyChange(false);
            }
        }
    };
    return <div className={styles.field}>
  <h4>{t("Ảnh website dự án")}</h4><p className="field-help">{t("Ảnh chụp giao diện hiển thị ở phần đầu thẻ dự án. JPG, PNG hoặc WebP, tối đa 8 MB; ảnh được thu nhỏ tự động.")}</p>
  {image && validProjectCover(image) && <div className={styles.preview}><Image key={image} src={image} alt={t("Xem trước ảnh website ") + project.title} fill sizes="500px" unoptimized referrerPolicy="no-referrer"/></div>}
  <div className={styles.actions}><label htmlFor={id} className="btn subtle import-label"><Upload size={16}/>{busy ? t("Đang xử lý…") : image ? t("Đổi ảnh website") : t("Tải ảnh website")}<input id={id} aria-label={t("Tải ảnh website dự án")} type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={upload}/></label>{image && <button className="btn subtle" type="button" disabled={disabled} onClick={() => { onChange(""); setError(""); }}><Trash2 size={16}/>{t("Gỡ ảnh website")}</button>}</div>
  <Field label={t("Link ảnh website (không bắt buộc)")} type="url" value={image.startsWith("http") ? image : ""} onChange={value => { onChange(value); setError(""); }}/>
  {busy && <output className="field-help">{t("Đang xử lý ảnh website…")}</output>}{error && <p className="form-error" role="alert">{t(error)}</p>}
 </div>;
}
