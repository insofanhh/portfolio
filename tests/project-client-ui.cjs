const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.TEST_BASE_URL||"http://127.0.0.1:3000";
const m={exports:{}};new Function("module","exports",ts.transpileModule(fs.readFileSync("lib/profile.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
(async()=>{
 const browser=await chromium.launch({headless:true,channel:"chrome"});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce",acceptDownloads:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base);await page.evaluate(profile=>localStorage.setItem("portfolio-studio-draft-v1",JSON.stringify({...profile,projects:profile.projects.map(({client,...project})=>project)})),m.exports.initial);await page.reload();
  await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).click();await page.getByRole("tab",{name:/^Dự án/}).click();
  const first=page.getByRole("tabpanel").locator(".editor-item").first();
  assert.equal(await first.getByLabel("Khách hàng",{exact:true}).inputValue(),"");
  const client="Khách hàng Việt Nam & Singapore";
  await first.getByLabel("Khách hàng",{exact:true}).fill(client);await page.getByRole("button",{name:"Lưu thay đổi",exact:true}).click();await page.reload();
  await page.locator(".project-client").getByText(client,{exact:false}).waitFor();assert.equal(await page.locator(".project-client").count(),1);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("portfolio-studio-draft-v1")));assert.equal(saved.projects[0].client,client);
  await page.locator("#projects").scrollIntoViewIfNeeded();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  fs.mkdirSync(".data/cv-qa",{recursive:true});await page.screenshot({path:".data/cv-qa/project-client-mobile.png"});
  const response=await page.request.post(base+"/api/shares",{data:saved});assert.equal(response.status(),201);const {id}=await response.json();
  const hr=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:"reduce",acceptDownloads:true});hr.on("pageerror",e=>errors.push(e.message));
  await hr.goto(base+"/?s="+id);await hr.locator(".project-client").getByText(client,{exact:false}).waitFor();assert.equal(await hr.getByRole("button",{name:"Chỉnh sửa",exact:true}).count(),0);
  const [pdf]=await Promise.all([hr.waitForEvent("download"),hr.locator("header").getByRole("button",{name:"Tải CV PDF",exact:true}).click()]);await pdf.saveAs(".data/cv-qa/project-client-browser.pdf");assert.equal(await hr.locator(".cv-export-dialog").count(),0);
  await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).click();await page.getByRole("tab",{name:/^Dự án/}).click();await first.getByLabel("Khách hàng",{exact:true}).fill("");await page.getByRole("button",{name:"Lưu thay đổi",exact:true}).click();await page.getByRole("dialog").waitFor({state:"hidden"});assert.equal(await page.locator(".project-client").count(),0);
  await hr.reload();await hr.locator(".project-client").getByText(client,{exact:false}).waitFor();assert.deepEqual(errors,[]);
  console.log("Project client UI passed: legacy editing, persistence, mobile layout, empty field hidden, immutable HR share and direct PDF download.");
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
