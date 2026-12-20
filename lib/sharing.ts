import LZString from "lz-string";
import { safeUrl, validAvatar, validProjectLogoImage, validProjectCover, PROJECT_COVERS_TOTAL_MAX_LENGTH, PROJECT_LOGOS_TOTAL_MAX_LENGTH, biographyFields, educationDetails, profileEnglishKeys, projectEnglishKeys, experienceEnglishKeys, emptyBiography, type Biography, type Profile } from "./profile";
export function validateEnglish(input:unknown,keys:readonly string[]) {
 if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("Bản dịch tiếng Anh không hợp lệ.");
 const result:Record<string,string>={};
 for(const [key,value] of Object.entries(input)){
  if(!keys.includes(key)||typeof value!=="string"||value.length>5000)throw new Error("Bản dịch tiếng Anh không hợp lệ: "+key);
  if(key==="cv"&&value&&!safeUrl(value))throw new Error("Liên kết phải bắt đầu bằng https:// hoặc http://.");
  result[key]=value;
 }
 return result;
}
export const DRAFT_KEY="portfolio-studio-draft-v1";
export function validateProfile(input: unknown): Profile {
 if(!input || typeof input!=="object" || Array.isArray(input)) throw new Error("Dữ liệu hồ sơ không hợp lệ.");
 const x=input as Record<string,unknown>;
 for(const key of ["name","role","location","intro","about","email","github","linkedin","cv","years","skills"]){
  if(typeof x[key]!=="string" || (x[key] as string).length>5000) throw new Error("Trường thông tin không hợp lệ: "+key);
 }
 if(!(x.name as string).trim() || !(x.role as string).trim()) throw new Error("Vui lòng điền họ tên và vị trí.");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email as string)) throw new Error("Địa chỉ email chưa hợp lệ.");
 if(typeof x.available!=="boolean") throw new Error("Trạng thái chưa hợp lệ.");
 for(const k of ["cv","github","linkedin"]) if(x[k]&&!safeUrl(x[k] as string)) throw new Error("Liên kết phải bắt đầu bằng https:// hoặc http://.");
 for(const [list,keys] of [["projects",["title","category","description","tags","result","url"]],["experience",["company","role","period","description"]]] as const){
  const rows=x[list]; if(!Array.isArray(rows)||rows.length>12) throw new Error("Tối đa 12 mục cho mỗi danh sách.");
  for(const row of rows) { if(!row || typeof row!=="object" || keys.some(k=>typeof row[k]!=="string"||row[k].length>5000)) throw new Error("Nội dung danh sách không hợp lệ."); if("url" in row && row.url && !safeUrl(row.url)) throw new Error("Link dự án chưa hợp lệ."); if(list==="projects"&&"client" in row&&(typeof row.client!=="string"||row.client.length>5000))throw new Error("Thông tin khách hàng không hợp lệ."); }
 }
 let coverLength=0;
 for(const row of x.projects as Profile["projects"]){
  if(row.coverImage===undefined)continue;
  if(!validProjectCover(row.coverImage))throw new Error("Ảnh website dự án không hợp lệ. Chọn JPG, PNG, WebP hoặc link HTTP/HTTPS.");
  if(row.coverImage.startsWith("data:"))coverLength+=row.coverImage.length;
 }
 if(coverLength>PROJECT_COVERS_TOTAL_MAX_LENGTH)throw new Error("Tổng dung lượng ảnh dự án quá lớn. Hãy dùng link ảnh hoặc ảnh nhỏ hơn.");
 for(const row of x.projects as Profile["projects"])if(row.en!==undefined)validateEnglish(row.en,projectEnglishKeys);
 for(const row of x.experience as Profile["experience"])if(row.en!==undefined)validateEnglish(row.en,experienceEnglishKeys);
 // Use the stable schema, not default content: optional fields must remain optional
 // and avatar data must not count toward the 40,000-character text limit.
 const keys=["name","role","location","intro","about","email","github","linkedin","cv","available","years","skills","projects","experience"] as const;
 const result=Object.fromEntries(keys.map(k=>[k,x[k]])) as Profile;
 // Optional for compatibility: old snapshots retain their original shape and IDs.
 if(x.en!==undefined)result.en=validateEnglish(x.en,profileEnglishKeys);
 if(x.biographyVisible!==undefined){
  if(typeof x.biographyVisible!=="boolean")throw new Error("Trạng thái hiển thị sơ yếu lý lịch không hợp lệ.");
  result.biographyVisible=x.biographyVisible;
 }
 if(x.biography!==undefined) result.biography=validateBiography(x.biography);
 if(x.projectLogos!==undefined){
  if(!Array.isArray(x.projectLogos)||x.projectLogos.length>12)throw new Error("Tối đa 12 logo dự án.");
  let imageLength=0;
  result.projectLogos=x.projectLogos.map(row=>{
   if(!row||typeof row!=="object"||Array.isArray(row)||typeof row.name!=="string"||row.name.length>200||typeof row.url!=="string"||row.url.length>2000||!validProjectLogoImage(row.image))throw new Error("Logo dự án không hợp lệ.");
   if(row.url&&!safeUrl(row.url))throw new Error("Link dự án phải bắt đầu bằng https:// hoặc http://.");
   if(row.image.startsWith("data:"))imageLength+=row.image.length;
   return {name:row.name,image:row.image,url:row.url};
  });
  if(imageLength>PROJECT_LOGOS_TOTAL_MAX_LENGTH)throw new Error("Tổng dung lượng logo quá lớn. Hãy dùng ảnh nhỏ hơn hoặc link ảnh.");
 }
 const textProfile={...result,projects:result.projects.map(row=>row.coverImage?.startsWith("data:")?{...row,coverImage:""}:row)};
 if(result.projectLogos)textProfile.projectLogos=result.projectLogos.map(row=>({...row,image:row.image.startsWith("data:")?"":row.image}));
 if(JSON.stringify(textProfile).length>40000) throw new Error("Hồ sơ quá dài. Vui lòng rút gọn xuống dưới 40.000 ký tự.");
 if(x.avatar!==undefined){if(!validAvatar(x.avatar))throw new Error("Ảnh đại diện không hợp lệ hoặc quá lớn.");result.avatar=x.avatar;}
 return result;
}
export function profileForSharing(input: unknown): Profile {
 const result=validateProfile(input);
 if(result.biographyVisible===false)delete result.biography;
 return result;
}
export function encodeProfile(profile:Profile){ return LZString.compressToEncodedURIComponent(JSON.stringify(profileForSharing(profile))); }
export function decodeProfile(encoded:string){ if(encoded.length>400000) throw new Error("Link hồ sơ quá dài."); const json=LZString.decompressFromEncodedURIComponent(encoded);if(!json || json.length>300000)throw new Error("Link hồ sơ bị thiếu hoặc hỏng.");return validateProfile(JSON.parse(json)); }
export function profileLink(profile:Profile){return window.location.origin+window.location.pathname+"#p="+encodeProfile(profile);}

