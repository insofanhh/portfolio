import { PDFDocument, PDFString, PageSizes, rgb, type PDFFont, type PDFImage, type RGB } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { safeUrl, validAvatar, type Profile } from "./profile";
import { validateProfile } from "./sharing";
import { localizedProfile, translate, type Locale } from "./i18n";

export type CvOptions = { locale?:Locale; role:string; summary:string; portfolioUrl:string; includePhoto:boolean; includeEducation:boolean; includeCertificates?:boolean; includeOtherProjects:boolean };
export type CvAssets = { regular:Uint8Array; bold:Uint8Array; photo?:{bytes:Uint8Array;type:"png"|"jpeg"} };
const [PAGE_WIDTH,PAGE_HEIGHT]=PageSizes.A4;
const MARGIN=32;
const WIDTH=PAGE_WIDTH-MARGIN*2;
const INK=rgb(.12,.16,.19), MUTED=rgb(.33,.39,.42), ACCENT=rgb(.12,.35,.27), LINE=rgb(.80,.84,.83);
type Block={text:string;size?:number;bold?:boolean;color?:RGB;gap?:number;url?:string};

export function cvFilename(name:string,role:string,locale:Locale="vi") {
 const slug=(text:string)=>text.normalize("NFD").replace(/\p{M}/gu,"").replace(/đ/g,"d").replace(/Đ/g,"D").replace(/[^a-z0-9]+/gi,"-").replace(/^-+|-+$/g,"").slice(0,70);
 return "CV-"+(slug(name)||"Portfolio")+"-"+(slug(role)||"IT")+(locale==="en"?"-EN":"")+".pdf";
}
function shortUrl(url:string) {
 try {const parsed=new URL(url);return parsed.host+parsed.pathname.replace(/\/$/,"")+parsed.search;}catch{return url;}
}

