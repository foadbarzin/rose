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
async function invoice(req,e --- TRUNCATED --- 39,842 chars