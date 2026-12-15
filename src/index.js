import { HTML, MANIFEST, SERVICE_WORKER, ICON } from "./assets.js";
const H={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","x-frame-options":"DENY","referrer-policy":"strict-origin-when-cross-origin","permissions-policy":"camera=(), microphone=(), geolocation=()"};
const j=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:H});
const fail=(message,status=400)=>j({ok:false,message},status);
const uuid=()=>crypto.randomUUID();
const textOk=(v,n=200)=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=n;
const intOk=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const dateOk=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
const bp=v=>Number.isInteger(v)&&v>=0&&v<=10000;
async function bodyOf(req){const n=Number(req.headers.get("content-length")||0);if(n>100000)throw Error("درخواست بیش از حد بزرگ است");const raw=await req.text();if(new TextEncoder().encode(raw).length>100000)throw Error("درخواست بیش از حد بزرگ است");let b;try{b=JSON.parse(raw)}catch{throw Error("ساختار JSON معتبر نیست")}if(!b||Array.isArray(b)||typeof b!=="object")throw Error("بدنه نامعتبر است");return b}
async function hashPassword(password,salt){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(salt),iterations:100000,hash:"SHA-256"},key,256);return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function sha(v){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
function token(){const a=crypto.getRandomValues(new Uint8Array(32));return btoa(String.fromCharCode(...a)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","")}
async function audit(env,user,action,type,id,details={}){await env.DB.prepare("INSERT INTO clinic_audit_log(id,actor_user_id,action,entity_type,entity_id,details_json) VALUES(?,?,?,?,?,?)").bind(uuid(),user?.id||null,action,type,id,JSON.stringify(details)).run()}
async function auth(req,env){const t=(req.headers.get("authorization")||"").replace(/^Bearer /,"");if(!t)return null;const s=await env.DB.prepare("SELECT s.id_hash,s.expires_at,u.id,u.username,u.display_name,u.role,u.permissions_json,u.must_change_password FROM clinic_sessions s JOIN clinic_users u ON u.id=s.user_id WHERE s.id_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.is_active=1").bind(await sha(t)).first();if(!s)return null;return {...s,permissions:JSON.parse(s.permissions_json||"{}")}}
function allowed(user,permission){return user.role==="admin"||user.permissions[permission]===true}
function permissionFor(path,method){
if(path==="/api/auth/logout")return null;
if(path==="/api/auth/password")return "password.change";
if(path==="/api/dashboard")return "financial.reports";
if(path.startsWith("/api/admin/"))return "admin";
const map={"/api/customers":"customers","/api/services":"services","/api/doctors":"doctors","/api/operators":"operators","/api/commission-rates":"commissions","/api/invoices":"invoices","/api/expenses":"expenses"};
const key=map[path];if(path==="/api/admin/users")return "admin";if(path.startsWith("/api/invoices/"))return "invoices.read";return key?key+"."+(method==="GET"?"read":"write"):null;
}
async function need(req,env,permission){const u=await auth(req,env);if(!u)return {response:fail("ابتدا وارد سامانه شوید",401)};if(u.must_change_password&&permission!=="password.change")return {response:fail("ابتدا باید رمز عبور اولیه را تغییر دهید",403)};if(permission&&!allowed(u,permission))return {response:fail("دسترسی کافی ندارید",403)};return {user:u}}
async function list(env,table,columns,order){return (await env.DB.prepare("SELECT "+columns+" FROM "+table+" ORDER BY "+order).all()).results||[]}
async function setup(req,env){
if(!env.BOOTSTRAP_SECRET)return fail("کلید راه‌اندازی اولیه تنظیم نشده است",503);
const b=await bodyOf(req);
if(b.bootstrap_secret!==env.BOOTSTRAP_SECRET)return fail("کلید راه‌اندازی نامعتبر است",401);
if(!textOk(b.username,80)||!/^[a-zA-Z0-9._-]+$/.test(b.username)||!textOk(b.display_name,120)||!textOk(b.password,200)||b.password.length<12)return fail("نام کاربری معتبر، نام نمایشی و رمز قوی حداقل ۱۲ نویسه الزامی است");
const exists=await env.DB.prepare("SELECT COUNT(*) n FROM clinic_users").first();
if(exists.n)return fail("راه‌اندازی قبلاً انجام شده است",409);
const salt=token(),id=uuid(),password_hash=await hashPassword(b.password,salt);
await env.DB.prepare("INSERT INTO clinic_users(id,username,password_hash,password_salt,display_name,role,must_change_password) VALUES(?,?,?,?,?,'admin',0)").bind(id,b.username.trim(),password_hash,salt,b.display_name.trim()).run();
await audit(env,{id},"system.bootstrap","user",id);
return j({ok:true,message:"مدیر اولیه با رمز انتخابی شما ساخته شد.",username:b.username.trim()},201)
}
async function login(req,env){
const b=await bodyOf(req);if(!textOk(b.username,80)||!textOk(b.password,200))return fail("نام کاربری و رمز عبور الزامی است");
const ip=req.headers.get("cf-connecting-ip")||"unknown-client";const ipHash=await sha(ip);
const attempt=await env.DB.prepare("SELECT failed_count,window_started_at,locked_until FROM clinic_login_attempts WHERE ip_hash=?").bind(ipHash).first();
if(attempt?.locked_until&&Date.parse(attempt.locked_until)>Date.now())return fail("به دلیل تلاش‌های ناموفق، ورود موقتاً مسدود شده است. ۱۵ دقیقه بعد تلاش کنید.",429);
const u=await env.DB.prepare("SELECT * FROM clinic_users WHERE username=? COLLATE NOCASE AND is_active=1").bind(b.username.trim()).first();
const valid=!!u&&await hashPassword(b.password,u.password_salt)===u.password_hash;
if(!valid){
const count=attempt&&Date.now()-Date.parse(attempt.window_started_at)<15*60*1000?attempt.failed_count+1:1;
const locked=count>=8?new Date(Date.now()+15*60*1000).toISOString():null;
await env.DB.prepare("INSERT INTO clinic_login_attempts(ip_hash,failed_count,window_started_at,locked_until) VALUES(?,?,?,?) ON CONFLICT(ip_hash) DO UPDATE SET failed_count=excluded.failed_count,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(ipHash,count,new Date(Date.now()-(count-1)*1000).toISOString(),locked).run();
return fail(locked?"تعداد تلاش‌های ناموفق بیش از حد مجاز است؛ ورود برای ۱۵ دقیقه مسدود شد.":"نام کاربری یا رمز عبور اشتباه است",locked?429:401);
}
await env.DB.prepare("DELETE FROM clinic_login_attempts WHERE ip_hash=?").bind(ipHash).run();
const t=token(),exp=new Date(Date.now()+8*60*60*1000).toISOString();
await env.DB.prepare("INSERT INTO clinic_sessions(id_hash,user_id,expires_at) VALUES(?,?,?)").bind(await sha(t),u.id,exp).run();
await audit(env,{id:u.id},"auth.login","user",u.id);
return j({ok:true,token:t,user:{id:u.id,username:u.username,display_name:u.display_name,role:u.role,permissions:JSON.parse(u.permissions_json||"{}"),must_change_password:!!u.must_change_password},expires_at:exp})
}
async function passwordChange(req,env,u){const b=await bodyOf(req);if(!textOk(b.new_password,200)||b.new_password.length<12)return fail("رمز جدید باید حداقل ۱۲ نویسه داشته باشد");const row=await env.DB.prepare("SELECT password_hash,password_salt FROM clinic_users WHERE id=?").bind(u.id).first();if(b.current_password){if(await hashPassword(b.current_password,row.password_salt)!==row.password_hash)return fail("رمز فعلی نادرست است",401)}else if(!u.must_change_password)return fail("رمز فعلی الزامی است");const salt=token(),h=await hashPassword(b.new_password,salt);await env.DB.prepare("UPDATE clinic_users SET password_hash=?,password_salt=?,must_change_password=0,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(h,salt,u.id).run();await audit(env,u,"auth.password_changed","user",u.id);return j({ok:true,message:"رمز عبور تغییر کرد"})}
async function customers(req,env,u){if(req.method==="GET")return j({ok:true,data:await (await env.DB.prepare("SELECT id,first_name,last_name,phone,created_at,is_active FROM clinic_customers WHERE is_active=1 ORDER BY last_name,first_name").all()).results||[]});const b=await bodyOf(req);if(!textOk(b.first_name,100)||!textOk(b.last_name,100)||!textOk(b.phone,30))return fail("نام، نام خانوادگی و تلفن الزامی است");const id=uuid();try{await env.DB.prepare("INSERT INTO clinic_customers(id,first_name,last_name,phone) VALUES(?,?,?,?)").bind(id,b.first_name.trim(),b.last_name.trim(),b.phone.trim()).run();await audit(env,u,"customer.created","customer",id);return j({ok:true,data:{id}},201)}catch{return fail("شماره تلفن تکراری است یا اطلاعات معتبر نیست",409)}}
async function services(req,env,u){if(req.method==="GET")return j({ok:true,data:await list(env,"clinic_services","id,name,description,price_rial,is_active,created_at","name")});const b=await bodyOf(req);if(!textOk(b.name,160)||!intOk(b.price_rial))return fail("نام خدمت و تعرفه ریالی معتبر الزامی است");const id=uuid();await env.DB.prepare("INSERT INTO clinic_services(id,name,description,price_rial) VALUES(?,?,?,?)").bind(id,b.name.trim(),b.description||null,b.price_rial).run();await audit(env,u,"service.created","service",id);return j({ok:true,data:{id}},201)}
async function providers(req,env,u,type){if(req.method==="GET")return j({ok:true,data:await env.DB.prepare("SELECT id,provider_type,first_name,last_name,phone,default_commission_bp,is_active FROM clinic_providers WHERE provider_type=? ORDER BY last_name,first_name").bind(type).all().then(x=>x.results)});const b=await bodyOf(req);if(!textOk(b.first_name,100)||!textOk(b.last_name,100)||!bp(b.default_commission_bp??0))return fail("اطلاعات ارائه‌دهنده یا درصد کمیسیون نامعتبر است");const id=uuid();await env.DB.prepare("INSERT INTO clinic_providers(id,provider_type,first_name,last_name,phone,default_commission_bp) VALUES(?,?,?,?,?,?)").bind(id,type,b.first_name.trim(),b.last_name.trim(),b.phone||null,b.default_commission_bp??0).run();await audit(env,u,type+".created",type,id);return j({ok:true,data:{id}},201)}
async function rate(req,env,u){if(req.method==="GET"){const rows=await env.DB.prepare("SELECT r.id,r.provider_id,r.service_id,r.commission_bp,p.provider_type,p.first_name||' '||p.last_name provider_name,s.name service_name FROM clinic_provider_service_rates r JOIN clinic_providers p ON p.id=r.provider_id JOIN clinic_services s ON s.id=r.service_id ORDER BY p.provider_type,p.last_name,s.name").all();return j({ok:true,data:rows.results||[]})}const b=await bodyOf(req);if(!textOk(b.provider_id)||!textOk(b.service_id)||!bp(b.commission_bp))return fail("اطلاعات نرخ کمیسیون نامعتبر است");const id=uuid();await env.DB.prepare("INSERT INTO clinic_provider_service_rates(id,provider_id,service_id,commission_bp) VALUES(?,?,?,?) ON CONFLICT(provider_id,service_id) DO UPDATE SET commission_bp=excluded.commission_bp").bind(id,b.provider_id,b.service_id,b.commission_bp).run();await audit(env,u,"commission.rate_set","provider_service",b.provider_id,{service_id:b.service_id,commission_bp:b.commission_bp});return j({ok:true})}
function distribute(total,weights){const sum=weights.reduce((a,b)=>a+b,0);if(!total)return weights.map(()=>0);if(!sum)throw Error("مبنای تقسیم تخفیف صفر است");const out=weights.map(w=>Math.floor(total*w/sum));let left=total-out.reduce((a,b)=>a+b,0);for(let i=0;left>0;i=(i+1)%out.length){if(weights[i]>0){out[i]++;left--}}return out}
async function invoice(req,env,u,discountApproved=false){
if(req.method==="GET"){const limit=Math.min(100,Math.max(1,Number(new URL(req.url).searchParams.get("limit")||30)));const rows=await env.DB.prepare("SELECT i.id,i.invoice_no,i.invoice_date,i.gross_rial,i.row_discount_rial,i.invoice_discount_rial,i.payable_rial,c.first_name||' '||c.last_name customer_name FROM clinic_invoices i JOIN clinic_customers c ON c.id=i.customer_id ORDER BY i.invoice_date DESC,i.created_at DESC LIMIT ?").bind(limit).all();return j({ok:true,data:rows.results||[]})}
const b=await bodyOf(req);if(!textOk(b.customer_id)||!dateOk(b.invoice_date)||!Array.isArray(b.items)||!b.items.length||b.items.length>50||!intOk(b.invoice_discount_rial??0))return fail("اطلاعات فاکتور نامعتبر است");if(!textOk(b.idempotency_key,100))return fail("شناسه یکتای درخواست الزامی است");const prior=await env.DB.prepare("SELECT entity_id FROM clinic_sync_receipts WHERE idempotency_key=?").bind(b.idempotency_key).first();if(prior)return j({ok:true,data:{id:prior.entity_id,replayed:true}});const customer=await env.DB.prepare("SELECT id FROM clinic_customers WHERE id=? AND is_active=1").bind(b.customer_id).first();if(!customer)return fail("مشتری پیدا نشد",404);
const prepared=[];let gross=0,rowDiscount=0;
for(const [i,x] of b.items.entries()){if(!textOk(x.service_id)||!intOk(x.quantity,1,1000)||!bp(x.row_discount_bp??0))return fail("ردیف فاکتور نامعتبر است");const s=await env.DB.prepare("SELECT * FROM clinic_services WHERE id=? AND is_active=1").bind(x.service_id).first();if(!s)return fail("خدمت فعال پیدا نشد",404);const rg=s.price_rial*x.quantity;if(!Number.isSafeInteger(rg))return fail("مبلغ ردیف بیش از حد مجاز است");const rd=Math.floor(rg*(x.row_discount_bp??0)/10000);const net=rg-rd;gross+=rg;rowDiscount+=rd;const doctor=x.doctor_id?await env.DB.prepare("SELECT * FROM clinic_providers WHERE id=? AND provider_type='doctor' AND is_active=1").bind(x.doctor_id).first():null;const operator=x.operator_id?await env.DB.prepare("SELECT * FROM clinic_providers WHERE id=? AND provider_type='operator' AND is_active=1").bind(x.operator_id).first():null;if(x.doctor_id&&!doctor||x.operator_id&&!operator)return fail("پزشک یا اپراتور انتخاب‌شده معتبر نیست");const dr=doctor?await env.DB.prepare("SELECT commission_bp FROM clinic_provider_service_rates WHERE provider_id=? AND service_id=?").bind(doctor.id,s.id).first():null;const or=operator?await env.DB.prepare("SELECT commission_bp FROM clinic_provider_service_rates WHERE provider_id=? AND service_id=?").bind(operator.id,s.id).first():null;prepared.push({i,s,doctor,operator,dbp:dr?.commission_bp??doctor?.default_commission_bp??0,obp:or?.commission_bp??operator?.default_commission_bp??0,rg,rd,net})}
if(!Number.isSafeInteger(gross)||!Number.isSafeInteger(rowDiscount)||b.invoice_discount_rial>gross-rowDiscount)return fail("مبلغ تخفیف کلی از مانده فاکتور بیشتر است");
if((b.invoice_discount_rial>0||b.items.some(x=>(x.row_discount_bp??0)>0))&&!discountApproved){
 const requestId=uuid();
 await env.DB.prepare("INSERT INTO clinic_discount_requests(id,payload_json,requested_by,status,amount_rial) VALUES(?,?,?,'pending',?)").bind(requestId,JSON.stringify(b),u.id,b.invoice_discount_rial+rowDiscount).run();
 await audit(env,u,"discount.requested","discount_request",requestId,{amount_rial:b.invoice_discount_rial});
 return j({ok:true,pending_approval:true,data:{request_id:requestId},message:"درخواست تخفیف برای تأیید مدیر ارسال شد."},202)
 }const weights=prepared.map(x=>x.net);const shares=distribute(b.invoice_discount_rial,weights);const payable=gross-rowDiscount-b.invoice_discount_rial;const fy=new Intl.DateTimeFormat("en-US-u-ca-persian",{year:"numeric",timeZone:"UTC"}).format(new Date(b.invoice_date+"T12:00:00Z"));const seq=await env.DB.prepare("INSERT INTO clinic_invoice_sequences(fiscal_year,next_value) VALUES(?,1) ON CONFLICT(fiscal_year) DO UPDATE SET next_value=next_value+1 RETURNING next_value").bind(fy).first();const no=fy+"-"+String(seq.next_value).padStart(6,"0");const id=uuid();const statements=[env.DB.prepare("INSERT INTO clinic_invoices(id,invoice_no,customer_id,invoice_date,gross_rial,row_discount_rial,invoice_discount_rial,payable_rial,idempotency_key,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(id,no,b.customer_id,b.invoice_date,gross,rowDiscount,b.invoice_discount_rial,payable,b.idempotency_key,u.id)];
prepared.forEach((x,i)=>{const net=x.net-shares[i];const dc=Math.floor(net*x.dbp/10000),oc=Math.floor(net*x.obp/10000);statements.push(env.DB.prepare("INSERT INTO clinic_invoice_items(id,invoice_id,line_no,service_id,service_name_snapshot,doctor_id,doctor_name_snapshot,operator_id,operator_name_snapshot,quantity,unit_price_rial,row_discount_bp,row_gross_rial,row_discount_rial,invoice_discount_share_rial,net_rial,doctor_commission_bp,doctor_commission_rial,operator_commission_bp,operator_commission_rial) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(uuid(),id,i+1,x.s.id,x.s.name,x.doctor?.id||null,x.doctor?(x.doctor.first_name+" "+x.doctor.last_name):null,x.operator?.id||null,x.operator?(x.operator.first_name+" "+x.operator.last_name):null,x.quantity,x.s.price_rial,b.items[i].row_discount_bp??0,x.rg,x.rd,shares[i],net,x.dbp,dc,x.obp,oc))});
statements.push(env.DB.prepare("INSERT INTO clinic_sync_receipts(idempotency_key,entity_type,entity_id) VALUES(?,?,?)").bind(b.idempotency_key,"invoice",id));statements.push(env.DB.prepare("INSERT INTO clinic_audit_log(id,actor_user_id,action,entity_type,entity_id,details_json) VALUES(?,?,?,?,?,?)").bind(uuid(),u.id,"invoice.created","invoice",id,JSON.stringify({invoice_no:no,payable_rial:payable})));
await env.DB.batch(statements);
try{await sendInvoiceTelegram(env,{invoice_no:no,payable_rial:payable,invoice_date:b.invoice_date,customer_name:(await env.DB.prepare("SELECT first_name||' '||last_name n FROM clinic_customers WHERE id=?").bind(b.customer_id).first())?.n||""})}catch(e){console.error("Telegram notification failed",e)}
return j({ok:true,data:{id,invoice_no:no,gross_rial:gross,row_discount_rial:rowDiscount,invoice_discount_rial:b.invoice_discount_rial,payable_rial:payable}},201)}
async function adminUsers(req,env,u){
if(req.method==="GET"){const rows=await env.DB.prepare("SELECT id,username,display_name,role,permissions_json,is_active,must_change_password,created_at FROM clinic_users ORDER BY created_at").all();return j({ok:true,data:(rows.results||[]).map(x=>({...x,permissions:JSON.parse(x.permissions_json||"{}")}))})}
if(req.method==="POST"){const b=await bodyOf(req);if(!textOk(b.username,80)||!/^[a-zA-Z0-9._-]+$/.test(b.username)||!textOk(b.display_name,120)||!textOk(b.password,200)||b.password.length<12||!["admin","staff"].includes(b.role))return fail("اطلاعات کاربر نامعتبر است؛ رمز اولیه باید حداقل ۱۲ نویسه داشته باشد");const allowedKeys=["customers.read","customers.write","services.read","services.write","doctors.read","doctors.write","operators.read","operators.write","commissions.read","commissions.write","invoices.read","invoices.write","expenses.read","expenses.write","financial.reports"];const p={};for(const k of allowedKeys)p[k]=b.permissions?.[k]===true;const salt=token(),id=uuid(),password_hash=await hashPassword(b.password,salt);try{await env.DB.prepare("INSERT INTO clinic_users(id,username,password_hash,password_salt,display_name,role,permissions_json,must_change_password) VALUES(?,?,?,?,?,?,?,1)").bind(id,b.username.trim(),password_hash,salt,b.display_name.trim(),b.role,JSON.stringify(p)).run();await audit(env,u,"user.created","user",id,{username:b.username,role:b.role});return j({ok:true,data:{id}},201)}catch{return fail("نام کاربری تکراری است یا ثبت کاربر ناموفق بود",409)}}
return fail("روش درخواست پشتیبانی نمی‌شود",405)
}
async function sendInvoiceTelegram(env,data){
 if(!env.TELEGRAM_BOT_TOKEN)return;
 const setting=await env.DB.prepare("SELECT value FROM clinic_settings WHERE key='telegram_chat_id'").first();
 if(!setting?.value)return;
 const message="🌹 کلینیک رز سفید\nفاکتور جدید: "+data.invoice_no+"\nمشتری: "+data.customer_name+"\nتاریخ: "+data.invoice_date+"\nمبلغ: "+Number(data.payable_rial).toLocaleString("en-US")+" ریال";
 const response=await fetch("https://api.telegram.org/bot"+env.TELEGRAM_BOT_TOKEN+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:setting.value,text:message})});
 if(!response.ok)throw Error("Telegram HTTP "+response.status);
}

const TELEGRAM_MANAGER="foadbarzin";
async function telegramApi(env,method,payload){
 if(!env.TELEGRAM_BOT_TOKEN)throw Error("توکن امن ربات در Cloudflare تنظیم نشده است");
 const r=await fetch("https://api.telegram.org/bot"+env.TELEGRAM_BOT_TOKEN+"/"+method,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
 const data=await r.json().catch(()=>({ok:false,description:"Invalid Telegram response"}));
 if(!r.ok||!data.ok)throw Error("Telegram API: "+(data.description||r.status));
 return data.result;
}
async function telegramSetup(req,env,u){
 if(!env.TELEGRAM_BOT_TOKEN)return fail("Secret با نام TELEGRAM_BOT_TOKEN تنظیم نشده است",503);
 let stage="getMe";
 try{
  const bot=await telegramApi(env,"getMe",{});
  if(String(bot.username||"").toLowerCase()!=="whiteroseclinicbot")return fail("توکن به ربات @WhiteRoseClinicBot تعلق ندارد. ربات شناسایی‌شده: @"+String(bot.username||"نامشخص"),409);
  stage="create_webhook_secret";
  let row=await env.DB.prepare("SELECT value FROM clinic_settings WHERE key='telegram_webhook_secret'").first(),secret=row?.value;
  if(!secret){secret=token();await env.DB.prepare("INSERT INTO clinic_settings(key,value,updated_by) VALUES('telegram_webhook_secret',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_by=excluded.updated_by,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(secret,u.id).run()}
  stage="setWebhook";
  const webhook=new URL("/api/telegram/webhook",new URL(req.url).origin).toString();
  await telegramApi(env,"setWebhook",{url:webhook,secret_token:secret,allowed_updates:["message"],drop_pending_updates:false});
  stage="getWebhookInfo";
  const hook=await telegramApi(env,"getWebhookInfo",{});
  if(hook.url!==webhook)return fail("تلگرام نشانی Webhook مورد انتظار را تأیید نکرد.",502);
  await audit(env,u,"telegram.webhook_configured","setting","telegram_webhook",{bot_username:bot.username});
  return j({ok:true,message:"هویت ربات و Webhook با موفقیت تأیید شد.",data:{webhook_configured:true,manager_username:TELEGRAM_MANAGER,chat_linked:!!(await env.DB.prepare("SELECT value FROM clinic_settings WHERE key='telegram_chat_id'").first())?.value}})
 }catch(e){return fail("خطا در مرحله "+stage+": "+String(e.message||e).slice(0,180),502)}
}
async function telegramStatus(req,env){
 if(!env.TELEGRAM_BOT_TOKEN)return fail("Secret با نام TELEGRAM_BOT_TOKEN تنظیم نشده است",503);
 try{const [bot,hook,chat]=await Promise.all([telegramApi(env,"getMe",{}),telegramApi(env,"getWebhookInfo",{}),env.DB.prepare("SELECT value FROM clinic_settings WHERE key='telegram_chat_id'").first()]);
 let valid=false,chatError=null;if(chat?.value){try{const info=await telegramApi(env,"getChat",{chat_id:chat.value});valid=String(info.username||"").toLowerCase()===TELEGRAM_MANAGER.toLowerCase()}catch(e){chatError=String(e.message||e).slice(0,160)}}
 const expected=new URL("/api/telegram/webhook",new URL(req.url).origin).toString();return j({ok:true,data:{bot_username:bot.username||null,bot_identity_valid:String(bot.username||"").toLowerCase()==="whiteroseclinicbot",webhook_configured:!!hook.url,webhook_url_matches:hook.url===expected,pending_update_count:hook.pending_update_count||0,last_error_message:hook.last_error_message||null,chat_linked:!!chat?.value,manager_chat_valid:valid,chat_error:chatError}})
 }catch(e){return fail("بررسی تلگرام ناموفق بود: "+String(e.message||e).slice(0,200),502)}
}
async function telegramTestMessage(req,env,u){
 if(!env.TELEGRAM_BOT_TOKEN)return fail("Secret با نام TELEGRAM_BOT_TOKEN تنظیم نشده است",503);
 const chat=(await env.DB.prepare("SELECT value FROM clinic_settings WHERE key='telegram_chat_id'").first())?.value;if(!chat)return fail("Chat ID مدیر ثبت نشده است؛ مدیر باید ابتدا ربات را Start کند.",409);
 try{const info=await telegramApi(env,"getChat",{chat_id:chat});if(String(info.username||"").toLowerCase()!==TELEGRAM_MANAGER.toLowerCase())return fail("Chat ID ذخیره‌شده متعلق به @"+TELEGRAM_MANAGER+" نیست؛ مدیر باید ربات را Start کند.",409);
 const sent=await telegramApi(env,"sendMessage",{chat_id:chat,text:"🌹 پیام آزمایشی کلینیک رز سفید\nاتصال ربات و ارسال پیام به مدیر تأیید شد."});await audit(env,u,"telegram.test_message_sent","telegram",null,{message_id:sent.message_id});return j({ok:true,message:"پیام آزمایشی با موفقیت برای مدیر ارسال شد."})
 }catch(e){return fail("ارسال پیام آزمایشی ناموفق بود: "+String(e.message||e).slice(0,200),502)}
}
async function telegramWebhook(req,env){
 const secret=(await env.DB.prepare("SELECT value FROM clinic_settings WHERE key='telegram_webhook_secret'").first())?.value;
 if(!secret||req.headers.get("x-telegram-bot-api-secret-token")!==secret)return fail("درخواست وب‌هوک نامعتبر است",403);
 const update=await req.json().catch(()=>null),message=update?.message;
 if(!message?.chat?.id||!message?.from)return j({ok:true});
 const username=String(message.from.username||"").replace(/^@/,"").toLowerCase();
 const textValue=String(message.text||"").trim();
 if(username!==TELEGRAM_MANAGER.toLowerCase())return j({ok:true});
 if(/^\/start(?:@\w+)?(?:\s|$)/i.test(textValue)){
  await env.DB.prepare("INSERT INTO clinic_settings(key,value) VALUES('telegram_chat_id',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(String(message.chat.id)).run();
  await telegramApi(env,"sendMessage",{chat_id:message.chat.id,text:"🌹 اتصال شما به گزارش‌های مدیریتی کلینیک رز سفید برقرار شد.\nبرای دریافت گزارش کامل فاکتورهای پرداخت‌شده، از مدیر سامانه بخواهید گزارش تلگرام را ارسال کند."});
 }
 return j({ok:true});
}
async function telegramActivityReport(env){
 const latest=await env.DB.prepare("SELECT action,entity_type,created_at FROM clinic_audit_log WHERE action NOT IN ('auth.login','auth.logout') ORDER BY created_at DESC LIMIT 1").first();
 const last=latest?.created_at||null;
 const count=async(table,col="created_at")=>{const q="SELECT COUNT(*) n FROM "+table+(last?" WHERE "+col+">?":"");return (await (last?env.DB.prepare(q).bind(last):env.DB.prepare(q)).first())?.n||0};
 const [customers,services,invoices,payments,expenses,appointments]=await Promise.all([count("clinic_customers"),count("clinic_services"),count("clinic_invoices"),count("clinic_payments"),count("clinic_expenses"),count("clinic_appointments")]);
 const totals=await env.DB.prepare("SELECT (SELECT COUNT(*) FROM clinic_customers) customers,(SELECT COUNT(*) FROM clinic_services) services,(SELECT COUNT(*) FROM clinic_invoices) invoices,(SELECT COUNT(*) FROM clinic_payments WHERE status='paid') paid_payments,(SELECT COUNT(*) FROM clinic_expenses) expenses,(SELECT COUNT(*) FROM clinic_appointments) appointments").first();
 const days=last?Math.max(0,Math.floor((Date.now()-Date.parse(last))/86400000)):null;
 return {latest,last_action:latest?.action||"بدون سابقه",days_without_activity:days,added_since_last:{customers,services,invoices,payments,expenses,appointments},totals};
}
function htmlEscape(v){return String(v??"—").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;")}
async function sendTelegramLong(env,chatId,message){
 const max=3900;const chunks=[];let current="";
 for(const line of message.split("\n")){if((current+"\n"+line).length>max&&current){chunks.push(current);current=""}current+=(current?"\n":"")+line}
 if(current)chunks.push(current);
 for(const chunk of chunks)await telegramApi(env,"sendMessage",{chat_id:chatId,text:chunk,parse_mode:"HTML",disable_web_page_preview:true});
 return chunks.length;
}
async function telegramSendManagerReport(req,env,u){
 const chat=(await env.DB.prepare("SELECT value FROM clinic_settings WHERE key='telegram_chat_id'").first())?.value;
 if(!chat)return fail("مدیر هنوز ربات را Start نکرده است؛ مدیر باید با حساب @"+TELEGRAM_MANAGER+" ربات را Start کند.",409); try{const info=await telegramApi(env,"getChat",{chat_id:chat});if(String(info.username||"").toLowerCase()!==TELEGRAM_MANAGER.toLowerCase())return fail("Chat ID ذخیره‌شده متعلق به @"+TELEGRAM_MANAGER+" نیست؛ مدیر باید ربات را Start کند.",409)}catch(e){return fail("شناسه گفت‌وگوی مدیر معتبر نیست: "+String(e.message||e).slice(0,160),409)}
 const activity=await telegramActivityReport(env);
 const fmt=n=>Number(n||0).toLocaleString("en-US");
 const lastText=activity.latest?.created_at?new Date(activity.latest.created_at).toLocaleString("fa-IR",{timeZone:"Asia/Tehran"}):"ثبت نشده";
 let sent=0;
 const summary="🌹 <b>گزارش مدیریتی کلینیک رز سفید</b>\nآخرین فعالیت عملیاتی: "+htmlEscape(lastText)+"\nاقدام آخر: "+htmlEscape(activity.last_action)+"\nمدت بدون فعالیت: "+(activity.days_without_activity??"نامشخص")+" روز\n\n<b>کل اطلاعات فعلی</b>\nمشتریان: "+fmt(activity.totals.customers)+"\nخدمات: "+fmt(activity.totals.services)+"\nفاکتورها: "+fmt(activity.totals.invoices)+"\nپرداخت‌های موفق: "+fmt(activity.totals.paid_payments)+"\nهزینه‌ها: "+fmt(activity.totals.expenses)+"\nنوبت‌ها: "+fmt(activity.totals.appointments)+"\n\n<b>ثبت‌شده پس از آخرین فعالیت</b>\nمشتریان: "+fmt(activity.added_since_last.customers)+" | خدمات: "+fmt(activity.added_since_last.services)+"\nفاکتورها: "+fmt(activity.added_since_last.invoices)+" | پرداخت‌ها: "+fmt(activity.added_since_last.payments)+"\nهزینه‌ها: "+fmt(activity.added_since_last.expenses)+" | نوبت‌ها: "+fmt(activity.added_since_last.appointments);
 await sendTelegramLong(env,chat,summary);sent++;
 const rows=(await env.DB.prepare("SELECT p.id payment_id,p.amount_rial paid_amount,p.method,p.paid_at,p.reference,p.status,i.id invoice_id,i.invoice_no,i.invoice_date,i.gross_rial,i.row_discount_rial,i.invoice_discount_rial,i.payable_rial,c.first_name||' '||c.last_name customer_name,c.phone,COALESCE(u.display_name,'—') received_by FROM clinic_payments p JOIN clinic_invoices i ON i.id=p.invoice_id JOIN clinic_customers c ON c.id=i.customer_id LEFT JOIN clinic_users u ON u.id=p.received_by WHERE p.status='paid' ORDER BY p.paid_at,p.id").all()).results||[];
 for(const row of rows){
  const items=(await env.DB.prepare("SELECT line_no,service_name_snapshot,doctor_name_snapshot,operator_name_snapshot,quantity,unit_price_rial,row_discount_rial,invoice_discount_share_rial,net_rial FROM clinic_invoice_items WHERE invoice_id=? ORDER BY line_no").bind(row.invoice_id).all()).results||[];
  const itemText=items.map(x=>"\n"+x.line_no+". "+htmlEscape(x.service_name_snapshot)+" | تعداد: "+fmt(x.quantity)+" | فی: "+fmt(x.unit_price_rial)+" ریال | تخفیف ردیف: "+fmt(x.row_discount_rial)+" | سهم تخفیف فاکتور: "+fmt(x.invoice_discount_share_rial)+" | خالص: "+fmt(x.net_rial)+" ریال\nپزشک: "+htmlEscape(x.doctor_name_snapshot)+" | اپراتور: "+htmlEscape(x.operator_name_snapshot)).join("");
  const message="🧾 <b>فاکتور پرداخت‌شده</b>\nشماره: <b>"+htmlEscape(row.invoice_no)+"</b>\nتاریخ فاکتور: "+htmlEscape(row.invoice_date)+"\nتاریخ پرداخت: "+htmlEscape(row.paid_at)+"\nمشتری: "+htmlEscape(row.customer_name)+"\nتلفن: "+htmlEscape(row.phone)+"\n\n<b>اقلام:</b>"+(itemText||"\nجزئیات ردیف ندارد")+"\n\nناخالص: "+fmt(row.gross_rial)+" ریال\nتخفیف ردیف: "+fmt(row.row_discount_rial)+" ریال\nتخفیف کلی: "+fmt(row.invoice_discount_rial)+" ریال\nمبلغ فاکتور: "+fmt(row.payable_rial)+" ریال\n<b>مبلغ این پرداخت: "+fmt(row.paid_amount)+" ریال</b>\nروش پرداخت: "+htmlEscape(row.method)+"\nشماره پیگیری: "+htmlEscape(row.reference)+"\nدریافت‌کننده: "+htmlEscape(row.received_by);
  await sendTelegramLong(env,chat,message);sent++;
 }
 await audit(env,u,"telegram.manager_report_sent","telegram_report",null,{paid_invoice_payments:rows.length,messages_sent:sent});
 return j({ok:true,message:"گزارش مدیریتی و جزئیات "+rows.length+" پرداخت موفق ارسال شد.",data:{paid_payment_records:rows.length,messages_sent:sent}})
}

async function adminSettings(req,env,u){
 if(req.method==="GET"){const rows=await env.DB.prepare("SELECT key,value FROM clinic_settings WHERE key NOT LIKE '%secret%'").all();return j({ok:true,data:Object.fromEntries((rows.results||[]).map(x=>[x.key,x.value]))})}
 const b=await bodyOf(req);if(typeof b.telegram_chat_id!=="string"||b.telegram_chat_id.length>100)return fail("شناسه تلگرام نامعتبر است");
 await env.DB.prepare("INSERT INTO clinic_settings(key,value,updated_by) VALUES('telegram_chat_id',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_by=excluded.updated_by,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(b.telegram_chat_id.trim(),u.id).run();
 await audit(env,u,"settings.telegram_chat_id_updated","setting","telegram_chat_id");return j({ok:true})
}
async function discountRequests(req,env,u){
 if(req.method==="GET"){const rows=await env.DB.prepare("SELECT r.id,r.status,r.created_at,r.payload_json,r.amount_rial,u.display_name requested_by FROM clinic_discount_requests r JOIN clinic_users u ON u.id=r.requested_by WHERE r.status='pending' ORDER BY r.created_at").all();return j({ok:true,data:(rows.results||[]).map(x=>({id:x.id,status:x.status,created_at:x.created_at,requested_by:x.requested_by,payload:JSON.parse(x.payload_json)}))})}
 const b=await bodyOf(req);if(!textOk(b.request_id,80)||!["approve","reject"].includes(b.action))return fail("درخواست یا عملیات نامعتبر است");
 const row=await env.DB.prepare("SELECT * FROM clinic_discount_requests WHERE id=?").bind(b.request_id).first();if(!row)return fail("درخواست پیدا نشد",404);if(row.status!=="pending")return fail("این درخواست قبلاً بررسی شده است",409);
 if(b.action==="reject"){await env.DB.prepare("UPDATE clinic_discount_requests SET status='rejected',reviewed_by=?,reviewed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='pending'").bind(u.id,row.id).run();await audit(env,u,"discount.rejected","discount_request",row.id);return j({ok:true,message:"درخواست تخفیف رد شد."})}
 const payload=JSON.parse(row.payload_json);const result=await invoice(new Request("https://internal/api/invoices",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)}),env,{id:u.id},true);
 if(!result.ok)return result;
 const response=await result.json();if(!response.ok)return j(response,result.status);
 await env.DB.prepare("UPDATE clinic_discount_requests SET status='approved',reviewed_by=?,reviewed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),invoice_id=? WHERE id=? AND status='pending'").bind(u.id,response.data.id,row.id).run();
 await audit(env,u,"discount.approved","discount_request",row.id,{invoice_id:response.data.id});return j({ok:true,data:response.data,message:"تخفیف تأیید و فاکتور صادر شد."},201)
}
async function adminData(req,env,u){
 const b=await bodyOf(req);const allowedTables={customers:"clinic_customers",services:"clinic_services",doctors:"clinic_providers",operators:"clinic_providers",users:"clinic_users",expenses:"clinic_expenses"};
 if(!allowedTables[b.entity]||!Array.isArray(b.ids)||!b.ids.length||b.ids.length>200||b.ids.some(x=>!textOk(x,80)))return fail("فهرست انتخاب‌شده نامعتبر است");
 if(b.entity==="users"&&b.ids.includes(u.id))return fail("امکان غیرفعال‌سازی حساب مدیر واردشده وجود ندارد");
 const table=allowedTables[b.entity],type=b.entity==="doctors"||b.entity==="operators"?"provider_type":null;
 let count=0;
 for(const id of [...new Set(b.ids)]){
  let q=type?"UPDATE "+table+" SET is_active=0 WHERE id=? AND "+type+"=?":"UPDATE "+table+" SET is_active=0 WHERE id=?";
  const r=type?await env.DB.prepare(q).bind(id,b.entity==="doctors"?"doctor":"operator").run():await env.DB.prepare(q).bind(id).run();
  count+=r.meta?.changes||0;
 }
 await audit(env,u,"data.bulk_deactivated",b.entity,null,{ids:b.ids,count});return j({ok:true,data:{count},message:count+" مورد غیرفعال شد؛ سوابق مالی حذف نشد."})
}
async function invoiceDetail(req,env){const id=new URL(req.url).pathname.split("/").pop();if(!textOk(id,80))return fail("شناسه فاکتور نامعتبر است");const head=await env.DB.prepare("SELECT i.*,c.first_name||' '||c.last_name customer_name,c.phone FROM clinic_invoices i JOIN clinic_customers c ON c.id=i.customer_id WHERE i.id=?").bind(id).first();if(!head)return fail("فاکتور پیدا نشد",404);const items=await env.DB.prepare("SELECT line_no,service_name_snapshot,doctor_name_snapshot,operator_name_snapshot,quantity,unit_price_rial,row_discount_rial,invoice_discount_share_rial,net_rial,doctor_commission_rial,operator_commission_rial FROM clinic_invoice_items WHERE invoice_id=? ORDER BY line_no").bind(id).all();return j({ok:true,data:{...head,items:items.results||[]}})}
async function expense(req,env,u){if(req.method==="GET")return j({ok:true,data:await (await env.DB.prepare("SELECT id,title,amount_rial,expense_date,description,created_by,created_at,is_active FROM clinic_expenses WHERE is_active=1 ORDER BY expense_date DESC").all()).results||[]});const b=await bodyOf(req);if(!textOk(b.title,200)||!intOk(b.amount_rial,1)||!dateOk(b.expense_date))return fail("عنوان، مبلغ و تاریخ هزینه الزامی است");const id=uuid();await env.DB.prepare("INSERT INTO clinic_expenses(id,title,amount_rial,expense_date,description,created_by) VALUES(?,?,?,?,?,?)").bind(id,b.title.trim(),b.amount_rial,b.expense_date,b.description||null,u.id).run();await audit(env,u,"expense.created","expense",id);return j({ok:true,data:{id}},201)}
async function dashboard(url,env){const from=url.searchParams.get("from"),to=url.searchParams.get("to");if(from&&!dateOk(from)||to&&!dateOk(to)||from&&to&&from>to)return fail("بازه تاریخ نامعتبر است");const a=await env.DB.prepare("SELECT COALESCE(SUM(payable_rial),0) revenue,(SELECT COALESCE(SUM(amount_rial),0) FROM clinic_expenses WHERE is_active=1 AND (? IS NULL OR expense_date>=?) AND (? IS NULL OR expense_date<=?)) expenses,(SELECT COALESCE(SUM(doctor_commission_rial),0) FROM clinic_invoice_items it JOIN clinic_invoices i ON i.id=it.invoice_id WHERE (? IS NULL OR i.invoice_date>=?) AND (? IS NULL OR i.invoice_date<=?)) doctor_commission,(SELECT COALESCE(SUM(operator_commission_rial),0) FROM clinic_invoice_items it JOIN clinic_invoices i ON i.id=it.invoice_id WHERE (? IS NULL OR i.invoice_date>=?) AND (? IS NULL OR i.invoice_date<=?)) operator_commission,(SELECT COUNT(*) FROM clinic_customers WHERE is_active=1 AND (? IS NULL OR substr(created_at,1,10)>=?) AND (? IS NULL OR substr(created_at,1,10)<=?)) customers,(SELECT COUNT(*) FROM clinic_invoice_items it JOIN clinic_invoices i ON i.id=it.invoice_id WHERE (? IS NULL OR i.invoice_date>=?) AND (? IS NULL OR i.invoice_date<=?)) services,(SELECT COUNT(*) FROM clinic_invoices WHERE (? IS NULL OR invoice_date>=?) AND (? IS NULL OR invoice_date<=?)) invoices FROM clinic_invoices WHERE (? IS NULL OR invoice_date>=?) AND (? IS NULL OR invoice_date<=?)").bind(from,from,to,to,from,from,to,to,from,from,to,to,from,from,to,to,from,from,to,to,from,from,to,to,from,from,to,to).first();return j({ok:true,data:{...a,net_profit_rial:a.revenue-a.expenses}})}
async function reportCommission(url,env,type){const from=url.searchParams.get("from"),to=url.searchParams.get("to");const col=type==="doctor"?"doctor":"operator";return env.DB.prepare("SELECT "+col+"_id provider_id,"+col+"_name_snapshot provider_name,SUM("+col+"_commission_rial) commission_rial,COUNT(*) service_count FROM clinic_invoice_items it JOIN clinic_invoices i ON i.id=it.invoice_id WHERE "+col+"_id IS NOT NULL AND (? IS NULL OR i.invoice_date>=?) AND (? IS NULL OR i.invoice_date<=?) GROUP BY "+col+"_id,"+col+"_name_snapshot ORDER BY commission_rial DESC").bind(from,from,to,to).all().then(x=>j({ok:true,data:x.results}))}
export default {async fetch(req,env){const url=new URL(req.url);if(url.pathname==="/api/health")return j({ok:true,application:"White Rose Clinic",version:"1.5.2",database:!!env.DB});if(req.method==="GET"&&["/","/index.html"].includes(url.pathname))return new Response(HTML,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-cache","x-content-type-options":"nosniff","x-frame-options":"DENY","referrer-policy":"strict-origin-when-cross-origin"}});
if(req.method==="GET"&&url.pathname==="/manifest.webmanifest")return new Response(MANIFEST,{headers:{"content-type":"application/manifest+json; charset=utf-8","cache-control":"public, max-age=3600"}});
if(req.method==="GET"&&url.pathname==="/sw.js")return new Response(SERVICE_WORKER,{headers:{"content-type":"application/javascript; charset=utf-8","cache-control":"no-cache","service-worker-allowed":"/"}});
if(req.method==="GET"&&url.pathname==="/icon.svg")return new Response(ICON,{headers:{"content-type":"image/svg+xml","cache-control":"public, max-age=86400"}});
if(!url.pathname.startsWith("/api/"))return fail("مسیر پیدا نشد",404);if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{"access-control-allow-methods":"GET,POST,OPTIONS","access-control-allow-headers":"content-type,authorization"}});if(!["GET","POST"].includes(req.method))return fail("روش درخواست پشتیبانی نمی‌شود",405);try{
if(url.pathname==="/api/setup"&&req.method==="POST")return await setup(req,env);
if(url.pathname==="/api/telegram/webhook"&&req.method==="POST")return await telegramWebhook(req,env);
if(url.pathname==="/api/auth/login"&&req.method==="POST")return await login(req,env);
const perm=permissionFor(url.pathname,req.method);
const gate=await need(req,env,perm);if(gate.response)return gate.response;const u=gate.user;
if(url.pathname==="/api/auth/logout"){await env.DB.prepare("DELETE FROM clinic_sessions WHERE id_hash=?").bind(u.id_hash).run();return j({ok:true})}
if(url.pathname==="/api/auth/password"&&req.method==="POST")return await passwordChange(req,env,u);
if(url.pathname==="/api/customers")return await customers(req,env,u);
if(url.pathname==="/api/services")return await services(req,env,u);
if(url.pathname==="/api/doctors")return await providers(req,env,u,"doctor");
if(url.pathname==="/api/operators")return await providers(req,env,u,"operator");
if(url.pathname==="/api/commission-rates")return await rate(req,env,u);
if(url.pathname==="/api/invoices")return await invoice(req,env,u);
if(url.pathname.startsWith("/api/invoices/")&&req.method==="GET")return await invoiceDetail(req,env);
if(url.pathname==="/api/admin/users")return await adminUsers(req,env,u);
if(url.pathname==="/api/admin/settings")return await adminSettings(req,env,u);
if(url.pathname==="/api/admin/telegram/status"&&req.method==="GET")return await telegramStatus(req,env);
if(url.pathname==="/api/admin/telegram/test"&&req.method==="POST")return await telegramTestMessage(req,env,u);
if(url.pathname==="/api/admin/telegram/setup"&&req.method==="POST")return await telegramSetup(req,env,u);
if(url.pathname==="/api/admin/telegram/send-report"&&req.method==="POST")return await telegramSendManagerReport(req,env,u);
if(url.pathname==="/api/admin/discount-requests")return await discountRequests(req,env,u);
if(url.pathname==="/api/admin/data")return await adminData(req,env,u);
if(url.pathname==="/api/expenses")return await expense(req,env,u);
if(url.pathname==="/api/dashboard"&&req.method==="GET")return await dashboard(url,env);
if(url.pathname==="/api/admin/commissions/doctors")return await reportCommission(url,env,"doctor");
if(url.pathname==="/api/admin/commissions/operators")return await reportCommission(url,env,"operator");
return fail("مسیر پیدا نشد",404)
}catch(e){console.error("Clinic API error",url.pathname,e);return fail(url.pathname.startsWith("/api/admin/telegram/")?"خطای تلگرام/سرور: "+String(e.message||e).slice(0,220):"خطای داخلی سرور رخ داد",500)}}};
