
const assert=require("node:assert/strict");const fs=require("node:fs");const ts=require("typescript");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");const base=process.env.TEST_BASE_URL||"http://127.0.0.1:3000";
(async()=>{const b=await chromium.launch({headless:true,channel:process.env.PLAYWRIGHT_CHANNEL||"chrome"});try{
 const p=await b.newPage({viewport:{width:1440,height:1000},reducedMotion:"no-preference"});const errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.goto(base);await p.getByRole("button",{name:"Chỉnh sửa",exact:true}).waitFor();
 await p.waitForFunction(()=>document.querySelector(".project")?.classList.contains("reveal-pending"));
 const before=await p.locator(".project").first().evaluate(el=>({opacity:getComputedStyle(el).opacity,translate:getComputedStyle(el).translate}));assert.equal(before.opacity,"0");assert.ok(before.translate.includes("42px"));
 assert.deepEqual(await p.locator(".project").evaluateAll(nodes=>nodes.map(el=>el.style.getPropertyValue("--reveal-delay"))),["0ms","90ms","180ms"]);
 await p.getByRole("link",{name:"Dự án",exact:true}).click();
 await p.waitForFunction(()=>[...document.querySelectorAll(".project")].every(el=>el.classList.contains("visible")&&parseFloat(getComputedStyle(el).opacity)>.99));
 assert.ok((await p.locator(".project").first().evaluate(el=>getComputedStyle(el).transitionDuration)).includes("0.9s"));
 assert.ok(await p.locator(".project").first().evaluate(el=>getComputedStyle(el).translate.split(" ").every(value=>Math.abs(parseFloat(value))<1)));
 await p.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));await p.locator("#projects").scrollIntoViewIfNeeded();assert.equal(await p.locator(".project.reveal-pending").count(),0);
 await p.locator(".skills").scrollIntoViewIfNeeded();await p.waitForFunction(()=>[...document.querySelectorAll(".skills .reveal")].some(el=>el.classList.contains("visible")));
 await p.emulateMedia({reducedMotion:"reduce"});await p.waitForFunction(()=>!document.querySelector("main .reveal-pending"));
 assert.equal(await p.locator(".skills .reveal").first().evaluate(el=>getComputedStyle(el).transitionDuration),"0s");
 const mobile=await b.newPage({viewport:{width:390,height:844},reducedMotion:"no-preference"});await mobile.goto(base);await mobile.getByRole("button",{name:"Chỉnh sửa",exact:true}).waitFor();
 assert.deepEqual(await mobile.locator(".skills>div").evaluateAll(nodes=>nodes.slice(0,4).map(el=>el.style.getPropertyValue("--reveal-delay"))),["0ms","90ms","0ms","90ms"]);
 await mobile.locator(".projects-grid").scrollIntoViewIfNeeded();await mobile.waitForFunction(()=>document.querySelector(".project.visible"));assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const m={exports:{}};new Function("module","exports",ts.transpileModule(fs.readFileSync("lib/profile.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
 await mobile.evaluate(profile=>localStorage.setItem("portfolio-studio-draft-v1",JSON.stringify({...profile,biography:{...Object.fromEntries(["birthDate","gender","phone","birthPlace","hometown","nationality","address","education","interests","passions","personality","values","maritalStatus","health","familyNotes","notes"].map(key=>[key,""])),health:"Synthetic long biography. ".repeat(150),family:[],customFields:[]}})),m.exports.initial);
 await mobile.goto(base+"/so-yeu-ly-lich");await mobile.getByRole("button",{name:"Chỉnh sửa",exact:true}).waitFor();await mobile.locator("#life").scrollIntoViewIfNeeded();await mobile.waitForFunction(()=>document.querySelector("#life")?.classList.contains("visible"));assert.ok(await mobile.locator("#life").evaluate(el=>el.getBoundingClientRect().height>innerHeight));
 const fallbackContext=await b.newContext();await fallbackContext.addInitScript(()=>{delete window.IntersectionObserver;});const fallback=await fallbackContext.newPage();fallback.on("pageerror",e=>errors.push(e.message));await fallback.goto(base);await fallback.getByRole("button",{name:"Chỉnh sửa",exact:true}).waitFor();assert.equal(await fallback.locator("main .reveal-pending").count(),0);assert.equal(await fallback.locator(".project").first().evaluate(el=>getComputedStyle(el).opacity),"1");
 const focusContext=await b.newContext({reducedMotion:"no-preference"});await focusContext.addInitScript(()=>{window.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};});const focus=await focusContext.newPage();focus.on("pageerror",e=>errors.push(e.message));await focus.goto(base);await focus.getByRole("button",{name:"Chỉnh sửa",exact:true}).waitFor();await focus.locator(".project a").first().focus();assert.equal(await focus.locator(".project").first().evaluate(el=>el.classList.contains("visible")&&getComputedStyle(el).opacity==="1"),true);
 assert.deepEqual(errors,[]);console.log("Scroll-in verified: fade/slide on entry, desktop/mobile row stagger, nav anchors, tall biography sections, one-time reveal, reduced-motion changes, missing observer fallback and keyboard focus visibility.");
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