export async function createShortProfileLink(profile: Profile, signal?: AbortSignal, locale:"vi"|"en"="vi"): Promise<string> {
 const response = await fetch("/api/shares", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify(profileForSharing(profile)), signal,
 });
 let result;
 try { result = await response.json(); } catch { throw new Error("Dịch vụ link ngắn chưa hoạt động trên website này."); }
 if (!response.ok) throw new Error(result.error || "Không thể tạo link ngắn.");
 if (typeof result.id !== "string" || !/^[A-Za-z0-9_-]{22}$/.test(result.id)) throw new Error("Link trả về không hợp lệ.");
 return window.location.origin + (locale==="en"?"/en":"/") + "?s=" + result.id;
}
export async function fetchSharedProfile(id: string, signal?: AbortSignal): Promise<Profile> {
 if (!/^[A-Za-z0-9_-]{22}$/.test(id)) throw new Error("Link hồ sơ không hợp lệ.");
 const response = await fetch("/api/shares/" + id, { signal, cache: "no-store" });
 let result;
 try { result = await response.json(); } catch { throw new Error("Dịch vụ chia sẻ chưa hoạt động trên website này."); }
 if (!response.ok) throw new Error(result.error || "Không thể tải hồ sơ.");
 return validateProfile(result.profile);
}

