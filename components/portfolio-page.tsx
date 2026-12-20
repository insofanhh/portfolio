"use client";
import { localizedProfile, localePath } from "@/lib/i18n";
import { useI18n } from "@/components/i18n-provider";
import { useEffect, useState, useMemo } from "react";
import styles from "@/app/page.module.css";
import { ArrowUpRight, ArrowDown, Code2, GitBranch, Briefcase, MapPin, Mail, Download, Pencil, Share2, Eye, Terminal, Sparkles } from "lucide-react";
import { initial, safeUrl, projectLogosFor, type Profile } from "@/lib/profile";
import { Editor, ShareDialog } from "@/components/portfolio-editor";
import { HeroPortrait } from "@/components/hero-portrait";
import { ToolIcon } from "@/components/tool-icon";
import { PortfolioHeader } from "@/components/portfolio-header";
import { ProjectLogoStrip } from "@/components/project-logo-strip";
import { FeaturedProjects } from "@/components/featured-projects";
import { useScrollReveal } from "@/components/use-scroll-reveal";
import { Toolkit } from "@/components/toolkit";
import { DRAFT_KEY, validateProfile, decodeProfile, fetchSharedProfile, profilePageHref } from "@/lib/sharing";
export default function Home() {
    const { t, locale } = useI18n();
    const [sourceProfile, setProfile] = useState<Profile>(initial);
    const profile = useMemo(()=>localizedProfile(sourceProfile,locale),[sourceProfile,locale]);
    const [editing, setEditing] = useState(false);
    const [preview, setPreview] = useState(false);
    const [shared, setShared] = useState(false);
    const [ready, setReady] = useState(false);
    const [shareOpen, setShareOpen] = useState(false);
    const [invalid, setInvalid] = useState(false);
    const [shareError, setShareError] = useState("");
    const [biographyHref, setBiographyHref] = useState<string>(localePath("bio",locale));
    const [notice, setNotice] = useState("");
    useEffect(() => {
        setBiographyHref(profilePageHref(localePath("bio",locale), window.location.search, window.location.hash));
        const controller = new AbortController();
        const shortId = new URLSearchParams(window.location.search).get("s");
        const isShared = shortId !== null || window.location.hash.startsWith("#p=");
        setShared(isShared);
        setPreview(isShared);
        const loadProfile = async () => {
            try {
                if (shortId !== null) {
                    const loaded = await fetchSharedProfile(shortId, controller.signal);
                    if (!controller.signal.aborted)
                        setProfile(loaded);
                }
                else if (window.location.hash.startsWith("#p=")) {
                    setProfile(decodeProfile(window.location.hash.slice(3)));
                }
                else {
                    const raw = localStorage.getItem(DRAFT_KEY);
                    if (raw)
                        setProfile(validateProfile(JSON.parse(raw)));
                }
            }
            catch (error) {
                if (controller.signal.aborted)
                    return;
                if (isShared) {
                    setInvalid(true);
                    setShareError(error instanceof Error ? error.message : t("Không thể mở hồ sơ."));
                }
                else {
                    setNotice(t("Không thể đọc bản nháp trên trình duyệt này. Bạn có thể nhập bản sao JSON."));
                }
            }
            finally {
                if (!controller.signal.aborted)
                    setReady(true);
            }
        };
        void loadProfile();
        const navigate = (event: MouseEvent) => { const a = (event.target as Element).closest('a[href^="#"]'); if (!a)
            return; const href = a.getAttribute("href"); if (!href || href.startsWith("#p="))
            return; event.preventDefault(); if (href === "#")
            window.scrollTo({ top: 0, behavior: "smooth" });
        else
            document.getElementById(href.slice(1))?.scrollIntoView({ behavior: "smooth" }); };
        document.addEventListener("click", navigate);
        return () => { controller.abort(); document.removeEventListener("click", navigate); };
    }, []);
    useEffect(() => {
        if (!ready || invalid)
            return;
        const section = new URLSearchParams(window.location.search).get("section") || window.location.hash.slice(1);
        if (!["about", "projects", "experience", "contact"].includes(section))
            return;
        const frame = requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: "instant" }));
        return () => cancelAnimationFrame(frame);
    }, [ready, invalid]);
    useEffect(() => { if (ready)
        document.title = profile.name + " — " + profile.role; }, [profile, ready]);
    useEffect(() => { if (!notice)
        return; const timer = setTimeout(() => setNotice(""), 6000); return () => clearTimeout(timer); }, [notice]);
    useEffect(() => {
        if (!ready || shared)
            return;
        const context = (document as Document & {
            modelContext?: {
                registerTool: (tool: unknown, options: {
                    signal: AbortSignal;
                }) => unknown;
            };
        }).modelContext;
        if (!context?.registerTool)
            return;
        const lifecycle = new AbortController();
        try {
            Promise.resolve(context.registerTool({ name: "start_portfolio_editing", description: "Open the portfolio editor. Does not save or share changes.", inputSchema: { type: "object", properties: {}, additionalProperties: false }, annotations: { readOnlyHint: false }, execute(input: unknown) { if (!input || typeof input !== "object" || Object.keys(input).length)
                    throw new Error("Expected empty object"); setEditing(true); return new Promise(resolve => requestAnimationFrame(() => resolve({ editor: "open" }))); } }, { signal: lifecycle.signal })).catch(() => { });
        }
        catch { }
        return () => lifecycle.abort();
    }, [ready, shared]);
    useScrollReveal(ready && !invalid, profile);
    if (invalid)
        return <main className="invalid-share"><Code2 size={40}/><h1>{t("Không thể mở hồ sơ này.")}</h1><p>{t(shareError) || t("Link có thể bị thiếu hoặc không hợp lệ. Hãy kiểm tra lại với người gửi.")}</p><button className="btn subtle" onClick={() => window.location.reload()}>{t("Tải lại hồ sơ")}</button></main>;
    return <>{!ready && <div className="loading-profile" role="status">{t("Đang mở hồ sơ…")}</div>}<a href="#main" className="skip">{t("Đến nội dung")}</a><div className="scroll-progress"/>
 <PortfolioHeader profile={sourceProfile} ready={ready}/>
 <main id="main">
 <section className="hero shell"><div className="hero-content"><div className="eyebrow"><span className="live-dot"/>{profile.available ? t("SẴN SÀNG CHO CƠ HỘI MỚI") : t("LUÔN SẴN SÀNG KẾT NỐI")}</div><p className={"hello " + styles.greeting}><span className={styles.greetingText}>{t("Xin chào, tôi là ")}{profile.name}</span><Terminal className={styles.greetingIcon} size={20} aria-hidden="true"/></p><h1>Code with logic.<br /><span>Create with passion.</span></h1><div className="role"><span /> {profile.role}</div><p className="hero-intro">{profile.intro}</p><div className="hero-actions"><a href="#projects" className="btn primary">{t("Khám phá dự án ")}<ArrowUpRight size={19}/></a><a href={safeUrl(profile.cv) || "#experience"} className="btn subtle" target={safeUrl(profile.cv) ? "_blank" : undefined} rel="noreferrer">{safeUrl(profile.cv) ? <Download size={17}/> : <ArrowDown size={17}/>} {safeUrl(profile.cv) ? t("Xem CV") : t("Xem kinh nghiệm")}</a></div><div className="hero-location"><MapPin size={14}/>{profile.location}<span className="tiny-line"/>{t("Làm việc từ xa & tại văn phòng")}</div></div>
 <div className="hero-visual" aria-label={t("Đoạn mã giới thiệu lập trình viên")}><div className="orbit orbit-one"/><div className="orbit orbit-two"/><span className="floating-label label-react"><ToolIcon name="React" size={19}/> React</span><span className="floating-label label-ts"><ToolIcon name="TypeScript" size={18}/> <span>TypeScript</span></span><div className="code-window"><div className="code-toolbar"><div className="window-dots"><b /><b /><b /></div><span>developer.ts</span><Code2 size={15}/></div><div className="code-content"><div className="code-body"><div><em>01</em><span className="violet">const</span> developer = {"{"}</div><div><em>02</em>  name: <span className="mint">&quot;{profile.name}&quot;</span>,</div><div><em>03</em>  role: <span className="mint">&quot;{profile.role}&quot;</span>,</div><div><em>04</em>  mindset: [</div><div><em>05</em>    <span className="orange">&quot;Stay curious&quot;</span>,</div><div><em>06</em>    <span className="orange">&quot;Build with purpose&quot;</span>,</div><div><em>07</em>    <span className="orange">&quot;Never stop learning&quot;</span></div><div><em>08</em>  ],</div><div><em>09</em>  nextChapter: <span className="violet">await</span> <span className="blue">connect</span>()</div><div><em>10</em>{"}"};</div><div className="code-comment"><em>11</em>{"// Let's build something meaningful."}</div></div><HeroPortrait name={profile.name} photo={profile.avatar}/></div><div className="code-footer"><span><span className="live-dot"/> All systems operational</span><span>UTF-8</span></div></div><div className="commit-card"><span className="commit-icon"><Terminal size={20}/></span><div>Ideas → real products<small>{t("Mỗi dòng code, một giá trị.")}</small></div><Sparkles size={18}/></div></div>
 <div className="hero-bottom"><span>{t("THIẾT KẾ CÓ CHỦ ĐÍCH. LẬP TRÌNH BẰNG ĐAM MÊ.")}</span><a href="#about">{t("Cuộn để khám phá ")}<ArrowDown size={16}/></a></div></section>
 <Toolkit skills={profile.skills}/>
 <section id="about" className="section shell"><div className="section-heading reveal"><div><p className="eyebrow">{t("01 / MỘT CHÚT VỀ TÔI")}</p><h2>{t("Hơn cả những")}<br />{t("dòng ")}<span>code.</span></h2></div><span className="section-note">{t("TƯ DUY SẢN PHẨM.")}<br />{t("TINH THẦN KỸ SƯ.")}</span></div><div className="about-grid"><div className="reveal" data-reveal="left"><p className="body-copy">{profile.about}</p><div className="socials">{safeUrl(profile.github) && <a href={safeUrl(profile.github)} target="_blank" rel="noreferrer"><GitBranch size={18}/>GitHub <ArrowUpRight size={15}/></a>}{safeUrl(profile.linkedin) && <a href={safeUrl(profile.linkedin)} target="_blank" rel="noreferrer"><Briefcase size={18}/>LinkedIn <ArrowUpRight size={15}/></a>}<a href="#contact"><Mail size={18}/>{t("Liên hệ ")}<ArrowUpRight size={15}/></a></div></div><div className="about-stats" data-reveal-group><div className="reveal"><strong>{profile.years}</strong><span>{t("Năm kinh nghiệm")}</span></div><div className="reveal"><strong>{String(profile.projects.length).padStart(2, "0")}</strong><span>{t("Dự án nổi bật")}</span></div><div className="stat-wide reveal"><Code2 /><span>{t("Luôn học hỏi.")}<br /><b>{t("Luôn tiến về phía trước.")}</b></span></div></div></div></section>
 <section id="projects" className="section shell"><div className="section-heading reveal"><div><p className="eyebrow">{t("02 / DỰ ÁN NỔI BẬT")}</p><h2>{t("Ý tưởng thành ")}<span>{t("hiện thực.")}</span></h2></div><span className="section-note">{t("MỘT VÀI SẢN PHẨM")}<br />{t("TÔI ĐÃ XÂY DỰNG.")}</span></div><FeaturedProjects projects={profile.projects}/><ProjectLogoStrip items={projectLogosFor(profile)}/></section>
 <section id="experience" className="section shell"><div className="section-heading reveal"><div><p className="eyebrow">{t("03 / HÀNH TRÌNH")}</p><h2>{t("Không ngừng ")}<span>{t("phát triển.")}</span></h2></div></div><div className="experience-layout"><div className="experience-intro reveal" data-reveal="left"><p>{t("Mỗi trải nghiệm là một cơ hội để xây dựng tốt hơn.")}</p><a href="#contact">{t("Cùng viết chương tiếp theo ")}<ArrowUpRight size={17}/></a></div><div className="timeline" data-reveal-group>{profile.experience.map((e, i) => <article className="reveal" key={i}><span className="timeline-dot"/><div className="timeline-meta">{e.company}<span>{e.period}</span></div><h3>{e.role}</h3><p>{e.description}</p></article>)}</div></div></section>
 <section className="section shell"><div className="section-heading reveal"><div><p className="eyebrow">{t("04 / CÔNG CỤ & KỸ NĂNG")}</p><h2>{t("Đúng công cụ.")}<br /><span>{t("Đúng giải pháp.")}</span></h2></div><p className="skill-description">{t("Công nghệ thay đổi mỗi ngày.")}<br />{t("Tư duy giải quyết vấn đề luôn ở lại.")}</p></div><div className="skills" data-reveal-group>{profile.skills.split(",").filter(s => s.trim()).map((s, i) => <div className="reveal" key={i}><ToolIcon name={s} size={24}/><span>{s.trim()}</span><small>{String(i + 1).padStart(2, "0")}</small></div>)}</div></section>
 <section id="contact" className="contact shell reveal"><p className="eyebrow"><span className="live-dot"/> LET'S BUILD SOMETHING GREAT</p><h2>{t("Chương tiếp theo,")}<br /><span>{t("cùng bạn.")}</span><ArrowUpRight className="contact-arrow"/></h2><div className="contact-bottom"><p>{t("Bạn đang tìm một người đồng đội?")}<br />{t("Tôi luôn sẵn sàng lắng nghe.")}</p><a className="btn primary" href={"mailto:" + profile.email}>{t("Bắt đầu cuộc trò chuyện ")}<ArrowUpRight size={19}/></a></div><a className="email-link" href={"mailto:" + profile.email}>{profile.email} <ArrowUpRight size={18}/></a></section>
 </main><footer className="shell footer"><span>© {new Date().getFullYear()} {profile.name}</span>{profile.biographyVisible !== false && <a href={biographyHref}>{t("Sơ yếu lý lịch ↗")}</a>}<a href="#">{t("Về đầu trang ↑")}</a></footer>
 {ready && !preview && !shared && <div className="owner-bar"><span className="owner-label"><span className="live-dot"/>PORTFOLIO STUDIO <small>{t("Bản nháp trên thiết bị này")}</small></span><div><button onClick={() => setPreview(true)}><Eye size={16}/><span>{t("Xem trước")}</span></button><button onClick={() => setEditing(true)} className="edit-button"><Pencil size={15}/>{t("Chỉnh sửa")}</button><button className="share-button" onClick={() => setShareOpen(true)}><Share2 size={15}/><span>{t("Gửi HR")}</span></button></div></div>}
 {preview && !shared && <button className="back-edit" onClick={() => setPreview(false)}><Pencil size={15}/>{t("Về trình chỉnh sửa")}</button>}
 {editing && !shared && <Editor open={editing} onOpenChange={setEditing} profile={sourceProfile} onSave={p => { setProfile(p); setNotice(t("Đã lưu thay đổi trên thiết bị này.")); }}/>}
 {shareOpen && !shared && <ShareDialog open={shareOpen} onOpenChange={setShareOpen} profile={sourceProfile}/>}
 {notice && <div className="status-message" role="status">{t(notice)}</div>}
 </>;
}
