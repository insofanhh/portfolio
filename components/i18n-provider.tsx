"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { translate, type Locale } from "@/lib/i18n";
const Context=createContext({locale:"vi" as Locale,t:(text:string)=>text});
export function I18nProvider({locale,children}:{locale:Locale;children:ReactNode}) {
 const value=useMemo(()=>({locale,t:(text:string)=>translate(text,locale)}),[locale]);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useI18n(){return useContext(Context);}
