import type { Metadata } from "next";
import "../../globals.css";
import { I18nProvider } from "@/components/i18n-provider";
export const metadata:Metadata={metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL??"https://anhhv-dev.vercel.app"),title:"Anh Ha — Full-stack Developer",description:"Projects, skills and experience of a full-stack developer based in Hanoi, Vietnam.",icons:{icon:"/favicon.svg"}};
export default function Layout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en" className="dark"><body><I18nProvider locale="en">{children}</I18nProvider></body></html>;}
