"use client";
import { useI18n } from "@/components/i18n-provider";
import { Code2, ArrowUpRight } from "lucide-react";
import { CvExportButton } from "@/components/cv-export";
import type { Profile } from "@/lib/profile";
import { LanguageSwitch } from "./language-switch";
import styles from "./portfolio-header.module.css";
export function PortfolioHeader({ portfolioHref, profile, ready = true }: {
    portfolioHref?: string;
    profile: Profile;
    ready?: boolean;
}) {
    const { t, locale } = useI18n();
    const sectionHref = (section: string) => {
        if (!portfolioHref)
            return "#" + section;
        // Legacy shares already use the hash for their payload.
        if (portfolioHref.includes("#p="))
            return portfolioHref.replace("#p=", "?section=" + section + "#p=");
        return portfolioHref + "#" + section;
    };
    return <header className={"header " + styles.header}><a href={portfolioHref ?? "#main"} className="logo" aria-label={t("Về trang portfolio")}><Code2 size={25}/><span>anhhv<i>.dev</i></span></a><nav aria-label={t("Điều hướng")}><a href={sectionHref("about")}>{t("Giới thiệu")}</a><a href={sectionHref("projects")}>{t(locale==="en"?"Các dự án":"Dự án")}</a><a href={sectionHref("experience")}>{t("Kinh nghiệm")}</a></nav><div className={"header-actions " + styles.actions}><LanguageSwitch page={portfolioHref?"bio":"home"}/><CvExportButton profile={profile} disabled={!ready} className={"nav-cv-export " + styles.download} iconOnly/><a className={"nav-contact " + styles.contact} href={sectionHref("contact")} aria-label={t("Kết nối")}><span>{t("Kết nối")}</span><ArrowUpRight size={17}/></a></div></header>;
}
