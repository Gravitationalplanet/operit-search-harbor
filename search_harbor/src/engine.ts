export type Row=Record<string,any>
export type Kind='search'|'fetch'
export type Hit={title:string,url:string,snippet:string,date?:string,sources:string[]}
export const names:Record<string,string>={tavily:'Tavily',exa:'Exa',firecrawl:'Firecrawl',anysearch:'AnySearch',tinyfish:'TinyFish',crawl4ai:'Crawl4AI',magpie:'喜鹊',zhihu:'知乎'}
export const ids=Object.keys(names)
export const searchOrder=['tavily','exa','anysearch','firecrawl','tinyfish','crawl4ai','magpie','zhihu']
export const fetchOrder=['firecrawl','crawl4ai','tavily','anysearch','exa','tinyfish','magpie']
export const labels:Record<string,string>={auth:'认证失败',quota:'额度不足',rate:'请求受限',network:'网络或超时',server:'服务异常',format:'响应格式异常',empty:'没有有效结果',config:'配置不可用',denied:'无访问权限',invalid:'参数不支持',busy:'账号忙碌',storage:'本机存储异常',ok:'成功'}
export class Fault extends Error{constructor(public code:string,public wait=0){super(labels[code]||code)}}
export function check(ok:any,why:string):asserts ok{if(!ok)throw new Fault(why)}
const clean=(x:any,n=420)=>typeof x==='string'?x.replace(/<\/?(?:em|strong|mark)>/gi,'').replace(/\s+/g,' ').trim().slice(0,n):''
export function publicUrl(s:string){return typeof s==='string'&&s.length<=3200&&/^https?:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,30}(?::(?:80|443))?(?:[/?#]|$)/i.test(s)&&!/[\s\\\x00-\x1f]/.test(s)&&!/(?:\.(?:localhost|local|internal|home|lan|arpa|onion)(?:[/:?#]|$)|[?&](?:access_token|api[-_]?key|auth|token|password|signature|key|sig|x-amz-signature)=)/i.test(s)}
const host=(url:string)=>url.split('/')[2].toLowerCase().split(':')[0]
export function canonical(url:string){
 const [base,frag]=url.split('#'),[root,...query]=base.split('?')
 const parts=query.join('?').split('&').filter(s=>s&&!/^(utm_[^=]+|fbclid|gclid|msclkid)=/i.test(s))
 const norm=root.replace(/^(https?:\/\/)([^/]+)/i,(_,a,b)=>(a+b).toLowerCase()).replace(/^(https?:\/\/[^/]+)\/$/,'$1')
 return norm+(parts.length?'?'+parts.join('&'):'')+(frag&&/^[!/]/.test(frag)?'#'+frag:'')
}
function words(s:string){const t=s.toLowerCase().match(/[a-z0-9][a-z0-9_+.-]+|[\u3400-\u9fff]+/g)||[];const a:string[]=[];for(const w of t){if(/^[\u3400-\u9fff]/.test(w)&&w.length>2){for(let i=1;i<w.length;i++)a.push(w.slice(i-1,i+1))}else if(!['the','an','to','in','of','for','is','and','how'].includes(w))a.push(w)}return [...new Set(a)].slice(0,48)}
// Score passages, not the first characters of a page. Source-specific ranks
// contribute once per canonical URL; shared evidence never counts as two pages.
function passages(text:string,terms:string[]){
 const raw=clean(text,5000).replace(/^(?:(?:Published|Crawled):[^;]{1,50};\s*)+/i,'').replace(/\[(?:\.\.\.|…)\]/g,' ')
 const lower=raw.toLowerCase();let best='',score=-Infinity
 const starts=new Set<number>([0]);for(const t of terms.slice(0,18)){let i=lower.indexOf(t);for(let n=0;n<3&&i>=0;n++,i=lower.indexOf(t,i+t.length)){
  const left=Math.max(0,i-165),boundary=raw.slice(left,i).search(/[。！？\n]|[.!?] |#{1,3} /);starts.add(boundary>=0?left+boundary+1:left)
 }}
 for(const i of starts){const piece=raw.slice(i,i+420).trim(),lo=piece.toLowerCase();const hits=terms.filter(t=>lo.includes(t)).length;const clutter=(piece.match(/\b(?:login|sign up|skip to|menu|navigation|copyright|javascript|cookie|copy link|home|twitter|bluesky|mastodon)\b|&lt;|[\u00bb]|登录|注册|隐私政策/ig)||[]).length;const unique=new Set(lo.split(/\s+/)).size
 const value=hits*3+Math.min(piece.length/280,1)+Math.min(unique/40,1)-clutter*1.6
 if(value>score){best=(i?'…':'')+piece+(i+420<raw.length?'…':'');score=value}}
 return {snippet:best,score:raw?score:-10}
}
export function rank(q:string,groups:Hit[][],limit:number,domains:string[]=[],explicit=false){
 const terms=words(q),map=new Map<string,{hit:Hit,rrf:number,quality:number}>();let read=0
 for(const group of groups)for(const [idx,h] of group.entries()){
  if(!publicUrl(h.url)||domains.length&&!domains.some(d=>host(h.url)===d||host(h.url).endsWith('.'+d)))continue
  read++;const k=canonical(h.url),x=map.get(k)||{hit:{...h,sources:[] as string[]},rrf:0,quality:-Infinity};map.set(k,x)
  if(!x.hit.sources.includes(h.sources[0])){x.rrf+=1/(12+idx);x.hit.sources.push(h.sources[0])}
  const part=passages(h.snippet,terms);if(part.score>x.quality){x.hit.snippet=part.snippet;x.quality=part.score}
  if((!x.hit.title||/^https?:/.test(x.hit.title))&&h.title)x.hit.title=h.title
  if(!x.hit.date&&h.date)x.hit.date=h.date
 }
 const all=[...map.values()].map(({hit,rrf,quality})=>{
  const title=hit.title.toLowerCase(),body=hit.snippet.toLowerCase(),path=hit.url.toLowerCase().split('?')[0]
  const coverage=terms.reduce((sum,w)=>sum+(title.includes(w)?1:body.includes(w)?.6:path.includes(w)?.42:0)+(path.includes(w)?.42:0),0)/Math.max(1,terms.length)
  // Prefer a rendered document over a translation template for ordinary how-to queries.
  const template=/\{%\s*(?:t|tf|include|translate)\b|\{\{\s*(?:page|site)\./i.test(body)&&!/模板|源码|源代码|github|source code|liquid|jekyll|template/i.test(q)
  const score=coverage-(template?.75:0)+.20*Math.log2(1+rrf*12)+Math.max(-.18,Math.min(.08,quality*.008))
  const matches=terms.filter(w=>title.includes(w)||body.includes(w)).length
  return {hit,score,matches}
 }).sort((a,b)=>b.score-a.score)
 const selected:Hit[]=[],seen=new Map<string,number>(),represented=new Set<string>()
 while(all.length&&selected.length<limit){
  let best=0,high=-Infinity
  all.forEach(({hit,score,matches},i)=>{
   const novel=selected.length>0&&hit.sources.some(x=>!represented.has(x))
   // Reward a new perspective only when supported by query terms. Leave rank 1 alone.
   const relevant=terms.length>0&&matches*2>=terms.length
   const bonus=novel&&relevant?(explicit ? 0.36 : 0.22):0
   const value=score/(1+.17*(seen.get(host(hit.url))||0))+bonus
   if(value>high){high=value;best=i}
  })
  const h=all.splice(best,1)[0].hit
  seen.set(host(h.url),(seen.get(host(h.url))||0)+1);selected.push(h);h.sources.forEach(x=>represented.add(x))
 }
 return {results:selected,duplicates:read-map.size,candidates:map.size}
}
export type Request={kind:Kind,value:string,limit:number,domains:string[],depth:string,days:number,offset:number,size:number,tag:string}
export function parse(kind:Kind,p:Row):Request{
 const value=String((kind==='search'?p.query:p.url)||'').trim();check(kind==='search'?value&&value.length<=500:publicUrl(value),'请使用公开网址或 1–500 字的查询');check(!/(?:\b(?:tvly|fc|ctx7sk|sk)-[\w-]{12,}|Bearer\s+\S+|-----BEGIN|(?:api[_-]?key|password|token)\s*[:=])/i.test(value),'请移除凭据后再试')
 const domains=list(p.domains);check(domains.length<=10&&domains.every(x=>/^(?:[a-z0-9-]+\.)+[a-z]{2,30}$/.test(x)),'限定域名不合法')
 const num=(v:any,min:number,max:number)=>{const n=Number(v);check(Number.isInteger(n)&&n>=min&&n<=max,'数值范围 '+min+'–'+max);return n}
 const depth=p.depth||'basic',tag=p.tag||'';check(['basic','advanced'].includes(depth)&&typeof tag==='string'&&/^[a-z0-9._-]{0,60}$/i.test(tag),'请检查深度或领域')
 return {kind,value,domains,depth,tag,days:num(p.days??0,0,3650),limit:num(p.limit??6,1,10),offset:num(p.offset??0,0,500000),size:num(p.max_chars??6500,200,30000)}
}
export function list(x:any):string[]{if(typeof x==='string'&&x.trim().startsWith('[')){try{x=JSON.parse(x)}catch{throw new Fault('列表格式有误')}}if(x==null||x==='')return [];check(typeof x==='string'||Array.isArray(x),'列表格式有误');return [...new Set<string>((typeof x==='string'?x.split(/[,，\s]+/):x).map((a:any)=>String(a).trim().toLowerCase()).filter(Boolean))]}
export function suitable(id:string,r:Request){return (r.kind==='search'||id!=='zhihu')&&(!r.tag||id==='anysearch')&&(!r.days||['tavily','exa','tinyfish','magpie'].includes(id))&&(!r.domains.length||['tavily','exa','magpie','firecrawl','tinyfish'].includes(id))&&(r.depth!=='advanced'||id==='tavily')}
export type Account={id:string,source:string,key:string,label:string,enabled:boolean,endpoint?:string}
export async function http(endpoint:string,a:Account,data?:Row,extra:Row={}){
 const headers:Row={'Content-Type':'application/json',Accept:'application/json',...extra};if(a.source==='tinyfish'||a.source==='exa')headers['X-API-Key']=a.key;else headers.Authorization='Bearer '+a.key
 let res:any;try{res=await Tools.Net.http({url:endpoint,method:data?'POST':'GET',headers,...(data?{body:JSON.stringify(data)}:{}),follow_redirects:false,connect_timeout:6500,read_timeout:18000,validateStatus:false,responseType:'text'})}catch{throw new Fault('network')}
 const code=Number(res.statusCode),wait=Number(res.headers?.['Retry-After']||res.headers?.['retry-after']||0)
 if(!(code>=200&&code<300))throw new Fault(code===401?'auth':code===403?'denied':[402,432,433].includes(code)?'quota':code===429?'rate':code===408?'network':code>=500?'server':'invalid',Number.isFinite(wait)?Math.max(0,wait)*1000:0)
 let x:any;try{x=JSON.parse(String(res.content).split(a.key).join('[隐藏]'))}catch{throw new Fault('format')}
 check(x&&typeof x==='object','format');if(x.success===false||x.error)throw new Fault('server');return x
}
export type Packet={payload?:Row,hits?:Hit[],content?:string,title?:string,next?:number|null,cost?:number,unit?:string,cache?:string}
function magpie(raw:Row,a:Account,r:Request):Packet{
 check(raw.result&&!raw.result.isError&&Array.isArray(raw.result.content),'server');const text=raw.result.content.map((c:Row)=>c.text||'').join('\n') as string
 if(r.kind==='fetch'){const m=text.match(/\s*\[\d+ more characters?: call web_fetch with offset=(\d+) to read on\]\s*$/);return {content:m?text.slice(0,m.index):text,next:m?Number(m[1]):null}}
 const xs=[...text.matchAll(/^\d+\. (.*?) — (https?:\/\/\S+)[ \t]*\r?$/gm)];check(xs.length||!text.trim()||/no results|未找到/i.test(text),'format');return {hits:xs.map((x,i)=>({title:clean(x[1],180),url:x[2],snippet:clean(text.slice(x.index!+x[0].length,xs[i+1]?.index),5000),sources:[a.source]}))}
}
export async function direct(a:Account,r:Request):Promise<Packet>{
 const {value:q,limit,days,domains,depth}=r,s=r.kind==='search',id=a.source,enc=encodeURIComponent,hosts=domains.length?domains:undefined
 let x:Row,rows:any,page:any,title:any,cost:any,cache:any
 switch(id){
 case 'tavily':x=await http('https://api.tavily.com/'+(s?'search':'extract'),a,s?{query:q,max_results:limit,include_usage:true,search_depth:depth,include_domains:hosts,days:days||undefined}:{urls:[q],extract_depth:depth,format:'markdown',include_usage:true});rows=x.results;page=rows?.[0]?.raw_content;if(!s&&x.failed_results?.length)throw new Fault('empty');cost=x.usage?.credits;break
 case 'exa':x=await http('https://api.exa.ai/'+(s?'search':'contents'),a,s?{query:q,type:'auto',numResults:limit,includeDomains:hosts,startPublishedDate:days?new Date(Date.now()-days*86400000).toISOString():undefined,contents:{highlights:true}}:{urls:[q],text:{maxCharacters:Math.min(100000,r.size+r.offset+1)}});rows=x.results;page=rows?.[0]?.text;title=rows?.[0]?.title;cost=x.costDollars?.total;break
 case 'firecrawl':x=await http('https://api.firecrawl.dev/v2/'+(s?'search':'scrape'),a,s?{query:q,limit,includeDomains:hosts,lane:'instant'}:{url:q,formats:['markdown'],onlyMainContent:true});rows=Array.isArray(x.data)?x.data:x.data?.web;page=x.data?.markdown;title=x.data?.metadata?.title;cost=x.creditsUsed??x.data?.metadata?.creditsUsed;cache=x.data?.metadata?.cacheState;if(!s&&Number(x.data?.metadata?.statusCode)>=400)throw new Fault('empty');break
 case 'anysearch':x=await http('https://api.anysearch.com/v1/'+(s?'search':'extract'),a,s?{query:q,max_results:limit,tag:r.tag||undefined}:{url:q});check(x.code===0,'server');rows=x.data?.results;page=x.data?.content;title=x.data?.title;break
 case 'crawl4ai':x=await http('https://api.crawl4ai.com/tools/'+(s?'search':'scrape'),a,s?{q,deep:false}:{url:q,format:'md',engine:'auto'});rows=x.rows??x.data?.results;page=x.data?.markdown;cost=x.usage?.credits;break
 case 'tinyfish':x=s?await http('https://api.search.tinyfish.ai?query='+enc(q)+(days?'&recency_minutes='+days*1440:'')+(hosts?'&include_domains='+enc(hosts.join(',')):''),a):await http('https://api.fetch.tinyfish.ai',a,{urls:[q],format:'markdown'});rows=x.results;page=rows?.[0]?.text;title=rows?.[0]?.title;break
 case 'zhihu':x=await http('https://developer.zhihu.com/api/v1/content/zhihu_search?Query='+enc(q)+'&Count='+limit,a,undefined,{'X-Request-Timestamp':String(Math.floor(Date.now()/1000))});check(x.Code===0,'server');rows=x.Data?.Items;break
 case 'magpie':{const url=String(a.endpoint||'').replace(/\/+$/,'').replace(/\/mcp\/magpie\/web-search$/,'');check(/^https?:\/\/[\w.-]+(:\d{1,5})?(\/[\w.-]+)*$/i.test(url),'config');x=await http(url+'/mcp/magpie/web-search',a,{jsonrpc:'2.0',id:1,method:'tools/call',params:{name:s?'web_search':'web_fetch',arguments:s?{query:q,count:limit,allowed_domains:hosts,recency_days:days||undefined,search_context_size:'low'}:{url:q,offset:r.offset,max_chars:r.size}}},{Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2025-06-18'});return magpie(x,a,r)}
 default:throw new Fault('config')}
 const bill=typeof cost==='number'?{cost,unit:id==='exa'?'USD':'credits'}:{}
 if(!s){check(typeof page==='string'&&page.trim(),'empty');return {title:clean(title,160),content:page,cache,...bill}}
 check(Array.isArray(rows),'format');const hits:Hit[]=rows.slice(0,30).map((v:any)=>({url:clean(v?.url||v?.link||v?.Url,3200),title:clean(v?.title||v?.Title||v?.name,180),snippet:clean(v?.snippet||v?.description||v?.content||v?.ContentText||v?.highlights?.join?.(' ')||v?.text,5000),date:clean(v?.publishedDate||v?.published_date||v?.published_at||v?.date,40)||undefined,sources:[id]})).filter(h=>publicUrl(h.url));if(rows.length&&!hits.length)throw new Fault('format');return {hits,...bill}
}
