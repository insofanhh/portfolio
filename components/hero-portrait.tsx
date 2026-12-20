"use client";
import { useI18n } from "@/components/i18n-provider";
import Image from "next/image";
import { useState } from "react";
export function HeroPortrait({ name, photo }: {
    name: string;
    photo?: string;
}) {
    const { t, locale } = useI18n();
    const [failed, setFailed] = useState<string>();
    if (!photo || photo === failed)
        return null;
    return <div className="hero-portrait"><Image src={photo} alt={t("Ảnh chân dung của ") + name} fill sizes="(max-width:480px) 144px, 160px" unoptimized onError={() => setFailed(photo)}/></div>;
}
