const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
function load(file, overrides={}) {
 const source = ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const module={exports:{}};
 new Function("require","module","exports",source)(name=>overrides[name]||require(name),module,module.exports);
 return module.exports;
}
const profile=load("lib/profile.ts");
const sharing=load("lib/sharing.ts",{"./profile":profile});
const p=structuredClone(profile.initial);
// Keep legacy compatibility fixtures independent of the owner's current content.
delete p.biography;delete p.projectLogos;delete p.biographyVisible;
for(const project of p.projects){delete project.client;delete project.coverImage;}
p.name="Trần Ánh 🌱";p.about="Kỹ sư phần mềm\nTôi yêu TypeScript & thiết kế.";
const encoded=sharing.encodeProfile(p);
assert.deepEqual(sharing.decodeProfile(encoded),p);
assert.equal(profile.safeUrl("javascript:alert(1)"),"");
assert.throws(()=>sharing.validateProfile({...p,email:"wrong"}));
assert.throws(()=>sharing.validateProfile({...p,cv:"data:text/html,hello"}));
assert.throws(()=>sharing.validateProfile({...p,projects:[{...p.projects[0],url:"javascript:alert(1)"}]}));
assert.throws(()=>sharing.decodeProfile("broken-data"));
assert.throws(()=>sharing.decodeProfile("a".repeat(55001)));
assert.throws(()=>sharing.validateProfile({...p,experience:Array(13).fill(p.experience[0])}));
assert.throws(()=>sharing.validateProfile({...p,skills:42}));
const oldLink=sharing.encodeProfile(p);p.name="Đã chỉnh sửa";assert.notEqual(sharing.decodeProfile(oldLink).name,p.name);
assert.deepEqual(sharing.validateProfile({...p,projects:[],experience:[]}).projects,[]);
console.log("11 checks passed: Unicode round trip, URL/email validation, malformed payloads, list limits, immutable shares, empty lists.");

// Biography data must survive backups and shares without changing legacy payloads.
const bio=profile.emptyBiography();
assert.equal(bio.health, "");
assert.equal(bio.maritalStatus, "");
bio.birthDate="13/09/1995";
bio.interests="Đọc sách, chạy bộ 🌱";
bio.passions="Xây dựng sản phẩm";
bio.personality="Điềm tĩnh, tò mò";
bio.health="Thông tin sức khỏe mẫu";
bio.maritalStatus="Thông tin mẫu";
bio.family=[{name:"Thành viên mẫu",relationship:"Anh/chị",birthYear:"1990",occupation:"Kỹ sư",notes:"Ghi chú mẫu"}];
bio.customFields=[{label:"Ngoại ngữ",value:"Tiếng Việt, English"}];
const withBio={...p,biography:bio};
assert.deepEqual(sharing.decodeProfile(sharing.encodeProfile(withBio)),withBio);
assert.deepEqual(sharing.validateProfile(JSON.parse(JSON.stringify(withBio))),withBio);
assert.equal(Object.hasOwn(sharing.validateProfile(p),"biography"),false);
const snapshot=sharing.encodeProfile(withBio);
withBio.biography.family[0].name="Đã đổi";
assert.equal(sharing.decodeProfile(snapshot).biography.family[0].name,"Thành viên mẫu");
assert.throws(()=>sharing.validateProfile({...p,biography:[]}));
assert.throws(()=>sharing.validateProfile({...p,biography:{health:42}}));
assert.throws(()=>sharing.validateProfile({...p,biography:{notes:"x".repeat(5001)}}));
assert.throws(()=>sharing.validateProfile({...p,biography:{family:Array(13).fill(bio.family[0])}}));
assert.throws(()=>sharing.validateProfile({...p,biography:{family:[{name:"Incomplete"}]}}));
assert.throws(()=>sharing.validateProfile({...p,biography:{customFields:[{label:"Bad",value:42}]}}));
assert.throws(()=>sharing.validateProfile({...p,biography:{customFields:Array(13).fill({label:"a",value:"b"})}}));
assert.equal(sharing.validateProfile({...p,biography:{health:"",unknown:"drop"}}).biography.unknown,undefined);
assert.throws(()=>sharing.validateProfile({...p,biography:Object.fromEntries(profile.biographyFields.map(([key])=>[key,"x".repeat(5000)]))}));
assert.equal(sharing.profilePageHref("/so-yeu-ly-lich","?s=abc123","#family"),"/so-yeu-ly-lich?s=abc123");
assert.equal(sharing.profilePageHref("/","?s=abc123","#family"),"/?s=abc123");
assert.equal(sharing.profilePageHref("/so-yeu-ly-lich","","#p=legacy"),"/so-yeu-ly-lich#p=legacy");
assert.equal(sharing.profilePageHref("/","","#p=legacy"),"/#p=legacy");
assert.equal(sharing.profilePageHref("/so-yeu-ly-lich","","#about"),"/so-yeu-ly-lich");
assert.equal(sharing.profilePageHref("/","?s=",""),"/?s=");
console.log("Biography checks passed: round trips, legacy compatibility, immutable shares, validation, size limits and navigation between shared pages.");

