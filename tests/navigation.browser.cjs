const fs = require("node:fs");
const http = require("node:http");
const { chromium } = require("playwright");
const html = fs.readFileSync("public/index.html", "utf8");
const sw = fs.readFileSync("public/sw.js", "utf8");
const manifest = fs.readFileSync("public/manifest.webmanifest", "utf8");
const icon = fs.readFileSync("public/icon.svg", "utf8");
function assert(condition, message) { if (!condition) throw new Error(message); }
async function visible(locator) { return locator.evaluate(el => !el.hidden && getComputedStyle(el).display !== "none" && el.getClientRects().length > 0); }
async function runViewport(browser,width,height,mobile){
 const server=http.createServer((req,res)=>{if(req.url==="/"){res.writeHead(200,{"content-type":"text/html; charset=utf-8","cache-control":"no-store"});return res.end(html)}if(req.url==="/sw.js"){res.writeHead(200,{"content-type":"application/javascript","service-worker-allowed":"/"});return res.end(sw)}if(req.url==="/manifest.webmanifest"){res.writeHead(200,{"content-type":"application/manifest+json"});return res.end(manifest)}if(req.url==="/icon.svg"){res.writeHead(200,{"content-type":"image/svg+xml"});return res.end(icon)}if(req.url.startsWith("/api/")){res.writeHead(200,{"content-type":"application/json"});return res.end(JSON.stringify({ok:true,data:[]}))}res.writeHead(404);res.end()});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});const compactViewport=width<=760&&!(height<=500&&width<=900);const errors=[];page.on("pageerror",e=>errors.push(e.message));
 try{
  await page.goto("http://127.0.0.1:"+server.address().port+"/",{waitUntil:"domcontentloaded"});
  assert(html.includes("نسخه ۱.۴.۰ · تغییرات")&&html.includes("<strong>۱.۴.۰</strong>"),"Application version must be 1.4.0 in header and release notes");
  assert(sw.includes("white-rose-shell-v15"),"Service worker cache must be v14");
  await page.waitForFunction(()=>typeof showTab==="function"&&typeof bindNavigation==="function");
  const loginPortalState=await page.evaluate(()=>{const portal=document.createElement("div");portal.className="nav-submenu-portal";document.body.appendChild(portal);const state={display:getComputedStyle(portal).display,visibility:getComputedStyle(portal).visibility,visible:portal.getClientRects().length>0};portal.remove();return state});
  assert(loginPortalState.display==="none"&&loginPortalState.visibility==="hidden"&&!loginPortalState.visible,"Mobile navigation submenu must never appear over the login screen "+JSON.stringify(loginPortalState));
  await page.evaluate(()=>{me={role:"admin",permissions:{},display_name:"آزمون",must_change_password:false};document.body.classList.add("authenticated");document.querySelector("#appView").classList.remove("hidden");applyAccess();showTab("overview");});
  assert(await page.locator("#logoutBtn").count()===1,"Top logout action must remain");assert(await page.locator("#mobileLogout,#sidebarLogout").count()===0,"Duplicate bottom/sidebar logout actions must be removed");
  const groups=[{id:"registration",tabs:["invoices","customers"]},{id:"definitions",tabs:["services","doctors","operators","commissions"]},{id:"users",tabs:["users","password"]}];
  for(const data of groups){
   const group=page.locator('.sidebar-nav .nav-group[data-nav-group="'+data.id+'"]');const toggle=group.locator(":scope > .nav-group-toggle");const submenu=page.locator('.nav-group[data-nav-group="'+data.id+'"] .nav-submenu, body > .nav-submenu-portal').filter({has:page.locator('.tab[data-nav-group-owner="'+data.id+'"]')});
   await toggle.click();assert(await group.evaluate(e=>e.classList.contains("is-open")),"Group did not open "+data.id);assert(await visible(submenu),"Submenu hidden "+data.id);
   assert(await submenu.locator(".nav-submenu-heading").count()===1,"Submenu must have a titled header "+data.id);
   assert(await toggle.evaluate(e=>e.classList.contains("active")),"Open group must receive active state "+data.id);
   const pos=await submenu.evaluate(e=>{const r=e.getBoundingClientRect();const nav=document.querySelector("#appView .sidebar-nav").getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height,navTop:nav.top}});
   assert(pos.top>=0&&pos.bottom<=height&&pos.left>=0&&pos.right<=width,"Submenu outside viewport "+JSON.stringify(pos));
   if(compactViewport){assert(pos.width<=360&&pos.height<=190,"Mobile submenu must remain compact "+JSON.stringify(pos));assert(pos.bottom<=pos.navTop+1,"Mobile submenu must sit above bottom navigation "+JSON.stringify(pos));}
   await toggle.click();assert(!(await group.evaluate(e=>e.classList.contains("is-open"))),"Group did not close "+data.id);
   await toggle.click();assert(await visible(submenu),"Group did not reopen "+data.id);
   for(const name of data.tabs){
    if(!(await group.evaluate(e=>e.classList.contains("is-open")))){await toggle.click();assert(await visible(submenu),"Submenu failed to reopen for "+name)}
    const item=submenu.locator('.tab[data-tab="'+name+'"]');await item.click();
    const state=await page.evaluate(n=>{const visible=[...document.querySelectorAll(".panel[id^='panel-']")].filter(p=>!p.hidden&&getComputedStyle(p).display!=="none"&&p.getClientRects().length).map(p=>p.id);const b=document.querySelector('.sidebar-nav .tab[data-tab="'+n+'"],.nav-submenu-portal .tab[data-tab="'+n+'"]');return {visible,active:!!b&&b.classList.contains("active")}},name);
    assert(state.visible.length===1&&state.visible[0]==="panel-"+name&&state.active,"Page action failed "+name+" "+JSON.stringify(state));
    const compact=await page.evaluate(()=>matchMedia("(max-width:760px)").matches&&!matchMedia("(orientation:landscape) and (max-height:500px) and (max-width:900px)").matches);
    if(compact)assert(await submenu.evaluate(e=>e.hidden),"Compact mobile submenu did not close after selection "+name);
   }
  }
  const expenses=page.locator('.sidebar-nav .tab[data-tab="expenses"]');await expenses.click();
  assert(await page.locator("#panel-expenses").evaluate(e=>!e.hidden&&getComputedStyle(e).display!=="none"),"Expenses action failed");
  assert(await expenses.evaluate(e=>e.classList.contains("active")),"Expenses must be highlighted after selection");
  const definitions=page.locator('.sidebar-nav .nav-group[data-nav-group="definitions"] > .nav-group-toggle');
  await definitions.click();
  const switchState=await page.evaluate(()=>({expenses:document.querySelector('.sidebar-nav .tab[data-tab="expenses"]').classList.contains("active"),definitions:document.querySelector('.sidebar-nav .nav-group[data-nav-group="definitions"] > .nav-group-toggle').classList.contains("active"),registration:document.querySelector('.sidebar-nav .nav-group[data-nav-group="registration"] > .nav-group-toggle').classList.contains("active")}));
  assert(!switchState.expenses&&switchState.definitions&&!switchState.registration,"Opening Definitions must clear Expenses and activate Definitions "+JSON.stringify(switchState));
  const service=page.locator('.tab[data-tab="services"]');await service.click();
  const childState=await page.evaluate(()=>({service:!!document.querySelector('.tab[data-tab="services"]')?.classList.contains("active"),definitions:document.querySelector('.sidebar-nav .nav-group[data-nav-group="definitions"] > .nav-group-toggle').classList.contains("active")}));
  assert(childState.service&&childState.definitions,"Selecting a Definitions child must keep its group highlighted "+JSON.stringify(childState));
  await expenses.click();
  const returnState=await page.evaluate(()=>({expenses:document.querySelector('.sidebar-nav .tab[data-tab="expenses"]').classList.contains("active"),definitions:document.querySelector('.sidebar-nav .nav-group[data-nav-group="definitions"] > .nav-group-toggle').classList.contains("active")}));
  assert(returnState.expenses&&!returnState.definitions,"Returning to Expenses must clear Definitions "+JSON.stringify(returnState));
  const metrics=await page.evaluate(()=>{const sidebar=document.querySelector("#appView .sidebar").getBoundingClientRect();const credit=document.querySelector("#appView .mobile-powered-by").getBoundingClientRect();const nav=document.querySelector("#appView .sidebar-nav").getBoundingClientRect();return {sidebar:{top:sidebar.top,bottom:sidebar.bottom},credit:{top:credit.top,bottom:credit.bottom},nav:{top:nav.top,bottom:nav.bottom},scrollWidth:document.documentElement.scrollWidth,innerWidth}});
  if(compactViewport){assert(metrics.scrollWidth<=metrics.innerWidth+1,"Horizontal page overflow");assert(metrics.credit.top>=metrics.nav.bottom-1,"Copyright overlaps navigation");assert(metrics.sidebar.top<=metrics.credit.top,"Sidebar footer outside fixed bar");}
  assert(errors.length===0,"Browser errors: "+errors.join(" | "));
  console.log("PASS all grouped menu actions, submenu geometry and footer layout at "+width+"x"+height);
 }finally{await page.close();await new Promise(resolve=>server.close(resolve))}
}
(async()=>{const browser=await chromium.launch({headless:true});try{await runViewport(browser,1440,1000,false);await runViewport(browser,390,844,true);await runViewport(browser,736,390,true);
 await runViewport(browser,844,390,true);await runViewport(browser,707,1536,true);await runViewport(browser,375,667,true);console.log("PASS navigation regression suite")}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
