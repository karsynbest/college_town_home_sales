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
 results=fixed(all);showFixed()
 el('status').hidden=true
 }catch(e){console.error(e);el('status').textContent='Unable to load sales. Please refresh to try again.'}
}
start()
