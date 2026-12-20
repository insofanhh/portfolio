
const assert=require("node:assert/strict");const fs=require("node:fs");const ts=require("typescript");const {PDFDocument}=require("pdf-lib");
function load(file,overrides={}){const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;const m={exports:{}};new Function("require","module","exports",code)(name=>overrides[name]||require(name),m,m.exports);return m.exports;}
const profile=load("lib/profile.ts"),sharing=load("lib/sharing.ts",{"./profile":profile});const i18n=load("lib/i18n.ts",{"./en.json":JSON.parse(fs.readFileSync("lib/en.json","utf8"))});const cv=load("lib/cv-pdf.ts",{"./profile":profile,"./sharing":sharing,"./i18n":i18n});
const assets={regular:new Uint8Array(fs.readFileSync("public/fonts/NotoSans-Regular.ttf")),bold:new Uint8Array(fs.readFileSync("public/fonts/NotoSans-Bold.ttf"))};
const options={role:profile.initial.role,summary:profile.initial.about,portfolioUrl:"https://anhhv-dev.vercel.app/",includePhoto:false,includeEducation:true,includeOtherProjects:true};
(async()=>{
 fs.mkdirSync(".data/cv-qa",{recursive:true});
 const original=JSON.stringify(profile.initial);
 const output=await cv.buildCvPdf(profile.initial,options,assets);fs.writeFileSync(".data/cv-qa/default.pdf",output);
 const english=i18n.localizedProfile(profile.initial,"en");
 fs.writeFileSync(".data/cv-qa/english.pdf",await cv.buildCvPdf(profile.initial,{...options,locale:"en",role:english.role,summary:english.about,portfolioUrl:"https://anhhv-dev.vercel.app/en?s=sample"},assets));
 fs.writeFileSync(".data/cv-qa/english-hidden.pdf",await cv.buildCvPdf({...profile.initial,biographyVisible:false},{...options,locale:"en",role:english.role,summary:english.about},assets));
 assert.match(cv.cvFilename("Anh Ha","Full-stack Developer","en"),/-EN\.pdf$/);
 const doc=await PDFDocument.load(output);assert.ok(doc.getPageCount()>=1);assert.ok(doc.getTitle().includes(profile.initial.name));for(const page of doc.getPages()){assert.ok(Math.abs(page.getWidth()-595.28)<1);assert.ok(Math.abs(page.getHeight()-841.89)<1);}
 const compact={...profile.initial,biography:undefined,projectLogos:[],projects:profile.initial.projects.slice(0,1)};
 assert.equal((await PDFDocument.load(await cv.buildCvPdf(compact,{...options,summary:"Kỹ sư phát triển ứng dụng web."},assets))).getPageCount(),1,"Short CV content should fit on one page without forced breaks");
 assert.equal(JSON.stringify(profile.initial),original,"Export must not mutate the saved profile");
 const bytes=Uint8Array.from(Buffer.from(profile.initial.avatar.split(",")[1],"base64"));
 fs.writeFileSync(".data/cv-qa/photo.pdf",await cv.buildCvPdf(profile.initial,{...options,includePhoto:true},{...assets,photo:{bytes,type:"jpeg"}}));
 const professional={...profile.initial,biography:{...profile.emptyBiography(),phone:"0900000123",education:"FPT Polytechnic",educationPeriod:"2011/10 - 2014/09",educationMajor:"Website, Mobile Programming",health:"DO_NOT_EXPORT_HEALTH",maritalStatus:"DO_NOT_EXPORT_MARRIAGE",familyNotes:"DO_NOT_EXPORT_FAMILY"},projectLogos:[{name:"Cộng tác dự án thử nghiệm",image:"",url:"https://example.com/collaboration"}]};
 fs.writeFileSync(".data/cv-qa/education.pdf",await cv.buildCvPdf(professional,options,assets));
 const clientProfile={...profile.initial,projects:profile.initial.projects.map((item,index)=>({...item,client:index===0?"Khách hàng Việt Nam & Singapore":""}))};
 fs.writeFileSync(".data/cv-qa/project-client.pdf",await cv.buildCvPdf(clientProfile,options,assets));
 const certified={...professional,about:"Phát triển ứng dụng web.",biography:{...professional.biography,educationGrade:"Giỏi",certificates:[{name:"Xây dựng Website Thương mại điện tử",issuer:"Techchain",date:"07/2024",url:"https://example.com/certificate"},{name:"Kỹ năng lập trình OOP PHP",issuer:"",date:"07/2024",url:""},{name:"",issuer:"",date:"",url:""}]}};
 fs.writeFileSync(".data/cv-qa/certificates.pdf",await cv.buildCvPdf(certified,{...options,summary:certified.about},assets));
 fs.writeFileSync(".data/cv-qa/no-certificates.pdf",await cv.buildCvPdf(certified,{...options,includeCertificates:false},assets));
 fs.writeFileSync(".data/cv-qa/certificates-hidden.pdf",await cv.buildCvPdf({...certified,biographyVisible:false},options,assets));
 fs.writeFileSync(".data/cv-qa/grade-only.pdf",await cv.buildCvPdf({...professional,biography:{...profile.emptyBiography(),educationGrade:"Giỏi"}},options,assets));
 fs.writeFileSync(".data/cv-qa/certificates-stress.pdf",await cv.buildCvPdf({...certified,biography:{...certified.biography,certificates:Array.from({length:12},(_,i)=>({name:"Chứng chỉ "+(i+1)+" - "+"Phát triển phần mềm chuyên nghiệp. ".repeat(12),issuer:"Tổ chức đào tạo công nghệ",date:"07/2024",url:"https://example.com/certificate/"+i}))}},options,assets));
 fs.writeFileSync(".data/cv-qa/education-only-details.pdf",await cv.buildCvPdf({...professional,biography:{...professional.biography,education:""}},{...options,includeOtherProjects:false},assets));
 fs.writeFileSync(".data/cv-qa/no-education.pdf",await cv.buildCvPdf(professional,{...options,includeEducation:false},assets));
 fs.writeFileSync(".data/cv-qa/hidden.pdf",await cv.buildCvPdf({...professional,biographyVisible:false},options,assets));
 fs.writeFileSync(".data/cv-qa/minimal.pdf",await cv.buildCvPdf({...profile.initial,name:"Nguyễn Ánh Đặng",projects:[],experience:[],skills:"",github:"",linkedin:""},{...options,role:"Kỹ sư phần mềm",summary:"",portfolioUrl:""},assets));
 const long={...profile.initial,name:"Ứng viên kiểm thử",projects:profile.initial.projects.map((item,index)=>({...item,title:"Dự án dài "+index,description:("Triển khai hệ thống, kiểm thử và tối ưu hiệu năng. ").repeat(45),url:"https://example.com/"+"long-url-".repeat(150)})),experience:profile.initial.experience.map(item=>({...item,description:("Phát triển ứng dụng TypeScript, phối hợp cùng đội ngũ. ").repeat(40)}))};
 const stress=await cv.buildCvPdf(long,{...options,summary:"Nội dung đa ngôn ngữ: Tiếng Việt, TypeScript 🚀.\n"+"Nội_dung_không_có_khoảng_trắng_".repeat(40)},assets);fs.writeFileSync(".data/cv-qa/stress.pdf",stress);assert.ok((await PDFDocument.load(stress)).getPageCount()>2);
 await assert.rejects(cv.buildCvPdf(profile.initial,{...options,portfolioUrl:"javascript:alert(1)"},assets));
 await assert.rejects(cv.buildCvPdf(profile.initial,{...options,role:""},assets));
 await assert.rejects(cv.buildCvPdf(profile.initial,{...options,summary:"x".repeat(5001)},assets));
 assert.match(cv.cvFilename("Nguyễn Ánh Đặng","Kỹ sư / CNTT"),/^CV-Nguyen-Anh-Dang-Ky-su-CNTT\.pdf$/);
 console.log("CV core passed: A4, single-page compact content, Unicode fonts, optional photo, education and related projects, hidden biography, minimal/long content, safe URLs/filename and profile immutability.");
})().catch(error=>{console.error(error);process.exitCode=1});
