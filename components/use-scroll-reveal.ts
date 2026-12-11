"use client";
import { useEffect } from "react";

/** Progressive, one-time entrance animations with per-row stagger. */
export function useScrollReveal(enabled: boolean, contentKey: unknown) {
 useEffect(()=>{
  if(!enabled)return;
  const elements=Array.from(document.querySelectorAll<HTMLElement>("main .reveal"));
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  const show=(element:HTMLElement)=>{
   element.classList.remove("reveal-pending");
   element.classList.add("visible");
  };
  if(motion.matches||typeof IntersectionObserver==="undefined"){
   elements.forEach(show);return;
  }
  const stagger=()=>{
   const groups=new Map<Element,Map<number,number>>();
   elements.forEach(element=>{
    const group=element.closest("[data-reveal-group]");
    let order=0;
    if(group){
     let rows=groups.get(group);if(!rows){rows=new Map();groups.set(group,rows);}
     const row=Math.round(element.getBoundingClientRect().top/8);
     order=rows.get(row)??0;rows.set(row,order+1);
    }
    element.style.setProperty("--reveal-delay",Math.min(order,3)*90+"ms");
   });
  };
  stagger();
  const observer=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{
    if(!entry.isIntersecting)return;
    show(entry.target as HTMLElement);observer.unobserve(entry.target);
   });
  },{threshold:0,rootMargin:"0px 0px -48px 0px"});
  const pending=elements.filter(element=>!element.classList.contains("visible"));
  pending.forEach(element=>element.classList.add("reveal-pending"));
  const frame=requestAnimationFrame(()=>pending.forEach(element=>observer.observe(element)));
  let resizeFrame=0;
  const resize=()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(stagger);};
  const reduced=()=>{
   if(!motion.matches)return;
   cancelAnimationFrame(frame);observer.disconnect();elements.forEach(show);
  };
  const focus=(event:FocusEvent)=>{
   const element=event.target instanceof Element?event.target.closest<HTMLElement>(".reveal"):null;
   if(element){show(element);observer.unobserve(element);}
  };
  motion.addEventListener("change",reduced);
  window.addEventListener("resize",resize);
  document.addEventListener("focusin",focus);
  return()=>{
   cancelAnimationFrame(frame);cancelAnimationFrame(resizeFrame);observer.disconnect();
   motion.removeEventListener("change",reduced);window.removeEventListener("resize",resize);document.removeEventListener("focusin",focus);
   pending.forEach(element=>element.classList.remove("reveal-pending"));
  };
 },[enabled,contentKey]);
}
