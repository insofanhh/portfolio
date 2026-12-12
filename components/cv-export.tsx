"use client";
import { useEffect, useId, useRef, useState, type SubmitEvent } from "react";
import { Download, FileText, LoaderCircle, Check } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/editor-field";
import type { Profile } from "@/lib/profile";
import type { CvOptions } from "@/lib/cv-pdf";

function portfolioUrl() {
 if(typeof window==="undefined"||["localhost","127.0.0.1","[::1]"].includes(window.location.hostname))return "";
 const id=new URLSearchParams(window.location.search).get("s");
 return window.location.origin+"/"+(id&&/^[A-Za-z0-9_-]{22}$/.test(id)?"?s="+id:"");
}
function defaultOptions(profile:Profile): CvOptions {
 return {role:profile.role,summary:profile.about.trim()||profile.intro,portfolioUrl:portfolioUrl(),includePhoto:false,includeEducation:true,includeCertificates:true,includeOtherProjects:true};
}
function useCvDownload() {
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(false);
 const abortRef=useRef<AbortController|null>(null),mounted=useRef(false),busyRef=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;abortRef.current?.abort();};},[]);
 const run=async(profile:Profile,options:CvOptions)=>{
  if(busyRef.current)return;
  busyRef.current=true;
  const controller=new AbortController();abortRef.current=controller;setBusy(true);setError("");setDone(false);
  try{
   const {createCvPdf}=await import("@/lib/cv-pdf");controller.signal.throwIfAborted();
   const result=await createCvPdf(profile,options,controller.signal);
   const buffer=new ArrayBuffer(result.bytes.byteLength);new Uint8Array(buffer).set(result.bytes);
   const url=URL.createObjectURL(new Blob([buffer],{type:"application/pdf"}));
   const link=document.createElement("a");link.href=url;link.download=result.filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
   if(mounted.current)setDone(true);
  }catch(err){if(mounted.current&&!controller.signal.aborted)setError(err instanceof Error?err.message:"Chưa tạo được PDF. Vui lòng thử lại.");}
  finally{busyRef.current=false;if(mounted.current)setBusy(false);}
 };
 return {run,busy,error,done,clearDone:()=>setDone(false)};
}
function CvExportForm({profile}:{profile:Profile}) {
 const [options,setOptions]=useState<CvOptions>(()=>defaultOptions(profile));
 const {run,busy,error,done,clearDone}=useCvDownload();const id=useId();
 const update=<K extends keyof CvOptions>(key:K,value:CvOptions[K])=>{setOptions(previous=>({...previous,[key]:value}));clearDone();};
 const download=(event:SubmitEvent<HTMLFormElement>)=>{event.preventDefault();event.stopPropagation();void run(profile,options);};
 return <form onSubmit={download} className="cv-export-form"><div className="cv-export-scroll"><div className="cv-format-note"><FileText size={22}/><div><b>CV ngành Công nghệ thông tin</b><span>A4 · Một cột · Văn bản chọn được · Font tiếng Việt</span></div></div>
 <Field label="Vị trí ứng tuyển" value={options.role} onChange={value=>update("role",value)} required/>
 <Field label="Tóm tắt chuyên môn trong CV" value={options.summary} onChange={value=>update("summary",value)} multiline/>
 <Field label="Website / portfolio (không bắt buộc)" type="url" value={options.portfolioUrl} onChange={value=>update("portfolioUrl",value)}/>
 <p className="field-help">CV lấy thông tin liên hệ, kỹ năng, kinh nghiệm và dự án từ hồ sơ hiện tại. Kinh nghiệm được xếp mới nhất trước theo năm đã khai báo. Các chỉnh sửa trong hộp này chỉ áp dụng cho PDF.</p>
 <div className="cv-export-checks">
 {profile.avatar&&<div><Checkbox id={id+"-photo"} checked={options.includePhoto} onCheckedChange={checked=>update("includePhoto",checked)}/><label htmlFor={id+"-photo"}>Kèm ảnh đại diện</label></div>}
 {profile.biographyVisible!==false&&[profile.biography?.education,profile.biography?.educationPeriod,profile.biography?.educationMajor,profile.biography?.educationGrade].some(value=>value?.trim())&&<div><Checkbox id={id+"-education"} checked={options.includeEducation} onCheckedChange={checked=>update("includeEducation",checked)}/><label htmlFor={id+"-education"}>Kèm học vấn đã khai báo</label></div>}
 {profile.biographyVisible!==false&&profile.biography?.certificates?.some(item=>Object.values(item).some(value=>value.trim()))&&<div><Checkbox id={id+"-certificates"} checked={options.includeCertificates!==false} onCheckedChange={checked=>update("includeCertificates",checked)}/><label htmlFor={id+"-certificates"}>Kèm chứng chỉ đã khai báo</label></div>}
 {!!profile.projectLogos?.some(item=>item.name.trim())&&<div><Checkbox id={id+"-projects"} checked={options.includeOtherProjects} onCheckedChange={checked=>update("includeOtherProjects",checked)}/><label htmlFor={id+"-projects"}>Kèm các dự án khác đã tham gia</label></div>}
 </div></div>
 {error&&<p className="form-error" role="alert">{error}</p>}
 <div className="cv-export-footer"><div>{busy?<output className="field-help">Đang dàn trang và tạo PDF…</output>:done?<output className="cv-export-done"><Check size={15}/>Đã tạo CV PDF.</output>:<p className="field-help">Xuất từ dữ liệu đang hiển thị.</p>}</div><button className="btn primary" type="submit" disabled={busy}>{busy?<LoaderCircle className="cv-export-spinner" size={17}/>:<Download size={17}/>} {busy?"Đang tạo PDF…":"Tải CV PDF"}</button></div>
 </form>;
}
export function CvExportButton({profile,disabled=false,className="",iconOnly=false,customize=false}:{profile:Profile;disabled?:boolean;className?:string;iconOnly?:boolean;customize?:boolean}) {
 const [open,setOpen]=useState(false);
 const {run,busy,error,done}=useCvDownload();
 const label=customize?"Xuất CV PDF":"Tải CV PDF";
 return <><button type="button" className={"btn subtle cv-export-button "+className} disabled={disabled||busy} aria-label={busy?"Đang tạo CV PDF":label} aria-busy={busy} title={iconOnly?label:undefined} onClick={()=>customize?setOpen(true):void run(profile,defaultOptions(profile))}>{busy?<LoaderCircle className="cv-export-spinner" size={17}/>:<Download size={17}/>}<span className={iconOnly?"sr-only":undefined}>{busy?"Đang tạo PDF…":label}</span></button>
 {!customize&&error&&<p className="status-message cv-download-error" role="alert">{error} Bấm Tải CV PDF để thử lại.</p>}
 {!customize&&busy&&<output className="sr-only">Đang tạo CV PDF…</output>}
 {!customize&&done&&<output className="sr-only">Đã tải CV PDF.</output>}
 {customize&&open&&<Dialog open={open} onOpenChange={setOpen}><DialogContent className="cv-export-dialog"><DialogTitle className="editor-title">Một bản CV rõ ràng, sẵn sàng gửi HR.</DialogTitle><DialogDescription>Thông tin chuyên môn được dàn trang tự động thành PDF A4.</DialogDescription><CvExportForm profile={profile}/></DialogContent></Dialog>}</>;
}
