const assert=require("node:assert/strict"),fs=require("node:fs");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.TEST_BASE_URL||"http://127.0.0.1:3000";
(async()=>{
 const browser=await chromium.launch({headless:true,channel:"chrome"});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:"reduce"}),errors=[];
  page.on("pageerror",error=>errors.push(error.message));await page.goto(base);await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).waitFor();
  await page.locator(".projects-grid").scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>[...document.querySelectorAll('.project-cover img')].length===3&&[...document.querySelectorAll('.project-cover img')].every(image=>image.complete&&image.naturalWidth>0));
  const roles=await page.locator(".project-info").evaluateAll(items=>items.map(item=>[...item.children].find(child=>child.textContent.startsWith("Vai trò:"))?.textContent));
  assert.deepEqual(roles,["Vai trò: Maintenance & Support","Vai trò: Full-stack Developer","Vai trò: Fullstack Developer"]);
  fs.mkdirSync(".data",{recursive:true});await page.screenshot({path:".data/project-covers-desktop.png"});
  for(const width of [320,390]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const box=await page.locator(".project-cover").first().boundingBox();assert.ok(Math.abs(box.height-220)<2);}
  await page.locator(".project-cover").first().screenshot({path:".data/project-cover-mobile.png"});
  await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).click();await page.getByRole("tab",{name:/^Dự án/}).click();
  const first=page.getByRole("tabpanel").locator(".editor-item").first();
  await first.getByRole("button",{name:"Gỡ ảnh website",exact:true}).click();await page.getByRole("button",{name:"Lưu thay đổi",exact:true}).click();await page.getByRole("dialog").waitFor({state:"hidden"});await page.reload();
  await page.locator(".project-cover").first().locator(".project-emblem").waitFor();assert.equal(await page.locator(".project-cover").first().locator("img").count(),0);
  await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).click();await page.getByRole("tab",{name:/^Dự án/}).click();
  await first.getByLabel("Tải ảnh website dự án",{exact:true}).setInputFiles({name:"unsupported.svg",mimeType:"image/svg+xml",buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')});await first.getByRole("alert").filter({hasText:"Chọn ảnh JPG"}).waitFor();
  await first.getByLabel("Tải ảnh website dự án",{exact:true}).setInputFiles("public/project-previews/zrooom.jpg");
  await page.waitForFunction(()=>document.querySelector('.editor-item img[alt^="Xem trước ảnh website"]')?.getAttribute("src")?.startsWith("data:image/"));
  await page.waitForFunction(()=>!document.querySelector(".editor-footer button").disabled);await page.getByRole("button",{name:"Lưu thay đổi",exact:true}).click();await page.getByRole("dialog").waitFor({state:"hidden"});await page.reload();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("portfolio-studio-draft-v1")));assert.ok(saved.projects[0].coverImage.startsWith("data:image/"));assert.ok(saved.projects[0].coverImage.length<=32000);
  await page.locator(".projects-grid").scrollIntoViewIfNeeded();await page.waitForFunction(()=>{const image=document.querySelector('.project-cover img');return image?.complete&&image.naturalWidth>0;});
  const response=await page.request.post(base+"/api/shares",{data:saved});assert.equal(response.status(),201);const {id}=await response.json();
  const hr=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:"reduce"});hr.on("pageerror",e=>errors.push(e.message));await hr.goto(base+"/?s="+id);await hr.locator(".projects-grid").scrollIntoViewIfNeeded();
  await hr.waitForFunction(()=>{const image=document.querySelector('.project-cover img');return image?.getAttribute("src")?.startsWith("data:image/")&&image.complete&&image.naturalWidth>0;});assert.equal(await hr.getByRole("button",{name:"Chỉnh sửa",exact:true}).count(),0);
  await page.route("https://preview.example.invalid/custom.jpg",route=>route.fulfill({status:200,contentType:"image/jpeg",body:fs.readFileSync("public/project-previews/hulmac.jpg")}));
  await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).click();await page.getByRole("tab",{name:/^Dự án/}).click();await first.getByLabel("Link ảnh website (không bắt buộc)",{exact:true}).fill("https://preview.example.invalid/custom.jpg");await page.getByRole("button",{name:"Lưu thay đổi",exact:true}).click();await page.getByRole("dialog").waitFor({state:"hidden"});await page.locator(".projects-grid").scrollIntoViewIfNeeded();await page.waitForFunction(()=>{const image=document.querySelector('.project-cover img');return image?.getAttribute("src")==="https://preview.example.invalid/custom.jpg"&&image.complete&&image.naturalWidth>0;});
  await hr.reload();await hr.locator(".projects-grid").scrollIntoViewIfNeeded();await hr.waitForFunction(()=>document.querySelector('.project-cover img')?.getAttribute("src")?.startsWith("data:image/"));
  const failed={...saved,projects:saved.projects.map((item,i)=>i===0?{...item,coverImage:"https://preview.example.invalid/failed.jpg"}:item)};
  const failedResponse=await page.request.post(base+"/api/shares",{data:failed});assert.equal(failedResponse.status(),201);const failedId=(await failedResponse.json()).id;await hr.route("https://preview.example.invalid/**",route=>route.abort());await hr.goto(base+"/?s="+failedId);await hr.locator(".projects-grid").scrollIntoViewIfNeeded();await hr.locator(".project-cover").first().locator(".project-emblem").waitFor();
  assert.deepEqual(errors,[]);console.log("Project covers UI passed: bundled previews, mobile bounds, explicit removal, invalid upload, compressed upload/persistence, image URL, immutable HR shares and image error fallback.");
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
