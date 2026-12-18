import {Account,Packet,Row,check,http,parse,publicUrl,canonical} from './engine'

import {compare,fieldNames} from './compare'
export type ExtraKind='site_map'|'batch_read'|'answer'|'images'
export type Job={kind:ExtraKind,source:string,send:(account:Account)=>Promise<Packet & {payload:Row}>}
const text=(v:any,max:number)=>typeof v==='string'?v.trim().slice(0,max):''
function bill(cost:any,unit='USD'){return typeof cost==='number'?{cost,unit}:{}}
function unique(raw:any){
 if(typeof raw==='string'&&raw.trim().startsWith('['))try{raw=JSON.parse(raw)}catch{check(false,'链接列表格式有误')}
 check(Array.isArray(raw)&&raw.length>0&&raw.length<=6,'请提交 1 至 6 个公开链接')
 const seen=new Map<string,string>()
 for(const v of raw){
  check(typeof v==='string','链接应为文本')
  const url=parse('fetch',{url:v}).value, key=canonical(url)
  if(!seen.has(key))seen.set(key,url)
 }
 return Array.from(seen.values())
}
function batch(p:Row):Job{
 const fields=fieldNames(p.fields),urls=unique(p.urls),source=p.source||'exa',exa=source==='exa',size=Number(p.max_chars??2200)
 check(exa||source==='tavily','批读请选择 Exa 或 Tavily')
 check(Number.isInteger(size)&&size>=200&&size<=5000,'每页可读 200 至 5000 字符')
 return {kind:'batch_read',source,send:async a=>{
  const x=exa?await http('https://api.exa.ai/contents',a,{urls,text:{maxCharacters:size+1}}):await http('https://api.tavily.com/extract',a,{urls,extract_depth:'basic',format:'markdown',include_usage:true})
  const errors=exa?x.statuses:x.failed_results
  check(Array.isArray(x.results)||Array.isArray(errors),'format')
  // Never pair by position. Results can arrive reordered or with failures omitted.
  const pages=urls.map(url=>{
   const key=canonical(url),same=(v:any)=>typeof v==='string'&&canonical(v)===key
   const failure=Array.isArray(errors)&&errors.find(e=>e&&(!exa||e.status==='error')&&(same(e.id)||same(e.url)))
   const row=Array.isArray(x.results)&&x.results.find((v:Row)=>v&&(same(v.id)||same(v.url)))
   const raw=exa?row?.text:row?.raw_content
   if(failure||typeof raw!=='string'||!raw.trim())return {url,ok:false,state:failure?'failed':row?'empty':'unmatched'}
   const end=raw.length>size&&/[\uD800-\uDBFF]/.test(raw[size-1])?size-1:size
   return {url,ok:true,title:text(row.title,180),content:raw.slice(0,end),next_offset:raw.length>end?end:null}
  })
  const count=pages.filter(t=>t.ok).length
  return {payload:{pages,count,...(fields.length?{comparison:compare(pages,fields)}:{}),ok:count>0,partial:count>0&&count<pages.length,...(!count?{message:'没有提取到正文，请查看各页状态'}:{})},...bill(exa?x.costDollars?.total:x.usage?.credits,exa?'USD':'credits')}
 }}
}
function siteMap(p:Row):Job{
 const url=parse('fetch',{url:p.url}).value,limit=Number(p.limit??20)
 check(Number.isInteger(limit)&&limit>=1&&limit<=50,'目录上限为 1 至 50')
 const search=p.keyword?parse('search',{query:p.keyword}).value:undefined
 check(!search||search.length<=80,'目录关键词最多 80 字')
 const hostname=(v:string)=>v.split(/[:/]/)[3].split(/[?#]/)[0].toLowerCase().replace(/^www\./,'')
 return {source:'firecrawl',kind:'site_map',send:async a=>{
  const x=await http('https://api.firecrawl.dev/v2/map',a,{url,search,limit,includeSubdomains:false,ignoreQueryParameters:false})
  check(Array.isArray(x.links),'format')
  const results:Row[]=[],seen=new Set<string>()
  for(const item of x.links){
   const link=typeof item==='string'?item:item?.url
   if(!publicUrl(link)||hostname(link)!==hostname(url))continue
   const key=canonical(link);if(seen.has(key))continue
   seen.add(key);results.push({url:link,title:text(item.title,140),snippet:text(item.description,220)})
   if(results.length===limit)break
  }
  const ok=results.length>0
  return {payload:{results,ok,limit,estimated_credits:1,...(!ok?{message:'没有找到同站公开链接，可尝试站点首页或更换关键词'}:{})},...bill(x.creditsUsed,'credits')}
 }}
}

export function prepare(kind:ExtraKind,p:Row):Job{
 if(kind==='site_map')return siteMap(p)
 if(kind==='batch_read')return batch(p)
 const {value:query,limit}=parse('search',p)
 if(kind==='answer')return {kind,source:'exa',send:async a=>{
  const x=await http('https://api.exa.ai/answer',a,{query,stream:false,text:false})
  check(typeof x.answer==='string'&&x.answer.trim(),'format')
  const citations:Row[]=[]
  if(Array.isArray(x.citations))for(const [i,c] of x.citations.entries()){
   if(publicUrl(c?.url))citations.push({index:i+1,title:text(c.title,180),url:c.url,date:text(c.publishedDate,32)||undefined})
  }
  const partial=!citations.length||citations.length!==x.citations?.length||x.answer.length>12000
  return {payload:{ok:true,answer:text(x.answer,12000),citations,partial,...(partial?{warning:'引用缺失或正文截短，请核对原文'}:{})},...bill(x.costDollars?.total)}
 }}
 const source=p.source||'magpie'
 check(source==='magpie'||source==='tavily','搜图请选择喜鹊或 Tavily')
 return {kind,source,send:async a=>{
  const results:Row[]=[],seen=new Set<string>();let fee={}
  function add(image:any,url:any,title:any){
   if(!publicUrl(image)||seen.has(image)||results.length>=limit)return
   seen.add(image);results.push({image,url:publicUrl(url)?url:null,title:text(title,200)})
  }
  if(source==='magpie'){
   const base=String(a.endpoint||'').replace(/\/+$/,'').replace(/\/mcp\/magpie\/web-search$/,'')
   check(/^https?:\/\/[\w.-]+(:\d{1,5})?(\/[\w.-]+)*$/i.test(base),'config')
   const x=await http(base+'/mcp/magpie/web-search',a,{jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'web_search',arguments:{query,count:limit,images:true,search_context_size:'low'}}},{Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2025-06-18'})
   check(x.result&&!x.result.isError&&Array.isArray(x.result.content),'server')
   const body:string=x.result.content.map((v:Row)=>v.text||'').join('\n')
   const heads=[...body.matchAll(/^\d+\. (.*?) — (https?:\/\/\S+)[ \t]*\r?$/gm)]
   for(const [i,h] of heads.entries())add(body.slice(h.index,heads[i+1]?.index).match(/^Image: (https?:\/\/\S+)/m)?.[1],h[2],h[1])
   check(results.length||!body.trim()||/no (?:image )?results|未找到/i.test(body),'format')
  }else{
   const x=await http('https://api.tavily.com/search',a,{query,include_images:true,include_usage:true,max_results:limit})
   check(Array.isArray(x.images),'format');fee=bill(x.usage?.credits,'credits')
   for(const v of x.images)add(typeof v==='string'?v:v?.url,v?.source_url,v?.description)
  }
  return {payload:{ok:!!results.length,results,...(!results.length?{message:'没有找到公开图片链接'}:{})},...fee}
 }}
}