export function validateBiography(input: unknown): Biography {
 if(!input || typeof input!=="object" || Array.isArray(input)) throw new Error("Sơ yếu lý lịch không hợp lệ.");
 const x=input as Record<string,unknown>;
 const result=emptyBiography();
 if(x.en!==undefined)result.en=validateEnglish(x.en,[...biographyFields.map(([key])=>key),...educationDetails.map(([key])=>key)]);
 for(const [key,label] of biographyFields){
  if(x[key]===undefined) continue;
  if(typeof x[key]!=="string" || x[key].length>5000) throw new Error("Thông tin không hợp lệ: "+label);
  result[key]=x[key];
 }
 for(const [key,label] of educationDetails){
  if(x[key]===undefined)continue;
  if(typeof x[key]!=="string"||x[key].length>5000)throw new Error("Thông tin không hợp lệ: "+label);
  result[key]=x[key];
 }
 if(x.certificates!==undefined){
  if(!Array.isArray(x.certificates)||x.certificates.length>12)throw new Error("Tối đa 12 chứng chỉ.");
  result.certificates=x.certificates.map(row=>{
   if(!row||typeof row!=="object"||Array.isArray(row)||["name","issuer","date","url"].some(key=>typeof row[key]!=="string"||row[key].length>5000))throw new Error("Thông tin chứng chỉ không hợp lệ.");
   if(row.url&&!safeUrl(row.url))throw new Error("Link chứng chỉ phải bắt đầu bằng https:// hoặc http://.");
   return {name:row.name,issuer:row.issuer,date:row.date,url:row.url,...(row.en!==undefined?{en:validateEnglish(row.en,["name","issuer","date"])}:{})};
  });
 }
 for(const [list,keys] of [["family",["name","relationship","birthYear","occupation","notes"]],["customFields",["label","value"]]] as const){
  const rows=x[list]===undefined?[]:x[list];
  if(!Array.isArray(rows)||rows.length>12) throw new Error("Tối đa 12 mục cho gia đình hoặc thông tin tùy chỉnh.");
  const clean=rows.map(row=>{
   if(!row||typeof row!=="object"||Array.isArray(row)||keys.some(key=>typeof row[key]!=="string"||row[key].length>5000)) throw new Error("Nội dung sơ yếu lý lịch không hợp lệ.");
   const item:Record<string,unknown>=Object.fromEntries(keys.map(key=>[key,row[key]]));
   // Keep older family snapshots unchanged when the new field is absent.
   if(list==="family" && row.education!==undefined){
    if(typeof row.education!=="string"||row.education.length>5000) throw new Error("Học vấn của thành viên không hợp lệ.");
    item.education=row.education;
   }
   if(row.en!==undefined)item.en=validateEnglish(row.en,list==="family"?["relationship","occupation","education","notes"]:["label","value"]);
   return item;
  });
  if(list==="family") result.family=clean as Biography["family"];
  else result.customFields=clean as Biography["customFields"];
 }
 return result;
}

// Keep both pages on the same immutable share, including older encoded links.
export function profilePageHref(path: "/" | "/so-yeu-ly-lich" | "/en" | "/en/profile", search: string, hash: string) {
 const id=new URLSearchParams(search).get("s");
 if(id!==null) return path+"?s="+encodeURIComponent(id);
 return path+(hash.startsWith("#p=")?hash:"");
}