const familyEducation={...p,biography:{...profile.emptyBiography(),family:[{name:"Sample",relationship:"Sibling",birthYear:"",occupation:"",education:"Đại học",notes:""}]}};
assert.deepEqual(sharing.decodeProfile(sharing.encodeProfile(familyEducation)),familyEducation);
assert.throws(()=>sharing.validateProfile({...familyEducation,biography:{...familyEducation.biography,family:[{...familyEducation.biography.family[0],education:42}]}}));
assert.throws(()=>sharing.validateProfile({...familyEducation,biography:{...familyEducation.biography,family:[{...familyEducation.biography.family[0],education:"x".repeat(5001)}]}}));
console.log("Family education checks passed: round trip, validation and legacy family snapshots.");

const avatar="data:image/jpeg;base64,/9j/2Q==";
assert.deepEqual(sharing.decodeProfile(sharing.encodeProfile({...p,avatar})),{...p,avatar});
assert.equal(sharing.validateProfile({...p,avatar:""}).avatar,"");
for(const avatar of [42,"https://example.com/photo.jpg","data:image/svg+xml;base64,PHN2Zz4=","data:image/jpeg;base64,"+"a".repeat(32000)])assert.throws(()=>sharing.validateProfile({...p,avatar}));
console.log("Avatar checks passed: snapshot round trip, removal, type, format and size validation.");

// Default content must not change the schema of existing drafts and snapshots.
const withoutAvatar=structuredClone(profile.initial);delete withoutAvatar.avatar;
assert.deepEqual(sharing.validateProfile(withoutAvatar),withoutAvatar);
assert.deepEqual(sharing.decodeProfile(sharing.encodeProfile(withoutAvatar)),withoutAvatar);
const longTextWithAvatar={...profile.initial,about:"x".repeat(5000),intro:"y".repeat(5000),skills:"z".repeat(5000),avatar:"data:image/jpeg;base64,"+"a".repeat(30000)};
assert.equal(sharing.validateProfile(longTextWithAvatar).avatar,longTextWithAvatar.avatar);
assert.deepEqual(sharing.validateProfile(profile.initial),profile.initial);
console.log("Default profile checks passed: optional avatar compatibility, separate text/image limits, complete default content round trip.");

