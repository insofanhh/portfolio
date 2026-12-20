import type { Metadata } from "next";
import { BiographyPage } from "@/components/biography-page";
export const metadata:Metadata={title:"Personal Profile — Anh Ha",description:"Education, certificates and the person behind the portfolio.",alternates:{canonical:"/en/profile",languages:{vi:"/so-yeu-ly-lich",en:"/en/profile"}}};
export default function Page(){return <BiographyPage/>;}
