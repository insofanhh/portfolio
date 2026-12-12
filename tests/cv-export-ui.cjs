
const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");const {PDFDocument}=require("pdf-lib");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");const base=process.env.TEST_BASE_URL||"http://127.0.0.1:3000";
const m={exports:{}};new Function("module","exports",ts.transpileModule(fs.readFileSync("lib/profile.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
(async()=>{const browser=await chromium.launch({headless:true,channel:process.env.PLAYWRIGHT_CHANNEL||"chrome"});try{
 fs.mkdirSync(".data/cv-qa",{recursive:true});const context=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:1000},reducedMotion:"reduce"});const page=await context.newPage();const errors=[],fonts=[],posts=[];
 page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(r.url().includes("/fonts/"))fonts.push(r.url());if(r.method()==="POST")posts.push(r.url());});
 const direct=async(scope,author,file)=>{
  const [download]=await Promise.all([page.waitForEvent("download"),scope.getByRole("button",{name:"Tải CV PDF",exact:true}).click()]);
  assert.equal(await page.locator(".cv-export-dialog").count(),0);const bytes=fs.readFileSync(await download.path());assert.equal((await PDFDocument.load(bytes)).getAuthor(),author);if(file)fs.writeFileSync(file,bytes);
 };
 await page.goto(base);await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).waitFor();assert.equal(fonts.length,0);
 await direct(page.locator("header"),m.exports.initial.name,".data/cv-qa/hr-direct.pdf");assert.equal(fonts.length,2);assert.deepEqual(posts,[]);
 await direct(page.locator(".hero-actions"),m.exports.initial.name);assert.equal(await page.evaluate(()=>localStorage.getItem("portfolio-studio-draft-v1")),null);
 await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).click();await page.getByLabel("Họ và tên",{exact:false}).fill("Bản nháp CV chưa lưu");await page.getByRole("tab",{name:"Liên kết",exact:true}).click();await page.locator(".backup-controls").getByRole("button",{name:"Xuất CV PDF",exact:true}).click();
 const dialog=page.locator(".cv-export-dialog");await dialog.getByLabel("Vị trí ứng tuyển",{exact:false}).fill("Kỹ sư Full-stack");await dialog.getByLabel("Tóm tắt chuyên môn trong CV",{exact:true}).fill("Kỹ sư phần mềm xây dựng sản phẩm web.");await dialog.getByRole("checkbox",{name:"Kèm ảnh đại diện",exact:true}).check();
 const [draft]=await Promise.all([page.waitForEvent("download"),dialog.getByRole("button",{name:"Tải CV PDF",exact:true}).click()]);await draft.saveAs(".data/cv-qa/draft.pdf");assert.equal((await PDFDocument.load(fs.readFileSync(".data/cv-qa/draft.pdf"))).getAuthor(),"Bản nháp CV chưa lưu");assert.equal(await page.evaluate(()=>localStorage.getItem("portfolio-studio-draft-v1")),null);
 for(const [width,height] of [[390,644],[320,568],[844,390]]){await page.setViewportSize({width,height});const box=await dialog.getByRole("button",{name:"Tải CV PDF",exact:true}).boundingBox();assert.ok(box.y>=0&&box.y+box.height<=height&&box.x>=0&&box.x+box.width<=width);}
 const fixture={...m.exports.initial,name:"Hồ sơ CV gửi HR"};const response=await page.request.post(base+"/api/shares",{data:fixture});assert.equal(response.status(),201);const id=(await response.json()).id;
 await page.setViewportSize({width:390,height:844});await page.goto(base+"/?s="+id);await page.locator("header").getByRole("button",{name:"Tải CV PDF",exact:true}).waitFor();
 // A local draft must never alter the CV belonging to the shared snapshot.
 await page.evaluate(profile=>localStorage.setItem("portfolio-studio-draft-v1",JSON.stringify({...profile,name:"Unrelated local owner"})),m.exports.initial);await page.reload();
 await direct(page.locator("header"),fixture.name,".data/cv-qa/shared.pdf");await direct(page.locator(".hero-actions"),fixture.name);assert.equal(await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).count(),0);assert.equal(await page.locator("input:not([type=hidden]),textarea").count(),0);
 await page.goto(base+"/so-yeu-ly-lich?s="+id);await direct(page.locator("header"),fixture.name);await direct(page.locator(".bio-identity"),fixture.name);
 await page.setViewportSize({width:1440,height:1000});await page.goto(base);await page.getByRole("button",{name:"Xem trước",exact:true}).click();await direct(page.locator("header"),"Unrelated local owner");assert.equal(await page.locator(".cv-export-dialog").count(),0);
 const failed=await browser.newPage({acceptDownloads:true});await failed.route("**/fonts/NotoSans-Regular.ttf",route=>route.fulfill({status:503,body:"Unavailable"}));await failed.goto(base+"/?s="+id);await failed.locator("header").getByRole("button",{name:"Tải CV PDF",exact:true}).click();await failed.getByRole("alert").filter({hasText:"Không tải được phông chữ PDF"}).waitFor();assert.equal(await failed.locator(".cv-export-dialog").count(),0);
 await failed.unroute("**/fonts/NotoSans-Regular.ttf");const [retry]=await Promise.all([failed.waitForEvent("download"),failed.locator("header").getByRole("button",{name:"Tải CV PDF",exact:true}).click()]);assert.ok(retry.suggestedFilename().endsWith(".pdf"));
 assert.deepEqual(errors,[]);console.log("CV UI passed: HR downloads directly from header/hero/biography with no editable modal; shared snapshot ignores local drafts; preview direct download; owner-only customization and unsaved export; mobile; font failure/retry.");
}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1});