const logo={name:"Dự án mẫu",image:"data:image/png;base64,aGVsbG8=",url:"https://example.com/project"};
const logoProfile={...p,projectLogos:[logo,{name:"Không có link",image:"https://example.com/logo.svg",url:""}]};
assert.deepEqual(sharing.decodeProfile(sharing.encodeProfile(logoProfile)),logoProfile);
assert.deepEqual(sharing.validateProfile({...p,projectLogos:[]}).projectLogos,[]);
assert.deepEqual(profile.projectLogosFor({...p,projectLogos:[]}),[]);
assert.deepEqual(profile.projectLogosFor({...p,projectLogos:undefined}),p.projects.map(item=>({name:item.title,image:"",url:item.url})));
for(const projectLogos of [[{...logo,url:"javascript:alert(1)"}],[{...logo,image:"data:image/svg+xml;base64,PHN2Zz4="}],[{...logo,image:42}],[{...logo,name:42}],[{...logo,image:"data:image/png;base64,"+"a".repeat(24000)}],Array(13).fill(logo),Array(6).fill({...logo,image:"data:image/png;base64,"+"a".repeat(22000)})])assert.throws(()=>sharing.validateProfile({...p,projectLogos}));
const largeLogoProfile={...p,projectLogos:Array(6).fill({...logo,image:"data:image/png;base64,"+"a".repeat(16000)})};
assert.deepEqual(sharing.decodeProfile(sharing.encodeProfile(largeLogoProfile)),largeLogoProfile);
const beforeLogos=sharing.encodeProfile(logoProfile);logoProfile.projectLogos[0]={...logo,name:"Đã sửa"};
assert.equal(sharing.decodeProfile(beforeLogos).projectLogos[0].name,"Dự án mẫu");
console.log("Project logos passed: legacy fallback, explicit empty list, backup and sharing round trips, immutable snapshots, URL/format/size validation.");

const hiddenBiography={...p,biographyVisible:false,biography:{...profile.emptyBiography(),health:"Private sample note"}};
const publicProfile=sharing.profileForSharing(hiddenBiography);
assert.equal(publicProfile.biographyVisible,false);
assert.equal(Object.hasOwn(publicProfile,"biography"),false);
assert.equal(hiddenBiography.biography.health,"Private sample note");
assert.equal(sharing.validateProfile(hiddenBiography).biography.health,"Private sample note");
assert.deepEqual(sharing.decodeProfile(sharing.encodeProfile(hiddenBiography)),publicProfile);
assert.deepEqual(sharing.profileForSharing({...hiddenBiography,biographyVisible:true}),{...hiddenBiography,biographyVisible:true});
assert.throws(()=>sharing.validateProfile({...p,biographyVisible:"false"}));
assert.throws(()=>sharing.validateProfile({...p,biographyVisible:null}));
assert.equal(Object.hasOwn(sharing.validateProfile(p),"biographyVisible"),false);
console.log("Biography visibility passed: boolean validation, legacy default, local data retention and hidden data omitted from shared snapshots.");

const educationProfile={...p,biography:{...profile.emptyBiography(),education:"FPT Polytechnic",educationPeriod:"2011/10 - 2014/09",educationMajor:"Website, Mobile Programming"}};
assert.deepEqual(sharing.decodeProfile(sharing.encodeProfile(educationProfile)),educationProfile);
for(const key of ["educationPeriod","educationMajor"]){
 assert.throws(()=>sharing.validateProfile({...educationProfile,biography:{...educationProfile.biography,[key]:42}}));
 assert.throws(()=>sharing.validateProfile({...educationProfile,biography:{...educationProfile.biography,[key]:"x".repeat(5001)}}));
}
const oldEducation={...profile.emptyBiography(),education:"Legacy school"};
assert.deepEqual(sharing.validateBiography(oldEducation),oldEducation);
console.log("Education details passed: period and major round trips, invalid inputs rejected, old snapshot shape unchanged.");

