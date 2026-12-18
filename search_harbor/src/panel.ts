import {compare,fieldNames,toTSV} from './compare'
import {coast} from './harbor'
import {Row,Kind,ids,labels,names,fetchOrder,searchOrder,check} from './engine'
import {extra,snapshot,go,state,verify,config,save,input,safe,Settings,defaults} from './service'
const about:Record<string,string>={tavily:'通用网页 · 可限定时间和站点',exa:'语义检索 · 论文与长文',firecrawl:'清理导航 · 提取网页正文',tinyfish:'网页与新闻 · 补充检索',anysearch:'垂直领域 · 技术与资料',crawl4ai:'动态页面 · 结构化正文',magpie:'自建网关 · 搜索与读页',zhihu:'中文问答 · 仅支持搜索'}
const when=(n:number)=>{if(!n)return '尚无记录';const d=new Date(n),p=(x:number)=>('0'+x).slice(-2);return `${d.getMonth()+1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`}
const money=(v:number,u:string)=>v==null?'':u==='USD'?'$'+v:v+' 积分'
const modes:Row={single:'单源',merge:'融合',fast:'延迟补搜'}
export function Screen(ctx:any):any{
 const U=ctx.UI,C=ctx.MaterialTheme.colorScheme
 const [tab,setTab]=ctx.useState('harbor.page','检索'),[snap,setSnap]=ctx.useState('harbor.info',null),[busy,setBusy]=ctx.useState('harbor.busy',''),[note,tell]=ctx.useState('harbor.note','')
 const [kind,setKind]=ctx.useState('harbor.kind','search'),[query,setQuery]=ctx.useState('harbor.query',''),[link,setLink]=ctx.useState('harbor.url',''),[result,setResult]=ctx.useState('harbor.result',null),[doc,setDoc]=ctx.useState('harbor.doc',null)
 const [draft,setDraft]=ctx.useState('harbor.extraQuery',''),[origin,setOrigin]=ctx.useState('harbor.origin',null)
 const [picking,setPicking]=ctx.useState('harbor.picking',false),[selected,setSelected]=ctx.useState('harbor.chosen',[])
 const [rootURL,setRootURL]=ctx.useState('harbor.root',''),[topic,setTopic]=ctx.useState('harbor.topic',''),[catalog,setCatalog]=ctx.useState('harbor.catalog',null),[picks,setPicks]=ctx.useState('harbor.mapPick',[])
 const [fromMap,setFromMap]=ctx.useState('harbor.fromMap',false),[labelsDraft,setLabelsDraft]=ctx.useState('harbor.columns','')
 const [returnTo,setReturnTo]=ctx.useState('harbor.return','')
 const [special,setSpecial]=ctx.useState('harbor.special',''),[output,setOutput]=ctx.useState('harbor.output',null),[multi,setMulti]=ctx.useState('harbor.multi',''),[via,setVia]=ctx.useState('harbor.via','exa')
 const [reader,setReader]=ctx.useState('harbor.readPick','')
 const [select,setSelect]=ctx.useState('harbor.pick',[]),[filter,setFilter]=ctx.useState('harbor.filters',false),[site,setSite]=ctx.useState('harbor.site',''),[days,setDays]=ctx.useState('harbor.days',0)
 const [provider,setProvider]=ctx.useState('harbor.source','tavily'),[panel,setPanel]=ctx.useState('harbor.panel',''),[editor,setEditor]=ctx.useState('harbor.editor',''),[alias,setAlias]=ctx.useState('harbor.name',''),[secret,setSecret]=ctx.useState('harbor.password',''),[base,setBase]=ctx.useState('harbor.host',''),[confirm,setConfirm]=ctx.useState('harbor.confirm','')
 const mutex=ctx.useRef('harbor.lock',false),c:Settings=snap?.settings||defaults,accounts:Row[]=snap?.accounts||[],group=(id:string)=>accounts.filter(x=>x.source===id),active=(id:string)=>group(id).filter(x=>x.enabled&&!x.blocked&&(!c.modeKey[id]||x.id===c.modeKey[id])),usable=(id:string)=>!c.off.includes(id)&&active(id).length>0
 const run=async(label:string,fn:()=>Promise<string|void>)=>{if(mutex.current)return;mutex.current=true;setBusy(label);tell('');try{const msg=await fn();setSnap(await snapshot());tell(msg||'')}catch(e){tell(safe(e))}finally{mutex.current=false;setBusy('')}}
 ctx.useEffect('harbor.load',()=>{void run('读取设置',async()=>{});return ()=>{}},[])
 const change=(fn:(v:Settings)=>void,msg='')=>run('保存中',async()=>{await save(c.rev,fn);return msg})
 const resetForm=()=>{setAlias('');setSecret('');setBase('');setEditor('');setConfirm('')}
 function navigate(t:string){if(busy)return;resetForm();setTab(t);setPanel('');tell('');setFilter(false)}
 const txt=(text:any,size=13,color=C.onSurface,bold=false,props:Row={})=>U.Text({text:String(text??''),fontSize:size,fontWeight:bold?'bold':'normal',color,...props})
 const hint=(text:any)=>txt(text,12,C.onSurfaceVariant,false,{lineHeight:1.46}),head=(s:string)=>txt(s,15,C.onSurface,true,{weight:1,maxLines:2,overflow:'ellipsis'}),icon=(name:string,size=18,col=C.primary)=>U.Icon({name,size,tint:col})
 const children=(x:any[])=>x.filter(Boolean),row=(key:string,arr:any[],extra:Row={})=>U.Row({key,fillMaxWidth:true,verticalAlignment:'center',spacing:8,...extra},children(arr)),col=(arr:any[],extra:Row={})=>U.Column({spacing:5,...extra},children(arr))
 const card=(key:string,arr:any[],focus=false)=>U.Card({key,fillMaxWidth:true,themeSurface:'card',containerColor:C.surfaceContainerLow||C.surface,contentColor:C.onSurface,shape:{cornerRadius:focus?22:18},border:{color:C.outlineVariant,width:1},elevation:0},[col(arr,{spacing:focus?11:8,fillMaxWidth:true,padding:focus?15:13})])
 const chip=(s:string,on=true)=>U.Box({paddingHorizontal:9,paddingVertical:4,background:on?C.secondaryContainer:C.surfaceVariant,backgroundShape:{type:'pill'}},[txt(s,11,on?C.onSecondaryContainer:C.onSurfaceVariant,true,{maxLines:1})])
 const btn=(key:string,s:string,fn:()=>any,style=0,weight=1,ico='')=>{
  const bg=style===4?(C.surfaceContainerLow||C.surface):style===2?C.primary:style===1?C.primaryContainer:style===3?C.errorContainer:C.surfaceContainer||C.surfaceVariant||C.surface
  const fg=style===4?C.primary:style===2?C.onPrimary:style===1?C.onPrimaryContainer:style===3?C.onErrorContainer:C.onSurface
  return U.Surface({key,...(weight>0?{weight}:weight===0?{fillMaxWidth:true}:{width:-weight}),containerColor:bg,contentColor:fg,shape:{cornerRadius:style===2?16:13},onClick:()=>{if(!mutex.current)return fn()}},[U.Box({fillMaxWidth:true,contentAlignment:'center',paddingHorizontal:4,modifier:ctx.Modifier.heightIn(48)},[U.Row({spacing:4,verticalAlignment:'center'},children([ico?icon(ico,16,fg):null,s?txt(s,13,fg,style>0&&style<4,{maxLines:2,overflow:'ellipsis'}):null]))])])
 }
 const field=(key:string,value:string,placeholder:string,set:(s:string)=>void,multi=false,password=false)=>U.TextField({key,value,placeholder,onValueChange:set,fillMaxWidth:true,isPassword:password,readOnly:!!busy,singleLine:!multi,minLines:multi?2:1,maxLines:multi?5:1,decoration:{isDense:true,filled:true,fillColor:C.surface,cornerRadius:12,borderColor:C.outlineVariant,focusedBorderColor:C.primary,contentPadding:{start:12,end:12,top:11,bottom:11},hintStyle:{fontSize:13,color:C.onSurfaceVariant}},style:{inheritStyle:true,fontSize:14,color:C.onSurface}})
 const line=()=>U.HorizontalDivider({color:C.outlineVariant}),arrow=(on:boolean)=>icon(on?'expand_less':'expand_more',20,C.onSurfaceVariant)
 function choices(key:string,items:string[],chosen:string[],act:(id:string)=>any,title:Row=names){const rows=[];for(let i=0;i<items.length;i+=2)rows.push(row(key+i,items.slice(i,i+2).map(n=>btn(key+n,title[n],()=>act(n),chosen.includes(n)?1:0,1,chosen.includes(n)?'check':''))));return rows}
 const copy=(s:string)=>run('复制中',async()=>{await Tools.System.setClipboardText(s);return '已复制'})
 const [night,setNight]=ctx.useState('harbor.night',ctx.Theme?.getCurrent?.()?.brightness==='dark')
 ctx.useEffect('harbor.palette',()=>ctx.Theme?.subscribe?.((theme:Row)=>setNight(theme.brightness==='dark'))||(()=>{}),[])
 // Geometry only changes between sunrise and moonlight. Theme tokens resolve at paint time.
 const quiet=!!editor||!special&&(tab==='检索'&&kind==='fetch'&&!!doc)
 const scene=ctx.useRef('harbor.scene',null)
 if(!quiet&&(!scene.current||scene.current.night!==night||scene.current.primary!==C.primary)){
  scene.current={night,primary:C.primary,commands:coast(C,night)}
 }
 const m=ctx.Modifier,shell={type:'rounded',cornerRadius:22}
 const reload=()=>run('读取设置',async()=>{})
 const top=quiet?null:U.Box({key:'mast',fillMaxWidth:true,paddingHorizontal:14,paddingTop:10},[
  U.Box({key:'heading',fillMaxWidth:true,modifier:m.clip(shell).background({type:'VerticalGradient',colors:[C.secondaryContainer||C.surfaceVariant,C.surfaceContainerLow||C.surface]},shell)},[
   U.Canvas({key:'coast',width:180,height:112,modifier:m.align('bottomEnd'),commands:scene.current.commands}),
   col([txt('SEARCH HARBOR',10,C.onSurfaceVariant,true,{letterSpacing:1.5,maxLines:1,overflow:'ellipsis'}),
    row('wordmark',[txt('拾光',27,C.onSurface,true,{letterSpacing:2,maxLines:1}),txt('综合搜索',13,C.onSurfaceVariant,false,{maxLines:1,weight:1,overflow:'ellipsis'})],{spacing:7}),
    row('refresh',[icon('refresh',15,C.onSurfaceVariant),txt(snap?`${ids.filter(usable).length} 来源  ·  ${accounts.length} 账号`:'读取设置',12,C.onSurface,false,{maxLines:1,weight:1,overflow:'ellipsis'})],{spacing:6,paddingVertical:9,modifier:m.heightIn(48).clickable(reload)})
   ],{key:'lettering',padding:{start:16,end:137,top:12,bottom:1},fillMaxWidth:true,spacing:4,horizontalAlignment:'start'})
  ])
 ])
 const tabs=row('tabs',['检索','来源','账号','策略'].map(t=>{
  const active=tab===t
  return U.Box({key:'tab.'+t,weight:1,contentAlignment:'center',modifier:m.heightIn(48).clickable(()=>navigate(t))},[
   col([txt(t,14,active?C.primary:C.onSurfaceVariant,active,{maxLines:1}),U.Box({width:active?19:1,height:3,background:active?C.primary:'#00000000',backgroundShape:{cornerRadius:2}})],{spacing:5,horizontalAlignment:'center',paddingTop:5})
  ])
 }),{paddingHorizontal:14,spacing:2})
 const body:any[]=[]
 async function search(){return run('正在检索',async()=>{setPanel('');setResult(null);setDoc(null);setSelected([]);setPicking(false);const v=await go('search',{query,sources:select,domains:site,days,mode:select.length===1?'single':select.length>1?'merge':c.mode});setResult(v);return v.message})}
 async function read(url:string,id='',offset=0){return run('正在读页',async()=>{const d=await go('fetch',{url,source:id||undefined,offset,max_chars:4000});if(!d.ok){if(kind==='fetch'&&!offset)setDoc(null);return d.message}if(special){setReturnTo(special);setSpecial('')}setLink(url);setDoc(d);if(kind==='search'||special)setReader(d.source);setKind('fetch');setFilter(false)})}
 const attempts=(v:Row)=>v?.cached_at?'本地缓存 · '+when(v.cached_at):(v?.attempts||[]).map((a:Row)=>[names[a.source],labels[a.state],a.ms+' ms',money(a.cost,a.unit)].filter(Boolean).join(' ')).join('\n')
 if(snap&&tab==='检索'){
  const s=kind==='search',chosen=s?select:reader?[reader]:[],opts=(s?searchOrder:fetchOrder).filter(usable)
  const batch=special==='batch_read',pictures=special==='images',summary=special==='answer'
 function switchTo(next:string){
  if(!next&&fromMap&&special==='batch_read'){setFromMap(false);setSpecial('site_map');setOutput(null);tell('');return}
  setFromMap(false)
  if(next==='site_map'&&!rootURL&&kind==='fetch')setRootURL(link)
  if(next){setOrigin({kind,reader,link});setDraft(query)}
  else if(origin){setKind(origin.kind);setLink(origin.link);setReader(origin.reader);setDoc(null);setOrigin(null);setReturnTo('')}
  setSpecial(next);setFilter(false);setOutput(null);setVia(next==='images'?'magpie':'exa');tell('')}
 function executeExtra(){return run(batch?'正在批读':pictures?'正在搜图':'正在整理引用',async()=>{
  setOutput(null);const v=await extra(special,batch?{urls:multi.split(/\r?\n/).map((u:string)=>u.trim()).filter(Boolean),source:via,max_chars:3500}:{query:draft,source:via})
  setOutput(v);return v.message||v.warning
 })}
 const mode=s?(chosen.length>1?'多源融合':chosen.length===1?'指定搜索':modes[c.mode]):'读取正文'
  const option=(id:string)=>{if(!s)return setReader(reader===id?'':id);if(chosen.includes(id))setSelect(chosen.filter((x:string)=>x!==id));else if(chosen.length<c.cap)setSelect([...chosen,id]);else tell('已达来源上限，可先取消一项')}
  if(special==='site_map'){
   const resetCatalog=()=>{setCatalog(null);setPicks([]);tell('')}
   body.push(card('siteForm',[
    row('catalogHeading',[head('网站目录'),btn('regular','返回',()=>switchTo(''),4,-72)]),
    field('siteRoot',rootURL,'公开站点地址，如 https://example.org',v=>{setRootURL(v);resetCatalog()}),
    field('mapTopic',topic,'主题词，可留空',v=>{setTopic(v);resetCatalog()}),
    hint('Firecrawl 每次约 1 积分，最多列 30 条同站链接。仅查目录，另选正文后才批读。'),
    btn('mapGo','查看目录',()=>run('查找站内页面',async()=>{
     resetCatalog();const found=await extra('site_map',{url:rootURL,keyword:topic.trim(),limit:30});setCatalog(found);return found.message
    }),2,0)
   ],true))
   if(catalog)body.push(hint(attempts(catalog)))
   if(catalog?.ok){
    const pickRow=(name:string)=>row(name,[chip(`${picks.length} / 6`),btn(name+'go',picks.length?'核对所选链接':'请先选择网页',()=>{
     if(!picks.length)return tell('可选择一至六项');setMulti(picks.join('\n'));setOutput(null);setVia('exa');setSpecial('batch_read');setFromMap(true);tell('')
    },1)])
    body.push(pickRow('mapPicks'))
    for(const [i,x] of catalog.results.entries()){
     const index=picks.indexOf(x.url),k='link'+i
     body.push(card(k,[txt(x.title||x.url,14,C.onSurface,true,{maxLines:2,overflow:'ellipsis'}),x.title?hint(x.url):null,
      x.snippet?txt(x.snippet,12,C.onSurfaceVariant,false,{maxLines:2,overflow:'ellipsis'}):null,
      row(k+'ops',[btn(k+'pick',index<0?'选中':'已选 · '+(index+1),()=>{
       tell('');if(index>=0)setPicks(picks.filter((u:string)=>u!==x.url));else if(picks.length<6)setPicks([...picks,x.url]);else tell('一次最多选六篇')
      },index<0?0:1),btn(k+'copy','复制链接',()=>copy(x.url),4)])]))
    }
    body.push(pickRow('mapEnd'))
   }
  }else if(special){
   const title=batch?'批量读页':pictures?'搜图片':'引用综述'
   const fragments=(v:string)=>(String(v||'').match(/[\s\S]{1,700}/g)||[]).map(x=>txt(x,14,C.onSurface,false,{lineHeight:1.5}))
   body.push(card('extraForm',[row('extraHead',[head(title),btn('regular','返回',()=>switchTo(''),4,-72)]),batch?field('links',multi,'每行一个公开链接，最多六个',v=>{setMulti(v);setOutput(null)},true):field('question',draft,'输入公开问题或关键词',v=>{setDraft(v);setOutput(null)},true),summary?null:row('platform',(pictures?['magpie','tavily']:['exa','tavily']).map(id=>btn('via.'+id,names[id],()=>{setVia(id);setOutput(null)},via===id?1:0))),hint(batch?'Exa 可读公开 PDF。重复链接只读一次，可能按页计费。':pictures?'预览会从原站加载 HTTPS 图片。加载失败时可复制地址。':'由 Exa 生成，单独计费。请核对引用原文。'),btn('extraGo',batch?'批量提取':pictures?'搜索图片':'生成综述',executeExtra,2,0)],true))
   if(output){
    body.push(hint(attempts(output)))
    if(batch&&output.pages&&output.count){
     let pairs:Row[]=[],notice='本地匹配明确的键值行和表格列名。只看已读片段，缺项不推测。'
     try{const keys=fieldNames(labelsDraft);if(keys.length)pairs=compare(output.pages,keys)}catch(e){notice=safe(e)}
     const summaryRows=pairs.map((p,i)=>col([txt(`${i+1} · ${p.url.split('/')[2]}${!p.ok?' · 失败':p.truncated?' · 节选':''}`,13,C.primary,true),
      ...p.rows.map((r:Row)=>txt('行 '+r.line+(r.label?' · '+r.label:'')+'\n'+r.values.map((v:string,j:number)=>p.fields[j].field+'  '+(v||'—')).join('   ·   '),13)),
      p.moreRows?hint('仅显示前 12 行匹配项'):null,
      ...p.fields.filter((f:Row)=>!p.rows.length||f.values.length).map((f:Row)=>txt(f.field+'  '+(f.values.map((x:Row)=>x.value+' 〔行 '+x.line+'〕').join(' / ')||'—')+(f.more?' …':''),13))],{key:'fields'+i}))
     body.push(card('compare',[headLine('字段对照'),field('fieldNames',labelsDraft,'例如 价格，内存，带宽',setLabelsDraft),hint(notice),...summaryRows,
      pairs.length?btn('copyTable','复制为表格',()=>copy(toTSV(pairs)),1,0):null]))
    }
    if(batch&&output.pages){body.push(hint(`已读取 ${output.count} / ${output.pages.length} 页`));for(const [i,x] of output.pages.entries()){
     const k='batch'+i
     body.push(card(k,[headLine((i+1)+' · '+(x.title||x.url.split('/')[2])),hint(x.url),x.ok?null:hint('未读到正文，可单独重试'),...fragments(x.content),row(k+'actions',[btn(k+'copy',x.ok?'复制正文':'复制链接',()=>copy(x.content||x.url)),!x.ok||x.next_offset!=null?btn(k+'more',x.ok?'继续读':'单页重试',()=>read(x.url,output.source,x.next_offset||0),1):null])]))
    }}
    if(summary&&output.ok)body.push(card('answerText',[headLine('综述'),...fragments(output.answer),btn('copySummary','复制综述与出处',()=>copy(output.answer+'\n\n'+output.citations.map((v:Row)=>`[${v.index}] ${v.url}`).join('\n')),1,0)]))
    for(const [i,x] of (pictures?output.results||[]:output.citations||[]).entries()){
     const k='entry'+i
     body.push(card(k,[headLine(`${x.index||i+1} · ${x.title||(pictures?'图片':'引用')}`),pictures&&/^https:\/\//i.test(x.image)?U.Image({key:k+'preview',url:x.image,contentDescription:x.title||'搜索图片 '+(i+1),contentScale:'fit',fillMaxWidth:true,height:156}):null,hint(x.url||'未提供来源页'),pictures?txt(x.image,12,C.onSurfaceVariant,false,{maxLines:2,overflow:'ellipsis'}):null,row(k+'actions',[pictures?btn(k+'image','复制图片地址',()=>copy(x.image),1):null,x.url?btn(k+'copy','复制来源',()=>copy(x.url)):null,x.url?btn(k+'read','读原文',()=>read(x.url),4):null])]))
    }
   }
  }else{
  if(!accounts.length)body.push(card('onboard',[headLine('先连接一个搜索来源'),hint('使用自己的 API Key 即可开始。可在账号页切换平台，服务商按各自套餐计费。'),btn('connect','添加账号',()=>openAccount(provider),1,0)]))
  body.push(card('form',[row('operation',[btn('web','搜网页',()=>{setReturnTo('');setOrigin(null);setKind('search');setFilter(false);tell('')},s?1:4,1,'search'),btn('read','读链接',()=>{setKind('fetch');setFilter(false);tell('')},s?4:1,1,'article')]),s?field('query',query,'想查什么？输入问题或关键词',setQuery,true):field('url',link,'粘贴公开网页地址',v=>{setReturnTo('');setLink(v);setDoc(null)},true),row('options',[col([txt(chosen.length?chosen.map((x:string)=>names[x]).join(' · '):'自动选择',13,C.onSurface,true),hint([mode,s&&site?site:'',s&&days?'近 '+days+' 天':''].filter(Boolean).join(' · '))],{weight:1}),btn('filters',filter?'收起':'筛选',()=>setFilter(!filter),4,-76,'tune')]),filter?col([hint(s?'选一个直接搜，选多个合并。留空按策略。':'指定一个读页来源，留空按策略。'),...choices('src.',opts,chosen,option),s?field('domain',site,'限定域名，可用逗号分隔',setSite):null,s?row('date',[0,7,30].map(n=>btn('d'+n,n?'近 '+n+' 天':'不限',()=>setDays(n),n===days?1:0))):null,btn('reset','清除筛选',()=>{if(s){setDays(0);setSite('');setSelect([])}else setReader('');tell('')},0,0)]):null,btn('submit',s?'开始搜索':'提取正文',s?search:()=>read(link,chosen[0]),2,0,s?'search':'article')],true))
  if(!filter&&(s?!picking:!doc))body.push(row('extras',[btn('map','网站目录',()=>switchTo('site_map'),4),btn('batch','批量读页',()=>switchTo('batch_read'),4)]),row('mediaOps',[btn('images','搜图片',()=>switchTo('images'),4),btn('answer','引用综述',()=>switchTo('answer'),4)]))
  if(s&&result?.ok){
   if(result.results.length>1)body.push(row('pickOps',picking?[
    btn('cancelPick','取消',()=>{setSelected([]);setPicking(false);tell('')},4,-65),
    btn('openPick',selected.length?`批读所选 · ${selected.length}`:'请先选择下方网页',()=>{if(!selected.length)return tell('点选需要阅读的网页');setMulti(selected.join('\n'));switchTo('batch_read')},1)
   ]:[btn('startPick','选择多篇一起读',()=>{setSelected([]);setPicking(true)},1,0)]))
   body.push(row('resultTitle',[head(`${result.results.length} 条结果`),chip('合并 '+result.duplicates+' 条',false)]),hint(attempts(result)))
   for(const [i,h] of result.results.entries()){const k='result'+i,open=panel===k;body.push(card(k,[row(k+'head',[chip(String(i+1).padStart(2,'0')),head(h.title||h.url)]),hint(h.sources.map((x:string)=>names[x]).join(' · ')+'   /   '+h.url.split('/')[2]+(h.date?'    '+h.date.slice(0,10):'')),h.snippet?txt(h.snippet,13,C.onSurface,false,{maxLines:open?15:3,overflow:'ellipsis',lineHeight:1.48}):null,open?hint(h.url):null,picking?btn(k+'pick',selected.includes(h.url)?'已选 · '+(selected.indexOf(h.url)+1):'选择这篇',()=>{
    tell('');if(selected.includes(h.url))setSelected(selected.filter((u:string)=>u!==h.url));else if(selected.length<6)setSelected([...selected,h.url]);else tell('一次最多选六篇')
   },selected.includes(h.url)?1:0,0,selected.includes(h.url)?'check':''):row(k+'buttons',[btn(k+'read','读正文',()=>read(h.url),1),btn(k+'copy','复制链接',()=>copy(h.url),4),btn(k+'toggle',open?'收起':'详情',()=>setPanel(open?'':k),4)])]))}
  }else if(!s&&doc){body.push(card('article',[headLine(doc.title||'网页正文'),hint(attempts(doc)),hint(doc.url),line(),...String(doc.content).match(/[\s\S]{1,750}/g)!.map(x=>txt(x,14,C.onSurface,false,{lineHeight:1.55})),row('readOps',[btn('copydoc','复制本段',()=>copy(doc.content)),doc.next_offset!=null?btn('more','继续读',()=>read(doc.url,doc.source,doc.next_offset),1):null,returnTo?btn('toExtra','返回列表',()=>{setSpecial(returnTo);setReturnTo('');setFilter(false);setDoc(null);tell('')}):result?.ok?btn('back','回到结果',()=>{setKind('search');setFilter(false);tell('')}):null])]))}
  else if(!busy)body.push(col([
   row('star',[icon(s?'manage_search':'article',20),txt(s?'检索提示':'阅读提示',13,C.onSurface,true)]),
   hint(s?'在筛选里限定网站或日期。选中多个来源，就能对照它们找到的网页。':'长文可分段续读。读页来源和搜索来源可以分开选。'),
   hint('按所用服务计费，补搜和续读可能另计。')
  ],{paddingHorizontal:6,spacing:6}))
 }
 }
 function headLine(s:string){return txt(s,15,C.onSurface,true)}
 function openAccount(id:string){navigate('账号');setProvider(id)}
 if(snap&&tab==='来源'){
  body.push(hint('点开来源可设为首选。关闭只影响拾光，不改其他插件。'))
  for(const id of ids){const on=!c.off.includes(id),open=panel===id,all=group(id),num=active(id).length
   const line1=row('line.'+id,[col([headLine(names[id]),hint(about[id])],{weight:1}),chip(!on?'已关闭':!all.length?'待添加':num?num+'/'+all.length+' 可用':'待检查',!!(on&&num)),arrow(open)],{modifier:ctx.Modifier.clickable(()=>{if(!busy)setPanel(open?'':id)})})
   body.push(card('source.'+id,[line1,c.preferred===id||c.reader===id?txt([c.preferred===id?'首选搜索':'',c.reader===id?'首选读页':''].filter(Boolean).join('    ·    '),12,C.primary,true):null,open?line():null,open?row('manage.'+id,[btn('accounts.'+id,'管理账号',()=>openAccount(id),1),btn('toggle.'+id,on?'关闭来源':'开启来源',()=>change(v=>{v.off=on?[...v.off,id]:v.off.filter(n=>n!==id);setSelect(select.filter((n:string)=>n!==id));if(reader===id)setReader('')}))]):null,open&&usable(id)?row('priority.'+id,[btn('prefer.'+id,'首选搜索',()=>change(v=>{v.preferred=id})),id!=='zhihu'?btn('reader.'+id,'首选读页',()=>change(v=>{v.reader=id})):null]):null]))
  }
 }
 if(snap&&tab==='账号'){
  const entries=group(provider),live=['tavily','firecrawl'].includes(provider),known=entries.filter(x=>x.quota?.left!=null&&x.test==='ok'&&x.enabled),sum=known.reduce((n,x)=>n+x.quota.left,0)
  function start(x?:Row){resetForm();setAlias(x?.label||'');setBase(x?.endpoint||'');setEditor(x?.id||'new');setPanel('');tell('')}
  function submit(){return run('保存中',async()=>{await save(c.rev,v=>input(v,editor==='new'?'':editor,provider,alias,secret,base.trim()));resetForm();return '已保存在本机，可单独测试'})}
  function test(id=''){return run(live?'核对额度':'测试搜索中',async()=>{const latest=await config(),targets=latest.accounts.filter(a=>id?a.id===id:a.source===provider&&a.enabled);check(targets.length,'没有启用的账号');let pass=0;for(const a of targets)if(await verify(a)==='ok')pass++;return `已核对 ${pass}/${targets.length} 项`})}
  if(editor)body.push(card('editor',[headLine(names[provider]+(editor==='new'?' · 添加账号':' · 编辑账号')),field('alias',alias,'备注名称（可选）',setAlias),provider==='magpie'?field('host',base,'喜鹊网关根地址',setBase):null,field('secret',secret,editor==='new'?'粘贴 Key，每行一把':'留空保留现有 Key',setSecret,editor==='new',true),hint('保存在当前设备，列表仅显示末四位。'),row('editor.actions',[btn('cancel','取消',resetForm),btn('save','保存',submit,2)])],true))
  else{
   body.push(card('accountHead',[row('choose',[head(names[provider]),btn('provider',panel==='providers'?'收起':'换平台',()=>{setPanel(panel==='providers'?'':'providers');setConfirm('')},4,-94,'swap_horiz')]),panel==='providers'?col(choices('provider.',ids,[provider],openAccount)):null,live?row('quota',[txt(known.length?String(sum):'—',26,C.primary,true),col([txt('剩余积分合计',13,C.onSurface,true),hint(`${known.length} / ${entries.length} 已核对`)],{weight:1})]):hint('显示拾光本机调用记录。其他入口的用量未计入。'),live?hint('按最近核对值相加，共享额度可能重复。'):null,row('buttons',[btn('new','添加账号',()=>start(),2,1,'add'),live?btn('testall','核对用量',()=>test(),1,1,'refresh'):null])],true))
   if(!entries.length)body.push(hint('还没有账号，点上方添加。'))
   if(c.off.includes(provider))body.push(hint('此来源已关闭，账号暂不参与自动选择。'))
   for(const a of entries){const id=a.id,pin=c.modeKey[provider]===id,open=panel===id,remaining=a.quota?.left,flag=!a.enabled?'停用':a.blocked?labels[a.blocked]:pin?'固定':a.error?labels[a.error]:a.test==='ok'||a.calls?'已连接':'未测试'
    const details=[a.quota?.plan!=null?'套餐剩余 '+a.quota.plan:'',a.quota?.key!=null?'Key 剩余 '+a.quota.key:'',a.quota?.search!=null?'搜索 '+a.quota.search:'',a.quota?.extract!=null?'提取 '+a.quota.extract:''].filter(Boolean).join('   ')
    const toggle=()=>{if(!busy){setConfirm('');setPanel(open?'':id)}}
    body.push(card('account.'+id,[
     row('manage.'+id,[col([txt(a.label,14,C.onSurface,true,{maxLines:2,overflow:'ellipsis'}),hint('••••  '+a.tail)],{weight:1,spacing:2}),remaining!=null&&a.enabled&&!a.blocked?col([txt(String(remaining),19,C.primary,true),hint(pin?'已固定':'剩余积分')],{spacing:1,horizontalAlignment:'end'}):chip(flag,!!a.enabled&&!a.blocked),arrow(open)],{modifier:m.clickable(toggle),paddingVertical:3}),
     remaining!=null&&a.quota.total>0?U.LinearProgressIndicator({fillMaxWidth:true,progress:Math.min(1,Math.max(0,remaining/a.quota.total))}):null,
     a.test&&a.test!=='ok'?txt('最近核对失败 · '+labels[a.test],12,C.error):null,
     open&&a.endpoint?hint(a.endpoint.startsWith('https:')?'自建网关 · HTTPS':'自建网关 · HTTP'):null,
     open&&remaining!=null?hint('核对于 '+when(a.quotaAt)):null,open&&details?hint(details):null,
     open?hint('本机 '+(a.calls||0)+' 次'+(a.unit?'    '+money(a.spent,a.unit):'')+(a.last?'    '+when(a.last):'')):null,
     open?btn('test.'+id,live?'核对用量':'测试搜索',()=>test(id),1,0,'refresh'):null,
     open?line():null,open?row('manage2.'+id,[btn('edit.'+id,'编辑',()=>start(a)),btn('pin.'+id,pin?'取消固定':'固定',()=>change(v=>{check(a.enabled,'请先启用');if(pin)delete v.modeKey[provider];else v.modeKey[provider]=id})),btn('enable.'+id,a.enabled?'停用':'启用',()=>change(v=>{v.accounts.find(r=>r.id===id)!.enabled=!a.enabled;if(pin)delete v.modeKey[provider]}))]):null,open&&confirm!==id?btn('remove.'+id,'移除账号',()=>setConfirm(id),0,0):null,open&&confirm===id?col([hint('仅移除拾光里的这一项，无法撤回。'),row('confirm.'+id,[btn('keep','保留',()=>setConfirm('')),btn('delete','确认移除',()=>change(v=>{v.accounts=v.accounts.filter(x=>x.id!==id);if(pin)delete v.modeKey[provider];setPanel('');setConfirm('')}),3)])]):null]))
   }
   body.push(hint(live?'点开账号查看核对时间及用量明细。':'「测试搜索」会发出一条公开查询，可能消耗额度。'))
  }
 }
 if(snap&&tab==='策略'){
  body.push(card('policy',[headLine('检索方式'),row('strategy',Object.keys(modes).map(m=>btn('mode.'+m,modes[m],()=>change(v=>{v.mode=m;if(m!=='single'&&v.cap===1)v.cap=2}),m===c.mode?1:0))),hint(c.mode==='single'?'先查一个来源，失败或无结果才补搜。':c.mode==='merge'?'并行请求可用来源，合并相同网页。每家单独计费。':'首选超过 1.2 秒或失败时，再补一个来源并汇总。'),line(),headLine('每次最多请求的来源'),row('caps',[1,2,3].map(n=>btn('cap'+n,n+' 家',()=>change(v=>{v.cap=n;if(n===1)v.mode='single';setSelect([])}),c.cap===n?1:0))),hint('喜鹊和知乎仅在指定或设为首选时使用。高级深度只发往 Tavily。')]),card('pool',[headLine('同一平台的账号选择'),row('order',['balance','order','quota'].map((n,i)=>btn(n,['均衡','按顺序','看余量'][i],()=>change(v=>{v.policy=n}),c.policy===n?1:0))),hint('固定账号优先。认证失败会暂停该项，限流时等待恢复。只使用你获准使用的额度。')]),card('privacy',[row('cache',[head('近期结果缓存'),btn('switch',c.cache?'已开启':'已关闭',()=>run('更新缓存',async()=>{await save(c.rev,v=>{v.cache=!c.cache});await state(s=>{s.cache=[]},true)}),c.cache?1:0,-78)]),hint('开启后在本机保存最近 5 份短结果，5 分钟内可复用。查询词与内容会落盘。'),btn('clear','清除缓存和最近记录',()=>run('清除中',async()=>{await state(s=>{s.cache=[];s.recent=[]},true);return '已清除，保留账号统计'}),0,0)]),headLine('最近请求'))
  const logs:Row[]=snap.recent;body.push(logs.length?card('logs',logs.slice(0,12).map((a,i)=>row('log'+i,[col([txt(names[a.source]+' · '+(({search:'搜索',site_map:'目录',batch_read:'批读',images:'搜图',answer:'综述'} as Row)[a.kind]||'读页'),13,C.onSurface,true),hint(when(a.at)+'    '+a.ms+' ms')],{weight:1}),col([txt(labels[a.code],13,a.code==='ok'?C.primary:C.error),a.unit?hint(money(a.cost,a.unit)):null])]))):hint('暂无请求。这里只记来源、耗时与费用。'))
 }
 return U.Column({fillMaxSize:true,spacing:2,modifier:ctx.Modifier.imePadding()},children([top,tabs,busy?U.LinearProgressIndicator({fillMaxWidth:true}):null,busy||note?U.Box({paddingHorizontal:16},[hint(busy||note)]):null,U.LazyColumn({key:'body.'+tab+'.'+(editor?'edit':tab==='检索'?special||kind+(kind==='fetch'&&doc?'.'+doc.offset:''):tab==='账号'?provider:''),fillMaxWidth:true,weight:1,paddingHorizontal:14,paddingTop:3,paddingBottom:26,spacing:12},children(body))]))
}
