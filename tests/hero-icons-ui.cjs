
const assert=require("node:assert/strict");const fs=require("node:fs");const ts=require("typescript");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.TEST_BASE_URL||"http://127.0.0.1:3000";
const icons=JSON.parse(fs.readFileSync("lib/tool-icons.json","utf8"));
(async()=>{const browser=await chromium.launch({headless:true,channel:process.env.PLAYWRIGHT_CHANNEL||"chrome"});try{
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:"reduce"});const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(base);await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).waitFor();
 await page.waitForFunction(()=>document.querySelector(".hero-portrait img")?.naturalWidth>0);
 const imageSource=await page.locator(".hero-portrait img").getAttribute("src");
 assert.equal(await page.locator(".hero-portrait img").getAttribute("alt"),"Ảnh chân dung của Anh Ha");
 for(const name of ["PHP","Wordpress","MySQL"]){
  const result=await page.evaluate(name=>{
   const skill=[...document.querySelectorAll(".skills>div")].find(row=>row.querySelector("span")?.textContent.trim().toLowerCase()===name.toLowerCase());
   const tool=[...document.querySelectorAll(".toolkit-group:not(.toolkit-copy) li")].find(row=>row.querySelector("span")?.textContent.trim().toLowerCase()===name.toLowerCase());
   const paths=row=>[...row.querySelectorAll("svg.tool-icon path")].map(path=>path.getAttribute("d"));
   return {skill:paths(skill),tool:paths(tool),color:getComputedStyle(skill.querySelector("svg")).color};
  },name);
  assert.deepEqual(result.skill,icons[name.toLowerCase()].paths);assert.deepEqual(result.tool,result.skill);assert.equal(result.color,"rgb(181, 245, 209)");
 }
 fs.mkdirSync(".data",{recursive:true});await page.locator(".hero-visual").screenshot({path:".data/hero-portrait-desktop.png"});
 for(const [width,height] of [[1440,1000],[1024,900],[768,1024],[390,844],[320,740]]){
  await page.setViewportSize({width,height});
  const position=await page.locator(".hero-portrait").evaluate(el=>{const rect=el.getBoundingClientRect(),body=document.querySelector(".code-body").getBoundingClientRect();const css=getComputedStyle(el);return {x:rect.x,right:rect.right,y:rect.y,bottom:rect.bottom,bodyY:body.top,bodyBottom:body.bottom,textBottom:document.querySelector(".code-comment").getBoundingClientRect().bottom,angle:Math.atan2(new DOMMatrix(css.transform).b,new DOMMatrix(css.transform).a)*180/Math.PI,radius:parseFloat(css.borderRadius),viewport:innerWidth,scroll:document.documentElement.scrollWidth};});
  assert.ok(position.radius>=12);assert.ok(position.angle>0&&position.angle<12);assert.ok(position.x>=0&&position.right<=width,JSON.stringify({width,position}));assert.ok(position.scroll<=width,JSON.stringify({width,position}));
  if(width<=480)assert.ok(position.y>=position.textBottom,"Mobile portrait must not cover the code");
 }
 await page.setViewportSize({width:390,height:844});await page.locator(".hero-visual").screenshot({path:".data/hero-portrait-mobile.png"});
 const m={exports:{}};new Function("module","exports",ts.transpileModule(fs.readFileSync("lib/profile.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
 await page.evaluate(profile=>localStorage.setItem("portfolio-studio-draft-v1",JSON.stringify({...profile,avatar:""})),m.exports.initial);await page.reload();await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).waitFor();assert.equal(await page.locator(".hero-portrait").count(),0);
 const alternate=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=c.height=80;return c.toDataURL();});
 await page.evaluate(({profile,avatar})=>localStorage.setItem("portfolio-studio-draft-v1",JSON.stringify({...profile,avatar,skills:"php, WordPress, My SQL, WP"})),{profile:m.exports.initial,avatar:alternate});await page.reload();await page.getByRole("button",{name:"Chỉnh sửa",exact:true}).waitFor();
 assert.equal(await page.locator(".hero-portrait img").getAttribute("src"),alternate);assert.notEqual(alternate,imageSource);
 assert.equal(await page.locator(".skills svg.tool-icon").count(),4);
 assert.deepEqual(errors,[]);console.log("Hero/icons UI passed: shared uploaded photo, clockwise tilt, rounded edges, five responsive widths, no mobile overlap/overflow, no-photo fallback, PHP/WordPress/MySQL SVGs match toolkit, case/spacing aliases and mint color.");
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
