import {Account,Fault,Hit,Kind,Packet,Request,Row,check,direct,fetchOrder,http,ids,labels,list,names,parse,rank,searchOrder,suitable} from './engine'
import {prepare,ExtraKind,Job} from './extras'
export type Settings={accounts:Account[],off:string[],preferred:string,reader:string,policy:string,mode:string,cap:number,modeKey:Record<string,string>,rev:number,cache:boolean}
export const defaults:Settings={accounts:[],off:[],preferred:'tavily',reader:'firecrawl',policy:'balance',mode:'single',cap:2,modeKey:{},rev:0,cache:false}
const empty=()=>({stats:{} as Row,recent:[] as Row[],cache:[] as Row[]})
export const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,10)
// Tools and the Compose panel run in separate JS contexts. PluginConfig.use
// retains its snapshot, even after a successful flush from the other context.
export async function config():Promise<Settings>{
 const path=getPluginConfigDir().replace(/\/+$/,'')+'/harbor.json'
 const file=await Tools.Files.exists(path)
 if(file.exists===false){
  const initial=await PluginConfig.use('harbor',{settings:defaults})
  check(initial.settings.rev===0&&!initial.settings.accounts.length,'storage')
  return JSON.parse(JSON.stringify(defaults))
 }
 const raw=await Tools.Files.read(path)
 const x=JSON.parse(raw.content)?.settings
 check(Array.isArray(x?.accounts)&&Number.isInteger(x.rev),'storage')
 return {...defaults,...x}
}
export async function save(expected:number,change:(v:Settings)=>void){
 const box=await PluginConfig.use('harbor',{settings:defaults});const next=await config();check(next.rev===expected,'设置有更新，请刷新后重试');change(next);next.rev++;box.settings=next;await PluginConfig.flush(box);const saved=await config();check(saved.rev===next.rev&&saved.accounts.length===next.accounts.length,'storage');return next
}
export async function state<T>(fn:(s:ReturnType<typeof empty>)=>T,write=false):Promise<T>{
 const db=await Tools.Storage.objects.open({path:'runtime/plugin_data/device/local.operit.search_harbor/activity.sqlite'})
 try{const c=db.collection<any>('activity');for(let retry=0;retry<6;retry++){
  const old=await c.get('state'),s=old?.value??empty();const result=fn(s);if(!write)return result
  try{await c.put('state',JSON.parse(JSON.stringify(s)),{expectedVersion:old?.version??null});return result}catch{if(retry===5)throw new Fault('storage')}
 }}finally{await db.close()}throw new Fault('storage')
}
export function input(c:Settings,id:string,source:string,label:string,raw:string,endpoint:string){
 check(ids.includes(source),'未知来源');const old=c.accounts.find(x=>x.id===id&&x.source===source);check(!id||old,'请刷新账号');const values=raw.trim().split(/[\s,，;；]+/).filter(Boolean);check(old||values.length,'请填写 Key');check(!old||values.length<=1,'更换时只填一把 Key');check(values.length<=30,'每次最多添加 30 条');check(!/tvly-|fc-[a-f\d]{10}|sk-|Bearer\s|[\w-]{25,}/i.test(label)&&!values.some(k=>label.includes(k)),'备注请勿填写密钥');label=label.trim().slice(0,20)
 if(source==='magpie')check(/^https?:\/\/[\w.-]+(:\d{1,5})?(\/[\w.-]+)*\/?$/i.test(endpoint),'请填写网关根地址');if(old&&old.endpoint&&old.endpoint!==endpoint)check(values.length,'更换网关请重新输入密钥')
 for(const key of values){check(key.length>=8&&key.length<=1024&&!/[\x00-\x1f<>"']/.test(key),'请检查格式，每行一把 Key');check(!c.accounts.some(x=>x.id!==id&&x.key===key),'存在重复 Key，未修改');check(!/^tvly-/.test(key)||source==='tavily','Tavily Key 放错来源');check(!/^fc-/.test(key)||source==='firecrawl','Firecrawl Key 放错来源')}
 check(new Set(values).size===values.length,'本次有重复 Key，未修改');if(old){if(label)old.label=label;if(values[0]&&values[0]!==old.key){const n=uid();if(c.modeKey[source]===id)c.modeKey[source]=n;old.id=n;old.key=values[0]}if(source==='magpie')old.endpoint=endpoint;return}
 const i=c.accounts.filter(x=>x.source===source).length
 values.forEach((key,j)=>c.accounts.push({id:uid(),source,key,label:label?(label+(values.length>1?' '+(j+1):'')):'账号 '+(i+j+1),enabled:true,...(source==='magpie'?{endpoint}:{})}))
}
const remaining=(limit:any,used:any)=>typeof limit==='number'&&typeof used==='number'?Math.max(0,limit-used):null
export function usage(x:Row){const k=x.key||{},a=x.account||{};const plan=remaining(a.plan_limit,a.plan_usage),key=remaining(k.limit,k.usage);check(plan!==null||key!==null,'format');return {left:plan===null?key:key===null?plan:Math.min(key,plan),plan,key,total:a.plan_limit??k.limit,search:k.search_usage,extract:k.extract_usage,used:k.usage}}
const liveQuota=(id:string)=>['tavily','firecrawl'].includes(id)
export async function verify(a:Account){
 let quota:Row|undefined,code='ok';const t=Date.now()
 try{
  if(a.source==='tavily')quota=usage(await http('https://api.tavily.com/usage',a))
  else if(a.source==='firecrawl'){const x=(await http('https://api.firecrawl.dev/v2/team/credit-usage',a)).data;check(typeof x?.remainingCredits==='number','format');quota={left:x.remainingCredits,total:x.planCredits}}
  else{const x=await direct(a,parse('search',{query:a.source==='zhihu'?'月球背面':'Android Developers',limit:1}));check(x.hits?.length,'empty');await record(a,'search',x,'ok',t,'',false)}
 }catch(e){code=e instanceof Fault?e.code:'network'}
 await state(s=>{let r=s.stats[a.id]??={};r.checked=Date.now();r.test=code;if(quota){r.quota=quota;r.quotaAt=r.checked;r.since=0}if(code==='ok'){r.block='';r.until=0;r.error=''}else if(liveQuota(a.source)){r.quota=null;r.quotaAt=null}if(code==='auth'||code==='denied')r.block=code},true);return code
}
function blocked(r:Row){if(r.block)return r.block;if(r.until>Date.now())return r.error||'rate';if(r.quota?.left!=null&&r.quota.left<=(r.since||0)&&r.quotaAt>Date.now()-1800000)return 'quota';return ''}
export function eligible(c:Settings,stats:Row,id:string){if(c.off.includes(id))return [];const pin=c.modeKey[id];return c.accounts.filter(a=>a.enabled&&a.source===id&&(!pin||a.id===pin)&&!blocked(stats[a.id]||{}))}
function pick(c:Settings,stats:Row,id:string,except:string[]){const items=eligible(c,stats,id).filter(x=>!except.includes(x.id));const score=(a:Account)=>{const r=stats[a.id]||{};const pending=(r.leases||[]).filter((t:number)=>t>Date.now()).length;return pending*1e8+(c.policy==='order'?0:c.policy==='quota'&&r.quota?.left!=null?-(r.quota.left-(r.since||0)):(r.calls||0))};return items.sort((a,b)=>score(a)-score(b))[0]}
export async function snapshot(){const c=await config();return state(s=>({settings:{...c,accounts:[]},accounts:c.accounts.map(({id,source,key,label,enabled,endpoint})=>{const r=s.stats[id]||{};return {id,source,label,enabled,endpoint,tail:key.slice(-4),...r,blocked:blocked(r)}}),recent:s.recent,cacheCount:s.cache.filter(h=>h.until>Date.now()&&h.rev===c.rev).length}))}
export async function status(refresh=false){if(refresh){const c=await config();for(const a of c.accounts.filter(a=>a.enabled&&!c.off.includes(a.source)&&['tavily','firecrawl'].includes(a.source)))await verify(a)}const x=await snapshot();return {mode:x.settings.mode,preferred:x.settings.preferred,reader:x.settings.reader,max_sources:x.settings.cap,sources:ids.map(id=>{const all=x.accounts.filter(a=>a.source===id),pin=x.settings.modeKey[id];return {id,name:names[id],enabled:!x.settings.off.includes(id),configured:all.length,available:x.settings.off.includes(id)?0:all.filter(a=>a.enabled&&!a.blocked&&(!pin||pin===a.id)).length,accounts:all.map(a=>({enabled:a.enabled,pinned:pin===a.id,state:a.blocked||a.error||a.test||(a.calls?'ok':'untested'),calls:a.calls||0,reported_cost:a.spent,unit:a.unit,remaining_at_check:a.quota?.left,checked_at:a.quotaAt}))}})}}
async function record(a:Account,kind:Kind|ExtraKind,z:Packet,code:string,start:number,lease:number|string,log=true,wait=0){
 await state(s=>{const r=s.stats[a.id]??={};r.leases=(r.leases||[]).filter((v:any)=>v!==lease&&v>Date.now());r.last=Date.now();r.calls=(r.calls||0)+1;r.error=code==='ok'?'':code
 if(code==='ok'){r.until=0;r.test='ok';r.block=''}
 if(code==='auth'||code==='denied')r.block=code
 if(['rate','network','server','quota'].includes(code))r.until=Date.now()+Math.max(wait,code==='quota'?1800000:code==='rate'?60000:15000)
 if(typeof z.cost==='number'){r.spent=+(Number(r.spent||0)+z.cost).toFixed(6);r.unit=z.unit;r.since=(r.since||0)+z.cost}
 if(log)s.recent=[{source:a.source,kind,code,at:r.last,ms:r.last-start,n:z.hits?.length??z.content?.length,cost:z.cost,unit:z.unit},...s.recent].slice(0,20)
 },true)
}
export type Attempt={source:string,state:string,ms:number,cost?:number,unit?:string,count?:number,warning?:string}
async function run(c:Settings,id:string,r:Request|Job,attempts:Attempt[]){const used:string[]=[]
 for(let i=0;i<2;i++){
  const t=Date.now(),lease=t+40000+Math.random();const a=await state(s=>{const entry=pick(c,s.stats,id,used);if(entry){const b=s.stats[entry.id]??={};b.leases=[...(b.leases||[]).filter((x:number)=>x>Date.now()),lease]}return entry},true)
  if(!a){if(!i)attempts.push({source:id,state:'config',ms:0});return}
  used.push(a.id);let z:Packet={},code='ok',wait=0
  try{
   if('send' in r){z=await r.send(a);if(!z.payload?.ok)code='empty'}
   else {z=await direct(a,r);if(r.kind==='search'&&!z.hits?.length||r.kind==='fetch'&&!z.content?.trim())code='empty'}
  }catch(e){code=e instanceof Fault?e.code:'network';wait=e instanceof Fault?e.wait:0}
  const item:Attempt={source:id,state:code,ms:Date.now()-t,cost:z.cost,unit:z.unit,count:z.hits?.length??z.payload?.count??z.payload?.results?.length??z.payload?.citations?.length};attempts.push(item)
  try{await record(a,r.kind,z,code,t,lease,true,wait)}catch{item.warning='未写入用量'}
  if(code==='ok'||z.payload)return z
  if(code!=='auth'||c.modeKey[id])return
 }
}
export async function extra(kind:ExtraKind,p:Row):Promise<Row>{
 const job=prepare(kind,p),source=job.source,c=await config(),attempts:Attempt[]=[]
 const z=await run(c,source,job,attempts)
 if(!z?.payload)return {ok:false,source,attempts,message:names[source]+' '+(labels[attempts[attempts.length-1]?.state]||'请求失败')}
 return {source,attempts,partial:false,...z.payload}
}
export async function go(kind:Kind,p:Row):Promise<Row>{
 const c=await config(),r=parse(kind,p),isSearch=kind==='search';check(!p.source||!p.sources,'请只填 source 或 sources');const given=list(p.sources??p.source);check(given.every(x=>ids.includes(x)),'未知来源，先查 status');const mode=kind==='fetch'?'single':p.mode||(given.length>1?'merge':given.length===1?'single':c.mode);check(['single','merge','fast'].includes(mode),'模式无效');check(given.length<=c.cap,'超出设置中的来源上限');check(!given.some(x=>!suitable(x,r)),'来源不支持该筛选或读取方式');
 const order=isSearch?searchOrder:fetchOrder,pref=isSearch?c.preferred:c.reader
 const choices=given.length?given:[...new Set([pref,...order.filter(n=>n!=='zhihu'&&n!=='magpie')])]
 const available=await state(s=>choices.filter(id=>suitable(id,r)&&eligible(c,s.stats,id).length).slice(0,c.cap));
 const skipped=given.filter(x=>!available.includes(x));if(given.length&&!available.length)return {ok:false,state:'unavailable',unavailable:given.filter(x=>!available.includes(x)),message:'指定来源未启用、未配置或冷却中，可查 status'}
 check(available.length,'没有合适的可用来源，请检查账号、开关或筛选');const attempts:Attempt[]=skipped.map(source=>({source,state:'config',ms:0}));const groups:Hit[][]=[];let result:Row={};const cacheKey=JSON.stringify([r,available,mode,given]);
 if(c.cache&&!p.fresh){const prev=await state(s=>s.cache.find(v=>v.key===cacheKey&&v.rev===c.rev&&v.until>Date.now()));if(prev)return {...prev.result,attempts:[],cached_at:prev.until-300000}}
 if(mode==='merge'){
  const out=await Promise.all(available.map(id=>run(c,id,r,attempts)));for(const z of out)if(z?.hits)groups.push(z.hits)
 }else if(mode==='fast'&&available.length>1){
  // Keep a slow provider's cost visible in activity even if the other wins.
  const first=run(c,available[0],r,attempts);const early=await Promise.race([first,new Promise<null>(ok=>setTimeout(()=>ok(null),1200))]);
  if(early?.hits&&rank(r.value,[early.hits],1,r.domains).results.length)groups.push(early.hits);else{const second=run(c,available[1],r,attempts);const [a,b]=await Promise.all([first,second]);const winner=attempts.find(x=>x.state==='ok')?.source===available[0]?a:b;if(winner?.hits)groups.push(winner.hits);if(a?.hits&&b?.hits)groups.push((winner===a?b:a)!.hits!)}
 }else for(const id of available){const z=await run(c,id,r,attempts);if(!z)continue;if(isSearch){if(!rank(r.value,[z.hits!],1,r.domains).results.length)continue;groups.push(z.hits!)}else{
  const raw=z.content!,from=id==='magpie'?0:r.offset;check(from<raw.length,'起点超出正文长度');const content=raw.slice(from,from+r.size);result={source:id,title:z.title,url:r.value,content,offset:r.offset,next_offset:id==='magpie'?z.next:from+content.length<raw.length?from+content.length:null,upstream_cache:z.cache}
 }break}
 if(isSearch)result={query:r.value,...rank(r.value,groups,r.limit,r.domains,given.length>1)}
 const ok=!!(isSearch?result.results.length:result.content);const response={ok,...result,attempts,mode,partial:ok&&attempts.some(a=>a.state!=='ok'),...(!ok?{message:attempts.map(x=>names[x.source]+' '+(x.state==='ok'?'筛选后无结果':labels[x.state])).join(' · ')}:{})}
 if(c.cache&&ok&&!response.partial&&mode!=='fast'&&JSON.stringify(response).length<16000)await state(s=>{s.cache=[{key:cacheKey,result:response,until:Date.now()+300000,rev:c.rev},...s.cache.filter(v=>v.key!==cacheKey&&v.until>Date.now()&&v.rev===c.rev)].slice(0,5)},true).catch(()=>{})
 return response
}
export function safe(e:any){return e instanceof Fault?e.message:'执行失败，请检查本机存储与联网权限'}
