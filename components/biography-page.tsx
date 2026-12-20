"use client";
import { localizedProfile, localePath } from "@/lib/i18n";
import { useI18n } from "@/components/i18n-provider";
import { useEffect, useState, useMemo, type ReactNode } from "react";
import { ArrowUpRight, UserRound, Heart, Fingerprint, UsersRound, FileText, Pencil, Share2, Eye, MapPin, Mail } from "lucide-react";
import { initial, emptyBiography, biographyFields, educationDetails, safeUrl, type Profile } from "@/lib/profile";
import { DRAFT_KEY, validateProfile, decodeProfile, fetchSharedProfile, profilePageHref } from "@/lib/sharing";
import { PortfolioHeader } from "@/components/portfolio-header";
import { CvExportButton } from "@/components/cv-export";
import { ProfileAvatar } from "@/components/profile-avatar";
import { useScrollReveal } from "@/components/use-scroll-reveal";
import { Editor, ShareDialog } from "@/components/portfolio-editor";
function Details({ rows }: {
    rows: ReadonlyArray<readonly [
        string,
        string
    ]>;
}) {
    const { t, locale } = useI18n();
    const filled = rows.filter(([, value]) => value.trim());
    if (!filled.length)
        return null;
    return <dl className="bio-details">{filled.map(([label, value], index) => <div key={index}>{label.trim() && <dt>{t(label)}</dt>}<dd>{value}</dd></div>)}</dl>;
}
function Card({ id, number, title, icon, children }: {
    id: string;
    number: string;
    title: string;
    icon: ReactNode;
    children: ReactNode;
}) {
    const { t, locale } = useI18n();
    return <section id={id} className="bio-card reveal"><div className="bio-card-heading"><span className="bio-icon">{icon}</span><h2>{title}</h2><span className="bio-number">{number}</span></div>{children}</section>;
}
export function BiographyPage() {
    const { t, locale } = useI18n();
    const [sourceProfile, setProfile] = useState<Profile>(initial);
    const profile = useMemo(()=>localizedProfile(sourceProfile,locale),[sourceProfile,locale]);
    const [ready, setReady] = useState(false);
    const [shared, setShared] = useState(false);
    const [preview, setPreview] = useState(false);
    const [editing, setEditing] = useState(false);
    const [shareOpen, setShareOpen] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [portfolioHref, setPortfolioHref] = useState<string>(localePath("home",locale));
    useEffect(() => {
        const controller = new AbortController();
        const shortId = new URLSearchParams(window.location.search).get("s");
        const isShared = shortId !== null || window.location.hash.startsWith("#p=");
        void Promise.resolve().then(async () => {
            if (controller.signal.aborted)
                return;
            setShared(isShared);
            setPortfolioHref(profilePageHref(localePath("home",locale), window.location.search, window.location.hash));
            try {
                let next: Profile = initial;
                if (shortId !== null)
                    next = await fetchSharedProfile(shortId, controller.signal);
                else if (isShared)
                    next = decodeProfile(window.location.hash.slice(3));
                else {
                    const raw = localStorage.getItem(DRAFT_KEY);
                    if (raw)
                        next = validateProfile(JSON.parse(raw));
                }
                if (!controller.signal.aborted)
                    setProfile(next);
            }
            catch (err) {
                if (controller.signal.aborted)
                    return;
                if (isShared)
                    setError(err instanceof Error ? err.message : t("Không thể mở hồ sơ."));
                else
                    setNotice(t("Không thể đọc bản nháp. Bạn có thể nhập bản sao JSON trong trình chỉnh sửa."));
            }
            finally {
                if (!controller.signal.aborted)
                    setReady(true);
            }
        });
        const navigate = (event: MouseEvent) => {
            const link = (event.target as Element).closest('a[href^="#"]');
            const href = link?.getAttribute("href");
            if (!href || href.startsWith("#p="))
                return;
            event.preventDefault();
            document.getElementById(href.slice(1))?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        };
        document.addEventListener("click", navigate);
        return () => { controller.abort(); document.removeEventListener("click", navigate); };
    }, []);
    useEffect(() => { if (ready && !error)
        document.title = profile.name + t(" — Sơ yếu lý lịch"); }, [ready, error, profile.name]);
    useScrollReveal(ready && !error, profile);
    if (!ready)
        return <output className="loading-profile">{t("Đang mở sơ yếu lý lịch…")}</output>;
    if (error)
        return <main className="invalid-share"><FileText size={40}/><h1>{t("Không thể mở hồ sơ này.")}</h1><p>{t(error)}</p><button className="btn subtle" onClick={() => window.location.reload()}>{t("Tải lại hồ sơ")}</button></main>;
    const bio = profile.biography ?? emptyBiography();
    const personalRows = [...biographyFields.slice(0, 8).map(([key, label]) => [label, bio[key]] as const), ...educationDetails.map(([key, label]) => [label, bio[key] ?? ""] as const)];
    const characterRows = biographyFields.slice(8, 12).map(([key, label]) => [label, bio[key]] as const);
    const family = bio.family.filter(member => Object.values(member).some(value => typeof value==="string"&&value.trim()));
    const extra = bio.customFields.filter(row => row.value.trim());
    const certificates = (bio.certificates ?? []).filter(row => Object.values(row).some(value => typeof value==="string"&&value.trim()));
    const hasPersonal = personalRows.some(([, value]) => value.trim()) || certificates.length > 0;
    const hasCharacter = characterRows.some(([, value]) => value.trim());
    const hasLife = Boolean(bio.maritalStatus.trim() || bio.health.trim());
    const hasFamily = Boolean(family.length || bio.familyNotes.trim());
    const hasExtra = Boolean(extra.length || bio.notes.trim());
    const owner = !shared && !preview;
    return <>
  <a href="#bio-main" className="skip">{t("Đến nội dung")}</a>
  <PortfolioHeader portfolioHref={portfolioHref} profile={sourceProfile}/>
  <main className="shell bio-main" id="bio-main">
   {profile.biographyVisible === false ? <div className="biography-hidden"><FileText size={32}/><h1>{t("Sơ yếu lý lịch đang ẩn.")}</h1><p>{owner ? t("Bạn có thể bật lại tại Chỉnh sửa → Sơ yếu lý lịch.") : t("Nội dung này hiện không được hiển thị.")}</p><a className="btn subtle" href={portfolioHref}>Xem portfolio <ArrowUpRight size={16}/></a></div> : <>
   <div className="bio-intro reveal"><p className="eyebrow"><span className="live-dot"/>{t(" HỒ SƠ CÁ NHÂN")}</p><h1>{t("Sơ yếu ")}<span>{t("lý lịch.")}</span></h1><p>{t("Một góc nhìn đầy đủ hơn về con người phía sau những dòng code.")}</p></div>
   <div className="bio-layout">
    <aside className="bio-sidebar"><div className="bio-identity reveal" data-reveal="left"><ProfileAvatar name={profile.name} photo={profile.avatar}/><p className="eyebrow">{t("XIN CHÀO, TÔI LÀ")}</p><h2>{profile.name}</h2><p className="bio-role">{profile.role}</p><div className="bio-identity-contact">{profile.location.trim() && <p><MapPin size={15}/>{profile.location}</p>}<a href={"mailto:" + profile.email}><Mail size={15}/>{profile.email}</a></div><a className="bio-portfolio-link" href={portfolioHref}>{t("Khám phá portfolio ")}<ArrowUpRight size={16}/></a><CvExportButton profile={sourceProfile} className="bio-cv-export"/></div>
     <nav className="bio-nav" aria-label={t("Các phần sơ yếu lý lịch")}>
      {(hasPersonal) && <a href="#personal">01 <span>{t("Thông tin cá nhân")}</span></a>}
      {(hasCharacter) && <a href="#character">02 <span>{t("Con người & đam mê")}</span></a>}
      {(hasLife) && <a href="#life">03 <span>{t("Cuộc sống & sức khỏe")}</span></a>}
      {(hasFamily) && <a href="#family">04 <span>{t("Gia đình")}</span></a>}
      {(hasExtra) && <a href="#extra">05 <span>{t("Thông tin bổ sung")}</span></a>}
     </nav>
    </aside>
    <div className="bio-sections" data-reveal-group>
     {(hasPersonal) && <Card id="personal" number="01" title={t("Thông tin cá nhân")} icon={<UserRound size={21}/>}><Details rows={personalRows}/>{certificates.length > 0 && <section className="bio-certificates" aria-labelledby="certificates-title"><h3 id="certificates-title">{t("Chứng chỉ")}</h3><div>{certificates.map((certificate, index) => <article className="bio-certificate" key={index}>{certificate.name.trim() && <h4>{certificate.name}</h4>}{certificate.issuer.trim() && <p>{certificate.issuer}</p>}{certificate.date.trim() && <p className="bio-certificate-date">{certificate.date}</p>}{safeUrl(certificate.url) && <a href={safeUrl(certificate.url)} target="_blank" rel="noopener noreferrer">{t("Xem chứng chỉ ")}<ArrowUpRight size={14}/></a>}</article>)}</div></section>}</Card>}
     {(hasCharacter) && <Card id="character" number="02" title={t("Con người & đam mê")} icon={<Fingerprint size={21}/>}><Details rows={characterRows}/></Card>}
     {(hasLife) && <Card id="life" number="03" title={t("Cuộc sống & sức khỏe")} icon={<Heart size={21}/>}><Details rows={[[t("Tình trạng hôn nhân"), bio.maritalStatus], [t("Sức khỏe"), bio.health]]}/></Card>}
     {(hasFamily) && <Card id="family" number="04" title={t("Gia đình")} icon={<UsersRound size={21}/>}>{bio.familyNotes.trim() && <p className="bio-prose">{bio.familyNotes}</p>}{family.length > 0 && <div className="bio-family">{family.map((member, index) => <article className="bio-family-member" key={index}>{(member.name.trim() || member.relationship.trim()) && <div className="bio-family-title">{member.name.trim() && <h3>{member.name}</h3>}{member.relationship.trim() && <span>{member.relationship}</span>}</div>}<Details rows={[[t("Năm sinh"), member.birthYear], [t("Nghề nghiệp"), member.occupation], [t("Học vấn"), member.education ?? ""], [t("Thông tin thêm"), member.notes]]}/></article>)}</div>}</Card>}
     {(hasExtra) && <Card id="extra" number="05" title={t("Thông tin bổ sung")} icon={<FileText size={21}/>}>{bio.notes.trim() && <p className="bio-prose">{bio.notes}</p>}{extra.length > 0 && <Details rows={extra.map(row => [row.label.trim(), row.value])}/>}</Card>}
     {!hasPersonal && !hasCharacter && !hasLife && !hasFamily && !hasExtra && <div className="bio-card"><FileText className="mint" size={30}/><h2 className="bio-empty-title">{t("Chưa có thông tin bổ sung.")}</h2><p className="bio-empty">{t("Bạn có thể tìm hiểu dự án và kinh nghiệm của ")}{profile.name}{t(" tại portfolio.")}</p><a className="btn subtle" href={portfolioHref}>Xem portfolio <ArrowUpRight size={16}/></a></div>}
    </div>
   </div>
   </>}
  </main>
  <footer className="shell footer"><span>© {new Date().getFullYear()} {profile.name}</span><span>{t("Mỗi người đều có một câu chuyện riêng.")}</span><a href={portfolioHref}>Portfolio ↗</a></footer>
  {owner && <div className="owner-bar"><span className="owner-label"><span className="live-dot"/>{t("SƠ YẾU LÝ LỊCH")}<small>{t("Bản nháp trên thiết bị này")}</small></span><div><button onClick={() => setPreview(true)}><Eye size={16}/><span>{t("Xem trước")}</span></button><button className="edit-button" onClick={() => setEditing(true)}><Pencil size={15}/>{t("Chỉnh sửa")}</button><button className="share-button" onClick={() => setShareOpen(true)}><Share2 size={15}/><span>{t("Gửi HR")}</span></button></div></div>}
  {preview && !shared && <button className="back-edit" onClick={() => setPreview(false)}><Pencil size={15}/>{t("Về trình chỉnh sửa")}</button>}
  {editing && !shared && <Editor open={editing} onOpenChange={setEditing} initialTab="biography" profile={sourceProfile} onSave={next => { setProfile(next); setNotice(t("Đã lưu sơ yếu lý lịch trên thiết bị này.")); }}/>}
  {shareOpen && !shared && <ShareDialog open={shareOpen} onOpenChange={setShareOpen} profile={sourceProfile}/>}
  {notice && <output className="status-message">{t(notice)}<button className="bio-dismiss" onClick={() => setNotice("")} aria-label={t("Đóng thông báo")}>{t("×")}</button></output>}
 </>;
}
