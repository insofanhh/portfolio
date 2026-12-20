import type { Metadata } from "next";
import { BiographyPage } from "@/components/biography-page";
export const metadata: Metadata = { title: "Sơ yếu lý lịch — Portfolio Studio", description: "Thông tin cá nhân và câu chuyện phía sau portfolio.",alternates:{canonical:"/so-yeu-ly-lich",languages:{vi:"/so-yeu-ly-lich",en:"/en/profile"}} };
export default function Page() { return <BiographyPage/>; }
