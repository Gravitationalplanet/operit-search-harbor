import {Row,check} from './engine'

export function fieldNames(value:any):string[]{
 if(value==null||value==='')return []
 if(typeof value==='string'&&value.trim().startsWith('['))try{value=JSON.parse(value)}catch{check(false,'字段列表格式有误')}
 if(typeof value==='string')value=value.split(/[,，、\n]/)
 check(Array.isArray(value)&&value.every(x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=32&&!/[\t\r\n]/.test(x)),'请用逗号分隔字段名，每项 1–32 字')
 const fields=Array.from(new Set<string>(value.map((x:string)=>x.trim())))
 check(fields.length<=8,'一次最多对照 8 个字段');return fields
}
const tidy=(s:string)=>s.trim().replace(/^(?:[-+*]|#{1,6})\s+/,'').replace(/\*\*|`/g,'').trim()
const norm=(s:string)=>tidy(s).replace(/[：:]$/,'').toLowerCase().replace(/\s+/g,' ')
const cells=(s:string)=>s.trim().replace(/^\||\|$/g,'').split('|').map(tidy)
// Match explicit labels and ordinary Markdown tables. Missing values are left blank.
export function compare(pages:Row[],fields:string[]){
 const result:Row[]=[]
 for(const page of pages){
  const lines=String(page.content||'').split(/\r?\n/)
  if(page.next_offset!=null)lines.pop()
  const found=fields.map(field=>({field,values:[] as {value:string,line:number}[],more:false}))
  function add(label:string,value:string,line:number){
   const hit=found.find(h=>norm(h.field)===norm(label)),v=tidy(value).slice(0,140)
   if(!hit||!v||hit.values.some(x=>x.value===v))return
   if(hit.values.length<3)hit.values.push({value:v,line});else hit.more=true
  }
  let headers:string[]=[]
  const rows:Row[]=[];let moreRows=false
  for(let i=0;i<lines.length;i++){
   const l=lines[i].trim()
   if(l.includes('|')){
    const parts=cells(l),next=cells(lines[i+1]||'')
    if(parts.length>1&&next.length===parts.length&&next.every(v=>/^:?-{2,}:?$/.test(v))){headers=parts;i++;continue}
    if(parts.length===headers.length){
     const indexes=fields.map(name=>headers.findIndex(h=>norm(h)===norm(name)))
     if(indexes.some(j=>j>=0)){
      const values=indexes.map(j=>j>=0?parts[j].slice(0,140):'')
      if(rows.length<12)rows.push({line:i+1,label:indexes.includes(0)?'':parts[0].slice(0,100),values})
      else moreRows=true
     }else add(parts[0],parts[1],i+1)
     continue
    }
    if(parts.length===2)add(parts[0],parts[1],i+1)
   }else headers=[]
   const pair=tidy(l).match(/^([^:：=]{1,40})\s*[:：=]\s*(.+)$/)
   if(pair)add(pair[1],pair[2],i+1)
  }
  result.push({url:page.url,ok:page.ok,truncated:page.next_offset!=null,fields:found,rows,moreRows})
 }
 return result
}
export function toTSV(pages:Row[]){
 const safe=(s:string)=>{const v=s.replace(/[\r\t\n]/g,' ').trim();return /^[=+@-]/.test(v)?"'"+v:v}
 const table:string[][]=[['来源','读取','原文行','首列',...pages[0].fields.map((f:Row)=>f.field)]]
 for(const page of pages){
  const state=!page.ok?'失败':page.truncated||page.moreRows?'节选':'已读'
  if(!page.rows.length||page.fields.some((f:Row)=>f.values.length))table.push([page.url,state,'','',...page.fields.map((f:Row)=>f.values.map((x:Row)=>x.value).join(' / ')+(f.more?' …':''))])
  for(const row of page.rows)table.push([page.url,state,String(row.line),row.label,...row.values])
 }
 return table.map(row=>row.map(safe).join('\t')).join('\n')
}
