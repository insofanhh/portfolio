"use client";
import { Field } from "./editor-field";
import { useI18n } from "./i18n-provider";
import { biographyFields, educationDetails, type EnglishText, type Profile } from "@/lib/profile";
import styles from "./english-content-editor.module.css";

export function EnglishContentEditor({section,profile,onChange}:{section:string;profile:Profile;onChange:(profile:Profile)=>void}) {
 const {t}=useI18n();
 const fields=(source:object,labels:ReadonlyArray<readonly [string,string]>,update:(en:EnglishText)=>void)=>{
  const row=source as Record<string,unknown>,en=(row.en??{}) as EnglishText;
  return labels.map(([key,label])=><div key={key}><Field label={t(label)} value={en[key]??""} type={key==="cv"?"url":"text"} multiline={["intro","about","description","result","notes","value","interests","passions","personality","values","familyNotes"].includes(key)} onChange={value=>update({...en,[key]:value})}/>{typeof row[key]==="string"&&row[key]&&<p className={styles.source}><span>{t("Nội dung gốc:")}</span> <span lang="vi">{String(row[key])}</span></p>}</div>);
 };
 if(section==="profile")return <>{fields(profile,[["role","Vị trí chuyên môn"],["location","Địa điểm"],["intro","Giới thiệu ngắn"],["about","Về bạn"],["cv","Link CV tiếng Anh (không bắt buộc)"]],en=>onChange({...profile,en}))}</>;
 if(section==="projects")return <>{profile.projects.map((item,index)=><div className="editor-item" key={index}><h3 className={styles.heading}>{item.title}</h3>{fields(item,[["title","Tên dự án"],["category","Vai trò / Loại dự án"],["client","Khách hàng"],["description","Mô tả đóng góp"],["result","Kết quả / Điểm nổi bật"]],en=>onChange({...profile,projects:profile.projects.map((row,i)=>i===index?{...row,en}:row)}))}</div>)}</>;
 if(section==="experience")return <>{profile.experience.map((item,index)=><div className="editor-item" key={index}><h3 className={styles.heading}>{item.company}</h3>{fields(item,[["company","Công ty"],["role","Vị trí"],["period","Thời gian"],["description","Trách nhiệm và thành tựu"]],en=>onChange({...profile,experience:profile.experience.map((row,i)=>i===index?{...row,en}:row)}))}</div>)}</>;
 if(section==="biography"){
  const bio=profile.biography;
  if(!bio)return <p className="field-help">{t("Chưa có nội dung gốc. Hãy nhập thông tin tiếng Việt trước.")}</p>;
  return <>{fields(bio,[...biographyFields.filter(([key])=>key!=="phone"),...educationDetails],en=>onChange({...profile,biography:{...bio,en}}))}
   {bio.certificates?.map((item,index)=><div className="editor-item" key={index}><h3 className={styles.heading}>{item.name||t("Chứng chỉ")+" "+(index+1)}</h3>{fields(item,[["name","Tên chứng chỉ"],["issuer","Đơn vị cấp"],["date","Thời gian cấp"]],en=>onChange({...profile,biography:{...bio,certificates:bio.certificates?.map((row,i)=>i===index?{...row,en}:row)}}))}</div>)}
   {bio.family.map((item,index)=><div className="editor-item" key={index}><h3 className={styles.heading}>{item.name||t("Thành viên")+" "+(index+1)}</h3>{fields(item,[["relationship","Mối quan hệ"],["occupation","Nghề nghiệp"],["education","Học vấn"],["notes","Thông tin thêm"]],en=>onChange({...profile,biography:{...bio,family:bio.family.map((row,i)=>i===index?{...row,en}:row)}}))}</div>)}
   {bio.customFields.map((item,index)=><div className="editor-item" key={index}>{fields(item,[["label","Tên mục"],["value","Nội dung"]],en=>onChange({...profile,biography:{...bio,customFields:bio.customFields.map((row,i)=>i===index?{...row,en}:row)}}))}</div>)}
  </>;
 }
 return null;
}
