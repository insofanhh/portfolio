"use client";
import { useSyncExternalStore } from "react";
import { useI18n } from "./i18n-provider";
import { localePath, type PageKind } from "@/lib/i18n";
import styles from "./language-switch.module.css";
function subscribe(callback:()=>void){window.addEventListener("hashchange",callback);window.addEventListener("popstate",callback);return()=>{window.removeEventListener("hashchange",callback);window.removeEventListener("popstate",callback);};}
const snapshot=()=>window.location.search+window.location.hash;
const serverSnapshot=()=>"";
export function LanguageSwitch({page}:{page:PageKind}) {
 const {locale,t}=useI18n();const suffix=useSyncExternalStore(subscribe,snapshot,serverSnapshot);
 return <nav className={styles.switcher} aria-label={t("Ngôn ngữ")}>
  {(["vi","en"] as const).map(lang=><a key={lang} href={localePath(page,lang)+suffix} lang={lang} hrefLang={lang} aria-current={locale===lang?"page":undefined} aria-label={lang==="vi"?"Tiếng Việt":"English"} onClick={()=>{try{localStorage.setItem("portfolio-locale",lang);}catch{}}}>{lang.toUpperCase()}</a>)}
 </nav>;
}
