import type { Metadata } from "next";
import "../globals.css";
import { I18nProvider } from "@/components/i18n-provider";
export const metadata: Metadata = { metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL??"https://anhhv-dev.vercel.app"), title: "Portfolio Studio — IT", description: "Dự án, kỹ năng và hành trình của một kỹ sư phần mềm.", icons: { icon: "/favicon.svg" } };
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) { return <html lang="vi" className="dark"><body><I18nProvider locale="vi">{children}</I18nProvider></body></html>; }
