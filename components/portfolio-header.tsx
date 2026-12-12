import { Code2, ArrowUpRight } from "lucide-react";
import { CvExportButton } from "@/components/cv-export";
import type { Profile } from "@/lib/profile";
export function PortfolioHeader({portfolioHref,profile,ready=true}:{portfolioHref?:string;profile:Profile;ready?:boolean}) {
 const sectionHref=(section:string)=>{
  if(!portfolioHref)return "#"+section;
  // Legacy shares already use the hash for their payload.
  if(portfolioHref.includes("#p="))return portfolioHref.replace("#p=","?section="+section+"#p=");
  return portfolioHref+"#"+section;
 };
 return <header className="header"><a href={portfolioHref??"#main"} className="logo" aria-label="Về trang portfolio"><Code2 size={25}/><span>anhhv<i>.dev</i></span></a><nav aria-label="Điều hướng"><a href={sectionHref("about")}>Giới thiệu</a><a href={sectionHref("projects")}>Dự án</a><a href={sectionHref("experience")}>Kinh nghiệm</a></nav><div className="header-actions"><CvExportButton profile={profile} disabled={!ready} className="nav-cv-export" iconOnly/><a className="nav-contact" href={sectionHref("contact")}>Kết nối <ArrowUpRight size={17}/></a></div></header>;
}