const certificate={name:"Lập trình OOP PHP",issuer:"Techchain",date:"07/2024",url:"https://example.com/certificate"};
const certified={...educationProfile,biography:{...educationProfile.biography,educationGrade:"Giỏi",certificates:[certificate]}};
assert.deepEqual(sharing.decodeProfile(sharing.encodeProfile(certified)),certified);
assert.deepEqual(sharing.validateProfile(JSON.parse(JSON.stringify(certified))),certified);
assert.deepEqual(sharing.validateBiography(oldEducation),oldEducation);
assert.equal(Object.hasOwn(sharing.validateBiography(oldEducation),"certificates"),false);
for(const educationGrade of [42,"x".repeat(5001)])assert.throws(()=>sharing.validateBiography({...oldEducation,educationGrade}));
for(const certificates of [null,{},Array(13).fill(certificate),[{name:"Incomplete"}], [{...certificate,url:"javascript:alert(1)"}], [{...certificate,url:"data:text/html,hello"}], [{...certificate,date:42}], [{...certificate,name:"x".repeat(5001)}]])assert.throws(()=>sharing.validateBiography({...oldEducation,certificates}));
assert.deepEqual(sharing.validateBiography({...oldEducation,certificates:[{...certificate,unknown:"drop"}]}).certificates,[certificate]);
assert.equal(sharing.profileForSharing({...certified,biographyVisible:false}).biography,undefined);
console.log("Certificates and classification passed: backup/share round trips, legacy shape, validation, safe links and hidden biography.");

const clientProfile={...p,projects:p.projects.map((item,index)=>index===0?{...item,client:"Khách hàng Việt Nam & Singapore"}:item)};
assert.deepEqual(sharing.decodeProfile(sharing.encodeProfile(clientProfile)),clientProfile);
assert.deepEqual(sharing.validateProfile(JSON.parse(JSON.stringify(clientProfile))),clientProfile);
assert.equal(Object.hasOwn(sharing.validateProfile(p).projects[0],"client"),false);
for(const client of [null,42,{},"x".repeat(5001)])assert.throws(()=>sharing.validateProfile({...p,projects:[{...p.projects[0],client}]}));
assert.equal(sharing.validateProfile({...p,projects:[{...p.projects[0],client:""}]}).projects[0].client,"");
console.log("Project clients passed: optional legacy field, Unicode backup/share round trips and validation.");

const cover="data:image/webp;base64,"+"a".repeat(30000);
const covers={...p,projects:p.projects.slice(0,3).map(item=>({...item,coverImage:cover})),projectLogos:Array(6).fill({...logo,image:"data:image/png;base64,"+"b".repeat(16000)})};
assert.deepEqual(sharing.decodeProfile(sharing.encodeProfile(covers)),covers);
assert.deepEqual(sharing.validateProfile(JSON.parse(JSON.stringify(covers))),covers);
assert.equal(Object.hasOwn(sharing.validateProfile(p).projects[0],"coverImage"),false);
for(const coverImage of [null,42,"javascript:alert(1)","data:image/svg+xml;base64,PHN2Zz4=","/project-previews/../secret.jpg","//evil.example/image.png","data:image/png;base64,"+"a".repeat(32000)])assert.throws(()=>sharing.validateProfile({...p,projects:[{...p.projects[0],coverImage}]}));
assert.throws(()=>sharing.validateProfile({...p,projects:Array(4).fill({...p.projects[0],coverImage:cover})}));
assert.equal(profile.projectCoverFor({url:"https://www.zrooom.com/"}),"/project-previews/zrooom.jpg");
assert.equal(profile.projectCoverFor({url:"https://github.com/insofanhh/cotoom"}),"/project-previews/cotoom.jpg");
assert.equal(profile.projectCoverFor({url:"https://hulmac.vn",coverImage:""}),"");
assert.equal(profile.projectCoverFor({url:"https://example.com"}),"");
for(const coverImage of ["/project-previews/hulmac.jpg","https://example.com/preview.jpg",""])assert.equal(sharing.validateProfile({...p,projects:[{...p.projects[0],coverImage}]}).projects[0].coverImage,coverImage);
console.log("Project covers passed: uploads/backup/share round trips, separate image budgets, safe image sources, explicit removal and legacy snapshot compatibility.");
