"use client";
/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- The carousel viewport provides keyboard navigation without requiring a project link. */
/* oxlint-disable jsx-a11y/prefer-tag-over-role -- Carousel slides and controls use ARIA groups, rather than form fieldsets or document sections. */
import { useCallback, useId, useRef, useSyncExternalStore, type KeyboardEvent } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useI18n } from "./i18n-provider";
import { ProjectCover } from "./project-cover";
import { safeUrl, type Project } from "@/lib/profile";
import styles from "./featured-projects.module.css";

function ProjectCard({project,index}:{project:Project;index:number}) {
 const {t}=useI18n();
 return <article className={"project reveal project-"+(index%3)+" "+styles.card} data-project-index={index}>
  <ProjectCover project={project} index={index}/>
  <div className="project-info">
   <div className="project-title"><h3>{project.title}</h3>{safeUrl(project.url)&&<a href={safeUrl(project.url)} target="_blank" rel="noreferrer" aria-label={t("Xem ")+project.title}><ArrowUpRight size={22}/></a>}</div>
   {project.category.trim()&&<div className={styles.role}><span>{t("Vai trò:")}</span> {project.category}</div>}
   {project.client?.trim()&&<div className="project-client"><span>{t("Khách hàng:")}</span> {project.client}</div>}
   <p>{project.description}</p>
   <div className="tags">{project.tags.split(",").filter(tag=>tag.trim()).map((tag,i)=><span key={i}>{tag.trim()}</span>)}</div>
   {project.result.trim()&&<div className="project-result"><span className="live-dot"/>{project.result}</div>}
  </div>
 </article>;
}

function ProjectCarousel({projects}:{projects:Project[]}) {
 const {t}=useI18n(),id=useId(),viewport=useRef<HTMLDivElement|null>(null);
 const [emblaRef,api]=useEmblaCarousel({align:"start",containScroll:"trimSnaps",slidesToScroll:1,loop:false,duration:28,inViewThreshold:.5,breakpoints:{"(prefers-reduced-motion: reduce)":{duration:0}}});
 const attach=useCallback((node:HTMLDivElement|null)=>{viewport.current=node;emblaRef(node);},[emblaRef]);
 const subscribe=useCallback((notify:()=>void)=>{
  if(!api)return()=>{};
  api.on("select",notify).on("reInit",notify).on("settle",notify);
  return()=>{api.off("select",notify).off("reInit",notify).off("settle",notify);};
 },[api]);
 const serverSnapshot=useCallback(()=>`0:${Math.max(1,projects.length-2)}:3:0:1`,[projects.length]);
 const snapshot=useCallback(()=>{
  if(!api)return serverSnapshot();
  const gap=parseFloat(getComputedStyle(api.containerNode()).columnGap)||0;
  const size=api.slideNodes()[0]?.offsetWidth??api.rootNode().clientWidth;
  const visible=Math.max(1,Math.round((api.rootNode().clientWidth+gap)/(size+gap)));
  const count=Math.max(1,Math.min(api.scrollSnapList().length,projects.length-visible+1));
  const index=Math.min(api.selectedScrollSnap(),count-1);
  return [index,count,visible,Number(index>0&&api.canScrollPrev()),Number(index<count-1&&api.canScrollNext())].join(":");
 },[api,projects.length,serverSnapshot]);
 const [selected,snaps,visible,canPrev,canNext]=useSyncExternalStore(subscribe,snapshot,serverSnapshot).split(":").map(Number);
 const end=Math.min(selected+visible,projects.length);
 const keyboard=(event:KeyboardEvent<HTMLElement>)=>{
  if(event.altKey||event.ctrlKey||event.metaKey||!api)return;
  const target=event.target as HTMLElement;
  if(target.isContentEditable||target.closest("input,textarea,select"))return;
  if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
  event.preventDefault();
  if(target.closest("[data-featured-slide]"))viewport.current?.focus({preventScroll:true});
  if(event.key==="ArrowLeft")api.scrollPrev();
  else if(event.key==="ArrowRight")api.scrollNext();
  else api.scrollTo(event.key==="Home"?0:snaps-1);
 };
 return <section className={styles.carousel} aria-label={t("Dự án nổi bật")} aria-roledescription={t("Danh sách trượt")} onKeyDownCapture={keyboard} data-featured-carousel data-selected={selected} data-visible={visible} data-snap-count={snaps}>
  <div id={id} className={styles.viewport} ref={attach} tabIndex={0} role="group" aria-label={t("Vuốt hoặc dùng phím mũi tên để xem dự án")}>
   <div className={"projects-grid "+styles.track} data-reveal-group>
    {projects.map((project,index)=><div className={styles.slide} key={index} data-featured-slide inert={index<selected||index>=end} role="group" aria-roledescription={t("Thẻ dự án")} aria-label={`${index+1} / ${projects.length}: ${project.title}`}><ProjectCard project={project} index={index}/></div>)}
   </div>
  </div>
  <div className={styles.controls} role="group" aria-label={t("Điều hướng dự án")}>
   <button className={styles.arrow} type="button" aria-label={t("Dự án trước")} aria-controls={id} disabled={!canPrev} onClick={()=>api?.scrollPrev()}><ArrowLeft size={22}/></button>
   <div className={styles.pagination}>
    <div className={styles.dots} role="group" aria-label={t("Vị trí dự án")}>
     {Array.from({length:snaps},(_,index)=><button type="button" key={index} className={styles.dot} aria-label={t("Hiển thị dự án từ vị trí")+" "+(index+1)} aria-current={selected===index?"true":undefined} aria-controls={id} onClick={()=>api?.scrollTo(index)}><span/></button>)}
    </div>
    <span className={styles.count} aria-hidden="true">{String(selected+1).padStart(2,"0")}–{String(end).padStart(2,"0")} / {String(projects.length).padStart(2,"0")}</span>
   </div>
   <button className={styles.arrow} type="button" aria-label={t("Dự án tiếp theo")} aria-controls={id} disabled={!canNext} onClick={()=>api?.scrollNext()}><ArrowRight size={22}/></button>
  </div>
  <output className="sr-only" aria-live="polite" aria-atomic="true">{t("Đang hiển thị dự án")} {selected+1}–{end} / {projects.length}</output>
 </section>;
}

export function FeaturedProjects({projects}:{projects:Project[]}) {
 if(projects.length>3)return <ProjectCarousel projects={projects}/>;
 return <div className="projects-grid" data-reveal-group>{projects.map((project,index)=><ProjectCard key={index} project={project} index={index}/>)}</div>;
}
