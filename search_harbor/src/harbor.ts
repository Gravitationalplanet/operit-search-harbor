import type {ComposeCanvasCommand as Mark,ComposeCanvasPathOp as Op,ComposeColor as Color,ComposeColorScheme} from '../../types/compose-dsl'

type Segment=[number,number]|[number,number,number,number]|[number,number,number,number,number,number]
// Keep the western horizon open for native text. Reuse Material color roles,
// including on custom themes whose surface and primary are quite different.
export function coast(c:ComposeColorScheme,night:boolean):Mark[]{
 const art:Mark[]=[],p=c.primary,sea=c.onSurfaceVariant,shadow=c.onSurface,accent=c.tertiary||p
 const rock=night?c.surface:sea,pale=night?c.onSurface:c.surface,reed=night?c.surface:c.onSurface
 const glow=night?'#ffe5b2':'#f2b462',shine=night?'#fff5da':'#fffbef'
 function draw(color:Color,alpha:number,width:number,x:number,y:number,...next:Segment[]){
  const path:Op[]=[{type:'MoveTo',x,y}]
  for(const s of next){
   if(s.length===2)path.push({type:'LineTo',x:s[0],y:s[1]})
   else if(s.length===4)path.push({type:'QuadTo',x1:s[0],y1:s[1],x2:s[2],y2:s[3]})
   else path.push({type:'CubicTo',x1:s[0],y1:s[1],x2:s[2],y2:s[3],x3:s[4],y3:s[5]})
  }
  if(!width)path.push({type:'Close'})
  art.push({type:'DrawPath',unit:'dp',path,color,alpha,style:width?'stroke':'fill',...(width?{strokeWidth:width}:{})})
 }
 function dot(cx:number,cy:number,radius:number,color:Color,alpha=1){art.push({type:'Circle',unit:'dp',cx,cy,radius,color,alpha,filled:true})}
 function rule(x1:number,y1:number,x2:number,y2:number,color:Color,w=.7,alpha=1){art.push({type:'Line',unit:'dp',x1,y1,x2,y2,color,strokeWidth:w,alpha})}
 // Atmospheric disc and wisps. Silhouette of a crescent is a single cut-in path.
 dot(66,36,26,glow,.06);dot(66,36,19,glow,.12)
 if(night){
  draw(glow,.99,0,69,24,[50,24,52,51,70,47],[75,46,78,42,78,39],[66,45,60,30,69,24])
  for(const [x,y,r] of [[26,36,1.1],[43,19,.75],[89,29,.66],[102,13,1.1],[148,24,.95],[172,11,.66],[163,45,.8],[86,50,.65]]){dot(x,y,r,shine,.85);if(r>.9){rule(x-2.7,y,x+2.7,y,shine,.55,.77);rule(x,y-3.4,x,y+3.4,shine,.55,.77)}}
 }else{
  dot(66,36,12.7,glow,.92);dot(66,36,11.7,shine,.37)
  for(const [x,y,r] of [[37,26,1],[86,39,.7],[27,46,.58],[149,27,1.1]])draw(sea,.84,.96,x-5*r,y-1.6*r,[x-2*r,y-2*r,x,y+1.3*r],[x+1*r,y-1.6*r,x+4*r,y-2.7*r])
 }
 draw(pale,night ? .12 : .79,0,10,54,[22,53,21,49,30,50],[38,39,52,49,52,51],[60,50,60,53,75,54],[41,55,32,54,10,54])
 draw(pale,night ? .09 : .64,0,131,42,[154,40,147,34,162,36],[168,32,174,32,181,34],[181,42])
 rule(46,47,82,47,pale,.95,.74);rule(57,44,71,44,pale,.68,.67)
 // Far coast, pale ridges and tide pool.
 draw(p,.12,0,15,79,[34,78,43,64,54,67],[69,71,83,52,98,58],[122,63,151,41,181,51],[181,81])
 draw(sea,.18,0,38,80,[63,78,83,60,94,65],[111,72,124,56,145,62],[162,63,164,52,181,53],[181,82])
 draw(p,.31,0,72,80,[108,70,113,64,140,68],[153,69,168,59,181,59],[181,82])
 draw(p,.13,0,12,81,[181,80],[181,113],[44,113],[49,107,80,108,79,103],[65,98,40,101,12,98],[47,96,56,94,53,92],[47,89,20,90,37,86],[42,84,26,84,12,81])
 for(const [x,y,w] of [[29,81,28],[34,84,7],[82,83,31],[49,91,14],[18,99,36],[74,96,17],[96,99,39],[35,107,25],[63,110,32],[113,106,12],[4,103,13],[94,89,8]])rule(x,y,x+w,y,p,.68,.34)
 for(const [x,y,w] of [[57,81,21],[62,83,12],[64,85,13],[63,88,9],[64,91,11],[57,94,8],[66,97,5],[60,102,12]])rule(x,y,x+w,y,night?glow:shine,1.18,.92)
 // Sail, hull and wake.
 rule(53,65,53,88,sea,.78)
 draw(shine,.99,0,52,67,[49,77,42,84],[52,84]);draw(accent,.84,0,54,71,[61,84],[54,84])
 draw(rock,.96,0,40,86,[63,85],[59,89],[45,89]);rule(36,90,60,90,shine,.9,.89);rule(45,92,57,92,sea,.77,.4)
 // Beacon light, then the headland.
 if(night){draw(glow,.12,0,126,33,[27,57],[18,46],[126,30]);draw(glow,.1,0,126,33,[181,46],[181,37],[126,30]);dot(126,32,14,glow,.09)}
 draw(p,.74,0,83,86,[96,82,103,75,113,74],[129,68,145,78,158,69],[167,64,172,67,181,62],[181,98],[164,95],[153,90],[135,91],[123,88],[98,88])
 draw(rock,.77,0,93,87,[106,78],[124,77],[132,80],[146,76],[155,72],[168,73],[181,68],[181,105],[159,100],[149,94],[131,92],[117,87])
 
 draw(pale,.38,.9,101,84,[111,80,115,81,122,78],[136,84,146,78,157,77])
 for(const [x,y,h] of [[164,71,22],[172,70,16],[158,73,14],[178,68,25],[100,80,10],[106,77,13]]){
  rule(x,y-h,x,y,reed,.68,.86)
  for(let j=0;j<3;j++){const t=y-h+j*h*.22,b=t+h*.45,w=h*(.1+j*.028);draw(rock,.96,0,x,t,[x+w,b],[x,b-h*.07],[x-w,b])}
 }
 // Keeper's cottage, chimney, eaves and windows.
 draw(pale,1,0,132,63,[140,56],[154,62],[154,74],[132,75]);draw(p,.24,0,141,61,[154,61],[154,74],[141,75])
 rule(149,54,149,60,reed,2);draw(accent,1,0,130,64,[138,55],[149,55],[156,63],[144,63],[138,57],[132,64]);rule(143,63,156,63,reed,.95)
 for(const x of [138,146,151])rule(x,66,x,70,night?glow:sea,2.3)
 // Tapered tower, curved bands, sheltered doorway and railing.
 draw(shine,1,0,120,39,[132,39],[136,77],[115,77]);draw(p,.23,0,128,39,[132,39],[136,77],[129,77])
 for(const y of [46,60]){const w=6+(y-39)*.12;draw(accent,.97,0,126-w,y,[126,y+2,126+w,y],[126+w+1,y+6],[126,y+8,125-w,y+6])}
 draw(rock,.91,0,122,77,[122,71],[124,67,126,71],[126,77]);rule(124,54,124,58,rock,2.1);rule(132,40,136,76,p,.77,.55)
 draw(reed,1,0,116,37,[136,37],[132,41],[120,41]);rule(115,37,137,37,rock,1.45)
 draw(glow,1,0,120,28,[132,28],[132,37],[120,37]);dot(126,32.4,3.5,shine);dot(126,32.4,6,glow,.19)
 for(const x of [120,123,129,132])rule(x,28,x,37,reed,x===120||x===132?1.35:.59)
 for(const x of [116,119,133,136])rule(x,34,x,37,reed,.82)
 rule(115,34,137,34,reed,.68);rule(126,15,126,23,reed,.87);dot(126,15,1.25,accent)
 draw(accent,1,0,117,28,[121,26,121,22,126,21],[131,22,131,26,135,28]);draw(shine,.42,0,120,27,[124,22,126,22],[126,27]);rule(117,28,135,28,reed,1.36)
 // Inlet and near surf.
 draw(rock,.96,0,117,94,[128,90],[134,91],[144,85],[165,82],[181,75],[181,113],[158,113],[169,108,149,106,144,102],[151,98,133,95,117,94])
 draw(pale,.73,.88,85,87,[108,89,117,86,126,90],[110,91,130,96,139,97]);draw(p,.59,.75,88,102,[102,101,137,104,152,111]);rule(111,97,125,97,shine,.88,.88)
 return art
}
