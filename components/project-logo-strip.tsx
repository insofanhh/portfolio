"use client";
import { useI18n } from "@/components/i18n-provider";
/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- Overflowing logo rows need keyboard scrolling. */
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { safeUrl, validProjectLogoImage, type ProjectLogo } from "@/lib/profile";
export function ProjectLogoMark({ item, onError, fallback = true }: {
    item: ProjectLogo;
    onError?: () => void;
    fallback?: boolean;
}) {
    const { t, locale } = useI18n();
    const [failed, setFailed] = useState<string>();
    return <span className="project-logo-mark">{item.image && validProjectLogoImage(item.image) && item.image !== failed ? <Image src={item.image} alt={"Logo " + item.name} width={160} height={64} unoptimized onError={() => { setFailed(item.image); onError?.(); }}/> : fallback ? <span aria-hidden="true">{item.name.trim().split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase() || "✳"}</span> : null}</span>;
}
export function ProjectLogoStrip({ items }: {
    items: ProjectLogo[];
}) {
    const { t, locale } = useI18n();
    const viewportRef = useRef<HTMLElement>(null);
    const groupRef = useRef<HTMLUListElement>(null);
    const [metrics, setMetrics] = useState({ overflow: false, distance: 0 });
    const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());
    const visible = items.filter(item => item.name.trim() && item.image && validProjectLogoImage(item.image) && !failedImages.has(item.image));
    useEffect(() => {
        const viewport = viewportRef.current, group = groupRef.current;
        if (!viewport || !group)
            return;
        let frame = 0;
        const measure = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const width = group.getBoundingClientRect().width;
                const gap = parseFloat(getComputedStyle(group.parentElement!).columnGap) || 0;
                const next = { overflow: width > viewport.clientWidth + 1, distance: width + gap };
                setMetrics(previous => previous.overflow === next.overflow && Math.abs(previous.distance - next.distance) < .5 ? previous : next);
            });
        };
        measure();
        const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
        observer?.observe(viewport);
        observer?.observe(group);
        window.addEventListener("resize", measure);
        return () => { cancelAnimationFrame(frame); observer?.disconnect(); window.removeEventListener("resize", measure); };
    }, [items, visible.length]);
    if (!visible.length)
        return null;
    const style = { "--project-logo-distance": metrics.distance + "px", "--project-logo-duration": Math.max(metrics.distance / 32, 12) + "s" } as CSSProperties;
    const content = (item: ProjectLogo) => <ProjectLogoMark item={item} fallback={false} onError={() => setFailedImages(previous => new Set([...previous, item.image]))}/>;
    const rows = () => visible.map((item, index) => <li key={index} className="project-logo-item">{safeUrl(item.url) ? <a href={safeUrl(item.url)} target="_blank" rel="noreferrer" aria-label={t("Xem dự án ") + item.name}>{content(item)}</a> : <div title={item.name}>{content(item)}</div>}</li>);
    return <div className="project-logo-strip reveal"><h3 className="other-projects-heading eyebrow">{t("Dự án tham gia (Wordpress)")}</h3><section ref={viewportRef} className="project-logo-viewport" data-overflow={metrics.overflow} tabIndex={metrics.overflow ? 0 : undefined} aria-label={t("Logo các dự án đã góp mặt")} style={style}><div className="project-logo-track"><ul ref={groupRef} className="project-logo-group">{rows()}</ul>{metrics.overflow && <ul className="project-logo-group project-logo-copy" aria-hidden="true" inert>{rows()}</ul>}</div></section></div>;
}