/** A text-based, single-column A4 CV. No browser screenshot or remote rendering. */
export async function buildCvPdf(input:Profile,options:CvOptions,assets:CvAssets):Promise<Uint8Array> {
 const locale=options.locale??"vi";
 const t=(text:string)=>translate(text,locale);
 const profile=localizedProfile(validateProfile(input),locale);
 if(!options.role.trim())throw new Error("Vui lòng nhập vị trí ứng tuyển.");
 if(options.role.length>5000||options.summary.length>5000)throw new Error("Nội dung CV quá dài.");
 if(options.portfolioUrl&&!safeUrl(options.portfolioUrl))throw new Error("Link portfolio phải bắt đầu bằng http:// hoặc https://.");
 const doc=await PDFDocument.create();doc.registerFontkit(fontkit);
 const regular=await doc.embedFont(assets.regular,{subset:true});
 const bold=await doc.embedFont(assets.bold,{subset:true});
 const supported=new Set(regular.getCharacterSet());
 const clean=(text:string)=>Array.from(text.normalize("NFC").replace(/\r\n?/g,"\n").replace(/[‐‑‒–—−]/g,"-").replace(/\t/g," ")).filter(char=>char==="\n"||(char.codePointAt(0)!>=32&&char.codePointAt(0)!==127&&supported.has(char.codePointAt(0)!))).join("");
 const wrap=(text:string,font:PDFFont,size:number,width:number)=>{
  const lines:string[]=[];
  for(const paragraph of clean(text).split("\n")){
   if(!paragraph.trim()){lines.push("");continue;}
   let line="";
   for(const word of paragraph.trim().split(/\s+/)){
    if(font.widthOfTextAtSize(word,size)>width){
     if(line){lines.push(line);line="";}
     for(const char of Array.from(word)){
      if(line&&font.widthOfTextAtSize(line+char,size)>width){lines.push(line);line=char;}else line+=char;
     }
    }else{
     const next=line?line+" "+word:word;
     if(line&&font.widthOfTextAtSize(next,size)>width){lines.push(line);line=word;}else line=next;
    }
   }
   if(line)lines.push(line);
  }
  return lines;
 };
 let page=doc.addPage(PageSizes.A4),cursor=PAGE_HEIGHT-MARGIN;
 const newPage=()=>{page=doc.addPage(PageSizes.A4);cursor=PAGE_HEIGHT-MARGIN;};
 const ensure=(height:number)=>{if(cursor-height<MARGIN)newPage();};
 const prepared=(blocks:Block[],width=WIDTH)=>blocks.filter(block=>block.text.trim()).map(block=>{
  const font=block.bold?bold:regular,size=block.size??9.2;
  const lines=wrap(block.text,font,size,width),leading=size*1.24;
  return {...block,font,size,lines,leading,height:lines.length*leading+(block.gap??2)};
 });
 const drawBlocks=(blocks:Block[],width=WIDTH)=>{
  const rows=prepared(blocks,width);
  // Keep a short title with the next line; descriptions can flow across pages.
  for(const [rowIndex,row] of rows.entries()){
   if(row.bold){
    const next=rows[rowIndex+1];
    ensure(Math.min(2,row.lines.length)*row.leading+(row.gap??2)+(next?next.leading:0));
   }
   for(const [lineIndex,line] of row.lines.entries()){
    const remaining=row.lines.length-lineIndex;
    // Avoid a single orphaned line for normal paragraphs without reserving an entire entry.
    if(lineIndex===0&&remaining>1)ensure(row.leading*2);
    ensure(row.leading);
    if(line){
     const baseline=cursor-row.size;
     page.drawText(line,{x:MARGIN,y:baseline,size:row.size,font:row.font,color:row.color??INK});
     if(row.url){
      const annotation=doc.context.register(doc.context.obj({Type:"Annot",Subtype:"Link",Rect:[MARGIN,baseline-2,MARGIN+Math.min(width,row.font.widthOfTextAtSize(line,row.size)),baseline+row.size],Border:[0,0,0],A:{Type:"Action",S:"URI",URI:PDFString.of(row.url)}}));
      page.node.addAnnot(annotation);
     }
    }
    cursor-=row.leading;
   }
   cursor-=row.gap??2;
  }
 };
 const section=(title:string,first:Block[])=>{
  const firstRows=prepared(first);
  const needed=firstRows.length?firstRows[0].leading*Math.min(2,firstRows[0].lines.length)+(firstRows[0].bold&&firstRows[1]?(firstRows[0].gap??2)+firstRows[1].leading:0):0;
  ensure(22+needed);
  cursor-=3;
  page.drawText(clean(title),{x:MARGIN,y:cursor-10,size:10,font:bold,color:ACCENT});
  page.drawLine({start:{x:MARGIN,y:cursor-16},end:{x:PAGE_WIDTH-MARGIN,y:cursor-16},color:LINE,thickness:.65});
  cursor-=20;
 };
 const bio=profile.biographyVisible===false?undefined:profile.biography;
 const portraitPage=page,headerTop=cursor;
 let photo:PDFImage|undefined;
 if(options.includePhoto&&assets.photo)photo=assets.photo.type==="png"?await doc.embedPng(assets.photo.bytes):await doc.embedJpg(assets.photo.bytes);
 const header:Block[]=[
  {text:profile.name,size:23,bold:true,gap:1},
  {text:options.role,size:11.2,bold:true,color:ACCENT,gap:5},
  {text:[profile.email,bio?.phone,profile.location].filter(value=>value?.trim()).join("  |  "),size:9,color:MUTED,gap:2},
 ];
 for(const [label,value] of [["GitHub",profile.github],["LinkedIn",profile.linkedin],["Portfolio",options.portfolioUrl]]){
  const url=safeUrl(value);if(url)header.push({text:label+": "+shortUrl(url),size:8.6,color:ACCENT,url,gap:1});
 }
 drawBlocks(header,WIDTH-(photo?87:0));
 if(photo){const size=photo.scaleToFit(67,78);portraitPage.drawImage(photo,{x:PAGE_WIDTH-MARGIN-size.width,y:headerTop-size.height,width:size.width,height:size.height});cursor=Math.min(cursor,headerTop-78);}
 cursor-=5;
 if(options.summary.trim()){
  const blocks=[{text:options.summary}];section(t("TÓM TẮT CHUYÊN MÔN"),blocks);drawBlocks(blocks);
 }
 const skills=Array.from(new Set(profile.skills.split(",").map(value=>value.trim()).filter(Boolean)));
 if(skills.length){const blocks=[{text:skills.join(", ")}];section(t("KỸ NĂNG CHUYÊN MÔN"),blocks);drawBlocks(blocks);}
 const recency=(period:string)=>{
  if(/hiện tại|đến nay|present|current|now/i.test(period))return Number.POSITIVE_INFINITY;
  const years=period.match(/\b(?:19|20)\d{2}\b/g);return years?Math.max(...years.map(Number)):Number.NEGATIVE_INFINITY;
 };
 const experiences=profile.experience.filter(item=>Object.values(item).some(value=>typeof value==="string"&&value.trim())).sort((a,b)=>{
  const left=recency(a.period),right=recency(b.period);return left===right?0:right-left;
 }).map(item=>{
  const title=item.role.trim()||item.company;
  return [
   {text:title,size:10,bold:true,gap:1},
   {text:[item.company===title?"":item.company,item.period].filter(value=>value.trim()).join(" | "),size:9,color:MUTED,gap:3},
   {text:item.description,gap:5},
  ];
 });
 if(experiences.length){section(t("KINH NGHIỆM LÀM VIỆC"),experiences[0]);experiences.forEach(blocks=>drawBlocks(blocks));}
 if(options.includeEducation&&bio&&[bio.education,bio.educationPeriod,bio.educationMajor,bio.educationGrade].some(value=>value?.trim())){
  const blocks:Block[]=[
   {text:bio.education,size:10,bold:true,gap:2},
   {text:bio.educationPeriod?.trim()?t("Thời gian học: ")+bio.educationPeriod:"",size:9,color:MUTED,gap:2},
   {text:bio.educationMajor?.trim()?t("Chuyên ngành: ")+bio.educationMajor:"",size:9.3,gap:2},
   {text:bio.educationGrade?.trim()?t("Xếp loại: ")+bio.educationGrade:"",size:9.3,gap:2},
  ];
  const last=blocks.findLast(block=>block.text.trim());if(last)last.gap=5;
  section(t("HỌC VẤN"),blocks);drawBlocks(blocks);
 }
 if(options.includeCertificates!==false){
  const certificates=(bio?.certificates??[]).filter(item=>Object.values(item).some(value=>typeof value==="string"&&value.trim())).map(item=>{
   const blocks:Block[]=[
    {text:item.name,size:9.7,bold:true,gap:1},
    {text:[item.issuer,item.date].filter(value=>value.trim()).join(" | "),size:9,color:MUTED,gap:2},
   ];
   const url=safeUrl(item.url);if(url)blocks.push({text:t("Chứng chỉ: ")+shortUrl(url),url,size:8.6,color:ACCENT,gap:2});
   const last=blocks.findLast(block=>block.text.trim());if(last)last.gap=5;
   return blocks;
  });
  if(certificates.length){section(t("CHỨNG CHỈ"),certificates[0]);certificates.forEach(blocks=>drawBlocks(blocks));}
 }
 const projects=profile.projects.filter(item=>[item.title,item.category,item.client??"",item.description,item.tags,item.result,item.url].some(value=>value.trim())).map(item=>{
  const blocks:Block[]=[{text:item.title,size:11,bold:true,gap:2},{text:item.category,size:8.9,color:MUTED,gap:2}];
  if(item.client?.trim())blocks.push({text:t("Khách hàng: ")+item.client,size:9,color:MUTED,gap:2});
  if(item.description.trim())blocks.push({text:item.description,gap:2});
  if(item.tags.trim())blocks.push({text:t("Công nghệ: ")+item.tags,size:9,gap:2});
  if(item.result.trim())blocks.push({text:t("Kết quả: ")+item.result,size:9,gap:2});
  const url=safeUrl(item.url);if(url)blocks.push({text:"Link: "+shortUrl(url),url,size:8.6,color:ACCENT,gap:2});
  blocks[blocks.length-1].gap=5;return blocks;
 });
 if(projects.length){section(t("DỰ ÁN TIÊU BIỂU"),projects[0]);projects.forEach(blocks=>drawBlocks(blocks));}
 if(options.includeOtherProjects){
  const featured=new Set(profile.projects.map(item=>item.title.trim().toLowerCase()));
  const others=(profile.projectLogos??[]).filter(item=>item.name.trim()&&!featured.has(item.name.trim().toLowerCase())).map(item=>{
   const url=safeUrl(item.url);return [{text:item.name+(url?" - "+shortUrl(url):""),url:url||undefined,size:9.7,gap:5}];
  });
  if(others.length){section(t("DỰ ÁN KHÁC ĐÃ THAM GIA"),others[0]);others.forEach(blocks=>drawBlocks(blocks));}
 }
 const pages=doc.getPages();
 pages.forEach((item,index)=>{
  const footer=clean(profile.name);const footerLines=wrap(footer,regular,7.5,WIDTH-60);
  item.drawText(footerLines[0]??"",{x:MARGIN,y:22,size:7.5,font:regular,color:MUTED});
  const count=(index+1)+" / "+pages.length;item.drawText(count,{x:PAGE_WIDTH-MARGIN-regular.widthOfTextAtSize(count,7.5),y:22,size:7.5,font:regular,color:MUTED});
 });
 doc.setTitle(clean(profile.name+" - "+options.role));doc.setAuthor(clean(profile.name));doc.setSubject(t("CV ngành Công nghệ thông tin"));doc.setKeywords(["CV","IT",clean(options.role)]);doc.setCreator("anhhv.dev");
 return doc.save();
}

