import dictionary from "./en.json";
import type { Profile } from "./profile";
export type Locale = "vi" | "en";
export type PageKind = "home" | "bio";

export function localePath(page:PageKind,locale:Locale) {
 return locale==="en"?(page==="bio"?"/en/profile":"/en"):(page==="bio"?"/so-yeu-ly-lich":"/");
}
export function translate(text:string,locale:Locale):string {
 if(locale==="vi"||!text)return text;
 const entries=dictionary as Record<string,string>;
 const key=text.trim();
 if(Object.hasOwn(entries,key))return text.replace(key,entries[key]);
 // Numbered labels and validation errors carry a translated prefix.
 const numbered=key.match(/^(.*?)(\s+\d+|\s*\(\d+\))$/);
 if(numbered&&entries[numbered[1].trim()])return entries[numbered[1].trim()]+numbered[2];
 for(const prefix of ["Thông tin không hợp lệ: ","Trường thông tin không hợp lệ: ","Bản dịch tiếng Anh không hợp lệ: "]){
  if(text.startsWith(prefix))return "Invalid information: "+translate(text.slice(prefix.length),locale);
 }
 return text;
}
export function formatPeriod(value:string,locale:Locale):string {
 if(locale==="vi")return value;
 return value.replace(/\b(0?[1-9]|1[0-2])\/(\d{4})\b/g,(_,month,year)=>new Intl.DateTimeFormat("en",{month:"short",timeZone:"UTC"}).format(new Date(Date.UTC(Number(year),Number(month)-1,1)))+" "+year)
  .replace(/hiện tại|đến nay/gi,"Present");
}
function mergeEnglish<T extends object>(item:T):T {
 const translated={...item};
 for(const [key,value] of Object.entries((item as {en?:Record<string,string>}).en??{})){
  if(value.trim())Object.assign(translated,{[key]:value});
 }
 return translated;
}
export function localizedProfile(profile:Profile,locale:Locale):Profile {
 if(locale==="vi")return profile;
 const next=mergeEnglish(profile);
 next.projects=profile.projects.map(mergeEnglish);
 next.experience=profile.experience.map(item=>{const row=mergeEnglish(item);return {...row,period:formatPeriod(row.period,locale)};});
 if(profile.biography){
  const bio=mergeEnglish(profile.biography);
  const date=bio.birthDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if(date){const value=new Date(Date.UTC(Number(date[3]),Number(date[2])-1,Number(date[1])));if(value.getUTCDate()===Number(date[1])&&value.getUTCMonth()===Number(date[2])-1)bio.birthDate=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(value);}
  if(bio.educationPeriod)bio.educationPeriod=formatPeriod(bio.educationPeriod,locale);
  bio.family=profile.biography.family.map(mergeEnglish);
  bio.customFields=profile.biography.customFields.map(mergeEnglish);
  if(profile.biography.certificates)bio.certificates=profile.biography.certificates.map(item=>{const row=mergeEnglish(item);return {...row,date:formatPeriod(row.date,locale)};});
  next.biography=bio;
 }
 return next;
}
export function missingEnglish(profile:Profile):string[] {
 const missing:string[]=[];
 const check=(item:object,keys:readonly string[],prefix:string)=>{
  const row=item as Record<string,unknown>,en=(row.en??{}) as Record<string,string>;
  for(const key of keys){const value=row[key];if(typeof value==="string"&&/[À-ỹĐđ]/.test(value)&&!en[key]?.trim())missing.push(prefix+key);}
 };
 check(profile,["role","location","intro","about"],"");
 profile.projects.forEach((row,i)=>check(row,["title","category","client","description","result"],`projects.${i+1}.`));
 profile.experience.forEach((row,i)=>check(row,["role","period","description"],`experience.${i+1}.`));
 if(profile.biography&&profile.biographyVisible!==false){
  check(profile.biography,Object.keys(profile.biography).filter(key=>!['family','customFields','certificates','en'].includes(key)),"biography.");
  profile.biography.certificates?.forEach((row,i)=>check(row,["name","issuer"],`certificates.${i+1}.`));
  profile.biography.family.forEach((row,i)=>check(row,["relationship","occupation","education","notes"],`family.${i+1}.`));
  profile.biography.customFields.forEach((row,i)=>check(row,["label","value"],`customFields.${i+1}.`));
 }
 return missing;
}
