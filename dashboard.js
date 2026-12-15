'use strict'
const el=id=>document.getElementById(id)
const num=n=>n.toLocaleString('en-US')
const money=n=>n===null?'—':'$'+num(Math.round(n))
const pct=n=>n.toFixed(1)+'%'
const duration=n=>n+' days'
const join=a=>new Intl.ListFormat('en').format(a)
const winners=(a,v)=>join(a.filter(x=>x.v===v).map(x=>x.name))
const extremes=(a,f)=>`${winners(a,a[0].v)} (${f(a[0].v)})`
let all,scope,cities,campuses,years,bedrooms,results
function chart(a,label,format,highlight,detail=()=>'',type='bar'){
 const max=Math.max(1,...a.map(x=>Math.abs(x.v)))
 return `<figure><figcaption>${label}</figcaption>${a.map(x=>`<div class="row ${highlight(x)?'hit':''}"><span>${x.name}</span>
 <div class="track ${type}"><i style="width:${100*Math.abs(x.v)/max}%;${x.v<0?'margin-left:auto;background:var(--negative)':''}"></i></div>
 <strong>${x.v===null?'—':format(x.v)}${detail(x)}</strong></div>`).join('')}</figure>`
}
function answer(text,graph){return `<p class="answer">${text}</p>${graph}`}
function panel(i,title,body='',controls=''){
 return `<article id="q${i}"><small>Q${i}</small><h3>${title}</h3>${controls}<div id="result${i}">${body}</div></article>`
}
function showFixed(){
 const [a,b,c,d,e,f]=results
 const top=a=>x=>x.v===a[0].v
 const ends=a=>x=>top(a)(x)||x.v===a.at(-1).v
 const shift=x=>x.v?`${x.v>0?'up':'down'} ${Math.abs(x.v)}`:'unchanged'
 const moved=c.filter(x=>x.v)
 const gap=b[0]
 const maxPrice=Math.max(...b.map(x=>x.avg))
 el('analysis').insertAdjacentHTML('beforeend',[
 panel(1,'Which city has the highest median sale price?',answer(`Highest median — ${extremes(a,money)}.`,chart(a,'Median sale price by city · USD',money,top(a)))),
 panel(2,'Where does the mean exceed the median by the most?',answer(`${extremes(b,pct)} leads across all sales. A sale of ${money(gap.max)} in ${gap.name} pulls the mean up to ${money(gap.avg)}, while the median depends only on the middle prices (${money(gap.med)}).`,
 `<figure><figcaption>City prices · ● Median / ◆ Mean (USD) · Gap</figcaption>${b.map(x=>`<div class="row ${top(b)(x)?'hit':''}"><span>${x.name}</span><div class="track"><b style="left:${100*x.med/maxPrice}%">●</b><b style="left:${100*x.avg/maxPrice}%">◆</b></div><strong>${money(x.med)} / ${money(x.avg)} · ${pct(x.v)}</strong></div>`).join('')}</figure>`)),
 panel(3,'Which cities change rank under the price rule?',answer(moved.map(x=>x.name+' moves '+shift(x)).join('. ')+'. Rank 1 has the highest mean.',`<figure><figcaption>Mean price rank by city · All sales → In range</figcaption>${c.map(x=>`<div class="row ${x.v?'hit':''}"><span>${x.name}</span><svg viewBox="0 0 160 22"><path d="M3 ${x.start+1} L157 ${x.end+1}" stroke="currentColor" stroke-width="2"/></svg><strong>${x.start} → ${x.end} · ${shift(x)}</strong></div>`).join('')}</figure>`)),
 panel(4,'How did campus prices change from 2024 to 2025?',answer(`Largest increase — ${extremes(d,pct)}. Decreases — ${join(d.filter(x=>x.v<0).map(x=>x.name+' ('+pct(x.v)+')'))}.`,chart(d,'Median price change by campus · 2024 to 2025 (%)',pct,top(d),()=>'','split'))),
 panel(5,'Where did homes take longest to go under contract?',answer(`Slowest — ${extremes(e,duration)}. Fastest — ${extremes([...e].reverse(),duration)}.`,chart(e,'Median days on market by campus',duration,ends(e)))),
 panel(6,'Where is the property tax burden highest?',answer(`Highest — ${extremes(f,pct)}. Lowest — ${extremes([...f].reverse(),pct)}.`,chart(f,'Total annual tax / total sale price by campus (%)',pct,ends(f))))
 ].join(''))
}
async function start(){
 try{
 const response=await fetch('data/college_town_home_sales.csv')
 if(!response.ok)throw Error(response.status)
 all=readSales(await response.text());scope=all.filter(valid)
 const values=k=>[...new Set(all.map(x=>x[k]))].sort()
 cities=values('city');campuses=values('campus');years=values('year').filter(Boolean);bedrooms=values('beds').sort((a,b)=>a-b)
 results=fixed(all);showFixed();scenarios()
 el('status').hidden=true
 }catch(e){console.error(e);el('status').textContent='Unable to load sales. Please refresh to try again.'}
}
const initial=new URLSearchParams(location.search)
function select(id,label,options,value){
 return `<label>${label}<select id="${id}">${options.map(x=>`<option ${value===x?'selected':''}>${x}</option>`).join('')}</select></label>`
}
function field(id,label,value,extra='step="any"'){
 return `<label>${label}<input id="${id}" type="number" min="0" value="${value}" ${extra}></label>`
}
const val=id=>el(id).value
function save(){
 const params=new URLSearchParams()
 for(const item of document.querySelectorAll('select,input[type=number]'))params.set(item.id,item.value)
 history.replaceState(null,'','?'+params+location.hash)
}
function bind(root,update){
 for(const item of root.querySelectorAll('input,select')){
 if(initial.has(item.id)){
 item.value=initial.get(item.id)
 if(!item.value)item.value=item.defaultValue||item.querySelector('option')?.value||''
 }
 item.oninput=()=>{update(item);save()}
 }
 update()
}
const months='January February March April May June July August September October November December'.split(' ')
function query(i){
 if(i===7)return group(scope.filter(x=>x.beds===+val('exact')),'city',a=>median(a),cities)
 if(i===8)return group(scope.filter(x=>x.days!==null&&x.price>=+val('from')&&x.price<=+val('to')),'city',a=>median(a,'days'),cities)
 if(i===9)return group(all.filter(x=>x.city===val('town')&&x.year===val('period')),'month',a=>a.length,months.map((_,i)=>i+1)).map((x,i)=>({...x,name:months[i]}))
 const rows=scope.filter(x=>x.campus===val('campus')&&x.price<=+val('budget')&&x.beds>=+val('minimum'))
 const bins=Array(Math.floor(Math.max(...scope.map(x=>x.miles)))+1).fill(0)
 for(const x of rows)bins[Math.floor(x.miles)]++
 return {v:median(rows,'miles'),n:rows.length,bins}
}
const empty='No matching sales. Try widening the range or changing the selection.'
function scenario(i){
 if([...el('q'+i).querySelectorAll('input')].some(x=>!x.value||!x.validity.valid)||i===8&&+val('from')>+val('to'))return answer('Enter valid amounts with the lower limit first.','')
 const a=query(i)
 if(i===10){
 if(!a.n)return answer(empty,'')
 const max=Math.max(...a.bins)
 return answer(`${num(a.n)} qualifying sales near ${val('campus')} have a median distance of ${+a.v.toFixed(2)} miles.`,`<figure><figcaption>Sales by distance · One-mile intervals from campus</figcaption><div class="hist">${a.bins.map((n,j)=>`<div><span>${n}</span><i style="height:${125*n/max}px"></i>${j}</div>`).join('')}<em style="left:${100*a.v/a.bins.length}%"></em></div>Interval start (miles) · Vertical line marks the median</figure>`)
 }
 if(i===9){
 const peak=Math.max(...a.map(x=>x.v))
 return answer(peak?`${val('town')} in ${val('period')} — ${winners(a,peak)} recorded the most sales (${peak}).`:empty,chart(a,'Monthly sales · January to December',num,x=>peak&&x.v===peak))
 }
 const sorted=a.sort((x,y)=>(x.v??Infinity)-(y.v??Infinity))
 const format=i===7?money:duration
 return answer(sorted[0].n?`${i===7?'Lowest median price':'Shortest median time on market'} — ${extremes(sorted,format)}.`:empty,chart(sorted,i===7?'City median price (USD) · Sales':'City median days on market · Sales',format,x=>x.n&&x.v===sorted[0].v,x=>' · '+num(x.n)+' sales',i===7?'bar':'dot'))
}
function scenarios(){
 el('interactive').innerHTML='<small>Q7 – Q10 / Independent controls</small><h2>Try a scenario</h2>Each selection changes only its own question.'+[
 ['Which city is least expensive for this bedroom count?',select('exact','Exact bedrooms',bedrooms,3)],
 ['Which city goes under contract fastest in this price range?',field('from','Minimum ($)',200000)+field('to','Maximum ($)',400000)],
 ['Which month had the most sales?',select('town','City',cities,'Champaign, IL')+select('period','Sale year',years,'2025')],
 ['How close to campus can you live within budget?',select('campus','Campus area',campuses,campuses.find(x=>x.includes('Illinois')))+field('budget','Maximum ($)',400000)+field('minimum','Minimum bedrooms',3,'step="1"')]
 ].map(([title,controls],j)=>panel(j+7,title,'','<div class="controls">'+controls+'</div>')).join('')
 for(let i=7;i<=10;i++)bind(el('q'+i),()=>{el('result'+i).innerHTML=scenario(i)})
}
start()