async function readPhoto(photo:string,signal?:AbortSignal):Promise<CvAssets["photo"]> {
 if(!validAvatar(photo)||!photo)return undefined;
 signal?.throwIfAborted();
 const bytes=Uint8Array.from(atob(photo.split(",")[1]),char=>char.charCodeAt(0));
 if(photo.startsWith("data:image/jpeg"))return {bytes,type:"jpeg"};
 if(photo.startsWith("data:image/png"))return {bytes,type:"png"};
 const image=new Image();image.src=photo;
 try{await image.decode();}catch{throw new Error("Không đọc được ảnh đại diện. Hãy tắt tùy chọn kèm ảnh và thử lại.");}
 signal?.throwIfAborted();const canvas=document.createElement("canvas");canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
 const context=canvas.getContext("2d");if(!context)throw new Error("Không thể xử lý ảnh đại diện.");context.drawImage(image,0,0);
 return {bytes:Uint8Array.from(atob(canvas.toDataURL("image/png").split(",")[1]),char=>char.charCodeAt(0)),type:"png"};
}
export async function createCvPdf(profile:Profile,options:CvOptions,signal?:AbortSignal) {
 const loadFont=async(name:string)=>{
  try{
   const response=await fetch("/fonts/"+name,{signal,cache:"force-cache"});
   if(!response.ok)throw new Error("Font unavailable");
   return new Uint8Array(await response.arrayBuffer());
  }catch{signal?.throwIfAborted();throw new Error("Không tải được phông chữ PDF. Hãy kiểm tra kết nối và thử lại.");}
 };
 const [regular,bold,photo]=await Promise.all([loadFont("NotoSans-Regular.ttf"),loadFont("NotoSans-Bold.ttf"),options.includePhoto&&profile.avatar?readPhoto(profile.avatar,signal):undefined]);
 signal?.throwIfAborted();const bytes=await buildCvPdf(profile,options,{regular,bold,photo});signal?.throwIfAborted();
 return {bytes,filename:cvFilename(profile.name,options.role,options.locale)};
}
