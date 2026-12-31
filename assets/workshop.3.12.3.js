/* Stability & Security: fail closed on malformed backup data before state is replaced. */
const TLStability=(()=>{
 const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const finite=v=>typeof v==='number'&&Number.isFinite(v);
 const id=v=>(typeof v==='string'||Number.isSafeInteger(v))&&/^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/.test(String(v))&&!['constructor','prototype','__proto__'].includes(String(v));
 const recordArray=v=>Array.isArray(v)&&v.every(obj);
 const dataImage=v=>typeof v==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
 function link(v){if(typeof v!=='string')return '';try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}}
 function fail(label){throw Error('Nieprawidłowa kopia: '+label+'. Dane nie zostały zastąpione.')}
 function inspectTree(root){
  let count=0;const todo=[[root,0]];
  while(todo.length){const [v,depth]=todo.pop();if(++count>300000||depth>50)fail('zbyt złożona struktura');
   if(typeof v==='number'&&!Number.isFinite(v))fail('niepoprawna liczba');
   if(v&&typeof v==='object'){for(const k of Object.keys(v)){
    if(['__proto__','prototype','constructor'].includes(k))fail('niedozwolony klucz');
    todo.push([v[k],depth+1]);
   }}
  }
 }
 function validateBackup(input,catalog=[]){
  if(!obj(input)||input.format!=='tech-lab-v2'||!obj(input.state))fail('format pliku');
  inspectTree(input.state);
  const s=JSON.parse(JSON.stringify(input.state));
  const map=(v,k,required=false)=>{if((v===undefined&&!required)||obj(v))return;fail(k)};
  const array=(v,k,required=false)=>{if((v===undefined&&!required)||recordArray(v))return;fail(k)};
  for(const key of ['edits','deleted','done','photos'])map(s[key],key,true);
  array(s.added,'added',true);map(s.received,'received');map(s.shippingCosts,'shippingCosts');map(s.priority,'priority');map(s.priorityQty,'priorityQty');map(s.purchaseParts,'purchaseParts');
  for(const [k,v] of Object.entries(s.priorityQty||{}))if(!id(k)||!Number.isSafeInteger(v)||v<1||v>100000)fail('priorityQty');
  for(const [k,v] of Object.entries(s.purchaseParts||{})){if(!id(k)||!Array.isArray(v)||!v.length||v.some(x=>!obj(x)||!Number.isSafeInteger(x.packs)||x.packs<1||x.packs>100000||!finite(x.price)||x.price<0||!finite(x.net)||x.net<0||typeof x.received!=='boolean'||typeof x.date!=='string'||!Number.isFinite(Date.parse(x.date)))||v.reduce((n,x)=>n+x.packs,0)>100000)fail('purchaseParts');}
   for(const [k,v] of Object.entries(s.priority||{}))if(!id(k)||typeof v!=='boolean')fail('priority');
  for(const key of ['done','deleted','received'])for(const [k,v] of Object.entries(s[key]||{}))if(!id(k)||typeof v!=='boolean')fail(key);
  for(const [k,v] of Object.entries(s.photos))if(!id(k)||!dataImage(v))fail('zdjęcie produktu');
  for(const [k,v] of Object.entries(s.shippingCosts||{}))if(!finite(v)||v<0)fail('koszt dostawy');
  const used=new Set(catalog.map(p=>String(p.id)));
  function product(p,key,added){
   if(!obj(p)||!id(key)||typeof p.name!=='string'||!p.name.trim()||typeof p.shop!=='string'||typeof p.cat!=='string'||!finite(p.price)||p.price<0||!finite(p.total)||p.total<0||!Number.isSafeInteger(p.qty)||p.qty<1)fail('produkt '+key);
   if(p.id!==undefined&&(!id(p.id)||String(p.id)!==String(key)))fail('identyfikator produktu');
   if(added){if(used.has(String(key)))fail('powielony identyfikator produktu');used.add(String(key))}
   else delete p.id; // An edit may never replace the catalog identity.
   if(p.pack!==undefined&&(!Array.isArray(p.pack)||!Number.isSafeInteger(p.pack[0])||p.pack[0]<1||typeof p.pack[1]!=='string'))fail('opakowanie produktu');
   if(p.required!==undefined&&(!Number.isSafeInteger(p.required)||p.required<1))fail('ilość wymagana');
   for(const k of ['url','fallback','alternative','accessory'])if(p[k]!==undefined)p[k]=link(p[k]);
   p.search='https://www.google.com/search?tbm=isch&q='+encodeURIComponent(p.name);
   if(p.img!==undefined&&p.img!==''&&!dataImage(p.img)&&!link(p.img))fail('adres ilustracji produktu');
   if(p.img!==undefined&&p.img!==''&&!dataImage(p.img))p.img=link(p.img);
   if(!['v9','Dodatkowa','3D'].includes(p.list))p.list='v9';
  }
  for(const p of s.added)product(p,p.id,true);
  for(const [k,p] of Object.entries(s.edits))product(p,k,false);
  map(s.lab,'lab');
  const l=s.lab||{};
  for(const k of ['progress','quizzes','quizDrafts','mentor','toolkitNotes','networkLab','records','stock'])map(l[k],'lab.'+k);
  for(const k of ['progress','quizzes','quizDrafts','mentor'])for(const [lesson,r] of Object.entries(l[k]||{})){
   if(!/^\d+\.\d+$/.test(lesson)||!obj(r))fail('lekcja '+k);
   if((k==='quizzes'||k==='quizDrafts')&&(!Array.isArray(r.answers)||!r.answers.every(Number.isSafeInteger)))fail('odpowiedzi quizu');
  }
  array(l.sessions,'sesje');for(const r of l.sessions||[]){
   if(typeof r.topic!=='string'||typeof r.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.date))fail('sesja nauki');
   if(r.source==='timer'?(!Number.isSafeInteger(r.ms)||r.ms<0):(!finite(r.minutes)||r.minutes<=0))fail('czas nauki');
  }
  for(const [k,rows] of Object.entries(l.records||{})){
   array(rows,'rejestr '+k,true);
   const seen=new Set();for(const r of rows){if(r.id!==undefined){if(!id(r.id)||seen.has(String(r.id)))fail('identyfikator rejestru '+k);seen.add(String(r.id))}
    if(k==='knowledge'&&r.attachment!==undefined&&!TLKnowledgePDF.valid(r.attachment))fail('załącznik PDF');
    if(k==='projects'&&(typeof r.title!=='string'||!id(r.id)||r.steps!==undefined&&!recordArray(r.steps)))fail('projekt');
   }
  }
  if(l.stock){const t=l.stock;
   for(const k of ['receipts','manual','bom','meta'])map(t[k],'magazyn '+k,true);
   array(t.moves,'ruchy magazynowe',true);
   for(const k of ['purchaseHistory','kits','splits','pzDocuments'])map(t[k],'magazyn '+k);
   for(const [k,d] of Object.entries(t.pzDocuments||{})){
    if(!id(k)||!obj(d)||d.id!==k||typeof d.shop!=='string'||!d.shop.trim()||typeof d.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||!finite(d.shipping)||d.shipping<0||!finite(d.voucher)||d.voucher<0||!recordArray(d.lines)||!d.lines.length||d.lines.some(x=>!id(x.productId)||typeof x.name!=='string'||typeof x.key!=='string'||typeof x.unit!=='string'||!Number.isSafeInteger(x.packs)||x.packs<1||!Number.isSafeInteger(x.size)||x.size<1||!finite(x.price)||x.price<0||!finite(x.net)||x.net<0))fail('dokument PZ');
   }
   for(const k of ['receipts','manual','meta','purchaseHistory','kits','splits'])for(const row of Object.values(t[k]||{}))if(!obj(row))fail('pozycja magazynu '+k);
   for(const bom of Object.values(t.bom))if(!obj(bom)||Object.values(bom).some(r=>!obj(r)||!finite(r.qty)||r.qty<=0))fail('lista materiałowa');
   for(const r of [...Object.values(t.receipts),...Object.values(t.manual),...t.moves])if(!finite(r.qty)||r.qty<=0||typeof r.key!=='string'||(r.cost!==undefined&&(!finite(r.cost)||r.cost<0)))fail('ilość lub koszt magazynowy');
  }
  if(l.networkLab){array(l.networkLab.devices,'urządzenia sieciowe');array(l.networkLab.ports,'porty sieciowe')}
  array(l.printRuns,'wydruki');
  if(l.catalogProjectIds!==undefined&&(!Array.isArray(l.catalogProjectIds)||!l.catalogProjectIds.every(id)))fail('identyfikatory projektów');
  if(l.profileAvatar!==undefined&&l.profileAvatar!==''&&!dataImage(l.profileAvatar))fail('zdjęcie profilu');
  return s;
 }
 function defaultValue(el){return el.tagName==='SELECT'?[...el.options].find(x=>x.defaultSelected)?.value??el.options[0]?.value??'':el.defaultValue}
 function fieldDirty(el){return !!el.name&&(el.type==='checkbox'||el.type==='radio'?el.checked!==el.defaultChecked:el.value!==defaultValue(el))}
 function reportDirty(form){return !!form&&[...form.elements].some(fieldDirty)}
 function commitReportDefaults(form){if(!form)return;for(const el of form.elements){if(!el.name)continue;if(el.tagName==='SELECT'){const value=el.value;for(const option of el.options)option.defaultSelected=option.value===value;el.value=value}else if(el.type==='checkbox'||el.type==='radio')el.defaultChecked=el.checked;else el.defaultValue=el.value}}
 return {validateBackup,fieldDirty,reportDirty,commitReportDefaults};
})();
/* Priority is a view of canonical main-list IDs. No duplicate product or purchase state. */
const TLPriority=(()=>{
 const defaults=['74','76','custom-techlab-20261220-17','79','52','36','38','23','45','51','30'];
 const rank=new Map(defaults.map((id,i)=>[id,i]));
 const selected=(d,flags)=>d.list==='v9'&&(Object.hasOwn(flags||{},String(d.id))?flags[String(d.id)]===true:rank.has(String(d.id)));
 const matches=(d,list,flags)=>list==='all'||(list==='priority'?selected(d,flags):d.list===list);
 const order=(a,b)=>(rank.get(String(a.id))??defaults.length)-(rank.get(String(b.id))??defaults.length);
 function quantity(required,max,locked){
  if(locked||!Number.isSafeInteger(required)||required<1||required>Math.min(100000,max))throw Error('Podaj liczbę całkowitą od 1 do '+Math.min(100000,max)+' dla niekupionego produktu.');
  return required;
 }
 function view(d,p,overrides){
  const n=overrides?.[d.id];
  if(!Number.isSafeInteger(n)||n<1||n>=p.need)return d;
  const required=Math.min(n,p.need),qty=Math.ceil(required/p.size);
  return {...d,required,qty,total:Math.round(d.price*qty*100)/100};
 }
 function counts(parts){return (parts||[]).reduce((a,b)=>({bought:a.bought+b.packs,received:a.received+(b.received?b.packs:0),spent:a.spent+b.packs*b.price}),{bought:0,received:0,spent:0})}
 function next(parts,action,target,price,net,date){
  const rows=(parts||[]).map(b=>({...b})),c=counts(rows);
  if(action==='buy'&&target>c.bought)rows.push({packs:target-c.bought,price,net,received:false,date});
  else if(action==='receive'&&target>c.received){
   let left=Math.min(target,c.bought)-c.received;
   for(let i=0;i<rows.length&&left>0;i++){const b=rows[i];if(b.received)continue;const n=Math.min(left,b.packs);if(n===b.packs)b.received=true;else{rows.splice(i,1,{...b,packs:n,received:true},{...b,packs:b.packs-n});i++}left-=n}
  }else if(action==='cancel')return rows.filter(b=>b.received);
  else if(action==='unreceive'){const last=rows.slice().reverse().find(b=>b.received);if(last)last.received=false;}
  return rows;
 }
 return {selected,matches,order,quantity,view,counts,next};
})();
function studyDuration(ms){
 const s=Math.floor(ms/1000),m=Math.floor(s/60)
 return m>=60?Math.floor(m/60)+' h '+m%60+' min':m?m+' min '+s%60+' s':s+' s'
}
function sessionMs(session){
 const ms=session.source==='timer'?Number(session.ms):Number(session.minutes)*60000
 return Number.isFinite(ms)&&ms>0?ms:0
}
function studyStats(l){
 const recorded=l.sessions.reduce((n,x)=>n+sessionMs(x),0)
 const estimates=[]
 // Historical intervals are display-only. Never infer study time from a long gap.
 for(const [id,p] of Object.entries(l.progress)){
   const begin=Date.parse(p.startedAt),end=Date.parse(p.finishedAt||p.quizCompletedAt)
   if(!(end>begin&&end-begin<=1800000&&end<Date.parse('2026-12-14T17:35:00Z')))continue
   const date=new Date(begin).toLocaleDateString('sv-SE',{timeZone:'Europe/Warsaw'})
   if(l.sessions.some(x=>x.source!=='timer'&&x.date===date))continue
   if(estimates.some(x=>x.begin<end&&x.end>begin))continue
   estimates.push({id,date,begin,end,ms:Math.round((end-begin)/1000)*1000})
 }
 const estimate=estimates.reduce((n,x)=>n+x.ms,0)
 return {recorded,estimates,estimate,total:recorded+estimate}
}
function studyClock(now,commit){
 let id='',last=0,activity=0,elapsed=0,paused=true
 function tick(){
   if(paused)return
   const t=now()
   elapsed+=Math.max(0,Math.min(t,activity+300000)-last)
   last=t
   if(t-activity>=300000)paused=true
   if(paused||elapsed>=30000)flush()
 }
 function flush(){
   if(elapsed>0&&commit(id,elapsed))elapsed=0
 }
 function pause(){tick();paused=true;flush()}
 function reset(){id='';elapsed=0;paused=true}
 function start(next){
   if(next!==id){pause();reset();id=next}
   tick()
   last=activity=now()
   paused=false
 }
 return {tick,start,pause,reset,get active(){return !paused},get id(){return id},get pending(){return elapsed}}
}

function startTechLab(initialState, onSave, catalog, initialProjects, quizSync){
const stockUnits={5:[2,'g'],6:[80,'szt.'],7:[21,'g'],12:[50,'szt.'],13:[1000,'g'],14:[4000,'g'],28:[1000,'ml'],34:[100,'szt.'],42:[48,'m'],55:[200,'el.']};
let data=catalog.slice();const $=id=>document.getElementById(id);const money=n=>new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'}).format(n);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let state=initialState||{};state.done=state.done||{};migrateReceiving();state.photos=state.photos||{};state.edits=state.edits||{};state.added=state.added||[];state.deleted=state.deleted||{};const originalData=data.slice();function safeLink(s){try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)?u.href:''}catch(e){return ''}}function applyEdits(){data=originalData.concat(state.added).filter(d=>!state.deleted[d.id]).map(d=>({...d,...(state.edits[d.id]||{})}));}applyEdits();let list='all';let lastSaveDurable=true;function save(timerOnly=false){try{const result=onSave(JSON.stringify(state),timerOnly);lastSaveDurable=result?.durable!==false;$('storageWarning').textContent=lastSaveDurable?'':'Zapis tylko w pamięci. Pobierz kopię i nie zamykaj aplikacji do potwierdzenia synchronizacji.';return true}catch(e){lastSaveDurable=false;$('storageWarning').textContent='Uwaga: nie udało się przygotować zapisu.';return false}}const sum=a=>a.reduce((s,d)=>s+d.total,0);function shipping(){
 const shops=[...new Set(data.filter(d=>!state.done[d.id]).map(d=>d.shop))]
 const costs=state.shippingCosts||{}
 let amount=0,unknown=0
 for(const name of shops){
  if(Object.hasOwn(costs,name)&&Number.isFinite(costs[name]))amount+=costs[name]
  else unknown++
 }
 return {amount,unknown,shops,costs}
}
function showDelivery(){
 const {amount,unknown,shops,costs}=shipping()
 $('deliveryValue').textContent=money(amount)+(unknown?' + do ustalenia ('+unknown+')':'')
 $('deliveryFields').innerHTML=shops.map((name,i)=>'<label>'+esc(name)+'<input type="number" step="0.01" min="0" max="9999" placeholder="do ustalenia" data-delivery="'+i+'" value="'+(Number.isFinite(costs[name])?costs[name]:'')+'"></label>').join('')
}
$('deliveryFields').onchange=e=>{
 const input=e.target,name=shipping().shops[Number(input.dataset.delivery)]
 if(!name||!input.checkValidity())return
 const values={...state.shippingCosts}
 if(input.value==='')delete values[name]
 else Object.defineProperty(values,name,{value:Number(input.value),enumerable:true,configurable:true})
 state.shippingCosts=values
 save();totals()
}
function giftValue(n){return Math.max(0,Number.isFinite(Number(n))?Number(n):0)}function syncGifts(){ $('giftBotland').value=giftValue(state.giftBotland);$('giftAmazon').value=giftValue(state.giftAmazon);$('legacyGift').hidden=!(giftValue(state.gift)>0&&state.giftBotland===undefined&&state.giftAmazon===undefined);$('legacyAmount').textContent=money(giftValue(state.gift));}function giftMath(due,balance){const used=Math.min(due,balance);return {used,cash:due-used,left:balance-used}}function giftTotals(){let open=data.filter(d=>!state.done[d.id]);const due=s=>open.filter(d=>String(d.shop).trim().toLowerCase()===s).reduce((n,d)=>n+openCost(d),0);let b=due('botland'),a=due('amazon'),other=Math.max(0,open.reduce((n,d)=>n+openCost(d),0)-b-a)+shipping().amount;let x=giftMath(b,giftValue(state.giftBotland)),y=giftMath(a,giftValue(state.giftAmazon));for(const [id,n] of Object.entries({botlandDue:b,botlandCash:x.cash,botlandLeft:x.left,amazonDue:a,amazonCash:y.cash,amazonLeft:y.left,otherDue:other,giftUsed:x.used+y.used,afterGift:x.cash+y.cash+other}))$(id).textContent=money(n);}syncGifts();for(const k of ['cat','shop'])for(const x of [...new Set(data.map(d=>d[k]))].sort((a,b)=>a.localeCompare(b,'pl'))){let o=document.createElement('option');o.value=x;o.textContent=x;$(k).append(o)}function totals(){showDelivery();const all=sum(data);let done=data.filter(d=>state.done[d.id]),spent=data.reduce((n,d)=>n+purchaseCounts(d).spent,0),remaining=data.reduce((n,d)=>n+openCost(d),0)+shipping().amount;$('total').textContent=money(all+shipping().amount);$('spent').textContent=money(spent);$('remaining').textContent=money(remaining);giftTotals();for(const [id,key] of [['budgetMain','v9'],['budgetAdditional','Dodatkowa'],['budget3D','3D']])$(id).textContent=money(sum(data.filter(d=>d.list===key)));const pr=data.filter(d=>TLPriority.selected(d,state.priority)).map(priorityView);$('budgetPriority').textContent=money(sum(pr));$('priorityRemaining').textContent=money(pr.reduce((n,d)=>n+Math.max(0,d.qty-purchaseCounts(d).bought)*d.price,0));$('progress').style.width=((data.length?done.length/data.length*100:0))+'%';$('progressText').textContent=`${done.length} z ${data.length} pozycji kupionych · ${data.filter(d=>state.received[d.id]).length} odebranych`;$('stores').innerHTML=[...new Set(data.map(d=>d.shop))].map(s=>`<div><span>${esc(s)}</span><b>${money(sum(data.filter(d=>d.shop===s)))}</b>${list==='priority'?'<small>Priority: '+money(sum(pr.filter(d=>d.shop===s)))+' · pozostało '+money(pr.filter(d=>d.shop===s).reduce((n,d)=>n+Math.max(0,d.qty-purchaseCounts(d).bought)*d.price,0))+'</small>':''}</div>`).join('')}
const smLabels={in:'🟢 Dostępny',low:'🟡 Mała ilość',soon:'🟠 W dostawie',out:'🔴 Niedostępny',dead:'🔴 Nieaktywny link',fix:'🔵 Wymaga poprawienia linku',unknown:'⚪ Niezweryfikowany',error:'⚪ Błąd weryfikacji',off:'⚪ Monitoring wyłączony'}
const smFilters={'':'Wszystkie',in:'Dostępne',out:'Niedostępne',soon:'W dostawie',fix:'Do poprawy',unknown:'Niezweryfikowane',up:'Cena wzrosła',down:'Cena spadła',off:'Monitoring wyłączony'}
const smSearch={Botland:'https://botland.com.pl/szukaj?controller=search&s=',AVT:'https://sklep.avt.pl/search.php?text=',Mikrobot:'https://mikrobot.pl/pl/searchquery/',Amazon:'https://www.amazon.pl/s?k=',Allegro:'https://allegro.pl/listing?string='}
const smBoard='https://botland.com.pl/plytki-stykowe/19943-plytka-stykowa-justpi-830-otworow-5904422328610.html'
const smSuggest={23:'https://botland.com.pl/akcesoria-do-plytek-stykowych/12111-zestaw-elementow-elektronicznych-plytka-stykowa-400-e24-235-elementow-5904422318642.html',45:smBoard,56:smBoard,82:'https://mikrobot.pl/pl/p/Ladowarka-Li-Ion-Li-Pol-TP4056-1A-zlacze-USB-C-ogniwa-18650-zabezpieczenie/64',83:'https://mikrobot.pl/mt3608-przetwornica-modul-2a-step-up-4-28v-arduino'}
let smMap=new Map(),smRequestBusy=false,smBusy=false,smLast='',smUntil=0,smWatch=null
const smDate=t=>t?new Date(t).toLocaleString('pl-PL',{timeZone:'Europe/Warsaw',dateStyle:'short',timeStyle:'short'}):'—'
function sm(d){
 const r=smMap.get(String(d.id)), x=r&&r.url===(d.url||'')&&r.shop===d.shop?r:{}
 const closed=state.done[d.id]||state.received[d.id], stale=x.success&&Date.now()-Date.parse(x.success)>36*3600000
 const status=closed?'off':stale&&x.status===x.confirmed?'unknown':x.status||'unknown'
 const fresh=!closed&&!!x.success&&status===x.confirmed&&x.gross!=null
 return {...x,status,fresh,diff:fresh?Math.round((x.gross-d.price)*100)/100:0}
}
function smMatch(d,f){
 if(!f)return true
 if(state.done[d.id]||state.received[d.id])return false
 const x=sm(d)
 return f==='up'?x.diff>0:f==='down'?x.diff<0:f==='in'?['in','low'].includes(x.status):f==='out'?['out','dead'].includes(x.status):f==='unknown'?['unknown','error'].includes(x.status):x.status===f
}
function smHome(){
 const open=data.filter(d=>!state.done[d.id]&&!state.received[d.id])
 const value=open.reduce((v,d)=>v+(sm(d).fresh?sm(d).gross*packPlan(d).count:d.total),0)
 const base=open.reduce((v,d)=>v+(d.originalBudget??originalData.find(o=>o.id===d.id)?.total??d.total),0)
 const ship=shipping()
 const last=[...smMap.values()].map(x=>x.attempted).sort().pop()
 return '<section id="smHome" class="pane sm"><h2>Smart Shopping</h2><small>Ostatnia próba · '+smDate(last)+'</small><div class="smChips">'+Object.entries(smFilters).slice(1).map(([k,v])=>'<button data-smgo="'+k+'">'+v+' · '+open.filter(d=>smMatch(d,k)).length+'</button>').join('')+'</div><strong>Koszyk ≈ '+money(value)+' · '+(value>base?'+':'')+money(value-base)+' względem planu</strong><small>Z wpisanymi dostawami '+money(value+ship.amount)+(ship.unknown?' · nieustalone koszty dla '+ship.unknown+' sklepów':'')+'</small><small>Bez bonów · ceny potwierdzone dla '+open.filter(d=>sm(d).fresh).length+' z '+open.length+' pozycji, pozostałe wg listy.</small></section>'
}
function smCard(d){
 const x=sm(d),id=esc(d.id),suggest=x.status==='fix'&&!state.edits[d.id]&&smSuggest[d.id]
 return '<div class="sm">'+(d.offerLabel?'<strong>Oferta · '+esc(d.offerLabel)+'</strong>':'')+(d.offerNote?'<small>'+esc(d.offerNote)+'</small>':'')+
 (safeLink(d.alternative)?'<a target="_blank" rel="noopener" href="'+esc(safeLink(d.alternative))+'">Porównaj drugą ofertę ↗</a><br>':'')+
 (safeLink(d.accessory)?'<a target="_blank" rel="noopener" href="'+esc(safeLink(d.accessory))+'">Do kompletu · dodaj 2 × 5 grotów ↗</a><br>':'')+'<strong>'+smLabels[x.status]+'</strong>'+ (x.reason?'<small>'+esc(x.reason)+'</small>':'')+
 (x.success?'<small>'+(x.fresh?'Oferta': 'Ostatnio · może być nieaktualne · '+smLabels[x.confirmed])+' '+(x.gross!=null?money(x.gross)+' brutto / opak. '+(x.net!=null?'· '+money(x.net)+' netto':''):'')+(x.eta?' · dostawa '+esc(x.eta):'')+'</small>':'')+
 (x.fresh?'<b>'+(x.diff>0?'+':'')+money(x.diff)+(d.price?' ('+(100*x.diff/d.price).toFixed(1)+'%)':'')+' względem listy</b>':'')+
 '<small>Potwierdzono '+smDate(x.success)+' · próba '+smDate(x.attempted)+'</small><div class="smChips">'+
 (x.status!=='off'&&quizSync?.canMentor?.()?'<button data-smrun="'+id+'">Sprawdź</button>':'')+
 (x.fresh&&x.diff?'<button data-smprice="'+id+'">Wstaw cenę do edytora</button>':'')+
 '<button data-smhist="'+id+'">Historia cen</button><button data-edit="'+id+'">Popraw link</button></div>'+
 (suggest?'<a target="_blank" rel="noopener" href="'+suggest+'">Porównaj propozycję ↗</a> <button data-smuse="'+id+'">Wstaw do edytora</button>':'')+
 '<details><summary>Szukaj zamiennika</summary><small>Porównaj model, cenę z dostawą, napięcie, prąd, złącza, wymiary, protokół i zgodność z ESP32.</small><div class="smChips">'+Object.entries(smSearch).sort(([a],[b])=>Number(b===d.shop)-Number(a===d.shop)).map(([k,u])=>'<a target="_blank" rel="noopener" href="'+esc(u+encodeURIComponent(d.name))+'">'+k+' ↗</a>').join('')+'</div></details></div>'
}
function smPart(key){
 return data.filter(d=>stockKey(d)===key).map(d=>'<small>'+esc(d.shop)+' · '+(state.received[d.id]?'Odebrane':state.done[d.id]?'Zamówione':smLabels[sm(d).status])+'</small>').join('')
}
async function smHistory(d){
 const dialog=$('smDialog'),box=$('smContent')
 dialog.showModal();box.textContent='Pobieranie…'
 try{
 const rows=await quizSync.shopping('history',String(d.id))
 const h=rows.filter(x=>x.gross!=null&&x.status===x.confirmed&&x.url===(d.url||'')).reverse()
 const prices=h.map(x=>+x.gross),lo=Math.min(...prices),hi=Math.max(...prices),a=prices[0],z=prices.at(-1)
 const points=h.map((x,i)=>[5+290*(Date.parse(x.attempted)-Date.parse(h[0].attempted))/(Date.parse(h.at(-1).attempted)-Date.parse(h[0].attempted)||1),75-68*(prices[i]-lo)/(hi-lo||1)])
 box.innerHTML='<h3>'+esc(d.name)+'</h3>'+stockPriceHistory(stockKey(d))+(h.length?'<p>Pierwsza '+money(a)+' · ostatnia '+money(z)+' · '+((z/a-1)*100).toFixed(1)+'%<br>Min '+money(lo)+' · max '+money(hi)+'</p><svg viewBox="0 0 300 82" width="100%" aria-label="Cena w czasie"><polyline fill="none" stroke="#52dbbe" stroke-width="2" points="'+points.join(' ')+'"/>'+points.map(([x,y])=>'<circle fill="#52dbbe" cx="'+x+'" cy="'+y+'" r="3"/>').join('')+'</svg>':'<p>Brak potwierdzonych cen tej oferty.</p>')+rows.map(x=>'<small>'+smDate(x.attempted)+' · '+esc(x.shop)+' · '+smLabels[x.status]+(x.status===x.confirmed&&x.gross!=null?' · '+money(x.gross):'')+'</small>').join('')
 }catch{box.textContent='Nie udało się odczytać historii.'}
}
async function smRead(){
 if(smBusy||document.hidden||!quizSync?.shopping)return
 smBusy=true
 try{
 const rows=await quizSync.shopping('prices'), stamp=JSON.stringify(rows)
 if(smWatch&&Date.now()>smUntil){smWatch=null;$('smMsg').textContent='Część odpowiedzi jest opóźniona. Sprawdź daty przy ofertach.'}
 if(smWatch){
  const done=rows.filter(x=>smWatch.has(x.product)&&x.attempted!==smWatch.get(x.product))
  const good=done.filter(x=>x.confirmed===x.status&&x.success).length
  $('smMsg').textContent='Sprawdzono '+done.length+' z '+smWatch.size+' · potwierdzone '+good+' · błędy '+done.filter(x=>x.status==='error').length+' · ręcznie '+done.filter(x=>x.status==='off').length
  if(done.length===smWatch.size){smWatch=null;smUntil=0}
 }
 if(!Array.isArray(rows))throw Error('Nieprawidłowa odpowiedź monitoringu');
 if(stamp!==smLast&&!document.activeElement?.matches('[data-priority-qty]')){
 smMap=new Map(rows.map(x=>[String(x.product),x]));smLast=stamp
 const expanded=[...document.querySelectorAll('#items details[open]')].map(e=>[e.closest('article').querySelector('[data-id]').dataset.id,[...e.closest('article').querySelectorAll('details')].indexOf(e)])
 render()
 for(const el of document.querySelectorAll('#items article'))for(const [id,i] of expanded)if(el.querySelector('[data-id]').dataset.id===id&&el.querySelectorAll('details')[i])el.querySelectorAll('details')[i].open=true
 if($('smHome'))$('smHome').outerHTML=smHome()
 if(labPage==='diagnostics')drawDiagnostics()
 if(labPage==='projects'&&document.querySelector('[data-bomback]')&&!$('labOther').contains(document.activeElement))drawBom()
 }
 }catch{$('smMsg').textContent='Brak połączenia z monitoringiem. Dane mogą być nieaktualne.'}finally{smBusy=false}
}
function smInit(){
 $('smFilter').innerHTML=Object.entries(smFilters).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')
 $('smFilter').onchange=render
 $('smFull').hidden=!quizSync?.canMentor?.()
 document.addEventListener('click',async e=>{
 const b=e.target.closest('button')?.dataset
 if(!b)return
 if(b.smgo!==undefined){
 for(const k of ['search','shop','cat','status'])$(k).value=''
 $('smFilter').value=b.smgo
 $('tabs').querySelector('[data-list="all"]').click()
 navigateLab('shopping');$('smBar').scrollIntoView();return
 }
 const d=data.find(x=>String(x.id)===(b.smhist??b.smuse))
 if(d&&b.smhist!==undefined)return smHistory(d)
 if(d&&b.smuse!==undefined){openEditor(d.id);form.elements.url.value=smSuggest[d.id];return}
 if(b.smprice!==undefined){
  const item=data.find(row=>String(row.id)===b.smprice)
  if(item&&sm(item).fresh){openEditor(item.id);form.elements.price.value=sm(item).gross}
  return
 }
 if(b.smrun===undefined)return
 const msg=$('smMsg'), button=e.target.closest('button')
 if(smRequestBusy)return
 smRequestBusy=true
 button.disabled=true
 const label=button.textContent
 button.textContent='Sprawdzanie…'
 msg.textContent='Sprawdzanie: zapis zmian i wysłanie zlecenia…'
 if(b.smrun)msg.scrollIntoView({block:'center'})
 try{
 const ok=await quizSync.shopping('check',b.smrun||null)
 msg.textContent=ok?'Zlecono sprawdzenie. Wyniki pojawią się automatycznie po odpowiedzi sklepów.':'Monitoring już trwa lub obowiązuje limit: produkt 1 min / cała lista 30 min.'
 if(ok){
  smWatch=new Map(data.filter(d=>!state.done[d.id]&&!state.received[d.id]&&(!b.smrun||String(d.id)===b.smrun)).map(d=>[String(d.id),smMap.get(String(d.id))?.attempted]))
  smUntil=Date.now()+360000
 }else smWatch=null
 await smRead()
 }catch(err){msg.textContent='Nie uruchomiono: '+(err?.message||'Nieznany błąd') }
 finally{smRequestBusy=false;button.disabled=false;button.textContent=label}
 })
 smRead();document.addEventListener('visibilitychange',smRead)
 setInterval(()=>{if(Date.now()<smUntil)smRead()},6000)
 setInterval(smRead,180000)
}

function priorityView(d){return state.priorityQty?.[d.id]===undefined?d:TLPriority.view(d,packPlan(d),state.priorityQty)}
function trackedPurchase(d){return !!state.purchaseParts?.[d.id]||(!state.done[d.id]&&!state.received[d.id]&&state.priorityQty?.[d.id]!==undefined&&priorityView(d).qty<d.qty)}
function purchaseCounts(d){return state.purchaseParts?.[d.id]?TLPriority.counts(state.purchaseParts[d.id]):{bought:state.done[d.id]?d.qty:0,received:state.received[d.id]?d.qty:0,spent:state.done[d.id]?d.total:0}}
function openCost(d){const c=purchaseCounts(d);return state.purchaseParts?.[d.id]?Math.max(0,d.qty-c.bought)*d.price:state.done[d.id]?0:d.total}
function scopedStatus(d){const c=purchaseCounts(d);return {done:c.bought>=d.qty,received:c.received>=d.qty,bought:c.bought,count:c.received}}
function partialControls(d){
 const canonical=data.find(x=>String(x.id)===String(d.id)),c=purchaseCounts(canonical),target=d.qty,id=esc(d.id);
 return '<small>Kupione: '+c.bought+' / '+canonical.qty+' opak. · odebrane: '+c.received+' / '+canonical.qty+'</small>'+
 (c.bought<target?'<button type="button" data-part-action="buy" data-part-id="'+id+'">Kupione: '+(target-c.bought)+' opak.</button>':'')+
 (c.received<Math.min(c.bought,target)?'<button type="button" data-part-action="receive" data-part-id="'+id+'">Przyjmij PZ: '+(Math.min(c.bought,target)-c.received)+' opak.</button>':'')+
 (c.bought>c.received?'<button type="button" data-part-action="cancel" data-part-id="'+id+'">Cofnij nieodebrane zakupy</button>':'')+
 (c.received>0&&!pzLinked(d.id)?'<button type="button" data-part-action="unreceive" data-part-id="'+id+'">Cofnij ostatni odbiór</button>':'');
}
function priorityControl(d){
 if(d.list!=='v9')return '';
 const canonical=data.find(x=>String(x.id)===String(d.id)),on=TLPriority.selected(d,state.priority),id=esc(d.id),p=packPlan(d),max=packPlan(canonical).need;
 return '<div class="priority-actions"><button type="button" data-priority="'+id+'" aria-pressed="'+on+'">'+(on?'★ Usuń z Priority':'☆ Dodaj do Priority')+'</button>'+
 (list==='priority'?'<label>Ilość Priority ('+esc(p.unit==='szt./zest.'?'szt.':p.unit)+')<input type="number" inputmode="numeric" min="1" max="'+Math.min(100000,max)+'" step="1" data-priority-qty="'+id+'" aria-label="Ilość: '+esc(d.name)+'" value="'+p.need+'" '+(state.done[d.id]||state.received[d.id]||state.purchaseParts?.[d.id]?'disabled':'')+'></label><small>Główna: '+max+' · Priority nie zmienia planu głównego.</small>':'')+'</div>';
}
function changePriorityQty(input){
 const id=input.dataset.priorityQty,d=data.find(x=>String(x.id)===id);
 if(!d||!TLPriority.selected(d,state.priority))return;
 const before=JSON.stringify(state);
 try{
  if(!input.checkValidity()||input.value==='')throw Error('Podaj liczbę całkowitą od 1 do 100000.');
  const p=packPlan(d),n=Number(input.value);
  if(n===packPlan(priorityView(d)).need)return;
  const value=TLPriority.quantity(n,p.need,state.done[id]||state.received[id]||!!state.purchaseParts?.[id]);
  state.priorityQty={...state.priorityQty,[id]:value};
  if(!save())throw Error('Nie udało się przygotować zapisu. Zmiana została cofnięta.');
 }catch(err){state=JSON.parse(before);applyEdits();alert(err.message);}
 render();
}
function render(){const q=$('search').value.toLocaleLowerCase('pl');let rows=data.filter(d=>smMatch(d,$('smFilter').value)&&TLPriority.matches(d,list,state.priority)&&(!$('cat').value||d.cat===$('cat').value)&&(!$('shop').value||d.shop===$('shop').value)&&matchesPurchaseStatus(d.id,$('status').value,list==='priority'?priorityView(d):d)&&[d.name,d.desc,d.cat,d.shop,d.note].join(' ').toLocaleLowerCase('pl').includes(q));if(list==='priority')rows=rows.map(priorityView);if(list==='priority'&&$('sort').value==='default')rows.sort(TLPriority.order);if($('sort').value==='high')rows.sort((a,b)=>b.total-a.total);if($('sort').value==='low')rows.sort((a,b)=>a.total-b.total);if($('sort').value==='name')rows.sort((a,b)=>a.name.localeCompare(b.name,'pl'));$('count').textContent=`${rows.length} pozycji · ${money(sum(rows))} brutto${list==='priority'?' · pozostało '+money(rows.reduce((n,d)=>n+Math.max(0,d.qty-purchaseCounts(d).bought)*d.price,0)):''}`; $('items').innerHTML=rows.map(d=>{let img=state.photos[d.id]||d.img,ps=scopedStatus(d),canonical=data.find(x=>String(x.id)===String(d.id));return `<article class="${ps.done?'done':''}" data-purchase-state="${ps.received?'received':ps.done?'waiting':'open'}"><div class="media"><div class="picture">${img?`<img loading="lazy" src="${esc(img)}" alt="${esc(d.name)}">`:'<div class="placeholder">⚙<small>Symbol produktu</small></div>'}</div><small>${state.photos[d.id]?'Zdjęcie własne':d.img?'Ilustracja poglądowa':'Zdjęcie do uzupełnienia'}</small><a target="_blank" rel="noopener" href="${esc(safeLink(d.search)||'https://www.google.com/search?tbm=isch&q='+encodeURIComponent(d.name))}">Szukaj zdjęcia</a> · <label class="upload">Dodaj<input type="file" accept="image/*" data-photo="${esc(d.id)}"></label></div><div><div class="meta"><span class="tag">${esc(d.shop)}</span><span>${esc(d.cat)} · ${esc(d.list)}</span></div><h2>${esc(d.name)}</h2><span class="udPurchaseStatus">${ps.received?'Odebrane':ps.count?'Częściowo odebrane':ps.done?'Kupione · do odbioru':ps.bought?'Częściowo kupione':'Do kupienia'}</span><div class="price">${money(d.total)}</div>${packLabel(d)}${priorityControl(d)}${smCard(d)}<div class="foot"><a target="_blank" rel="noopener" href="${esc(safeLink(d.url||d.fallback)||'https://www.google.com/search?q='+encodeURIComponent(d.name))}">${!d.url||/szukaj|\?s=|listing\?|\/1463-/.test(d.url)?'Szukaj w sklepie':'Przejdź do sklepu'} ↗</a>${trackedPurchase(canonical)?partialControls(d):`<label class="check"><input type="checkbox" data-id="${esc(d.id)}" ${ps.done?'checked':''}>Kupione</label>${ps.done&&!ps.received?'<button type="button" data-pz-product="'+esc(d.id)+'">Przyjmij PZ</button>':ps.received?'<small>✓ Odebrane</small>':''}`}</div>${kitButton(d)}<details class="productInfo"><summary>Opis i edycja</summary><p>${esc(d.desc||d.cat)}</p><div class="editor-actions"><button type="button" data-edit="${esc(d.id)}">✎ Edytuj</button>${list==='priority'?'':`<button type="button" class="danger" data-delete="${esc(d.id)}">Usuń</button>`}</div>${purchaseStockBadge(d)}<details><summary class="notice">Uwagi zakupowe</summary><small>${esc(d.note)} ${esc(d.status)}</small></details></details></div></article>`}).join('')||'<p>Brak produktów spełniających filtry.</p>';totals()}
$('tabs').addEventListener('click',e=>{if(!e.target.dataset.list)return;list=e.target.dataset.list;for(const b of $('tabs').children)b.classList.toggle('active',b===e.target);render()});for(const id of ['search','cat','shop','status','sort'])$(id).addEventListener('input',render);for(const id of ['giftBotland','giftAmazon'])$(id).addEventListener('input',()=>{state[id]=giftValue($(id).value);save();totals();});$('items').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-priority-qty]')){e.preventDefault();e.target.blur()}});
$('items').addEventListener('change',e=>{if(e.target.dataset.priorityQty!==undefined){changePriorityQty(e.target);return}if(e.target.dataset.received!==undefined){if(e.target.checked)openPz(e.target.dataset.received);else setReceived(e.target.dataset.received,false);render()}else if(e.target.dataset.id!==undefined){setPurchased(e.target.dataset.id,e.target.checked);render()}else if(e.target.dataset.photo!==undefined&&e.target.files[0]){let reader=new FileReader();reader.onload=()=>{let img=new Image();img.onload=()=>{let c=document.createElement('canvas'),s=Math.min(1,400/Math.max(img.width,img.height));c.width=img.width*s;c.height=img.height*s;c.getContext('2d').drawImage(img,0,0,c.width,c.height);const imgData=c.toDataURL('image/jpeg',.8);labWrite(()=>{state.photos[e.target.dataset.photo]=imgData;propagatePurchasePhoto(e.target.dataset.photo,imgData)});render()};img.src=reader.result};reader.readAsDataURL(e.target.files[0])}});render();

const form=$('productForm'), editor=$('productEditor');let editing=null;
function refreshChoices(){for(const k of ['cat','shop']){const el=$(k),prev=el.value;const vals=[...new Set(data.map(d=>d[k]))].sort((a,b)=>a.localeCompare(b,'pl'));el.replaceChildren(new Option(k==='cat'?'Wszystkie kategorie':'Wszystkie sklepy',''),...vals.map(v=>new Option(v,v)));el.value=vals.includes(prev)?prev:'';$(k+'Choices').replaceChildren(...vals.map(v=>new Option(v,v)));}}
function openEditor(id=null){editing=id;form.reset();$('editorError').textContent='';const d=data.find(x=>String(x.id)===String(id));if(d&&state.purchaseParts?.[d.id]){alert('Zakup częściowy: użyj przycisków zakupu i odbioru na liście. Edycja produktu jest zablokowana do zachowania historii.');return}$('editorTitle').textContent=d?'Edytuj produkt':'Nowy produkt';const pp=d?packPlan(d):{need:1,size:1};const fields={name:d?.name||'',desc:d?.desc||'',price:d?.price??0,qty:pp.need,packSize:pp.size,vat:d?.vat??23,list:d?.list||(['v9','Dodatkowa','3D'].includes(list)?list:'v9'),shop:d?.shop||$('shop').value||'',cat:d?.cat||$('cat').value||'',url:safeLink(d?.url)||'',note:d?.note||''};for(const [k,v] of Object.entries(fields))form.elements[k].value=v;form.elements.stockEligible.value=d&&!stockEligible(d)?'no':'yes';form.elements.done.checked=!!(d&&state.done[d.id]);form.elements.received.checked=!!(d&&state.received[d.id]);form.elements.received.disabled=true;editor.showModal();}
function photoData(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>{const img=new Image();img.onerror=reject;img.onload=()=>{const c=document.createElement('canvas'),s=Math.min(1,400/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s));c.getContext('2d').drawImage(img,0,0,c.width,c.height);resolve(c.toDataURL('image/jpeg',.8));};img.src=reader.result;};reader.readAsDataURL(file);});}
form.elements.done.addEventListener('change',()=>{if(!form.elements.done.checked)form.elements.received.checked=false});$('addProduct').onclick=()=>openEditor();$('cancelEditor').onclick=()=>editor.close();
form.addEventListener('submit',async e=>{e.preventDefault();const f=form.elements;const name=f.name.value.trim(),shop=f.shop.value.trim(),cat=f.cat.value.trim(),price=Number(f.price.value),required=Number(f.qty.value),size=Number(f.packSize.value),qty=Math.ceil(required/size),vat=Number(f.vat.value),url=safeLink(f.url.value);if(!name||!shop||!cat||(f.url.value&&!url)||!Number.isFinite(price)||price<0||!Number.isSafeInteger(size)||size<1||!Number.isSafeInteger(required)||required<1||!Number.isInteger(qty)||qty<1||!Number.isFinite(vat)||vat<0||vat>100){$('editorError').textContent='Sprawdź dane produktu i adres https:// lub http://.';return;}const before=JSON.stringify(state);const old=data.find(x=>String(x.id)===String(editing));const id=old?.id??('custom-'+crypto.randomUUID());try{const photo=f.photo.files[0]?await photoData(f.photo.files[0]):null;if(kitDef(id)&&(f.stockEligible.value!=='yes'||state.done[id]&&(qty!==old.qty||size!==packOf(old)[0]||price!==old.price)))throw Error('Zachowaj ilość i cenę kupionego zestawu oraz ewidencję magazynową.');const item={name,shop,cat,price,qty,required,pack:[size,old?packOf(old)[1]:'szt./zest.'],...(old&&old.url!==url?{offerNote:'',offerLabel:'',alternative:'',accessory:''}:{}),vat,stockEligible:f.stockEligible.value==='yes',net:old&&price===old.price&&vat===(old.vat??23)?old.net:Math.round(price/(1+vat/100)*100)/100,total:Math.round(price*qty*100)/100,list:f.list.value,desc:f.desc.value.trim(),url,note:f.note.value.trim(),search:'https://www.google.com/search?tbm=isch&q='+encodeURIComponent(name)};if(old){state.edits[id]={...state.edits[id],...item};}else{state.added.push({id,...item,img:'',status:''});}if(photo)state.photos[id]=photo;state.done[id]=f.done.checked;state.received[id]=f.done.checked&&f.received.checked;applyEdits();if(photo)propagatePurchasePhoto(id,photo);if(f.done.checked&&!purchaseHistory()[id]){capturePurchaseHistory();purchaseHistory()[id].purchaseDate=new Date().toISOString();}if(!syncReceipts()){throw Error('Nie można cofnąć zakupu: materiał jest wykorzystany lub zarezerwowany.')}if(!save())throw Error('Nie udało się zapisać. Zwolnij miejsce lub wybierz mniejsze zdjęcie.');applyEdits();refreshChoices();editor.close();render();if(!JSON.parse(before).received[id])offerSplit(id)}catch(err){state=JSON.parse(before);applyEdits();$('editorError').textContent=err.message||'Nie udało się odczytać zdjęcia.';}});
$('items').addEventListener('click',e=>{const b=e.target.closest('button[data-edit],button[data-delete],button[data-priority]');if(!b)return;if(b.dataset.priority!==undefined){const d=data.find(x=>String(x.id)===b.dataset.priority);if(!d||d.list!=='v9')return;const before=JSON.stringify(state);state.priority={...state.priority,[String(d.id)]:!TLPriority.selected(d,state.priority)};if(!save()){state=JSON.parse(before);alert('Nie udało się przygotować zapisu.');}render();return;}if(b.dataset.edit!==undefined){openEditor(b.dataset.edit);return;}const id=b.dataset.delete,d=data.find(x=>String(x.id)===id);if(!d)return;if(state.purchaseParts?.[id]){alert('Pozycja ma historię zakupów częściowych. Nie można jej usunąć.');return}if(state.received[id]){alert('Najpierw cofnij odbiór produktu. Jeżeli materiał został wykorzystany, zachowaj pozycję w historii zakupów.');return}if(!confirm('Usunąć produkt: '+d.name+'?'))return;const before=JSON.stringify(state);state.deleted[id]=true;if(!save()){state=JSON.parse(before);alert('Nie udało się zapisać zmian.');return;}applyEdits();refreshChoices();render();});
$('backupExport').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'tech-lab-v2',state},null,2)],{type:'application/json'}));a.download='TECH_LAB_kopia.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$('backupImport').onclick=()=>$('backupFile').click();
$('backupFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>20*1024*1024)throw Error('Kopia przekracza 20 MB. Nie wprowadzono zmian.');
  const next=TLStability.validateBackup(JSON.parse(await file.text()),originalData);
  if(!confirm('Import zastąpi CAŁE dane (zakupy, magazyn, projekty, lekcje, quizy i zdjęcia). Czy masz kopię obecnych danych i chcesz kontynuować?'))return;
  const before=state;let accepted=false;
  try{
   state=next;migrateReceiving();applyEdits();labState();
   if(!syncReceipts())throw Error('Kopia zawiera niespójny stan przyjęć i rezerwacji.');
   if(stockRows().some(r=>!Number.isFinite(r.available)||r.available< -0.000001))throw Error('Kopia zawiera nieprawidłowy stan magazynowy.');
   if(!save())throw Error('Nie udało się przygotować zapisu kopii.');
   accepted=true;refreshChoices();syncGifts();render();
   if(!lastSaveDurable)alert('Import jest tylko w pamięci. Nie zamykaj aplikacji, pobierz kopię i poczekaj na zapis w chmurze.');
  }catch(err){if(!accepted){state=before;applyEdits()}throw err}
 }catch(err){alert(err.message||'Nie udało się wczytać kopii.')}
};
refreshChoices();render();

const curriculum=[{"id":"01","name":"Elektrotechnika i pomiary","lessons":[{"id":"1.0","title":"Test wiedzy początkowej","desc":"Pytania pojedynczo, diagnoza dotychczasowej wiedzy, pomijanie opanowanych treści.","optional":false},{"id":"1.1","title":"Prąd, napięcie i rezystancja","desc":"Ładunek, przepływ elektronów i umowny kierunek prądu; różnica potencjałów, obwód zamknięty, jednostki.","optional":false},{"id":"1.2","title":"Prawo Ohma","desc":"U=IR, przekształcenia, obliczenia, wpływ obciążenia; weryfikacja obliczeń.","optional":false},{"id":"1.3","title":"Obsługa multimetru","desc":"Zakresy, gniazda, pomiar DC/AC, prądu DC, rezystancji, diod i ciągłości; nie mierz rezystancji pod napięciem ani nie podłączaj amperomierza równolegle. Ograniczenia Rebel RB-830BUZ.","optional":false},{"id":"1.4","title":"Zasilacz laboratoryjny","desc":"CV/CC, ograniczenie prądu, ustawianie napięcia i limitu przed podłączeniem, bezpieczne uruchamianie układu, Yitranic 305MS.","optional":false},{"id":"1.5","title":"Połączenia szeregowe i równoległe","desc":"Rezystancja zastępcza, rozkład napięć i prądów.","optional":false},{"id":"1.6","title":"Prawa Kirchhoffa","desc":"Prawo węzłowe i oczkowe; rozpływ prądu, bilans napięć.","optional":false},{"id":"1.7","title":"Moc i energia","desc":"P=UI, I²R, U²/R, Wh, energia i wydzielanie ciepła; dobór mocy rezystora.","optional":false},{"id":"1.8","title":"Przekroje przewodów i spadki napięcia","desc":"Rezystancja przewodu, długość, przekrój, linka/drut; masa, potencjał odniesienia, uziemienie ochronne a GND.","optional":false},{"id":"1.9","title":"Prąd stały i przemienny","desc":"DC/AC, przebiegi, częstotliwość, okres, podstawy RMS, ograniczenia miernika.","optional":false},{"id":"1.10","title":"Zwarcia, przeciążenia i diagnostyka","desc":"Bezpieczniki, ograniczanie prądu, bezpieczne badanie usterek z ograniczonym zasilaniem; diagnostyka przewodów i połączeń, pomiary krok po kroku.","optional":false},{"id":"1.11","title":"Przyrządy pomiarowe – rozszerzenie","desc":"Oscyloskop, generator sygnałowy i analizator logiczny: zasada działania, dobór zakresów, sond, masa sondy i interpretacja przebiegów. Najpierw symulacje; praktyka po zakupie/wypożyczeniu, powrót w sektorach 04 i 09.","optional":false}],"projects":"Proste obwody, dzielnik napięcia, pomiar prądu LED, test przewodu XLR (odłączonego od urządzeń), wykrywanie celowo wprowadzonych przerw i złych połączeń.","links":"Sektor 02; analogowe audio w 09; przyrządy do transmisji w 04."},{"id":"02","name":"Elektronika praktyczna","lessons":[{"id":"2.1","title":"Rezystory i potencjometry","desc":"Tolerancja, kody, moc, potencjometr liniowy/logarytmiczny; dobór i pomiary.","optional":false},{"id":"2.2","title":"Dzielniki napięcia","desc":"Obciążenie dzielnika, rezystancja wejściowa, wpływ na ADC.","optional":false},{"id":"2.3","title":"Diody i LED","desc":"Polaryzacja, spadek napięcia, charakterystyka, rezystor LED, diody prostownicze i sygnałowe.","optional":false},{"id":"2.4","title":"Kondensatory","desc":"Ceramiczne/elektrolityczne, polaryzacja, pojemność, RC, ładowanie i rozładowanie.","optional":false},{"id":"2.5","title":"Cewki i indukcyjność","desc":"Magazynowanie energii, indukcja, zachowanie przy zmianach prądu; podstawy transformatora.","optional":false},{"id":"2.6","title":"Tranzystory BJT","desc":"NPN/PNP, wzmocnienie i nasycenie, rezystor bazy, klucz elektroniczny.","optional":false},{"id":"2.7","title":"Tranzystory MOSFET","desc":"Kanał N/P, VGS, RDS(on), logic-level, rezystory bramki i pull-down; nie zakładaj pełnego wysterowania z 3,3 V bez karty katalogowej.","optional":false},{"id":"2.8","title":"Przekaźniki i transoptory","desc":"Cewka, styki, dioda gasząca, separacja galwaniczna, moduł a sam element, przełączniki.","optional":false},{"id":"2.9","title":"Zasilanie i przetwornice","desc":"Zasilacze AC/DC (bez pracy przy sieci), transformatory, stabilizatory liniowe, buck/boost, sprawność, baterie/akumulatory, budżet energii.","optional":false},{"id":"2.10","title":"Zabezpieczenia układów","desc":"Bezpieczniki, zwarcia, odwrotna polaryzacja, przepięcia, ESD, EMI, uziemienie, odsprzęganie.","optional":false},{"id":"2.11","title":"Układy scalone i NE555","desc":"Bramki logiczne, stany logiczne, 74HC595, NE555 mono/astabilny, podstawy dokumentacji.","optional":false},{"id":"2.12","title":"PWM i sterowanie odbiornikami","desc":"Wypełnienie, częstotliwość, jasność LED, silnik i wentylator 5 V, zabezpieczenie obciążenia indukcyjnego.","optional":false},{"id":"2.13","title":"Czytanie kart katalogowych","desc":"Parametry graniczne a robocze, tolerancje, pinout, charakterystyki, dobór i zamienniki.","optional":false},{"id":"2.14","title":"Wzmacniacze operacyjne i filtry","desc":"Podstawy op-amp, wzmocnienie, komparator, RC dolno-/górnoprzepustowy, częstotliwość graniczna; analiza ograniczeń. Rozwinięcie audio w 09.","optional":false}],"projects":"Regulator jasności LED (analogowy/NE555), układ czasowy, włącznik zmierzchowy, sterownik wentylatora, prosty tester audio, sterowanie przekaźnikiem.","links":"Sektory 01 i 03; projektowanie w 07, filtry i wzmacniacze w 09."},{"id":"03","name":"Programowanie i ESP32","lessons":[{"id":"3.1","title":"Budowa ESP32","desc":"MCU, pamięć, rodziny ESP32, GPIO, logika 3,3 V, zasilanie i różnice płytek.","optional":false},{"id":"3.2","title":"Arduino IDE na macOS","desc":"Instalacja środowiska, pakietu ESP32, port USB, sterowniki w razie potrzeby, kompilacja i wgrywanie; PlatformIO później; Wokwi.","optional":false},{"id":"3.3","title":"Podstawy C/C++","desc":"Struktura programu, setup/loop, komentarze, kompilator, biblioteki i Serial Monitor.","optional":false},{"id":"3.4","title":"Zmienne i typy danych","desc":"int, float, bool, char, string, stałe, zakresy, tablice, podstawy struktury danych.","optional":false},{"id":"3.5","title":"Warunki","desc":"if/else, operatory porównania i logiczne, progi i histereza.","optional":false},{"id":"3.6","title":"Pętle i funkcje","desc":"for, while, parametry i zwracane wartości, dzielenie kodu na funkcje.","optional":false},{"id":"3.7","title":"GPIO","desc":"Wejścia/wyjścia, LED, pull-up/pull-down, ograniczenia prądu, bezpieczne poziomy logiczne.","optional":false},{"id":"3.8","title":"ADC i DAC","desc":"Odczyt analogowy, rozdzielczość i kalibracja ADC, potencjometr, DAC zależny od modelu, PWM a DAC.","optional":false},{"id":"3.9","title":"PWM i sterowanie","desc":"Sterowanie LED, tranzystorem, silnikiem, wentylatorem i przekaźnikiem; element wykonawczy zamiast zasilania obciążenia z GPIO.","optional":false},{"id":"3.10","title":"Przyciski i enkodery","desc":"Debouncing, obsługa menu i zdarzeń.","optional":false},{"id":"3.11","title":"Czujniki","desc":"Odczyt temperatury, wilgotności i ciśnienia z wybranego modułu 3-w-1 (potwierdź dokładny model); I²C, adresy, odczyt danych i błędy czujnika.","optional":false},{"id":"3.12","title":"Wyświetlacze","desc":"OLED, biblioteki, wspólna magistrala I²C, ekran i menu, aktualizacja bez migotania.","optional":false},{"id":"3.13","title":"Timery i przerwania","desc":"millis(), kod bez blokowania, zdarzenia, przerwania i ograniczenia ISR.","optional":false},{"id":"3.14","title":"Wi-Fi i Bluetooth","desc":"Łączenie z siecią, adres IP, klient/serwer, ponowne połączenie, podstawy BLE, HTTP/REST/JSON i MQTT w ramach praktyki.","optional":false},{"id":"3.15","title":"Debugowanie","desc":"Logi, błędy kompilacji, pomiary, testy modułów, zachowanie przy awarii, watchdog jako rozwinięcie.","optional":false},{"id":"3.16","title":"Zapisywanie ustawień","desc":"NVS/Preferences, konfiguracja progów, trwałość zapisu, podstawy aktualizacji OTA i bezpieczne zarządzanie sekretami.","optional":false},{"id":"3.17","title":"Integracja IoT","desc":"Własny panel WWW, zdalne powiadomienia na iPhone (HTTPS/API np. bot), historia danych, dostęp bez wystawiania portów, integracja Home Assistant; oddzielne zadania w 06.","optional":false},{"id":"3.18","title":"Energooszczędność i wielourządzeniowość (później)","desc":"Deep sleep, pomiar poboru energii, ESP-NOW, komunikacja między ESP32, 1-Wire i zasilanie bateryjne w ENV-03; nie kupuj od razu kolejnych modułów.","optional":false}],"projects":"ENV-01: V0.1 LED i pierwszy program; V0.2 czujnik; V0.3 OLED (temperatura, wilgotność, ciśnienie jeśli obsługiwane); V0.4 menu; V0.5 alarm i wentylator; V0.6 Wi-Fi; V0.7 panel WWW; V0.8 zdalne powiadomienia; V0.9 serwer; V1.0 PCB i obudowa. Hamulec ręczny (ADC i USB HID: dobór płytki z odpowiednią funkcją USB, nie zakładaj że klasyczny ESP32 ją ma); własny Stream Deck jako projekt późniejszy.","links":"01, 02, 04 (I²C/UART), 05 (IP), 06 (MQTT/panel), 07–08 (PCB i obudowa)."},{"id":"04","name":"Transmisja danych","lessons":[{"id":"4.1","title":"System binarny i szesnastkowy","desc":"Bity, bajty, zapis HEX, konwersje.","optional":false},{"id":"4.2","title":"ASCII i kodowanie danych","desc":"Znaki, bajty, tekst i dane binarne, reprezentacja komend.","optional":false},{"id":"4.3","title":"UART","desc":"Asynchroniczna transmisja, linia logiczna, ramka i przebieg, 3,3 V/5 V; różnica UART a RS-232.","optional":false},{"id":"4.4","title":"Warstwa fizyczna RS-232","desc":"Poziomy napięcia, odwrócenie logiki, ograniczenia długości/prędkości, masa; zakaz bezpośredniego podłączenia RS-232 do GPIO.","optional":false},{"id":"4.5","title":"TX, RX, GND, DTE i DCE","desc":"Kierunki sygnałów, złącza DE-9/DB9 i inne, pinout według dokumentacji, sygnały sterujące.","optional":false},{"id":"4.6","title":"Parametry transmisji","desc":"Baud rate, bity danych, start/stop, parzystość, RTS/CTS i XON/XOFF; 8N1.","optional":false},{"id":"4.7","title":"CR, LF i format komend","desc":"Znaki końca linii, komendy i odpowiedzi, ASCII/HEX, timeout, ramki.","optional":false},{"id":"4.8","title":"Przewody proste i null modem","desc":"Rozpoznawanie, testowanie połączeń, cross TX/RX, dokumentacja konkretnego urządzenia.","optional":false},{"id":"4.9","title":"Terminal szeregowy macOS","desc":"USB–RS-232 (nie mylić z USB–UART), sterowniki, porty, CoolTerm, test loopback i zapis logów.","optional":false},{"id":"4.10","title":"MAX232/MAX3232 i ESP32","desc":"Konwersja poziomów, zasilanie i piny wg dokumentacji, dobór transceivera.","optional":false},{"id":"4.11","title":"Wysyłanie i odbieranie komend","desc":"Bufor, parser, odczyt odpowiedzi, timeout, próby ponowne; realne protokoły AV wyłącznie z dokumentacji.","optional":false},{"id":"4.12","title":"Analizator stanów logicznych","desc":"Próbkowanie, dekodowanie UART/I²C/SPI, porównanie z oscyloskopem, pomiar po stronie logicznej (nie bezpośrednio RS-232 bez właściwego front-endu).","optional":false},{"id":"4.13","title":"Własny protokół","desc":"Format ramki, długość, identyfikator, sumy kontrolne, obsługa błędów; warstwa fizyczna vs kodowanie vs protokół.","optional":false},{"id":"4.14","title":"RS-485 i RS-422","desc":"Transmisja różnicowa, topologie, half/full duplex, terminacja, biasing, sterowanie DE/RE, separacja.","optional":false},{"id":"4.15","title":"Modbus RTU","desc":"Adresy, funkcje, CRC, czasy i diagnostyka; porównanie z Modbus TCP.","optional":false},{"id":"4.16","title":"I²C, SPI i 1-Wire","desc":"Magistrale, adresy, pull-up, taktowanie, chip select, tryby SPI, sonda DS18B20 i praktyczne pomiary.","optional":false},{"id":"4.17","title":"DMX512 i CAN","desc":"Podstawy warstw fizycznych i protokołów; topologia, terminacja, zastosowania.","optional":false},{"id":"4.18","title":"USB, GPIO i komunikacja bezprzewodowa","desc":"USB a UART, klasy urządzeń, GPIO jako interfejs sterujący, ESP-NOW/BLE; interfejsy vs protokoły.","optional":false},{"id":"4.19","title":"Komunikacja po IP i AV","desc":"TCP/UDP, HTTP/REST/JSON, MQTT, OSC, Modbus TCP, bramki i komendy urządzeń AV; szczegóły w 05, 06 i 09.","optional":false}],"projects":"Tester RS-232, terminal diagnostyczny, własny protokół, konwerter RS-232–Wi-Fi/Ethernet, sterowanie rzeczywistym urządzeniem AV według jego dokumentacji.","links":"01–03; 05 (TCP/IP); 09 (AV). RS-232 traktuj priorytetowo."},{"id":"05","name":"Sieci komputerowe","lessons":[{"id":"5.1","title":"Modele OSI i TCP/IP","desc":"Warstwy, enkapsulacja, ramka/pakiet/segment, praktyczne mapowanie.","optional":false},{"id":"5.2","title":"Ethernet i okablowanie","desc":"Skrętka, kategorie, złącza RJ45, T568A/B, link, autonegocjacja, pomiary.","optional":false},{"id":"5.3","title":"Adresy MAC","desc":"Uczenie tablicy MAC przez switch, broadcast, ramki Ethernet.","optional":false},{"id":"5.4","title":"IPv4 i IPv6","desc":"Adresy prywatne/publiczne, notacja, podstawy IPv6 i link-local.","optional":false},{"id":"5.5","title":"Maski i podsieci","desc":"CIDR, adres sieci i broadcast IPv4, zakres hostów, zadania z adresacji.","optional":false},{"id":"5.6","title":"DHCP, DNS i ARP","desc":"Przydział adresów, rozwiązywanie nazw, adresy MAC; NDP jako odpowiednik w IPv6.","optional":false},{"id":"5.7","title":"Brama, router i NAT","desc":"Routing, brama domyślna, tablice tras, NAT, AP i Wi-Fi.","optional":false},{"id":"5.8","title":"TCP i UDP","desc":"Połączenie, niezawodność, datagramy, zastosowania AV/IoT.","optional":false},{"id":"5.9","title":"Porty sieciowe","desc":"Port TCP/UDP vs fizyczne gniazdo, usługi, podstawy zapory.","optional":false},{"id":"5.10","title":"Diagnostyka","desc":"ping, traceroute, ipconfig/ifconfig i narzędzia macOS, DNS, konflikt IP, metodyczne testy; podstawy bezpieczeństwa.","optional":false},{"id":"5.11","title":"Switche zarządzalne","desc":"Warstwa 2/3, zarządzanie, konfiguracja, backup; praktyka na Zyxel.","optional":false},{"id":"5.12","title":"VLAN","desc":"802.1Q, tagowanie, PVID, segmentacja; izolacja i bezpieczny test bez utraty dostępu.","optional":false},{"id":"5.13","title":"Access i Trunk","desc":"Porty tagged/untagged, VLAN native, zależność nomenklatury od producenta.","optional":false},{"id":"5.14","title":"Routing między VLAN","desc":"Router-on-a-stick/L3, reguły zapory; sam switch L2 nie wystarczy.","optional":false},{"id":"5.15","title":"PoE, PoE+ i PoE++","desc":"IEEE 802.3af/at/bt, PSE/PD, negocjacja, pasywne PoE i ryzyko.","optional":false},{"id":"5.16","title":"Budżet mocy PoE","desc":"Moc portu i całego switcha, straty, margines i dobór zasilania.","optional":false},{"id":"5.17","title":"QoS","desc":"Priorytety, DSCP/802.1p, kolejki, opóźnienie i jitter w sieci.","optional":false},{"id":"5.18","title":"Unicast, multicast i broadcast","desc":"Adresowanie i przepływ ruchu, zastosowania AV.","optional":false},{"id":"5.19","title":"IGMP Snooping i Querier","desc":"Dołączanie do grup multicast, rola queriera, diagnostyka, zależność funkcji od sprzętu.","optional":false},{"id":"5.20","title":"STP, RSTP, agregacja i redundancja","desc":"Pętle L2, wybór ścieżki, LAG/LACP, awarie, symulacje funkcji niedostępnych na posiadanym switchu.","optional":false},{"id":"5.21","title":"Światłowody i SFP","desc":"SM/MM, typy złączy, moduły, długości, kompatybilność i podstawy budżetu optycznego.","optional":false},{"id":"5.22","title":"Wireshark i projekt sieci","desc":"Przechwytywanie ruchu tylko w uprawnionej sieci, filtry, ARP/DHCP/DNS/TCP/multicast; schemat sieci i praktyczne rozwiązywanie awarii.","optional":false}],"projects":"Laboratorium na osobnej konfiguracji testowej, adresacja, VLAN, testy komunikacji i izolacji, PoE, analiza Wireshark; docelowa sieć IoT/AV. Cisco Packet Tracer do symulacji niedostępnych funkcji.","links":"04 (protokoły), 06 (serwer), 09 (Dante/AES67/Q-SYS)."},{"id":"06","name":"Domowy serwer i automatyka","lessons":[{"id":"6.1","title":"Czym jest serwer","desc":"Usługi, klient/serwer, sprzęt, zużycie energii, mini PC vs stary MacBook; dobór do potrzeb.","optional":false},{"id":"6.2","title":"Instalacja Linux","desc":"Wybór dystrybucji/HAOS zależnie od funkcji, przygotowanie nośnika, kopia danych, konfiguracja sieci i aktualizacje.","optional":false},{"id":"6.3","title":"Terminal i podstawowe komendy","desc":"Pliki, katalogi, uprawnienia, użytkownicy, procesy, logi, instalowanie pakietów.","optional":false},{"id":"6.4","title":"SSH i zdalne zarządzanie","desc":"Klucze, uprawnienia, bezpieczna konfiguracja; bez wystawiania usługi na świat na start.","optional":false},{"id":"6.5","title":"Docker","desc":"Kontenery, obrazy, wolumeny, sieci, Compose; alternatywy HAOS/Container i ich ograniczenia.","optional":false},{"id":"6.6","title":"Home Assistant","desc":"Instalacja, encje, integracje, dashboard, automatyzacje, alerty.","optional":false},{"id":"6.7","title":"MQTT","desc":"Broker, publisher/subscriber, topic, QoS, retain, LWT, uwierzytelnianie i integracja ESP32.","optional":false},{"id":"6.8","title":"HTTP, REST API i JSON","desc":"Żądania, odpowiedzi, statusy, HTTPS, tokeny, integracja i logi.","optional":false},{"id":"6.9","title":"Bazy danych i historia pomiarów","desc":"Zapisywanie temperatury/wilgotności/ciśnienia, wykresy, agregacja, retencja, diagnostyka braków danych.","optional":false},{"id":"6.10","title":"VPN i bezpieczeństwo zdalnego dostępu","desc":"VPN (np. WireGuard/Tailscale – dobór później), MFA jeśli dostępne, firewall, VLAN IoT, minimalne uprawnienia, sekrety, certyfikaty. Nie przekierowuj portów w ciemno.","optional":false},{"id":"6.11","title":"Kopie zapasowe i odtwarzanie","desc":"Kopie konfiguracji i danych, test przywrócenia, aktualizacje, monitorowanie dostępności.","optional":false},{"id":"6.12","title":"UPS i ciągłość zasilania","desc":"Pomiar mocy, szacowanie czasu podtrzymania, bezpieczne zamykanie, chłodzenie i projekt kompaktowej skrzynki na serwer/switch/UPS; router w innym miejscu, uwzględnij jego zasilanie przy awarii.","optional":false},{"id":"6.13","title":"Integracja całego systemu","desc":"ENV-01, panel na iPhone, alerty poza domem, utrata łączności i powrót do normy; później ENV-02, ENV-03 i automatyczne sterowanie wentylatorem.","optional":false}],"projects":"Uruchomienie serwera, MQTT i Home Assistant, dashboard i historia ENV-01, bezpieczny dostęp zdalny, kopie zapasowe, mini szafa/obudowa z odpowiednim chłodzeniem.","links":"03–05, 07–08, 09. Nie zakładaj zakupu mini PC ani UPS."},{"id":"07","name":"Projektowanie urządzeń i PCB","lessons":[{"id":"7.1","title":"Specyfikacja funkcjonalna","desc":"Potrzeby użytkownika, wymagania, ograniczenia, kryteria odbioru.","optional":false},{"id":"7.2","title":"Schemat blokowy","desc":"Zasilanie, sygnały, interfejsy, moduły, przepływ danych.","optional":false},{"id":"7.3","title":"Schemat elektryczny","desc":"Symbole, oznaczenia, sieci, złącza, masa, czytelność.","optional":false},{"id":"7.4","title":"KiCad","desc":"Projekt, edytor schematów, biblioteki symboli i footprintów, weryfikacja ERC.","optional":false},{"id":"7.5","title":"Dobór komponentów","desc":"Obliczenia, karty katalogowe, dostępność, BOM, tolerancje, zamienniki, moc i bezpieczeństwo.","optional":false},{"id":"7.6","title":"Prototypowanie i projekt PCB","desc":"Płytka stykowa i uniwersalna, testy modułów, przypisanie footprintów, przeniesienie schematu na PCB.","optional":false},{"id":"7.7","title":"Prowadzenie ścieżek i masy","desc":"Szerokości, prądy, pola masy, odsprzęganie, EMI/ESD, złącza, testpointy, odstępy; DRC.","optional":false},{"id":"7.8","title":"Pliki produkcyjne","desc":"Gerber, wiercenia, BOM, pick-and-place gdy potrzebne, przegląd plików i wersjonowanie.","optional":false},{"id":"7.9","title":"Zamawianie PCB","desc":"Parametry producenta, koszty, małe serie, kontrola projektu przed zamówieniem.","optional":false},{"id":"7.10","title":"Montaż i uruchamianie","desc":"THT/SMD stosownie do potrzeb, weryfikacja elementów, pomiary przed zasileniem, ograniczenie prądowe, test firmware.","optional":false},{"id":"7.11","title":"Integracja mechaniczna i termiczna","desc":"Wymiary PCB, otwory, złącza, obudowa, tolerancje, wentylacja i punkty pomiarowe; szczegóły w 08.","optional":false},{"id":"7.12","title":"Testowanie, diagnostyka i rewizje","desc":"Plan testów, pomiary, usterki, poprawki, kryteria odbioru, testy długotrwałe.","optional":false},{"id":"7.13","title":"Dokumentacja techniczna","desc":"Schemat, BOM, firmware, instrukcja, wersja PCB/obudowy, protokół testów, komplet plików źródłowych.","optional":false}],"projects":"ENV-01 V1.0 jako pierwsza kompletna konstrukcja, potem tester RS-232, tester przewodów, generator 1 kHz i kontroler AV.","links":"01–04, 08 i 09. Dawny etap 7.10–7.13 dotyczący druku 3D rozdzielono do sektora 08."},{"id":"08","name":"Projektowanie i druk 3D","lessons":[{"id":"8.1","title":"Technologia FDM i przygotowanie stanowiska","desc":"Bambu Lab A1 Combo i AMS lite, bezpieczeństwo, wentylacja, organizacja warsztatu.","optional":false},{"id":"8.2","title":"Materiały","desc":"PLA/PLA+, PETG, właściwości, wilgoć, przechowywanie, odporność na ciepło i UV; ASA tylko jeśli warunki druku i wentylacji są odpowiednie.","optional":false},{"id":"8.3","title":"Bambu Studio","desc":"Import, orientacja, skala, slicing, profile, podpory, podgląd ścieżek, druk dwukolorowy przez ręczną zmianę filamentu.","optional":false},{"id":"8.4","title":"Podstawy CAD","desc":"FreeCAD lub bezpłatne odpowiednie narzędzie macOS, szkice, ograniczenia, bryły, wyciągnięcia i otwory.","optional":false},{"id":"8.5","title":"Pomiary i tolerancje","desc":"Suwmiarka, luz, pasowania, skurcz, wydruki testowe, tolerancje dla złączy.","optional":false},{"id":"8.6","title":"Projekt obudowy elektronicznej","desc":"Wymiary PCB, śruby, dystanse, klipsy, otwory na USB/wyświetlacz/enkoder, dostęp serwisowy.","optional":false},{"id":"8.7","title":"Wytrzymałość i montaż","desc":"Orientacja warstw, ściany, wypełnienie, gwinty, wkładki i elementy montażowe, odciążenie przewodów.","optional":false},{"id":"8.8","title":"Wentylacja i zarządzanie temperaturą","desc":"Przepływ powietrza, wentylatory 5 V, odseparowanie czujnika od źródeł ciepła, bezpieczne temperatury komponentów.","optional":false},{"id":"8.9","title":"Obudowa zewnętrzna","desc":"ENV-03: PETG (jasny na osłonę), uszczelnienie, przepust, kondensacja, UV, osłona radiacyjna i przepływ powietrza. Nie deklaruj IP bez odpowiednich testów.","optional":false},{"id":"8.10","title":"Projekt mechaniczny DIY","desc":"Hamulec ręczny, uchwyty, organizery, panel przycisków/Stream Deck; dobór wytrzymałości do obciążenia.","optional":false},{"id":"8.11","title":"Obudowa laboratorium sieciowego","desc":"Mini skrzynka na serwer, switch, UPS; wentylacja, przewody, dostęp do portów, nie blokuj fabrycznego chłodzenia.","optional":false},{"id":"8.12","title":"Iteracje i dokumentacja","desc":"Testy dopasowania, poprawki, pliki CAD/STL/3MF, wersjonowanie, koszty materiału, dokumentacja montażu.","optional":false}],"projects":"Obudowa ENV-01, uchwyty i organizery, hamulec ręczny, później osłona i obudowa ENV-03 oraz mini szafa sieciowa.","links":"07 (PCB), 03 (ENV), 06 (serwer). Rozwinięcie mechanicznej części pierwotnego etapu 7."},{"id":"09","name":"Profesjonalne audio i AV","lessons":[{"id":"9.1","title":"Sygnały analogowe i cyfrowe","desc":"Amplituda, częstotliwość, faza, przebieg, okres, RMS, pomiary i interpretacja.","optional":false},{"id":"9.2","title":"Impedancja i poziomy sygnału","desc":"Różnica rezystancji i impedancji, dB, dBu, dBV, dBFS, poziomy mikrofonowy/liniowy/głośnikowy, dopasowanie i obciążenie.","optional":false},{"id":"9.3","title":"Transmisja analogowa","desc":"Symetryczna/niesymetryczna, sygnał różnicowy, XLR, TRS, RCA, speakON, ekranowanie, pętle masy.","optional":false},{"id":"9.4","title":"Zasilanie i linie głośnikowe","desc":"Phantom 48 V, linie 70/100 V, wzmacniacze i obciążenia; praktyka na bezpiecznych odłączonych lub niskonapięciowych układach.","optional":false},{"id":"9.5","title":"Wzmacniacze i przedwzmacniacze","desc":"Wzmocnienie, headroom, clipping, szum, podstawy klas wzmacniaczy, op-amp.","optional":false},{"id":"9.6","title":"Filtry, zwrotnice i DSP","desc":"Filtry analogowe/cyfrowe, pasmo, częstotliwość graniczna, faza, podstawy przetwarzania DSP.","optional":false},{"id":"9.7","title":"Pomiary audio i diagnostyka","desc":"Multimetr, generator i oscyloskop, analiza przebiegów, ciągłość przewodu, rezystancja DC vs impedancja AC, metodyczny test usterki.","optional":false},{"id":"9.8","title":"Cyfrowa elektronika audio","desc":"ADC/DAC, próbkowanie, głębia bitowa, PCM, aliasing, synchronizacja, jitter, Word Clock.","optional":false},{"id":"9.9","title":"Transmisja cyfrowa (opcjonalna)","desc":"AES/EBU (AES3), S/PDIF, TOSLINK, I²S, kodowanie danych i warstwa fizyczna, impedancja charakterystyczna, terminacja, konwersja formatów, diagnostyka. Nie priorytetyzuj AES/EBU ani zakupów pod ten standard bez decyzji użytkownika.","optional":true},{"id":"9.10","title":"Dante","desc":"Architektura, konfiguracja, routing, adresacja, przepustowość, unicast/multicast, latencja, redundancja, diagnostyka.","optional":false},{"id":"9.11","title":"AES67","desc":"Interoperacyjność, przepływy RTP, zegar, konfiguracja multicast i ograniczenia zgodności.","optional":false},{"id":"9.12","title":"AVB i Milan","desc":"Architektura, synchronizacja i rezerwacja zasobów, różnice względem Dante i AES67.","optional":false},{"id":"9.13","title":"PTP i synchronizacja zegarowa","desc":"Zasada PTP, grandmaster, zegary, jitter, opóźnienie; różne profile i wersje.","optional":false},{"id":"9.14","title":"Projekt profesjonalnej sieci AV","desc":"Przepustowość, QoS, IGMP, topologia, VLAN, redundancja, diagnostyka w Wireshark, analiza awarii.","optional":false},{"id":"9.15","title":"Q-SYS i integracja systemów","desc":"DSP i sterowanie, GPIO, TCP/IP i RS-232, komendy zgodnie z dokumentacją; przykłady z pracy.","optional":false},{"id":"9.16","title":"Sterowanie i monitorowanie urządzeń AV","desc":"RS-232, RS-485, TCP/UDP, HTTP/API, OSC, statusy, watchdog, alerty, integracja z IP.","optional":false},{"id":"9.17","title":"Projekty pomiarowe audio","desc":"Tester kabli, przełącznik audio, pomiar rezystancji linii i docelowo impedancji przy określonej częstotliwości, generator 1 kHz do pętli indukcyjnych (parametry wg metody kalibracji, nie zakładaj zgodności bez testu).","optional":false},{"id":"9.18","title":"Autorski kontroler AV – integracja końcowa","desc":"Specyfikacja, RS-232/RS-485, Ethernet/Wi-Fi, GPIO, USB jeśli potrzebne, własny firmware, UI, PCB, obudowa, dokumentacja, testy. Docelowy egzamin.","optional":false}],"projects":"Tester XLR, przełącznik sygnałów audio, tester linii głośnikowych, przenośny generator 1 kHz do pętli indukcyjnych, monitor systemów audio i autorski kontroler AV.","links":"01–07, 08 dla obudów. AES/EBU opcjonalnie; Dante/AES67 i RS-232 pozostają ważne."}];

const labStatuses=['Nierozpoczęte','W trakcie nauki','Zrozumiane teoretycznie','Przećwiczone praktycznie','Opanowane samodzielnie'];
const labModules=[['shopping','Zakupy','Listy, budżet, bony','🛒'],['inventory','Magazyn','Komponenty i wyposażenie','📦'],['ideas','Pomysły','Bank koncepcji','💡'],['projects','Projekty','Realizacja i dokumentacja','⚙'],['academy','AI Academy','141 lekcji · 9 sektorów','🎓'],['toolkit','Narzędzia techniczne','Kalkulatory i komponenty','⌗'],['knowledge','Baza wiedzy','Notatki, wzory i linki','📖'],['printing','Druk 3D','Modele, filamenty, wydruki','▣'],['network','Infrastruktura','Sieci, serwer, urządzenia','⌘']];
let labPage='home',activeSector='',lessonQuery='',lessonView=null,lessonTab='theory',lessonOrigin=null;
function labState(){if(!state.lab||typeof state.lab!=='object')state.lab={};const l=state.lab;l.progress=l.progress||{};l.sessions=Array.isArray(l.sessions)?l.sessions:[];l.records=l.records||{};for(const k of ['inventory','ideas','projects','knowledge','printing','network'])if(!Array.isArray(l.records[k]))l.records[k]=k==='projects'?initialProjects.map(x=>({...x})):[];const known=Array.isArray(l.catalogProjectIds)?l.catalogProjectIds:[];const seen=new Set([...known,...l.records.projects.map(p=>p.id)]);for(const p of initialProjects){if(!seen.has(p.id)){l.records.projects.push({...p});seen.add(p.id)}}l.catalogProjectIds=[...seen];return l}
function labWrite(fn,timerOnly=false){const old=JSON.stringify(state);try{fn(labState());if(!save(timerOnly))throw Error('save');return true}catch{state=JSON.parse(old);alert('Nie udało się przygotować zapisu. Zmiana została cofnięta.');return false}}
const labLessons=curriculum.flatMap(s=>s.lessons);
function progressFor(id){return labState().progress[id]||{}}
function learned(l){return ['Przećwiczone praktycznie','Opanowane samodzielnie'].includes(progressFor(l.id).status)}
function progressBar(n,d){return '<div class="labprogress"><i style="width:'+Math.round(d?100*n/d:0)+'%"></i></div>'}
// Only a session key and index go into browser history. Drafts stay in memory.
const navSession=crypto.randomUUID(), views=[]
let cursor=0
history.scrollRestoration='manual'
history.replaceState({...history.state,navSession,cursor},'')
function viewRoot(){return $(labPage==='home'?'labHome':labPage==='shopping'?'labShopping':'labOther')}
function detailKey(el,i){
 const d=el.dataset
 return d.lesson?'lesson:'+d.lesson:d.sector?'sector:'+d.sector:d.stockDetails?'stock:'+d.stockDetails:d.componentDetails?'component:'+d.componentDetails:i
}
function rememberView(){
 const root=viewRoot()
 const details=root.hidden?[]:[...root.querySelectorAll('details')]
 const fields=[]
 if(labPage==='academy'){
  for(const form of root.querySelectorAll('[data-lesson] [data-progress]')){
   for(const el of form.elements){
    if(!el.name)continue
    if(TLStability.fieldDirty(el))fields.push([form.dataset.progress,el.name,el.value])
   }
  }
 }
 return views[cursor]={...captureContext(root),expanded:views[cursor]?.expanded,sourceLesson:views[cursor]?.sourceLesson,page:labPage,y:window.scrollY,project:labPage==='projects'&&root.querySelector('[data-bomback]')?selectedProject:null,
  projectView,stockView,toolkitTab,toolkitQuery,toolkitFilter,toolkitCalc,lessonQuery,activeSector,academyProjectId,
  lesson:clock.id,active:clock.active,held,fields,lessonView,lessonTab,lessonOrigin,
  open:new Set(details.flatMap((el,i)=>el.open?[detailKey(el,i)]:[]))}
}
function pushView(){
 rememberView()
 history.pushState({navSession,cursor:cursor+1},'')
 views.length=++cursor
}
function projectBackLabel(){
 const prev=views[cursor-1]
 if(prev?.cards?.length)return 'Wróć do komponentu'
 if(prev?.page==='inventory')return 'Wróć do magazynu'
 if(prev?.project)return 'Wróć do projektu'
 if(prev?.page==='academy')return (prev.lessonView||prev.sourceLesson)?'Wróć do lekcji':'Wróć do AI Academy'
 if(prev?.page==='toolkit')return 'Wróć do komponentów'
 if(prev?.page==='home')return 'Wróć do pulpitu'
 return 'Wróć do projektów'
}
function inventoryOrigin(){
 let index=cursor-1
 while(views[index]?.page==='inventory')index--
 return index
}
function inventoryBackLabel(){
 const source=views[inventoryOrigin()]
 if(source?.project)return 'Wróć do projektu'
 if(source?.page==='academy')return source.lessonView?'Wróć do lekcji':'Wróć do AI Academy'
 if(source?.page==='toolkit')return 'Wróć do komponentów'
 return ''
}
function openProject(p,linked=false,sourceLesson){
 if(!p)return
 pushView()
 dropCards();views[cursor-1].sourceLesson=sourceLesson
 leaveStudy();lessonView=null;lessonTab='theory';lessonOrigin=null
 if(linked)academyProjectId=p.id
 selectedProject=p.id
 showPage('projects')
 paintNav()
 drawBom()
 window.scrollTo(0,0)
}
function restoreView(v){
 dropCards()
 leaveStudy()
 ;({projectView,stockView,toolkitTab,toolkitQuery,toolkitFilter,toolkitCalc,lessonQuery,activeSector,academyProjectId}=v)
 selectedProject=v.project
 lessonView=v.lessonView||null;lessonTab=v.lessonTab||'theory';lessonOrigin=v.lessonOrigin??null
 showPage(v.page)
 if(v.project){paintNav();drawBom()}
 else drawLab()
 const root=viewRoot()
 root.querySelectorAll('details').forEach((el,i)=>{
  const open=v.open.has(detailKey(el,i))
  if(el.open!==open)el.open=open
 })
 if(v.page==='academy'){
  for(const [id,name,value] of v.fields){
   const el=root.querySelector('[data-progress="'+id+'"]')?.elements.namedItem(name)
   if(el)el.value=value
  }
  held=v.held
  const row=root.querySelector('[data-lesson="'+v.lesson+'"]')
  if(row&&lessonView===v.lesson){
   clock.start(v.lesson)
   if(!v.active||document.hidden)clock.pause()
   paintClock()
  }
 }
 restoreContext(root,v)
 const at=cursor
 window.scrollTo(0,v.y)
 requestAnimationFrame(()=>{if(cursor===at)window.scrollTo(0,v.y)})
}
window.addEventListener('popstate',e=>{
 const target=e.state?.cursor
 if(e.state?.navSession!==navSession||!views[target]||target===cursor)return
 rememberView()
 if(cardStack.length&&target===cursor-1&&views[target].cards?.length===cardStack.length-1&&views[target].page===labPage){
  dropCards(cardStack.length-1);cursor=target;return
 }
 cursor=target
 restoreView(views[target])
})
document.addEventListener('click',e=>{
 const summary=e.target.closest('.tkComponent > summary,#stockGrid .operations > summary')
 if(summary&&!summary.closest('[data-partdialog]')&&!e.defaultPrevented){
  const detail=summary.parentElement,key=detailKey(detail)
  if(!detail.open){pushView();views[cursor-1].expanded=key}
  else if(views[cursor-1]?.page===labPage&&views[cursor-1].expanded===key){e.preventDefault();history.back()}
 }
})
function navigateLab(p,prepare){
 if(p!==labPage||prepare||lessonView&&labPage==='academy'||labPage==='projects'&&selectedProject)pushView()
 leaveStudy()
 selectedProject=null
 lessonView=null;lessonTab='theory';lessonOrigin=null
 prepare?.()
 showPage(p)
 drawLab()
 window.scrollTo(0,0)
}
function showPage(p){labPage=p;document.getElementById('labShopping').hidden=p!=='shopping';$('labHome').hidden=p!=='home';$('labOther').hidden=p==='home'||p==='shopping'}
const paths={
 diagnostics:'M3 12h4l3-7 4 14 3-7h4',
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 shopping:'M2 3h3l3 13h11l3-10H6 M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0 M20 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 inventory:'M12 2 2 7v10l10 5 10-5V7z M2 7l10 5 10-5 M12 12v10 M7 4.5l10 5v4',
 ideas:'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9z M10 21h4',
 projects:'M3 5h7l2 3h9v12H3z M3 11h18',
 academy:'M2 9l10-6 10 6-10 5z M6 12v5q6 5 12 0v-5 M22 9v8',
 toolkit:'M4 3h16v18H4z M7 7h10 M7 11h2 M11 11h2 M15 11h2 M7 15h2 M11 15h2 M15 15h2',
 knowledge:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 printing:'M3 21V3h18v18z M3 8h18 M9 8v3l3 3 3-3V8 M7 18h10',
 network:'M9 2h6v6H9z M12 8v4 M5 16v-4h14v4 M2 16h6v6H2z M16 16h6v6h-6z',
 time:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 6v6l4 2'
}
function icon(key){return '<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[key]+'"/></svg>'}
const sections=[['home','Pulpit'],['diagnostics','Diagnostyka'],...['shopping','inventory','projects','ideas','academy','toolkit','knowledge','printing','network'].map(k=>labModules.find(m=>m[0]===k))]
function paintNav(){
 $('pageTitle').textContent=sections.find(([key])=>key===labPage)[1]
 $('privateApp').dataset.page=labPage
 const home=$('quickHome');if(home){if(labPage==='home')home.setAttribute('aria-current','page');else home.removeAttribute('aria-current')}
 $('labNav').innerHTML=sections.map(([key,title],i)=>
   (key==='shopping'?'<small>Warsztat</small>':key==='academy'?'<small>Rozwój</small>':key==='knowledge'?'<small>Technologie</small>':'')+
   '<button data-labnav="'+key+'" '+(labPage===key?'aria-current="page" class="active"':'')+'>'+icon(key)+title+'</button>').join('')
}
function drawHome(){
 const l=labState(),pr=labLessons.filter(learned).length,total=labLessons.length,pct=Math.round(100*pr/Math.max(1,total))
 const current=labLessons.filter(x=>progressFor(x.id).status===labStatuses[1]&&!progressFor(x.id).diagnosticCompleted)
 .sort((a,b)=>String(progressFor(b.id).startedAt||'').localeCompare(String(progressFor(a.id).startedAt||'')))[0]
 const next=current||labLessons.find(x=>!progressFor(x.id).diagnosticCompleted&&(!progressFor(x.id).status||progressFor(x.id).status===labStatuses[0]))||labLessons.find(x=>!learned(x))||labLessons[0]
 const sector=curriculum.find(s=>s.lessons.includes(next)),projects=l.records.projects,active=projects.filter(x=>x.status==='W trakcie')
 const shortlist=[...active,...projects.filter(x=>x.status!=='W trakcie'&&!closed(x))].slice(0,4)
 const open=data.filter(d=>!state.done[d.id]),received=data.filter(d=>state.received[d.id]).length,bought=data.length-open.length
 const study=studyStats(l),ratio=n=>data.length?100*n/data.length:0
 const tiles=[
 ['academy','AI Academy','Lekcje i mentor',pr+' / '+total+' praktycznie'],
 ['projects','Projekty','Budowa urządzeń',active.length+' w toku'],
 ['toolkit','Narzędzia techniczne','Kalkulatory i komponenty',TLToolkit.defs.length+' kalkulatorów'],
 ['knowledge','Baza wiedzy','Dokumentacja',l.records.knowledge.length+' notatek'],
 ['network','Infrastruktura','Sieci i serwer',l.records.network.length+' pozycji'],
 ['printing','Druk 3D','Modele i wydruki',l.records.printing.length+' pozycji'],
 ['diagnostics','Diagnostyka','Synchronizacja i monitoring','Stan systemu'],
 ['inventory','Magazyn','Podzespoły',stockRows().length+' pozycji'],
 ['shopping','Zakupy','Listy i budżet',open.length+' do kupienia'],
 ['ideas','Pomysły','Nowe konstrukcje',l.records.ideas.length+' pomysłów']]
 $('labHome').innerHTML='<section class="udHero" aria-label="Nauka"><div class="udHeroIcon">'+icon('academy')+'</div><div class="udHeroBody"><div class="eyebrow">AI ACADEMY · NAUKA</div><h2>Nauka</h2><p class="udNext">'+esc(next.id+' · '+next.title)+'</p><small>'+esc(sector?.name||'')+'</small><div class="udProgressLabel"><span>Przećwiczone lub opanowane</span><strong>'+pr+' / '+total+' · '+pct+'%</strong></div>'+progressBar(pr,total)+'<button class="primary udContinue" data-nextlesson="'+esc(next.id)+'">'+(current?'Kontynuuj naukę':'Otwórz lekcję')+' <span aria-hidden="true">→</span></button><small class="udStudy">Czas nauki: '+esc(studyLabel(study))+(study.estimate?' · z szacunkiem':'')+'</small></div></section>'+
 '<div class="udSectionTitle"><h2>Twój warsztat</h2><small>Wszystkie moduły</small></div><div class="udTiles">'+tiles.map(([k,title,desc,stat])=>'<button class="udTile" data-labnav="'+k+'"><span class="udTileIcon">'+icon(k)+'</span><strong>'+esc(title)+'</strong><span class="udTileDesc">'+esc(desc)+'</span><small>'+esc(stat)+'</small></button>').join('')+'</div>'+
 '<button class="udSettings" data-udsettings><span class="udTileIcon"><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8z M10 2h4l1 3 3 1 3 3-2 3 1 3-3 3-3 1-1 3h-4l-1-3-3-1-3-3 1-3-1-3 3-3 3-1z"/></svg></span><span><strong>Ustawienia</strong><small>Konto, synchronizacja, bezpieczeństwo</small></span><span aria-hidden="true">→</span></button>'+
 smHome()+'<details class="pane udDetails"><summary>Podsumowanie warsztatu</summary><div class="overview"><section class="pane"><div class="paneHead"><h2>Projekty</h2><button data-labnav="projects">Wszystkie →</button></div>'+ (shortlist.map(x=>'<button data-jumpbom="'+projects.indexOf(x)+'" class="projectLine">'+icon('projects')+'<strong>'+esc(x.title)+materialBadge(x)+'</strong><small>'+esc(x.status||'Bez statusu')+'</small></button>').join('')||'<p class="muted">Brak otwartych projektów.</p>')+'</section><section class="pane"><div class="paneHead"><h2>Zakupy</h2><button data-labnav="shopping">Lista →</button></div><p>Do kupienia z wpisanymi dostawami: <b>'+money(open.reduce((n,d)=>n+openCost(d),0)+shipping().amount)+'</b></p><div class="orderChart"><div class="ring" style="--r:'+ratio(received)+'%;--b:'+ratio(bought)+'%"><div><b>'+data.length+'</b><small>pozycji</small></div></div><div>'+[['Do kupienia',open.length],['Do odbioru',bought-received],['Odebrane',received]].map(([label,n])=>'<div class="legend">'+label+'<b>'+n+'</b></div>').join('')+'</div></div></section></div></details><footer class="udFooter">v3.8.29 BETA · © 2026 Kajetan Choptiany. Wszelkie prawa zastrzeżone.</footer>'
}
document.addEventListener('click',e=>{if(e.target.closest('button[data-udsettings]')){const d=$('accountMenu');if(d&&!d.open)d.showModal()}})

let projectView='board'
const projectLabels={queue:'Kolejka',active:'W trakcie',done:'Zamknięte',cancelled:'Anulowane'}
function projectGroup(p){
 if(p.status===cancelled)return 'cancelled'
 if(['Zakończony','Rozmontowany'].includes(p.status))return 'done'
 return p.status==='W trakcie'?'active':'queue'
}
function recordsView(rows,card){
 if(labPage!=='projects')return '<div class="records">'+rows.map(card).join('')+'</div>'
 const groups={queue:[],active:[],done:[],cancelled:[]}
 rows.forEach((p,i)=>groups[projectGroup(p)].push(i))
 const tabs=Object.entries({board:'Tablica',...projectLabels}).map(([key,label])=>
  `<button data-projectview="${key}" aria-pressed="${projectView===key}">${label}${key==='board'?'':' · '+groups[key].length}</button>`
 ).join('')
 const controls='<div class="switcher" role="group" aria-label="Widok projektów" style="flex-wrap:wrap;margin-top:16px">'+tabs+'</div>'
 const cards=key=>groups[key].map(i=>card(rows[i],i)).join('')
 if(projectView!=='board'){
  return controls+(groups[projectView].length?'<div class="records">'+cards(projectView)+'</div>':rows.length?'<p class="muted">Brak projektów w tej zakładce.</p>':'')
 }
 return controls+'<div class="kanban">'+Object.keys(projectLabels).map(key=>
  '<section><h3>'+projectLabels[key]+' <small>'+groups[key].length+'</small></h3>'+cards(key)+'</section>'
 ).join('')+'</div>'
}
let stockView='list'
function openEntry(){if(labPage==='projects'&&!$('recordForm').elements.id.value)$('recordForm').elements.status.disabled=false;
 const dialog=$('entryDialog')
 if(dialog&&!dialog.open)dialog.showModal()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset
 if(d.create){
   if($('addMenu').open)$('addMenu').close()
   if(labPage!==d.create||(!document.getElementById('entryDialog')&&d.create!=='shopping'))navigateLab(d.create)
   if(d.create==='shopping')openEditor()
   else openEntry()
 }
 if(d.entry!==undefined)openEntry()
 if(d.inventoryback!==undefined&&inventoryBackLabel())history.go(inventoryOrigin()-cursor)
 if(d.projectstock!==undefined){
   navigateLab('inventory')
   const detail=[...$('labOther').querySelectorAll('[data-stock-details]')].find(el=>el.dataset.stockDetails===d.projectstock)
   if(detail){detail.open=true;detail.closest('.labcard').scrollIntoView()}
 }
 if(d.stockview){
   stockView=d.stockview
   $('stockGrid').dataset.view=stockView
   document.querySelectorAll('[data-stockview]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.stockview===stockView)))
 }
 if(d.nextlesson){
   openDedicatedLesson(d.nextlesson)
 }
 if(d.jumpbom!==undefined){
   const p=labState().records.projects[Number(d.jumpbom)]
   if(p)openProject(p)
 }
})
const academyMaterials={"1.0":{"theory":"Diagnoza, nie egzamin. Odpowiadaj bez podglądania. Wynik wskaże tematy do skrócenia, a nie automatyczne zaliczenie praktyki. Jeżeli nie wiesz, zanotuj to.","example":"Wyjaśnij własnymi słowami różnicę między napięciem zasilacza a prądem pobieranym przez obciążenie.","exercise":"Po teście zapisz odpowiedzi, które wymagały zgadywania. W osobnym wątku omów tok rozumowania. Nie potrzebujesz sprzętu.","quiz":[["Co mierzymy w woltach?",["Prąd","Napięcie","Rezystancję"],1,"Wolt to jednostka różnicy potencjałów."],["12 V na 6 Ω: jaki prąd?",["2 A","72 A","0,5 A"],0,"I=U/R=2 A."],["Amperomierz włączamy…",["Równolegle do źródła","Szeregowo z obciążeniem","Do dowolnych dwóch punktów"],1,"Prąd musi przepływać przez miernik."],["Dwa rezystory 100 Ω równolegle mają…",["200 Ω","100 Ω","50 Ω"],2,"Dwie identyczne gałęzie dają połowę rezystancji."],["Czy można mierzyć rezystancję zasilanego obwodu?",["Tak","Nie"],1,"Wyłącz zasilanie i rozładuj kondensatory."],["Co oznacza CC zasilacza?",["Ograniczanie / stabilizację prądu","Prąd przemienny","Brak obciążenia"],0,"W trybie CC zasilacz obniża napięcie, aby utrzymać limit prądu."]]},"1.1":{"theory":"Ładunek Q wyrażamy w kulombach (C). Prąd I=ΔQ/Δt, w amperach (A). Napięcie U to różnica potencjałów, energia na jednostkę ładunku (V=J/C). Rezystancja R w omach (Ω) opisuje opór elementu. W metalu elektrony poruszają się przeciwnie do umownego kierunku prądu. Napięcie może istnieć przy otwartym obwodzie, lecz ustalony prąd wymaga zamkniętej drogi.","example":"Zasilacz 5 V i rezystor 1 kΩ: po zamknięciu obwodu płynie 5 mA. Przy rozłączeniu prąd zanika, choć na zaciskach źródła pozostaje 5 V.","diagram":"loop","exercise":"Bez zasilania zbuduj na płytce obwód z rezystorem 1 kΩ. Sprawdź ciągłość przewodów, ustaw 5 V i limit 20 mA, następnie podłącz obwód. Zmierz napięcie na rezystorze. Zapisz przewidywanie i wynik. Jeśli nie masz sprzętu, narysuj obwód i oblicz prąd.","quiz":[["1 mA to…",["0,001 A","0,01 A","1000 A"],0,"Mili oznacza 10⁻³."],["W otwartym obwodzie może występować…",["Napięcie bez ustalonego prądu","Wyłącznie prąd","Zawsze zerowe napięcie"],0,"Różnica potencjałów nie wymaga przepływu prądu."],["Kierunek umowny prądu w przewodzie zewnętrznym źródła DC?",["Od − do +","Od + do −"],1,"Elektrony w metalu przemieszczają się przeciwnie."]]},"1.2":{"theory":"Dla rezystora omowego U=IR; I=U/R; R=U/I. Przy stałej rezystancji podwojenie napięcia podwaja prąd. Prawo nie opisuje liniowo np. diody, której charakterystyka jest nieliniowa. Przelicz jednostki przed podstawieniem.","example":"9 V / 3 kΩ = 0,003 A = 3 mA. Przy 6 V prąd tego rezystora wynosi 2 mA.","diagram":"loop","exercise":"Oblicz prąd dla 5 V i 1 kΩ, 2,2 kΩ oraz 4,7 kΩ. Następnie zmierz napięcia na rezystorach zasilanych pojedynczo (limit 20 mA). Porównaj obliczenia z rzeczywistą zmierzoną rezystancją. Nie przełączaj miernika na Ω przy podłączonym zasilaniu.","quiz":[["5 V / 1 kΩ = ?",["5 A","5 mA","0,2 mA"],1,"5/1000=0,005 A."],["Prąd 20 mA przy 10 V: R?",["500 Ω","50 Ω","200 Ω"],0,"10/0,02=500 Ω."]]},"1.3":{"theory":"Woltomierz włącz równolegle, amperomierz szeregowo po wyłączeniu zasilania i przerwaniu obwodu. Czarny przewód do COM, czerwony do właściwego gniazda zgodnie z oznaczeniami miernika. Dobierz DC/AC i zakres. Przy nieznanej wartości zacznij od wysokiego zakresu. Ω, diody i ciągłość tylko w obwodzie bez napięcia i po rozładowaniu kondensatorów. Po pomiarze prądu przełóż przewód do gniazda napięciowego. Ograniczenia konkretnego RB-830BUZ sprawdź w instrukcji; nie zakładaj pomiaru AC prądu ani True RMS.","example":"Pomiar napięcia na rezystorze 1 kΩ przy 5 V: sondy na obu końcach. Pomiar prądu: wyłącz zasilanie, rozłącz jeden przewód i wstaw amperomierz w przerwę.","diagram":"meter","exercise":"Na obwodzie 5 V/1 kΩ zmierz napięcie DC, prąd DC i rezystancję po odłączeniu zasilania. Przetestuj odłączony przewód XLR: ciągłość odpowiadających pinów i brak zwarć między nimi. Nie wykonuj pomiarów sieci 230 V.","quiz":[["Woltomierz włączamy…",["Szeregowo","Równolegle"],1,"Mierzy różnicę potencjałów."],["Czerwony przewód pozostał w gnieździe A. Co przed pomiarem napięcia?",["Przełożyć do właściwego gniazda V","Nic"],0,"Gniazdo prądowe może spowodować zwarcie."],["Pomiar Ω wymaga…",["Obwodu bez zasilania","Trybu CC"],0,"Miernik sam wymusza prąd pomiarowy."]]},"1.4":{"theory":"CV (constant voltage) oznacza stabilizację napięcia; CC (constant current) oznacza stabilizację prądu, gdy obciążenie wymaga więcej niż ustawiony limit. W CC napięcie zwykle spada. Ustaw napięcie i limit przed podłączeniem układu zgodnie z instrukcją Yitranic 305MS. Nie zakładaj funkcji wyjścia ON/OFF, jeśli model jej nie ma.","example":"5 V, limit 20 mA i rezystor 1 kΩ: CV, około 5 mA. Przy 100 Ω i tym samym limicie: CC, około 2 V, 20 mA.","diagram":"loop","exercise":"Użyj rezystorów 1 kΩ i 100 Ω o mocy co najmniej 0,25 W. Przy 5 V i limicie 20 mA podłącz je kolejno po wyłączeniu zasilania. Zanotuj wskazania U/I i tryb CV/CC. Nie zwieraj wyjścia, jeśli instrukcja nie przewiduje takiej procedury ustawiania limitu.","quiz":[["W CC przy 100 Ω i 20 mA napięcie wynosi…",["5 V","2 V","20 V"],1,"U=0,02×100=2 V."],["Limit 20 mA oznacza…",["Zawsze 20 mA","Maksymalny prąd w normalnej pracy regulacji"],1,"Obciążenie może pobierać mniej."]]},"1.5":{"theory":"Szeregowo: Rz=R1+R2, ten sam prąd w każdym elemencie, napięcia sumują się. Równolegle: 1/Rz=1/R1+1/R2, to samo napięcie na gałęziach, prądy sumują się. W obwodach audio impedancja zależy od częstotliwości; rezystor to uproszczenie.","example":"Dwa rezystory 1 kΩ: szeregowo 2 kΩ, równolegle 500 Ω. Dwa nominalne obciążenia 8 Ω równolegle to nominalnie 4 Ω.","diagram":"seriesparallel","exercise":"Po odłączeniu zasilania zmierz Rz dwóch rezystorów 1 kΩ w obu konfiguracjach. Zasil 5 V z limitem 20 mA i porównaj napięcia na elementach z obliczeniami.","quiz":[["Dwa 1 kΩ równolegle?",["2 kΩ","500 Ω","1 kΩ"],1,"R/2 dla identycznych rezystorów."],["W szeregu jednakowy jest…",["Prąd","Spadek napięcia niezależnie od R"],0,"Przez elementy płynie ten sam prąd."]]},"1.6":{"theory":"KCL: algebraiczna suma prądów w węźle wynosi zero (zachowanie ładunku). KVL: algebraiczna suma napięć w zamkniętym oczku w typowym obwodzie skupionym wynosi zero. Przyjmij kierunki i znaki, nie sumuj samych wartości bez znaków.","example":"Węzeł: 8 mA wpływa, 3 mA odpływa pierwszą gałęzią, 5 mA drugą. Oczko: +5 V źródła −2 V −3 V = 0.","diagram":"seriesparallel","exercise":"Zbuduj dzielnik 1 kΩ + 2,2 kΩ na 5 V. Przewidź napięcia, zmierz je i sprawdź bilans. Następnie oblicz prądy dwóch równoległych gałęzi 1 kΩ i 2,2 kΩ.","quiz":[["Wpływa 12 mA, odpływa 4 mA i…",["16 mA","8 mA","3 mA"],1,"12−4=8 mA."],["Źródło 9 V, spadki 4 V i…",["13 V","5 V","0 V"],1,"9−4−5=0."]]},"1.7":{"theory":"Moc P=UI (W), dla rezystora P=I²R=U²/R. Energia E=P×t dla stałej mocy; 1 Wh=3600 J. Moc znamionowa rezystora zależy też od temperatury i chłodzenia. Zostaw zapas zgodnie z kartą katalogową.","example":"5 V na 100 Ω: I=50 mA, P=0,25 W. Rezystor 0,25 W byłby na granicy nominalnej, więc wybierz większą moc albo zmniejsz napięcie.","diagram":"loop","exercise":"Oblicz moc dla 5 V/1 kΩ i 5 V/220 Ω. Dobierz rezystory i limit 30 mA, sprawdź wskazania zasilacza. Nie dotykaj rozgrzanych elementów. Oblicz energię urządzenia 2 W przez 3 h.","quiz":[["5 V × 0,02 A?",["0,1 W","100 W","0,004 W"],0,"P=UI."],["2 W przez 3 h?",["6 Wh","6 W","0,67 Wh"],0,"Energia to moc razy czas."]]},"1.8":{"theory":"R=ρL/A. Dłuższy i cieńszy przewód ma większą rezystancję. Dla miedzi w temperaturze około 20°C przyjmij ρ≈0,0175 Ω·mm²/m. W obwodzie dwuprzewodowym uwzględnij drogę tam i z powrotem. ΔU=IR. GND to punkt odniesienia obwodu, PE to uziemienie ochronne; nie są zamienne. Linka jest elastyczna, drut sztywniejszy.","example":"10 m w jedną stronę, 0,5 mm²: R pętli≈0,7 Ω. Przy 1 A spadek≈0,7 V.","diagram":"loop","exercise":"Oblicz spadek dla 5 m przewodu 0,25 mm² i 0,5 A. Zmierz rezystancję odłączonego przewodu, uwzględniając rezystancję sond i ograniczoną dokładność miernika. Nie badaj PE instalacji sieciowej.","quiz":[["Podwojenie długości przy tym samym przekroju…",["Podwaja R","Zmniejsza R o połowę"],0,"R jest proporcjonalna do długości."],["GND i PE są…",["Zawsze identyczne","Różnymi pojęciami"],1,"PE pełni funkcję ochronną."]]},"1.9":{"theory":"DC ma stałą polaryzację, AC okresowo zmienia znak. Okres T=1/f. Dla sinusoidy bez składowej stałej Urms=Upeak/√2, Upp=2Upeak. RMS opisuje równoważne grzanie rezystora. Miernik bez True RMS może błędnie wskazywać przebiegi niesinusoidalne; pasmo pomiaru jest ograniczone.","example":"Sinusoida 1 kHz: okres 1 ms. Amplituda 2 V: 4 Vpp, około 1,414 Vrms.","diagram":"wave","exercise":"Użyj symulacji lub narysuj sinusoidy 50 Hz i 1 kHz, zaznacz okres, amplitudę i Vpp. Oblicz RMS. Pomiary wyłącznie na bezpiecznych sygnałach niskonapięciowych; nie na sieci 230 V.","quiz":[["1 kHz ma okres…",["1 s","1 ms","1 µs"],1,"1/1000 s."],["Sinus o amplitudzie 10 V ma RMS około…",["7,07 V","20 V","10 V"],0,"10/√2."]]},"1.10":{"theory":"Zwarcie to niezamierzona droga o małej impedancji; przeciążenie to pobór ponad dopuszczalny prąd. Bezpiecznik dobiera się do obwodu, przewodów, napięcia i zdolności wyłączania. Diagnostyka: odłącz zasilanie, oględziny, sprawdzenie ciągłości i zwarć, potem kontrolowane zasilenie z limitem prądu. Nie wymuszaj zwarcia źródła ani nie omijaj zabezpieczeń.","example":"Układ oczekuje 5 mA, zasilacz wchodzi w CC i napięcie spada. Najpierw odłącz zasilanie, sprawdź połączenia i rezystancję; nie podnoś limitu w ciemno.","diagram":"loop","exercise":"W obwodzie 5 V/1 kΩ zasymuluj przerwę przez wyjęcie przewodu przy wyłączonym zasilaniu. Zdiagnozuj brak prądu. Jako bezpieczny model przeciążenia użyj 100 Ω przy limicie 20 mA. Zapisz kolejność pomiarów i wnioski.","quiz":[["Nieoczekiwany CC: co najpierw?",["Podnieść limit","Odłączyć zasilanie i sprawdzić układ"],1,"Wyższy limit może uszkodzić elementy."],["Bezpiecznik można zastąpić przewodem?",["Tak","Nie"],1,"Usuwa ochronę obwodu."]]},"1.11":{"theory":"Oscyloskop pokazuje napięcie w czasie; dobierasz V/div, s/div, wyzwalanie i tłumienie sondy. Generator wytwarza określony przebieg, częstotliwość i amplitudę; ustawienie obciążenia 50 Ω/Hi-Z wpływa na rzeczywistą amplitudę. Analizator logiczny rejestruje stany cyfrowe przy odpowiednich progach i próbkowaniu. Masa typowej sondy oscyloskopu stołowego jest połączona z PE; nie podłączaj jej do dowolnego potencjału.","example":"1 kHz: przy 0,2 ms/div pełen okres zajmuje 5 działek. 2 Vpp przy 0,5 V/div zajmuje 4 działki.","diagram":"wave","exercise":"Na symulowanym przebiegu ustaw skalę, oblicz częstotliwość i Vpp. Rozrysuj ramkę cyfrową 0/1 i zaznacz chwile próbkowania. Realny pomiar po zakupie lub wypożyczeniu przyrządów i sprawdzeniu masy sondy oraz zakresów.","quiz":[["Oscyloskop: 5 działek × 0,2 ms/div = ?",["1 ms","25 ms","0,04 ms"],0,"Czas to liczba działek razy skala."],["Masa sondy stołowej może być połączona z…",["PE","Zawsze izolowana"],0,"Sprawdź konstrukcję przed pomiarem."]]}};
for(const [id,material] of Object.entries(window.TLAcademyComplete||{}))if(!Object.hasOwn(academyMaterials,id))academyMaterials[id]=material;
const quizRuns={};
function validQuizAnswers(id,a){return Array.isArray(a)&&a.length<=academyMaterials[id].quiz.length&&a.every((v,i)=>Number.isInteger(v)&&v>=0&&v<academyMaterials[id].quiz[i][1].length)}
function quizRun(id){if(quizRuns[id])return quizRuns[id];const l=labState(),m=academyMaterials[id],d=l.quizDrafts?.[id],saved=l.quizzes?.[id];if(d&&validQuizAnswers(id,d.answers)&&Number.isInteger(d.i)&&d.i>=0&&d.i<m.quiz.length&&d.answers.length===d.i+(d.checked?1:0))return quizRuns[id]={i:d.i,answers:d.answers.slice(),checked:!!d.checked};if(saved&&validQuizAnswers(id,saved.answers)&&saved.answers.length===m.quiz.length)return quizRuns[id]={i:m.quiz.length,answers:saved.answers.slice(),checked:false};return quizRuns[id]={i:0,answers:[],checked:false}}
function storeQuizRun(id,next){const ok=labWrite(l=>{autoStartLesson(l,id);l.quizDrafts=l.quizDrafts||{};l.quizDrafts[id]={i:next.i,checked:next.checked,answers:next.answers.slice()}});if(ok)quizRuns[id]=next;return ok}
function updateQuizSync(){document.querySelectorAll('[data-quizsync]').forEach(el=>{const id=el.dataset.quizsync,q=labState().quizzes?.[id],run=quizRuns[id];if(!q||!run||run.i!==academyMaterials[id].quiz.length)return;el.textContent=quizSync?.confirmed(id,q)?'✓ Wynik zapisany w chmurze.':quizSync?.status()||'Wynik oczekuje na zapis.'})}
document.addEventListener('techlab-sync-status',updateQuizSync);
function localDay(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function autoStartLesson(l,id){const p=l.progress[id]||(l.progress[id]={});if(!p.status||p.status===labStatuses[0]){p.status=labStatuses[1];p.date=p.date||localDay();p.startedAt=p.startedAt||new Date().toISOString()}}
function autoQuizResult(l,id,q){autoStartLesson(l,id);const p=l.progress[id],old=p.status;const good=q.total>0&&q.score===q.total;const diagnostic=id==='1.0';p.quizCompletedAt=q.date;p.quizScore=q.score;p.quizTotal=q.total;p.quizPassed=good;p.quizDiagnostic=diagnostic;if(good&&!diagnostic&&labStatuses.indexOf(old)<2){p.status=labStatuses[2];p.date=localDay();}if(diagnostic)p.diagnosticCompleted=true;const m=academyMaterials[id];p.quizEvidence='Test '+id+': '+q.score+'/'+q.total+'. '+(diagnostic?'Diagnoza zakończona; nie potwierdza praktyki.':good?'Wszystkie odpowiedzi poprawne; weryfikacja teoretyczna w zakresie testu.':'Do powtórki: '+m.quiz.filter((x,i)=>q.answers?.[i]!==x[2]).map(x=>x[0]).join('; '));}
function refreshLessonStatus(id){paintClock();const el=document.querySelector('[data-statuslabel="'+id+'"]'),p=progressFor(id),f=document.querySelector('[data-progress="'+id+'"]');if(el)el.textContent=lessonLabel(id);if(f){const status=f.elements.status,date=f.elements.date,dirtyStatus=TLStability.fieldDirty(status),dirtyDate=TLStability.fieldDirty(date),oldStatus=status.value,oldDate=date.value;for(const o of status.options)o.defaultSelected=o.value===(p.status||labStatuses[0]);status.value=dirtyStatus?oldStatus:p.status||labStatuses[0];date.defaultValue=p.date||'';date.value=dirtyDate?oldDate:p.date||'';}const q=document.querySelector('[data-quizsummary="'+id+'"]');if(q)q.textContent=p.quizEvidence||'';}
function lessonLabel(id){const p=progressFor(id);return p.diagnosticCompleted?'Test diagnostyczny ukończony · '+p.quizScore+'/'+p.quizTotal:(p.status||labStatuses[0])+(p.quizCompletedAt?' · test '+p.quizScore+'/'+p.quizTotal:'')}
function autoProjectStart(l,pid){const p=l.records.projects.find(x=>x.id===pid);if(p&&!closed(p)&&p.status!=='W trakcie'){p.status='W trakcie';p.startedAt=p.startedAt||new Date().toISOString()}}

function diagramFor(kind){const begin='<svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schemat poglądowy"><g fill="none" stroke="#69e0bd" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">',end='</g></svg>';
const label=(x,y,t)=>'<text x="'+x+'" y="'+y+'" fill="#edf2f7" stroke="none" font-size="12" text-anchor="middle">'+t+'</text>';
if(kind==='wave')return begin+'<path stroke="#64748b" d="M22 20 V155 H305 M22 88 H305"/><path d="M22 88 C45 4 70 4 93 88 S140 172 163 88 S210 4 233 88 S280 172 303 88"/><path stroke="#9fb0c4" stroke-dasharray="4 4" d="M58 25 V151 M198 25 V151 M58 28 H198"/>'+label(128,18,'T = 1/f')+label(293,170,'t')+label(13,15,'U')+end;
if(kind==='seriesparallel')return begin+'<path d="M22 38 H48 M92 38 H122 M166 38 H190 V66 H22 V38"/><rect x="48" y="29" width="44" height="18"/><rect x="122" y="29" width="44" height="18"/><path d="M22 110 H74 V94 H122 M166 94 H220 V141 H166 M122 141 H74 V110 M220 117 H298"/><rect x="122" y="85" width="44" height="18"/><rect x="122" y="132" width="44" height="18"/>'+label(70,23,'R1')+label(144,23,'R2')+label(248,42,'Szeregowo')+label(144,79,'R1')+label(144,165,'R2')+label(255,103,'Równolegle')+end;
const loop='<path d="M54 76 V36 H134 M186 36 H262 V136 H54 V100"/><path d="M40 76 H68 M46 100 H62"/><rect x="134" y="26" width="52" height="20"/>'+label(160,20,'R = 1 kΩ')+label(20,88,'5 V')+label(83,68,'+')+label(83,110,'−');
if(kind==='meter')return begin+loop+'<path d="M118 36 V82 H141 M179 82 H202 V36"/><circle cx="160" cy="82" r="19"/>'+label(160,87,'V')+label(160,159,'Woltomierz równolegle')+end;
return begin+loop+'<path d="M209 36 H234 M226 30 L234 36 226 42"/>'+label(220,22,'I')+label(160,159,'Zamknięty obwód DC')+end;}
function academyContent(x){const m=academyMaterials[x.id];if(!m)return '<p class="notice">Temat z PROGRAM_MASTER bez gotowego testu. Możesz go przećwiczyć z mentorem.</p>';return '<div class="academy-material"><section data-lesson-panel="theory"><h4>Teoria</h4>'+(m.theoryPoints?'<ul>'+m.theoryPoints.map(point=>'<li>'+esc(point)+'</li>').join('')+'</ul>':'<p>'+esc(m.theory)+'</p>')+'</section><section data-lesson-panel="diagram"><h4>Schemat i przykład</h4>'+(m.diagram?diagramFor(m.diagram):'')+(window.TLAcademyDiagrams?.render(x.id)||(m.schematic?'<p class="notice"><strong>Schemat poglądowy:</strong><br>'+esc(m.schematic)+'</p>':''))+'<p>'+esc(m.example)+'</p></section><section data-lesson-panel="practice"><h4>Ćwiczenie</h4><p>'+esc(m.exercise)+'</p></section><section data-lesson-panel="quiz"><h4>Sprawdzenie wiedzy</h4><div class="quizbox" data-quizbox="'+x.id+'"></div><small class="academy-note">Wynik testu nie zalicza automatycznie lekcji. Do raportu wpisz rzeczywiste ćwiczenia i dowody.</small></section></div>'}
function paintQuiz(id){const box=document.querySelector('[data-quizbox="'+id+'"]');if(!box)return;const m=academyMaterials[id],run=quizRun(id);const saved=labState().quizzes?.[id];if(run.i>=m.quiz.length){const score=run.answers.filter((a,i)=>a===m.quiz[i][2]).length;box.innerHTML='<b>Wynik: '+score+' / '+m.quiz.length+'</b><p>Przejrzyj błędy: '+(m.quiz.filter((q,i)=>run.answers[i]!==q[2]).map(q=>esc(q[0])).join(' · ')||'brak błędów')+'</p><p class="notice" role="status" aria-live="polite" data-quizsync="'+id+'">Sprawdzanie zapisu...</p><div class="editor-actions"><button type="button" class="primary" data-quizretry="'+id+'">Zapisz / sprawdź wynik</button><button type="button" data-quizreset="'+id+'">Powtórz test</button></div>';updateQuizSync();return}const q=m.quiz[run.i];box.innerHTML='<small>Pytanie '+(run.i+1)+' z '+m.quiz.length+'</small>'+progressBar(run.i,m.quiz.length)+'<p><b>'+esc(q[0])+'</b></p>'+q[1].map((a,i)=>'<button type="button" data-quizanswer="'+id+'" data-choice="'+i+'" '+(run.checked?'disabled':'')+' class="'+(run.checked&&i===q[2]?'primary':'')+'">'+esc(a)+'</button>').join('')+(run.checked?'<div class="quizfeedback"><b>'+(run.answers[run.i]===q[2]?'Poprawnie.':'Niepoprawnie.')+'</b> '+esc(q[3])+'</div><button type="button" class="primary" data-quiznext="'+id+'">'+(run.i===m.quiz.length-1?'Zobacz wynik':'Następne pytanie')+'</button>':'')+(saved?'<small>Ostatni wynik: '+saved.score+' / '+saved.total+'</small>':'');}
function paintAllQuizzes(){document.querySelectorAll('[data-quizbox]').forEach(x=>paintQuiz(x.dataset.quizbox))}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(d.quizanswer){const id=d.quizanswer,r=quizRun(id),m=academyMaterials[id],choice=Number(d.choice);if(!r.checked&&r.i<m.quiz.length&&Number.isInteger(choice)&&choice>=0&&choice<m.quiz[r.i][1].length){const next={i:r.i,answers:r.answers.concat(choice),checked:true};if(storeQuizRun(id,next)){refreshLessonStatus(id);paintQuiz(id)}}return}
if(d.quiznext){const id=d.quiznext,r=quizRun(id),m=academyMaterials[id];if(!r.checked)return;const next={i:r.i+1,answers:r.answers.slice(),checked:false};if(next.i===m.quiz.length){pauseStudy();const score=next.answers.filter((a,i)=>a===m.quiz[i][2]).length;const ok=labWrite(l=>{l.quizzes=l.quizzes||{};l.quizzes[id]={score,total:m.quiz.length,date:new Date().toISOString(),answers:next.answers.slice()};autoQuizResult(l,id,l.quizzes[id]);if(l.quizDrafts)delete l.quizDrafts[id]});if(!ok)return;quizRuns[id]=next;quizSync?.retry()}else if(!storeQuizRun(id,next))return;refreshLessonStatus(id);paintQuiz(id);return}
if(d.quizretry){const id=d.quizretry,r=quizRun(id),q=labState().quizzes?.[id];if(r.i===academyMaterials[id].quiz.length&&q){if(!quizSync?.confirmed(id,q))save();quizSync?.retry();updateQuizSync()}return}
if(d.quizreset){const id=d.quizreset;if(storeQuizRun(id,{i:0,answers:[],checked:false}))paintQuiz(id)}
});

const clock=studyClock(()=>Date.now(),(id,ms)=>{
 const date=localDay()
 return labWrite(l=>{
   let row=l.sessions.find(x=>x.source==='timer'&&x.date===date&&x.topic===id)
   if(!row){row={source:'timer',topic:id,date,ms:0};l.sessions.push(row)}
   row.ms=sessionMs(row)+ms
   row.minutes=Number((row.ms/60000).toFixed(5))
 },true)
})
const studyLabel=stats=>(stats.estimate?'≈ ':'')+studyDuration(stats.total+clock.pending)
function studySummary(){
 const l=labState(),stats=studyStats(l)
 return '<strong>'+studyLabel(stats)+'</strong> · testy ukończone: '+Object.keys(l.quizzes||{}).length+
  ' · po praktyce: '+labLessons.filter(learned).length+' / '+labLessons.length+
  '<p class="notice">Zarejestrowano '+studyDuration(stats.recorded+clock.pending)+
  (stats.estimate?' · szacunek sprzed aktualizacji: '+stats.estimates.map(x=>esc(x.id)+' ≈ '+studyDuration(x.ms)).join(', ')+'. Uwzględniamy zamknięte odcinki do 30 min. Ręczny wpis z tego dnia zastępuje jego szacunki.':'')+'</p>'
}
function sessionRows(){
 return labState().sessions.slice().reverse().map(x=>'<p>'+esc(x.date)+' · '+esc(x.topic)+' · '+studyDuration(sessionMs(x))+(x.source==='timer'?' · automatycznie':' · ręcznie')+'</p>').join('')
}
function paintClock(){
 const box=document.querySelector('[data-clock]')
 if(!box)return
 const id=clock.id
 const row=id?document.querySelector('[data-lesson="'+id+'"]'):null
 const ms=labState().sessions.reduce((sum,x)=>sum+(x.source==='timer'&&x.topic===id?sessionMs(x):0),0)+clock.pending
 box.textContent=id?'Lekcja '+id+' · '+studyDuration(ms)+(clock.active?' · pomiar trwa':' · pauza'):'Otwórz lekcję, aby uruchomić pomiar.'
 const toggle=document.querySelector('[data-clocktoggle]')
 toggle.hidden=!row||lessonView!==id
 toggle.textContent=clock.active?'Pauza':'Wznów pomiar'
 const summary=document.querySelector('[data-study-total]')
 if(summary)summary.innerHTML=studySummary()
 for(const other of document.querySelectorAll('[data-elapsed][data-live]')){
   if(other.closest('[data-lesson]')!==row){other.textContent='';delete other.dataset.live}
 }
 const stamp=row?.querySelector('[data-elapsed]')
 if(stamp)stamp.dataset.live='1'
 if(stamp)stamp.textContent=studyDuration(ms)+(clock.active?' · pomiar trwa':' · pauza')
 const log=document.querySelector('[data-session-list]')
 if(log&&log.dataset.version!==String(labState().sessions.reduce((n,x)=>n+sessionMs(x),0))){
   log.innerHTML=sessionRows()
   log.dataset.version=String(labState().sessions.reduce((n,x)=>n+sessionMs(x),0))
 }
}
let held=''
function pauseStudy(manual=false){
 if(manual)held=clock.id
 clock.pause()
 paintClock()
}
function startStudy(row){
 if(labPage!=='academy'||document.hidden||!row||row.dataset.lesson!==lessonView||document.querySelector('dialog[open]'))return
 if(clock.id!==row.dataset.lesson){
   pauseStudy()
   held=''
 }
 if(held===row.dataset.lesson)return
 clock.start(row.dataset.lesson)
 paintClock()
}
function leaveStudy(){
 if(clock.id){pauseStudy();clock.reset()}
 held=''
}
document.addEventListener('toggle',e=>{
 const row=e.target
 if(labPage!=='academy'||!row.isConnected)return
 if(row.matches('dialog[open]'))pauseStudy()
},true)
function activity(e){
 if(labPage!=='academy'||e.target.closest?.('[data-clocktoggle]'))return
 const row=e.target.closest?.('[data-lesson]')
 if(row)startStudy(row)
}
for(const type of ['pointerdown','keydown','input','wheel','touchmove'])document.addEventListener(type,activity,{capture:true,passive:true})
document.addEventListener('click',e=>{
 if(e.target.closest('[data-clocktoggle]')){
   if(clock.active)pauseStudy(true)
   else {held='';startStudy(document.querySelector('[data-lesson="'+clock.id+'"]'))}
 }
})
function suspend(){
 if(clock.active){pauseStudy();quizSync?.retry?.()}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
window.addEventListener?.('blur',suspend)
window.addEventListener?.('pagehide',suspend)
window.setInterval?.(()=>{
 if(!clock.active)return
 if(document.hidden||labPage!=='academy'||document.querySelector('dialog[open]'))return suspend()
 clock.tick()
 paintClock()
},1000)
const mentor=academyMentor({labState,labWrite,autoStartLesson,refreshLessonStatus,progressFor,labLessons,curriculum,esc,labStatuses,localDay,allowed:()=>quizSync?.canMentor?.(),projectContext:mentorProjectContext});
function academyPlusWeek(l){
 const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Warsaw'});
 const monday=new Date(day+'T12:00:00Z');monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));
 const first=monday.toISOString().slice(0,10);
 const sessions=l.sessions.filter(x=>typeof x.date==='string'&&x.date.slice(0,10)>=first&&x.date.slice(0,10)<=day);
 return {first,day,ms:sessions.reduce((n,x)=>n+sessionMs(x),0),days:new Set(sessions.filter(x=>sessionMs(x)>0).map(x=>x.date.slice(0,10))).size}
}
function academyPlusReview(l){
 const result=[];
 for(const [id,q] of Object.entries(l.quizzes||{})){
  const m=academyMaterials[id],lesson=labLessons.find(x=>x.id===id);
  if(!m||!lesson||!Array.isArray(q?.answers)||q.answers.length!==m.quiz.length||!validQuizAnswers(id,q.answers))continue;
  const wrong=m.quiz.map((question,i)=>({question,i})).filter(({question,i})=>q.answers[i]!==question[2]);
  if(wrong.length)result.push({id,title:lesson.title,wrong,total:m.quiz.length});
 }
 return result.sort((a,b)=>b.wrong.length/b.total-a.wrong.length/a.total||a.id.localeCompare(b.id,'pl',{numeric:true}))
}
function academyPlusStats(){
 const l=labState(),w=academyPlusWeek(l),target=6*3600000,review=academyPlusReview(l);
 const quiz=Object.entries(l.quizzes||{}).filter(([id,q])=>academyMaterials[id]&&Number.isFinite(q?.score)&&Number.isFinite(q?.total)&&q.total>0&&q.score>=0&&q.score<=q.total);
 const correct=quiz.reduce((n,[,q])=>n+q.score,0),total=quiz.reduce((n,[,q])=>n+q.total,0);
 const hours=(w.ms/3600000).toLocaleString('pl-PL',{maximumFractionDigits:2});
 const sectors=curriculum.map(s=>{const lessons=s.lessons.filter(x=>x.id!=='1.0'),practical=lessons.filter(learned).length,started=lessons.filter(x=>progressFor(x.id).status&&progressFor(x.id).status!==labStatuses[0]).length;return '<div style="margin:12px 0"><strong>'+esc(s.name)+'</strong><small> · rozpoczęte '+started+'/'+lessons.length+' · status praktyki '+practical+'/'+lessons.length+'</small>'+progressBar(practical,lessons.length)+'</div>'}).join('');
 const repetitions=review.map(r=>'<details class="labcard"><summary>'+esc(r.id+' · '+r.title)+' · '+r.wrong.length+' błędów</summary>'+r.wrong.map(({question})=>'<details><summary>'+esc(question[0])+'</summary><p>Poprawna odpowiedź: '+esc(question[1][question[2]])+'</p><p>'+esc(question[3]||'')+'</p></details>').join('')+'<button type="button" data-nextlesson="'+esc(r.id)+'">Otwórz lekcję / powtórz test</button></details>').join('');
 const projects=l.records.projects.filter(p=>!closed(p)&&linkedLessons(p).length).map(p=>({p,c:coverage(p),review:planReviewValid(p)})).sort((a,b)=>Number(b.c.kind==='full'&&b.review)-Number(a.c.kind==='full'&&a.review));
 const practice=projects.map(({p,c,review})=>'<div class="labcard"><strong>'+esc(p.title)+'</strong><p>'+esc(c.label)+(review?' · karta techniczna zatwierdzona':' · wymaga weryfikacji technicznej')+'</p>'+(c.gaps.length?'<small>Braki: '+c.gaps.slice(0,4).map(x=>esc(x.name)+' ('+fmtQty(x.missing)+' '+esc(x.unit)+')').join(', ')+(c.gaps.length>4?' …':'')+'</small>':'')+'<p>Powiązane lekcje: '+esc(linkedLessons(p).map(x=>typeof x==='string'?x:x.id||'').filter(Boolean).join(', '))+'</p><button type="button" data-jumpbom="'+l.records.projects.indexOf(p)+'">Szczegóły projektu</button></div>').join('');
 return '<section class="pane"><h2>AI Academy Plus</h2><p>Cel tygodnia: <strong>'+hours+' / 6 h</strong> · '+w.days+' dni nauki</p>'+progressBar(Math.min(w.ms,target),target)+'<small>Tydzień od '+esc(w.first)+' · tylko zarejestrowany czas, bez szacunków. Plan: 5–8 h tygodniowo.</small><p>Ostatnie zapisane wyniki testów: '+(total?correct+'/'+total+' · '+Math.round(correct/total*100)+'%':'Brak wyników')+'</p><details class="labcard" open><summary>Mapa postępów · '+curriculum.length+' sektorów</summary><p>Statusy lekcji, nie niezależny pomiar kompetencji.</p>'+sectors+'</details><details class="labcard"><summary>Powtórki · '+review.reduce((n,x)=>n+x.wrong.length,0)+' błędnych odpowiedzi</summary><p>Na podstawie ostatniego zapisanego podejścia do każdego testu. Rozwiń pytanie, aby sprawdzić odpowiedź i uzasadnienie.</p>'+(repetitions||'<p>Brak błędów w zapisanych odpowiedziach lub brak ukończonych testów.</p>')+'</details><details class="labcard"><summary>Praktyka z magazynem · '+projects.length+' projektów</summary><p>Komplet materiałów nie zastępuje weryfikacji technicznej. Uwzględniono wolny stan, rezerwacje i pobrania projektu.</p>'+(practice||'<p>Brak otwartych projektów powiązanych z lekcjami.</p>')+'</details></section>'
}
function drawAcademy(){if(lessonView){drawDedicatedLesson();return}leaveStudy();const l=labState(),cnt=labLessons.filter(learned).length;let html=udHeader('academy','AI Academy','Lekcje, praktyka i Mentor Gemini',[['Praktyka',cnt+' / '+labLessons.length],['Sektory',curriculum.length],['Testy',Object.keys(l.quizzes||{}).length]])+academyPlusStats()+'<section class="labcard udStudyCard"><div class="labrow"><b data-clock>Otwórz lekcję, aby uruchomić pomiar.</b><button data-clocktoggle hidden>Pauza</button></div><div data-study-total>'+studySummary()+'</div><small>Pauza po 5 min bez aktywności lub po opuszczeniu okna. Dotknij treści lekcji, aby kontynuować.</small></section>'+mentor.overview()+academyProjectOverview()+'<details class="labcard"><summary>Materiały i test diagnostyczny · sektor 01</summary><button data-quizreport type="button">Kopiuj wynik testu 1.0 do ChatGPT</button><p>141 lekcji z teorią, przykładami, ćwiczeniami i testami.</p><button type="button" data-startacademy>Rozpocznij od testu 1.0</button></details><details class="labcard"><summary>00 · Program i harmonogram</summary><p>Grudzień 2026 – marzec 2027 · 5–8 h tygodniowo łącznie, bez sztywnych dat zaliczenia. RS-232 priorytetem, AES/EBU opcjonalnie. Jedna lekcja naraz; weryfikacja wiedzy i skracanie opanowanych treści.</p><p>25% teorii · 25% schematów i przykładów · 40% ćwiczeń · 10% sprawdzania wiedzy.</p><p>Grudzień: 01–02 i start 08. Styczeń: 03, ENV-01, start 04 i 07. Luty: 04–05, start 06. Marzec: 06–09 i integracja. Bezpieczeństwo i zrozumienie ponad tempo.</p><b>'+cnt+' / 141 przećwiczone lub opanowane</b>'+progressBar(cnt,141)+'<small>To liczba statusów, nie ocena kompetencji. Początkowo brak potwierdzonych postępów.</small></details><input id="lessonSearch" type="search" value="'+esc(lessonQuery)+'" placeholder="Szukaj ID lub tematu lekcji">';
const q=lessonQuery.toLocaleLowerCase('pl').trim();
for(const s of curriculum){let rows=s.lessons.filter(x=>!q||[x.id,x.title,x.desc].join(' ').toLocaleLowerCase('pl').includes(q));if(!rows.length)continue;let n=s.lessons.filter(learned).length;html+='<details class="labcard udSector" data-sector="'+s.id+'" '+(q||activeSector===s.id?'open':'')+'><summary><span class="udSectorNum">'+s.id+'</span><span class="udSectorName">'+esc(s.name)+'</span><span class="udSectorCount">'+n+'/'+s.lessons.length+'</span></summary>'+progressBar(n,s.lessons.length)+'<p class="notice">'+esc(s.projects||'')+'</p>'+rows.map(x=>{return '<button type="button" class="lablesson lessonRow" data-openlesson="'+x.id+'"><span><strong>'+x.id+' · '+esc(x.title)+(x.optional?' · opcjonalne':'')+'</strong><small>'+esc(lessonLabel(x.id))+'</small></span><span aria-hidden="true">›</span></button>'}).join('')+'<p class="notice">'+esc(s.links||'')+'</p></details>'}
html+='<div class="labcard"><h3>10 · Rejestr postępów i czasu</h3><div data-session-list>'+sessionRows()+'</div><p>Dodaj wyłącznie czas poza automatycznym pomiarem.</p><form id="studyTime" class="labform"><label>Data<input name="date" type="date" required></label><label>Minuty nauki<input name="minutes" type="number" min="1" max="1440" required></label><label>Temat / ID<input name="topic" required></label><button class="primary">Zapisz sesję</button></form><button data-report>Eksport rejestru lekcji</button></div><div class="labcard"><h3>11 · Wyposażenie i zakupy</h3><p>Sprzęt zaplanowany nie oznacza kupionego.</p><button data-labnav="shopping">Otwórz zakupy</button> <button data-labnav="inventory">Magazyn</button></div>';
$('labOther').innerHTML=html;paintAllQuizzes()}
const lessonTabs=[['theory','Teoria'],['diagram','Schematy'],['practice','Praktyka'],['quiz','Quiz'],['report','Raport']];
function lessonBackLabel(){
 const origin=views[lessonOrigin];
 return origin?.project?'Wróć do projektu':origin?.page==='home'?'Wróć do pulpitu':origin?.page==='toolkit'?'Wróć do komponentów':'Wróć do AI Academy';
}
function openDedicatedLesson(id,context=null,next=false){
 if(!labLessons.some(x=>x.id===id))return;
 const origin=next&&lessonOrigin!==null?lessonOrigin:cursor;
 pushView();dropCards();leaveStudy();selectedProject=null;
 lessonView=id;lessonTab='theory';lessonOrigin=origin;academyProjectId=context;
 showPage('academy');drawLab();
 if(!progressFor(id).status||progressFor(id).status===labStatuses[0]){
  if(labWrite(l=>autoStartLesson(l,id)))refreshLessonStatus(id);
 }
 startStudy(document.querySelector('[data-lesson="'+id+'"]'));
 window.scrollTo(0,0);
}
function closeDedicatedLesson(){
 if(lessonOrigin!==null&&lessonOrigin<cursor&&views[lessonOrigin])history.go(lessonOrigin-cursor);
 else navigateLab('academy');
}
function selectLessonTab(tab){
 if(!lessonTabs.some(([key])=>key===tab))return;
 lessonTab=tab;
 const root=document.querySelector('[data-lesson]');
 if(!root)return;
 root.querySelectorAll('[data-lesson-panel]').forEach(panel=>panel.hidden=panel.dataset.lessonPanel!==tab);
 root.querySelectorAll('[data-lessontab]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.lessontab===tab)));
}
function drawDedicatedLesson(){
 const x=labLessons.find(x=>x.id===lessonView);
 if(!x){lessonView=null;drawAcademy();return}
 const p=progressFor(x.id),index=labLessons.indexOf(x),next=labLessons[index+1],sector=curriculum.find(s=>s.lessons.includes(x));
 $('labOther').innerHTML='<section class="labcard lessonDetail" data-lesson="'+x.id+'"><header class="lessonHeader"><button type="button" data-lessonback>← '+esc(lessonBackLabel())+'</button><small>'+ (index+1)+' / '+labLessons.length+'</small></header>'+progressBar(index+1,labLessons.length)+'<p class="muted">'+esc(sector.name)+'</p><h2>'+esc(x.id+' · '+x.title)+'</h2><p data-statuslabel="'+x.id+'">'+esc(lessonLabel(x.id))+'</p><p>'+esc(x.desc)+'</p><div class="labrow"><b data-clock>Pomiar czasu nauki</b><button type="button" data-clocktoggle hidden>Pauza</button></div><div class="lessonTabs" role="group" aria-label="Treść lekcji">'+lessonTabs.map(([key,label])=>'<button type="button" data-lessontab="'+key+'" aria-pressed="false">'+label+'</button>').join('')+'</div>'+academyContent(x)+'<section data-lesson-panel="practice">'+academyLinkedPanel(x)+mentor.panel(x)+'</section><section data-lesson-panel="report"><p class="notice" data-quizsummary="'+x.id+'">'+esc(p.quizEvidence||'')+'</p><button type="button" data-lessonstart="'+x.id+'">Rozpocznij naukę</button>'+'<form class="labform" data-progress="'+x.id+'"><label>Status<select name="status">'+labStatuses.map(st=>'<option '+((p.status||labStatuses[0])===st?'selected':'')+'>'+st+'</option>').join('')+'</select></label><label>Data<input name="date" type="date" value="'+esc(p.date||'')+'"></label><label>Dowód zrozumienia / ćwiczenia i wyniki<textarea name="evidence" rows="3">'+esc(p.evidence||'')+'</textarea></label><label>Umiejętności, błędy i powtórki<textarea name="notes" rows="2">'+esc(p.notes||'')+'</textarea></label><label>Sprzęt, pliki i wersje<input name="files" value="'+esc(p.files||'')+'"></label><label>Następny krok<input name="next" value="'+esc(p.next||'')+'"></label><div class="editor-actions"><button class="primary" type="submit">Zapisz raport</button><button type="button" data-copylesson="'+x.id+'">Kopiuj temat do ChatGPT</button></div></form>'+'</section><div class="lessonFooter"><button type="button" class="primary" data-lessonfinish="'+x.id+'">Zakończ lekcję i wróć</button>'+(next?'<button type="button" data-lessonnext="'+next.id+'">Następna lekcja →</button>':'')+'</div></section>';
 selectLessonTab(lessonTab);paintAllQuizzes();paintClock();
}
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset;if(!d)return;
 if(d.openlesson)openDedicatedLesson(d.openlesson,academyProjectId);
 if(d.lessontab)selectLessonTab(d.lessontab);
 if(d.lessonback!==undefined)closeDedicatedLesson();
 if(d.lessonnext)openDedicatedLesson(d.lessonnext,academyProjectId,true);
});
const recordConfig={inventory:['Nazwa komponentu / narzędzia','Ilość, lokalizacja, parametry','Stan'],ideas:['Nazwa pomysłu','Opis, cel i inspiracje','Status'],projects:['Nazwa projektu','Zadania, wersje, komponenty, linki','Status'],knowledge:['Temat notatki','Treść, wzory, dokumentacja, linki','Kategoria'],printing:['Model / filament / wydruk','Materiał, ustawienia, link STL, wyniki','Status'],network:['Urządzenie / konfiguracja','IP, VLAN, porty, dokumentacja (bez haseł)','Status']};
function udHeader(key,title,desc,metrics=[]){
 return '<section class="udModule"><div class="udModuleMain"><span class="udModuleIcon">'+icon(key)+'</span><div><small>TECH LAB · '+esc(key==='academy'?'ROZWÓJ':key==='toolkit'?'ENGINEERING TOOLKIT':'WARSZTAT')+'</small><h2>'+esc(title)+'</h2><p>'+esc(desc)+'</p></div><button data-labnav="home" class="udBack" aria-label="Wróć do pulpitu">⌂ <span>Pulpit</span></button></div>'+(metrics.length?'<div class="udModuleStats">'+metrics.map(([label,value])=>'<div><small>'+esc(label)+'</small><strong>'+esc(String(value))+'</strong></div>').join('')+'</div>':'')+'</section>'
}
function udStatus(status){const type=({'Planowany':'queue','W trakcie':'active','Zakończony':'done','Anulowany':'cancelled'})[status]||'neutral';return '<small class="udStatus" data-state="'+type+'">'+esc(status||'Bez statusu')+'</small>'}
const tlKnowledgeCards=[["ESP32","GPIO i zasilanie","GPIO ESP32 pracują z logiką 3,3 V; nie podawaj 5 V na wejścia. Pinout zależy od konkretnej płytki. Sprawdź piny startowe, USB i pamięci w dokumentacji. Połącz masy układów, jeśli interfejs nie jest izolowany."],["ESP32","ESP32-S3 i ESP32-C3","S3: dwa rdzenie Xtensa, USB, warianty z PSRAM. C3: jeden rdzeń RISC-V, Wi-Fi i BLE. Przed podłączeniem sprawdź schemat płytki i dostępne GPIO; oznaczenie układu nie wystarcza do ustalenia pinoutu."],["Magistrale","I²C","SDA i SCL są liniami typu open-drain. Wymagają rezystorów podciągających do właściwego napięcia. Zacznij od 100 kHz, wspólnej masy i krótkich przewodów. Sprawdź adresy czujników i wyświetlacza; konflikt adresów wymaga zmiany adresu lub multipleksera."],["Magistrale","SPI","SCLK, MOSI, MISO, CS. Każdy układ zwykle ma osobny CS. Uzgodnij tryb CPOL/CPHA oraz częstotliwość. Sprawdź napięcie logiczne i kierunek sygnałów."],["Magistrale","UART i RS-232","UART logiczny 3,3 V nie jest elektrycznie zgodny z RS-232. Użyj MAX3232. Sprawdź TX/RX, GND, prędkość, parzystość, bity stopu oraz DTE/DCE. Nie podłączaj RS-232 bezpośrednio do GPIO."],["Magistrale","RS-485","Różnicowa transmisja po skrętce. Terminacja zwykle 120 Ω na obu fizycznych końcach magistrali, nie przy każdym urządzeniu. Sprawdź oznaczenia A/B producenta, polaryzację spoczynkową, sterowanie DE/RE i dopuszczalne napięcie wspólne."],["Elektronika","MOSFET i obciążenie indukcyjne","Do sterowania z GPIO wybierz MOSFET z gwarantowanym RDS(on) przy odpowiednim VGS, nie tylko niskim napięciem progowym. Przy silniku lub przekaźniku DC zastosuj właściwą ochronę przed przepięciem. Dodaj rezystor bramki i pull-down."],["Elektronika","Kondensatory i odsprzęganie","100 nF przy pinach zasilania układu; dodatkowa pojemność zależna od obciążenia i zaleceń producenta. Sprawdź ESR, napięcie znamionowe oraz polaryzację elektrolitów."],["Pomiary","Multimetr – bezpieczna kolejność","Napięcie mierz równolegle. Prąd mierz szeregowo z właściwym gniazdem i zakresem. Rezystancję i ciągłość mierz bez zasilania, po rozładowaniu kondensatorów. Po pomiarze prądu przełóż przewód do gniazda V/Ω."],["Zasilanie","Pierwsze uruchomienie prototypu","Sprawdź zwarcie zasilania przy wyłączonym układzie. Ustaw właściwe napięcie oraz rozsądny limit prądu, wyłącz wyjście zasilacza przed podłączeniem. Kontroluj polaryzację, prąd i temperaturę po włączeniu."],["Zasilanie","18650 i TP4056","TP4056 jest ładowarką pojedynczego ogniwa Li-ion 4,2 V, nie pełnym układem power-path. Dobierz prąd ładowania do ogniwa. Sprawdź zabezpieczenie, zgodność koszyka z długością ogniwa i wydajność przetwornicy. Nie ładuj uszkodzonych ogniw."],["Audio","I²S i MAX98357A","Typowe sygnały to BCLK, LRCLK/WS oraz DATA. Ustal kierunek danych, częstotliwość próbkowania i format. Wyjście głośnikowe wzmacniacza mostkowego nie jest wyjściem względem masy; nie zwieraj żadnego zacisku głośnika do GND."],["Audio","AES3 i linia 100 V","AES3 to cyfrowy interfejs audio, zwykle symetryczny 110 Ω. Linia głośnikowa 100 V to wysokonapięciowy sygnał mocy, nie sygnał cyfrowy ani liniowy. Pomiar impedancji linii wykonuj po odłączeniu wzmacniacza odpowiednim miernikiem AC."],["Sieci","VLAN i PoE","VLAN 802.1Q rozdziela domeny warstwy drugiej. Port access zwykle przenosi ruch nieoznaczony, trunk – oznaczony. PVID określa przypisanie ramek nieoznaczonych. PoE dobieraj według standardu, limitu portu i budżetu switcha; pasywne PoE nie jest równoważne 802.3af/at."]];
/* Private PDF attachments in the existing knowledge record list. */
const TLKnowledgePDF=(()=>{
 const filename=/^[A-Za-z0-9][A-Za-z0-9_.-]{0,180}\.pdf$/i;
 function valid(p){return !!p&&typeof p==='object'&&filename.test(p.name||'')&&Number.isSafeInteger(p.size)&&p.size>0&&p.size<=1048576&&Number.isSafeInteger(p.pages)&&p.pages>0&&typeof p.base64==='string'&&p.base64.length===4*Math.ceil(p.size/3)&&p.base64.startsWith('JVBERi0')&&/^[A-Za-z0-9+/]+={0,2}$/.test(p.base64)}
 function bytes(p){if(!valid(p))throw Error('Nieprawidłowy załącznik PDF');const raw=atob(p.base64);if(raw.length!==p.size||!raw.startsWith('%PDF-'))throw Error('Niekompletny plik PDF');return Uint8Array.from(raw,x=>x.charCodeAt(0))}
 function card(r,i){const p=r.attachment;if(!valid(p))return '';return '<article class="labcard udRecord" data-tlknowledge><div class="udRecordHead"><span class="udMiniIcon">'+icon('knowledge')+'</span>'+udStatus(r.status)+'</div><h3>'+esc(r.title)+'</h3><p>'+esc(r.detail||'')+'</p><p class="muted">PDF · '+p.pages+' str. · '+Math.ceil(p.size/1024)+' KB · '+esc(p.name)+'</p><div class="editor-actions"><button type="button" class="primary" data-kpdf="view" data-kpdfid="'+esc(r.id)+'">Otwórz PDF</button><button type="button" data-kpdf="download" data-kpdfid="'+esc(r.id)+'">Pobierz PDF</button>'+(typeof navigator.share==='function'?'<button type="button" data-kpdf="share" data-kpdfid="'+esc(r.id)+'">Udostępnij / Zapisz w Plikach</button>':'')+'<button type="button" data-editrecord="'+i+'">Edytuj opis</button><button type="button" class="danger" data-delrecord="'+i+'">Usuń</button></div></article>'}
 function anchor(blob,name,mode){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;if(mode==='view'){a.target='_blank';a.rel='noopener noreferrer'}else a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),300000)}
 async function open(p,mode){const blob=new Blob([bytes(p)],{type:'application/pdf'});if(mode==='share'&&typeof navigator.share==='function'&&typeof File==='function'){const f=new File([blob],p.name,{type:'application/pdf'});if(typeof navigator.canShare==='function'&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:p.name});return}catch(e){if(e.name==='AbortError')return;throw e}}}anchor(blob,p.name,mode==='view'?'view':'download')}
 return {valid,bytes,card,open};
})();
document.addEventListener('click',async e=>{const b=e.target.closest('button[data-kpdf]');if(!b||labPage!=='knowledge')return;const r=labState().records.knowledge.find(x=>x.id===b.dataset.kpdfid);try{await TLKnowledgePDF.open(r?.attachment,b.dataset.kpdf)}catch(e){alert('Nie udało się otworzyć PDF: '+e.message)}});
function knowledgeLibrary(){const docs=labState().records.knowledge.map((r,i)=>TLKnowledgePDF.card(r,i)).filter(Boolean);return '<section class="pane"><h2>Biblioteka elektroniki</h2><p>Materiały techniczne · '+tlKnowledgeCards.length+' kart · '+docs.length+' PDF</p><label>Szukaj w bibliotece<input id="tlKnowledgeSearch" type="search" placeholder="np. RS-232, MOSFET, ESP32"></label><div id="tlKnowledgeDocs">'+(docs.length?'<h3>Dokumenty PDF</h3><div class="records">'+docs.join('')+'</div>':'')+'</div><div id="tlKnowledgeCards">'+tlKnowledgeCards.map(([cat,title,body])=>'<details class="labcard" data-tlknowledge><summary><strong>'+esc(title)+'</strong> · '+esc(cat)+'</summary><p>'+esc(body)+'</p></details>').join('')+'</div><p class="muted">Poniżej znajdują się Twoje własne notatki.</p></section>'}
document.addEventListener('input',e=>{if(e.target.id!=='tlKnowledgeSearch')return;const q=e.target.value.trim().toLocaleLowerCase('pl');for(const card of document.querySelectorAll('[data-tlknowledge]'))card.hidden=!card.textContent.toLocaleLowerCase('pl').includes(q)});
function printLabRows(){return stockRows().filter(z=>z.unit==='g'&&/filament|petg|pla|abs|asa|tpu/i.test(z.name))}
function printLabPanel(){
 const rows=printLabRows(),history=Array.isArray(labState().printRuns)?labState().printRuns:[];
 const grams=history.reduce((n,x)=>n+Number(x.grams||0),0),cost=history.reduce((n,x)=>n+Number(x.cost||0),0);
 return '<section class="pane"><h2>Druk 3D Lab · Bambu Lab A1</h2><p>256 × 256 × 256 mm · bez AMS · ręczna zmiana kolorów</p><p><strong>'+history.length+'</strong> wydruków · '+fmtQty(grams)+' g zużycia · '+money(cost)+' kosztów materiału i energii</p><h3>Filament w magazynie</h3>'+(rows.map(z=>'<p>'+esc(z.name)+' · <b>'+fmtQty(z.available)+' g wolne</b> · '+money(z.cost*1000)+'/kg</p>').join('')||'<p>Brak przyjętego filamentu. Zakup nie jest jeszcze stanem magazynowym.</p>')+'<button type="button" data-labnav="inventory">Magazyn</button> <button type="button" data-printcalc>Istniejący kalkulator kosztu wydruku</button></section><section class="pane"><h3>Zarejestruj wydruk</h3><p>Zużycie obejmuje podpory, odpady i nieudane wydruki. Zapis odejmuje filament z wolnego stanu magazynu.</p><form id="tlPrintRun" class="labform"><label>Nazwa modelu<input name="title" required maxlength="200"></label><label>Filament<select name="key" required><option value="">Wybierz przyjęty filament</option>'+rows.filter(z=>z.available>0).map(z=>'<option value="'+esc(z.key)+'">'+esc(z.name)+' · '+fmtQty(z.available)+' g</option>').join('')+'</select></label><label>Masa łącznie (g)<input name="grams" type="number" min="0.001" max="100000" step="0.001" required></label><label>Czas (h)<input name="hours" type="number" min="0" max="1000" step="0.01" value="1" required></label><label>Średnia moc (W, szacunek)<input name="watts" type="number" min="0" max="2000" step="1" value="100" required></label><label>Energia (zł/kWh)<input name="rate" type="number" min="0" max="20" step="0.01" value="1.2" required></label><label>Wynik<select name="result"><option>Udany</option><option>Nieudany</option><option>Test</option></select></label><label>Ustawienia / uwagi<textarea name="notes" maxlength="2000" rows="3" placeholder="Warstwa, dysza, temperatura, podpory"></textarea></label><button class="primary" '+(rows.some(z=>z.available>0)?'':'disabled')+'>Zapisz i rozlicz filament</button></form></section><section class="pane"><h3>Historia wydruków</h3>'+(history.slice().reverse().map(x=>'<div class="labcard"><h3>'+esc(x.title)+'</h3><small>'+esc(x.date?.slice(0,10))+' · '+esc(x.result)+'</small><p>'+esc(x.material)+' · '+fmtQty(x.grams)+' g · '+x.hours+' h · '+money(x.cost)+'</p><p style="white-space:pre-wrap">'+esc(x.notes||'')+'</p></div>').join('')||'<p>Brak wydruków.</p>')+'</section><section class="pane"><h3>Profile materiałów – wskazówki</h3><p>PLA/PLA+: zacznij od profilu producenta; dobre do prototypów. PETG: odporniejszy na temperaturę, wymaga kontroli wilgotności i przyczepności. Używaj profili Bambu Studio właściwych dla konkretnego filamentu i płyty. Nie traktuj temperatur jako uniwersalnych.</p><p>Modele, linki STL oraz własne notatki zapisuj w dotychczasowym rejestrze poniżej.</p></section>'
}
document.addEventListener('click',e=>{if(!e.target.closest('[data-printcalc]'))return;toolkitTab='calc';toolkitCalc='print';navigateLab('toolkit')});
document.addEventListener('submit',e=>{
 const f=e.target;if(f.id!=='tlPrintRun')return;e.preventDefault();
 const p=Object.fromEntries(new FormData(f)),z=printLabRows().find(x=>x.key===p.key),g=Number(p.grams),h=Number(p.hours),w=Number(p.watts),r=Number(p.rate);
 if(!z||!validProjectQty(g)||g>100000||g>z.available||!p.title.trim()||![h,w,r,z.cost].every(n=>Number.isFinite(n)&&n>=0)||h>1000||w>2000||r>20){alert('Sprawdź dane i wolny stan filamentu.');return}
 const date=new Date().toISOString(),id=crypto.randomUUID(),title=p.title.trim().slice(0,200),cost=Math.round((g*z.cost+h*w/1000*r)*100)/100;
 if(labWrite(l=>{if(!Array.isArray(l.printRuns))l.printRuns=[];l.printRuns.push({id,title,date,key:z.key,material:z.name,grams:g,hours:h,watts:w,rate:r,cost,result:p.result,notes:p.notes.slice(0,2000)});stockState().moves.push({type:'use',qty:g,key:z.key,name:z.name,project:'@print-'+id,cost:z.cost,note:'Wydruk: '+title,date})}))drawRecords()
});
function networkLabData(l=labState()){
 const n=l.networkLab;
 return n&&Array.isArray(n.devices)&&Array.isArray(n.ports)?n:{devices:[],ports:[]}
}
function networkLabIP(v){return v===''||v.split('.').length===4&&v.split('.').every(x=>/^\d{1,3}$/.test(x)&&Number(x)<=255&&String(Number(x))===x)}
function networkLabVlan(v,blank=false){return blank&&v===''||/^\d+$/.test(v)&&Number(v)>=1&&Number(v)<=4094}
function networkLabPanel(){
 const n=networkLabData(),ports=n.ports,devices=n.devices,watts=ports.reduce((sum,p)=>sum+Number(p.watts||0),0);
 const dups=devices.filter(d=>d.ip&&devices.some(x=>x.id!==d.id&&x.ip===d.ip));
 const portCards=Array.from({length:8},(_,i)=>{const p=ports.find(x=>x.port===i+1),d=devices.find(x=>x.id===p?.device);return '<div class="labcard"><strong>Port '+(i+1)+'</strong><small> · '+(i<4?'PoE+':'Ethernet')+'</small><p>'+esc(d?.name||'Nie przypisano')+'</p><p>'+esc(p?.mode||'Nie skonfigurowano')+(p?' · PVID '+esc(p.pvid)+(p.tags?' · tagged '+esc(p.tags):''):'')+'</p><small>'+Number(p?.watts||0)+' W PSE</small></div>'}).join('');
 return '<section class="pane"><h2>Network Lab</h2><p>Plan i dokumentacja sieci domowej · bez automatycznej zmiany konfiguracji urządzeń.</p><h3>Topologia logiczna</h3><div class="labcard"><strong>Internet → TP-Link Archer → Zyxel GS1200-8HPv3</strong><p>Router pozostaje w sieci. Switch: planowane 8 portów GbE, 4 PoE+, 68 W budżetu.</p><p>Urządzenia poniżej są przypisywane ręcznie; nie jest to wykryta topologia ani stan online.</p></div><h3>Mapa portów – plan</h3><p>PoE: '+watts.toLocaleString('pl-PL')+' / 68 W (zadeklarowany przydział PSE)</p>'+progressBar(Math.min(watts,68),68)+(watts>68?'<p role="alert">Przekroczony planowany budżet PoE.</p>':'')+'<div class="records">'+portCards+'</div><button type="button" data-netcalc="poe">Kalkulator PoE</button> <button type="button" data-netcalc="subnet">Kalkulator IPv4 / CIDR</button></section><section class="pane"><h3>Urządzenia i adresacja</h3>'+(dups.length?'<p role="alert">Powtarzające się adresy IPv4: '+esc([...new Set(dups.map(d=>d.ip))].join(', '))+'. Sprawdź konflikt lub rozdzielenie sieci.</p>':'')+'<form class="labform" id="tlNetDevice"><input type="hidden" name="id"><label>Nazwa<input name="name" required maxlength="120"></label><label>Typ<select name="kind"><option>Router</option><option>Switch</option><option>Access point</option><option>Serwer</option><option>ESP32 / IoT</option><option>Komputer</option><option>Inne</option></select></label><label>IPv4 (opcjonalnie)<input name="ip" placeholder="192.168.1.10" maxlength="15"></label><label>VLAN (opcjonalnie)<input name="vlan" type="number" min="1" max="4094" step="1"></label><label>Uwagi (bez haseł i kluczy)<textarea name="notes" rows="2" maxlength="500"></textarea></label><button class="primary">Zapisz urządzenie</button><button type="button" data-netcancel>Wyczyść formularz</button></form><div class="records">'+(devices.map(d=>'<div class="labcard"><h3>'+esc(d.name)+'</h3><p>'+esc(d.kind)+' · IP '+esc(d.ip||'—')+' · VLAN '+esc(d.vlan||'—')+'</p><p>'+esc(d.notes)+'</p><button type="button" data-netedit="'+esc(d.id)+'">Edytuj</button> <button type="button" data-netdelete="'+esc(d.id)+'">Usuń</button></div>').join('')||'<p>Brak zarejestrowanych urządzeń.</p>')+'</div></section><section class="pane"><h3>Konfiguracja portów – plan</h3><form id="tlNetPort" class="labform"><label>Port<select name="port">'+Array.from({length:8},(_,i)=>'<option>'+(i+1)+'</option>').join('')+'</select></label><label>Urządzenie<select name="device"><option value="">Brak przypisania</option>'+devices.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.name)+'</option>').join('')+'</select></label><label>Tryb<select name="mode"><option value="access">Access</option><option value="trunk">Trunk / hybrid</option></select></label><label>PVID<input type="number" name="pvid" value="1" min="1" max="4094" required></label><label>Tagged VLAN (po przecinku, tylko trunk/hybrid)<input name="tags" maxlength="200" placeholder="10,20,30"></label><label>Przydział PoE PSE (W)<input name="watts" type="number" min="0" max="30" step="0.1" value="0" required></label><button class="primary">Zapisz port</button><button type="button" data-netclearport>Usuń plan portu</button></form><p>Najpierw zachowaj dostęp administracyjny do switcha. Nie wprowadzaj VLAN ani PoE bez sprawdzenia instrukcji urządzeń.</p></section><section class="pane"><h3>Notatki i dokumentacja</h3><p>Dotychczasowe wpisy znajdziesz poniżej. Nie zapisuj haseł, tokenów ani kluczy VPN.</p></section>'
}
function networkLabSetPort(f){const p=networkLabData().ports.find(x=>x.port===Number(f.elements.port.value));for(const [k,v] of Object.entries({device:p?.device||'',mode:p?.mode||'access',pvid:p?.pvid||1,tags:p?.tags||'',watts:p?.watts||0}))f.elements[k].value=v}
document.addEventListener('change',e=>{if(e.target.form?.id==='tlNetPort'&&e.target.name==='port')networkLabSetPort(e.target.form)});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.netcalc){toolkitTab='calc';toolkitCalc=d.netcalc;navigateLab('toolkit');return}
 if(d.netcancel!==undefined){const f=$('tlNetDevice');if(f){f.reset();f.elements.id.value=''}return}
 if(d.netedit){const x=networkLabData().devices.find(x=>x.id===d.netedit),f=$('tlNetDevice');if(x&&f){for(const k of ['id','name','kind','ip','vlan','notes'])f.elements[k].value=x[k]||'';f.scrollIntoView({block:'start'});f.elements.name.focus()}return}
 if(d.netdelete){if(!confirm('Usunąć urządzenie oraz jego przypisania do portów?'))return;if(labWrite(l=>{const n=networkLabData(l);l.networkLab={devices:n.devices.filter(x=>x.id!==d.netdelete),ports:n.ports.map(p=>p.device===d.netdelete?{...p,device:'',watts:0}:p)}}))drawRecords();return}
 if(d.netclearport!==undefined){const f=$('tlNetPort');if(!f)return;const port=Number(f.elements.port.value);if(labWrite(l=>{const n=networkLabData(l);l.networkLab={...n,ports:n.ports.filter(p=>p.port!==port)}}))drawRecords()}
});
document.addEventListener('submit',e=>{
 const f=e.target;if(!['tlNetDevice','tlNetPort'].includes(f.id))return;e.preventDefault();
 const p=Object.fromEntries(new FormData(f)),n=networkLabData();
 if(f.id==='tlNetDevice'){
  const name=p.name.trim(),ip=p.ip.trim(),vlan=p.vlan.trim();
  if(!name||!networkLabIP(ip)||!networkLabVlan(vlan,true)){alert('Sprawdź nazwę, IPv4 i VLAN (1–4094).');return}
  if(p.id&&!n.devices.some(x=>x.id===p.id)){alert('Urządzenie zostało zmienione. Odśwież formularz.');return}
  const x={id:p.id||crypto.randomUUID(),name:name.slice(0,120),kind:p.kind,ip,vlan:vlan?String(Number(vlan)):'',notes:p.notes.slice(0,500)};
  if(labWrite(l=>{l.networkLab={...n,devices:[...n.devices.filter(y=>y.id!==x.id),x]}}))drawRecords();
 }else{
  const port=Number(p.port),watts=Number(p.watts),tags=p.tags.trim()?p.tags.split(',').map(x=>x.trim()):[];
  if(!Number.isInteger(port)||port<1||port>8||!networkLabVlan(p.pvid)||!tags.every(x=>networkLabVlan(x))||!['access','trunk'].includes(p.mode)||(p.mode==='access'&&tags.length)||!Number.isFinite(watts)||watts<0||watts>(port<=4?30:0)||(p.device&&!n.devices.some(x=>x.id===p.device))){alert('Sprawdź port, VLAN, tryb oraz limit PoE.');return}
  const x={port,device:p.device,mode:p.mode,pvid:String(Number(p.pvid)),tags:[...new Set(tags.map(v=>String(Number(v))))].join(','),watts};
  if(labWrite(l=>{l.networkLab={...n,ports:[...n.ports.filter(y=>y.port!==port),x]}}))drawRecords()
 }
});
function drawRecords(){if(labPage==='inventory'){drawStock();return;}const cfg=recordConfig[labPage],mod=labModules.find(x=>x[0]===labPage),rows=labState().records[labPage];$('labOther').innerHTML=(labPage==='knowledge'?knowledgeLibrary():labPage==='printing'?printLabPanel():labPage==='network'?networkLabPanel():'')+udHeader(labPage,mod[1],mod[2],labPage==='projects'?Object.keys(projectLabels).map(k=>[projectLabels[k],rows.filter(x=>projectGroup(x)===k).length]):[['W rejestrze',rows.length]])+'<div class="listHead"><strong>'+rows.length+' w rejestrze</strong><button class="primary" data-entry>+ Dodaj pozycję</button></div><dialog id="entryDialog"><form class="labform" id="recordForm"><h3 id="entryTitle">Dodaj pozycję</h3><input name="id" type="hidden"><label>'+cfg[0]+'<input name="title" required maxlength="200"></label><label>'+cfg[1]+'<textarea name="detail" rows="4"></textarea></label><label>'+cfg[2]+''+(labPage==='projects'?'<select name="status" required><option value="Planowany">Kolejka</option><option value="W trakcie">W trakcie</option><option value="Zakończony">Zamknięte</option><option value="Anulowany">Anulowane</option></select>':'<input name="status">')+'</label><div class="editor-actions"><button class="primary">Zapisz</button><button type="button" data-clearrecord>Anuluj edycję</button></div></form></dialog>'+recordsView(rows,(x,i)=>labPage==='knowledge'&&TLKnowledgePDF.valid(x.attachment)?'':'<div class="labcard udRecord"><div class="udRecordHead"><span class="udMiniIcon">'+icon(labPage)+'</span>'+udStatus(x.status)+'</div><h3>'+esc(x.title)+'</h3>'+(labPage==='projects'?materialBadge(x)+planStatus(x)+(closed(x)&&holdings(x).length?'<p>'+(componentMode(x)==='loan'?'Nierozliczone komponenty':'Wbudowane komponenty')+'</p>':''):'')+'<p style="white-space:pre-wrap">'+esc(x.detail||'')+'</p><div class="editor-actions"><button data-editrecord="'+i+'">Edytuj</button><button class="danger" data-delrecord="'+i+'">Usuń</button>'+(labPage==='ideas'?'<button data-promote="'+i+'">Utwórz projekt</button>':'')+(labPage==='projects'?projectActions(x,i):'')+'</div></div>')+(rows.length?'':'<p class="muted">Brak zapisanych pozycji.</p>');if(labPage==='network'&&$('tlNetPort'))networkLabSetPort($('tlNetPort'))}
function drawDiagnostics(){
 const open=data.filter(d=>!state.done[d.id]&&!state.received[d.id]), counts={};
 for(const d of open){const k=sm(d).status;counts[k]=(counts[k]||0)+1}
 const latest=open.map(d=>sm(d).attempted).filter(x=>x&&Number.isFinite(Date.parse(x))).sort().pop();
 const sync=$('syncDetail')?.textContent||'Brak informacji',last=$('syncLast')?.textContent||'Brak informacji';
 $('labOther').innerHTML='<section class="pane"><div class="paneHead"><h2>Centrum diagnostyczne</h2><button data-labnav="home">Pulpit</button></div><p>TECH LAB 3.12.3 BETA · stan bieżącej sesji</p><p><strong>Połączenie:</strong> '+(navigator.onLine?'Online (stan przeglądarki)':'Offline')+'</p><p><strong>Synchronizacja:</strong> '+esc(sync)+'</p><small>'+esc(last)+'</small></section><section class="pane"><h2>Monitoring zakupów</h2><p>Ostatnia próba: '+esc(smDate(latest))+'</p><p>Pozycje otwarte: '+open.length+'</p>'+Object.entries(counts).map(([k,n])=>'<p>'+esc(smLabels[k]||k)+': <strong>'+n+'</strong></p>').join('')+'<button data-labnav="shopping">Przejdź do zakupów</button> <button data-diagrefresh>Odśwież wyniki</button></section><section class="pane"><h2>Dane warsztatu</h2><p>Katalog: '+data.length+' · Projekty: '+labState().records.projects.length+' · Magazyn: '+stockRows().length+'</p><p>Historia kopii zapasowych jest dostępna w ustawieniach konta.</p><button data-udsettings>Ustawienia konta</button></section>';
}
document.addEventListener('click',async e=>{if(!e.target.closest('[data-diagrefresh]'))return;await smRead();if(labPage==='diagnostics')drawDiagnostics()});
document.addEventListener('techlab-sync-status',()=>{if(labPage==='diagnostics')drawDiagnostics()});
window.addEventListener('online',()=>{if(labPage==='diagnostics')drawDiagnostics()});
window.addEventListener('offline',()=>{if(labPage==='diagnostics')drawDiagnostics()});
function drawLab(){paintNav();if(labPage==='diagnostics'){drawDiagnostics();return}if(labPage==='home')drawHome();else if(labPage==='academy')drawAcademy();else if(labPage==='toolkit')drawToolkit();else if(labPage!=='shopping')drawRecords()}
function downloadLab(name,body,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.labnav){navigateLab(d.labnav);return}if(d.copylesson){const x=labLessons.find(x=>x.id===d.copylesson),s=curriculum.find(s=>s.lessons.includes(x));const t='NAUKA- '+s.name+' | PROGRAM_MASTER v1.0 | Lekcja '+x.id+' – '+x.title+': '+x.desc+'\nProwadź jedną lekcję zgodnie z uzgodnioną metodyką. Na koniec przygotuj raport.';try{await navigator.clipboard.writeText(t);alert('Skopiowano temat lekcji. Wklej go w odpowiednim wątku ChatGPT.')}catch{prompt('Skopiuj temat lekcji:',t)}return}if(d.report!==undefined){pauseStudy();const report=labLessons.map(x=>({id:x.id,temat:x.title,status:progressFor(x.id).status||labStatuses[0],...progressFor(x.id)}));downloadLab('TECH_LAB_rejestr.json',JSON.stringify({program:'1.0',lessons:report,sessions:labState().sessions,quizzes:labState().quizzes||{}},null,2),'application/json');return}if(d.clearrecord!==undefined){$('recordForm').reset();$('recordForm').elements.id.value='';$('entryDialog').close();return}if(d.editrecord!==undefined){const x=labState().records[labPage][Number(d.editrecord)],f=$('recordForm');if(labPage==='projects')f.elements.status.disabled=x.status==='Rozmontowany';for(const k of ['id','title','detail','status'])f.elements[k].value=k==='status'&&labPage==='projects'?(x[k]||'Planowany'):(x[k]||'');$('entryTitle').textContent='Edytuj pozycję';openEntry();return}if(d.delrecord!==undefined){if(labPage==='projects'&&stockState().moves.some(m=>m.project===labState().records.projects[Number(d.delrecord)]?.id)){alert('Projekt ma historię magazynową. Zachowaj go w rejestrze.');return}if(confirm('Usunąć pozycję?')&&labWrite(l=>l.records[labPage].splice(Number(d.delrecord),1)))drawRecords();return}if(d.promote!==undefined){const x=labState().records.ideas[Number(d.promote)];if(labWrite(l=>l.records.projects.push({id:crypto.randomUUID(),title:x.title,detail:x.detail,status:'Planowany'})))navigateLab('projects');}});
document.addEventListener('input',e=>{if(e.target.id==='lessonSearch'){lessonQuery=e.target.value;const pos=e.target.selectionStart;drawAcademy();$('lessonSearch').focus();try{$('lessonSearch').setSelectionRange(pos,pos)}catch{}}});
document.addEventListener('submit',e=>{const f=e.target;if(f.dataset.progress){e.preventDefault();pauseStudy();const p=Object.fromEntries(new FormData(f));if(p.status!==labStatuses[0]&&p.status!==labStatuses[1]&&(!p.evidence.trim()||!p.date)){alert('Uzupełnij datę i dowód zrozumienia lub wykonania ćwiczeń.');return}if(labWrite(l=>l.progress[f.dataset.progress]={...l.progress[f.dataset.progress],...p})){TLStability.commitReportDefaults(f);refreshLessonStatus(f.dataset.progress);alert(lastSaveDurable?'Raport przygotowany do synchronizacji.':'Raport tylko w pamięci. Pobierz kopię i poczekaj na potwierdzenie synchronizacji.');}return}if(f.id==='studyTime'){e.preventDefault();const p=Object.fromEntries(new FormData(f));if(labWrite(l=>{l.sessions.push({...p,minutes:Number(p.minutes)});const id=p.topic.trim().match(/^\d+\.\d+\b/)?.[0];if(labLessons.some(x=>x.id===id))autoStartLesson(l,id)}))drawAcademy();return}if(f.id==='recordForm'){e.preventDefault();const p=Object.fromEntries(new FormData(f));p.title=p.title.trim();if(!p.title)return;if(labPage==='projects'){saveProjectEditor(p);return}if(labWrite(l=>{const rows=l.records[labPage],i=rows.findIndex(x=>x.id===p.id);if(i>=0)rows[i]={...rows[i],...p};else rows.push({...p,id:crypto.randomUUID()})}))drawRecords();}});
document.addEventListener('click',e=>{if(e.target.closest('[data-startacademy]')){openDedicatedLesson('1.0')}});

const reusableIds=new Set([8,9,10,11,29,30,31,32,35,36,38,54,66,67,74]);
const outsideStockIds=new Set([...reusableIds,39]);
function outsideStockName(name){return /lutownic|multimetr|suwmiark|gratownik|pilniki|pęset|zasilacz laboratoryj|drukark|bambu lab a1|analizator stanów|oscyloskop|trzecia ręka|mata silikonowa|mini\s*pc|\brouter\b|\bswitch\b(?!\s*(?:6|tact))|\bups\b|zyxel|rebel rb-830|yitranic|plato 170|black samurai/i.test(name||'')}
function stockEligible(d){return typeof d.stockEligible==='boolean'?d.stockEligible:(!outsideStockIds.has(Number(d.id))&&!outsideStockName(d.name))}
function eligibleKey(key){const matches=data.filter(d=>stockKey(d)===key);if(matches.length)return matches.some(stockEligible);const h=Object.values(purchaseHistory()).filter(x=>x.key===key);if(h.length)return h.some(x=>x.stockEligible!==false&&!outsideStockName(x.name)&&(!x.tool||x.stockEligible===true));return !outsideStockName(key.split('|')[0])}
function eligibleRecord(x){const matches=data.filter(d=>stockKey(d)===x.key);return matches.length?matches.some(stockEligible):eligibleKey(x.key)&&!x.tool}
function purchaseStockBadge(d){try{return stockPriceHistory(stockKey(d))+(pzLinked(d.id)?'<small>Powiązane PZ: '+Object.values(pzDocs()).filter(x=>!x.cancelledAt&&x.lines.some(l=>String(l.productId)===String(d.id))).map(x=>esc(x.number)).join(', ')+'</small>':'')+'<small>'+(stockEligible(d)?'Magazyn: materiał / komponent':'Poza magazynem: narzędzie / gotowe urządzenie')+'</small>'}catch{return ''}}

function stockState(){const l=labState();l.stock=l.stock||{receipts:{},manual:{},moves:[],bom:{},meta:{}};return l.stock}
function packOf(d){
 const raw=d.pack||stockUnits[d.id]||[1,'szt./zest.']
 const size=Number(raw[0])
 return [Number.isFinite(size)&&size>0?size:1,String(raw[1]||'szt./zest.')]
}
function packPlan(d){
 const [size,unit]=packOf(d)
 const requested=Number(d.required)
 const need=requested>0?requested:Number(d.qty)*size
 const count=Math.max(Number(d.qty)||0,Math.ceil(need/size-1e-10))
 return {size,unit,need,count,received:count*size,total:Math.round(d.price*count*100)/100}
}
function packLabel(d){
 const {size,unit,need,count,received}=packPlan(d)
 const u=unit==='szt./zest.'?(d.id===33?'g':'szt.'):esc(unit)
 const x=sm(d)
 const price=x.fresh?x.gross:d.price
 return '<small>'+count+' opak. × '+money(d.price)+' brutto · '+money(d.net)+' netto / opak.</small>'+
 (size>1?'<small>Potrzeba '+fmtQty(need)+' '+u+' · w opakowaniu '+fmtQty(size)+' '+u+' · razem '+fmtQty(received)+' '+u+' · '+(price/size).toLocaleString('pl-PL',{maximumFractionDigits:4})+' zł / '+u+'</small>':'')+
 (x.fresh?'<strong>Aktualnie za '+count+' opak. · '+money(price*count)+'</strong>':'')
}
function stockKey(d){return d.componentKey||String(d.name).trim().toLocaleLowerCase('pl')+'|'+(packOf(d)[1])}
function receipt(d){const p=packPlan(d);return {packs:p.count,key:stockKey(d),name:d.name,qty:p.received,unit:p.unit,cost:p.total/p.received,tool:reusableIds.has(d.id),date:new Date().toISOString()}}
function purchaseHistory(){const s=stockState();return s.purchaseHistory||(s.purchaseHistory={})}
function capturePurchaseHistory(){const h=purchaseHistory(),s=stockState();for(const d of data){const id=String(d.id);if(state.purchaseParts?.[id]||!state.done[id]||h[id])continue;const old=s.receipts[id],r=old||receipt(d);h[id]={packs:r.packs??packPlan(d).count,key:r.key,name:r.name,unit:r.unit,qty:r.qty,cost:r.cost,tool:r.tool,shop:d.shop,net:old?null:d.net/(packOf(d)[0]),purchaseDate:null,recordedAt:new Date().toISOString(),estimated:!!old,stockEligible:stockEligible(d)};} }
function stockRows(){const s=stockState(),rows=new Map();function add(x){if(!x.label&&!eligibleRecord(x))return;let z=rows.get(x.key);if(!z){z={key:x.key,name:x.name,unit:x.unit,tool:false,received:0,used:0,reserved:0,value:0};rows.set(x.key,z)}z.received+=x.qty;z.value+=x.qty*(x.cost||0)}Object.entries(s.receipts).forEach(([id,x])=>{if(!s.kits?.[id]&&((state.received[id]&&state.done[id])||!!state.purchaseParts?.[id]))add(x)});Object.values(s.manual).forEach(add);
 for(const batch of Object.values(s.splits||{}))for(const x of batch.rows)add(x)
 const parts=definedParts()
 for(const z of rows.values()){
  const x=parts.get(z.key),d=data.find(d=>stockKey(d)===z.key)
  z.cat=x?.cat||d?.cat||'Inne';z.spec=x?.spec||d?.spec;z.model=x?.model||d?.model;z.desc=d?.desc
 }
 for(const m of s.moves){const z=rows.get(m.key);if(!z)continue;if(m.type==='reserve')z.reserved+=m.qty;if(m.type==='release')z.reserved-=m.qty;if(m.type==='use')z.used+=m.qty;if(m.type==='return')z.used-=m.qty;}return [...rows.values()].map(z=>({...z,available:Math.round((z.received-z.used-z.reserved)*1000)/1000,onhand:z.received-z.used,cost:z.received?z.value/z.received:0,...(s.meta[z.key]||{})}));}
function syncReceipts(){const s=stockState();if(Object.keys(s.splits||{}).some(id=>!state.received[id]||!state.done[id]))return false;capturePurchaseHistory();for(const d of data){const id=String(d.id);if(state.purchaseParts?.[id])continue;if(stockEligible(d)&&state.received[id]&&state.done[id]&&!s.receipts[id]){s.receipts[id]={...receipt(d),...purchaseHistory()[id],date:new Date().toISOString()};const pic=s.meta[s.receipts[id].key]?.photo;if(pic&&!state.photos[id])state.photos[id]=pic;}if(!state.received[id]&&s.receipts[id]&&stockEligible(d)){const old=s.receipts[id];delete s.receipts[id];const z=stockRows().find(x=>x.key===old.key);const moves=s.moves.filter(m=>m.key===old.key);if((z&&z.available<0)||(!z&&moves.length)){s.receipts[id]=old;return false}}}return true}
function setPurchased(id,checked){if(pzLinked(id)){alert('Pozycja powiązana z PZ. Użyj historii PZ lub zakupów częściowych.');return}const before=JSON.stringify(state);state.done[id]=checked;if(checked&&!purchaseHistory()[id]){const d=data.find(x=>String(x.id)===String(id));if(d){capturePurchaseHistory();purchaseHistory()[id].purchaseDate=new Date().toISOString();}}if(!checked)state.received[id]=false;if(!syncReceipts()||!save()){state=JSON.parse(before);alert('Nie można cofnąć przyjęcia: materiał jest zarezerwowany lub wykorzystany, albo zapis się nie udał.');}}
function migrateReceiving(){if(!state.received||typeof state.received!=='object'||Array.isArray(state.received)){state.received={};for(const id of Object.keys(state.lab?.stock?.receipts||{})){state.received[id]=true;state.done[id]=true}}}
function matchesPurchaseStatus(id,v,d){if(!d)return !v||(v==='no'&&!state.done[id])||(v==='yes'&&!!state.done[id])||(v==='waiting'&&!!state.done[id]&&!state.received[id])||(v==='received'&&!!state.received[id]);const c=purchaseCounts(d);return !v||(v==='no'&&c.bought<d.qty)||(v==='yes'&&c.bought>0)||(v==='waiting'&&Math.min(c.bought,d.qty)>c.received)||(v==='received'&&c.received>0)}
function updatePartialRecords(d,parts){
 const id=String(d.id),p=packPlan(d),c=TLPriority.counts(parts),s=stockState(),h=purchaseHistory();
 state.done[id]=c.bought>=p.count;state.received[id]=c.received>=p.count;
 const rec=(rows)=>{const packs=rows.reduce((n,b)=>n+b.packs,0),qty=packs*p.size;
  return {...receipt(d),packs,qty,cost:rows.reduce((n,b)=>n+b.price*b.packs,0)/qty,net:rows.reduce((n,b)=>n+b.net*b.packs,0)/qty,shop:rows.every(b=>b.shop===rows[0].shop)?(rows[0].shop||d.shop):'Różni dostawcy',purchaseDate:rows[0].date,recordedAt:rows[0].date,estimated:false,stockEligible:stockEligible(d)};
 };
 if(parts.length)h[id]=rec(parts);else delete h[id];
 if(c.received&&stockEligible(d)){const old=s.receipts[id];s.receipts[id]={...rec(parts.filter(b=>b.received)),date:old?.date||new Date().toISOString()};const pic=s.meta[s.receipts[id].key]?.photo;if(pic&&!state.photos[id])state.photos[id]=pic;}else delete s.receipts[id];
}
function changePartialPurchase(id,action){
 const d=data.find(x=>String(x.id)===String(id));if(!d||!trackedPurchase(d)||!['buy','receive','cancel','unreceive'].includes(action))return;
 const before=JSON.stringify(state);
 try{
  if(splitFor(id))throw Error('Zestaw został już rozbity.');
  if(action==='unreceive'&&pzLinked(id))throw Error('Cofnięcie przez historię PZ.');
  if(action==='cancel'&&!confirm('Cofnąć wszystkie nieodebrane opakowania tej pozycji?'))return;
  if(action==='unreceive'&&!confirm('Cofnąć ostatnią odebraną partię?'))return;
  const target=packPlan(list==='priority'?priorityView(d):d).count,parts=TLPriority.next(state.purchaseParts?.[id],action,target,d.price,d.net??d.price,new Date().toISOString());
  if(!parts.length){if(state.purchaseParts)delete state.purchaseParts[id];updatePartialRecords(d,parts)}else{state.purchaseParts={...state.purchaseParts,[id]:parts};updatePartialRecords(d,parts)}
  if(action==='unreceive'&&stockEligible(d)){const key=stockKey(d),row=stockRows().find(x=>x.key===key);if(row?row.available<0:stockState().moves.some(m=>m.key===key))throw Error('Nie można cofnąć odbioru: materiał jest wykorzystany lub zarezerwowany.')}
  if(!save())throw Error('Nie udało się zapisać zakupu.');
 }catch(err){state=JSON.parse(before);alert(err.message);return}
 if(action==='receive'&&state.received[id])offerSplit(id);
}
$('items').addEventListener('click',e=>{const b=e.target.closest('button[data-part-action]');if(!b)return;if(b.dataset.partAction==='receive'){openPz(b.dataset.partId);return}changePartialPurchase(b.dataset.partId,b.dataset.partAction);render()});
function setReceived(id,checked){if(pzLinked(id))return;const was=state.received[id];if(checked&&!state.done[id])return;const before=JSON.stringify(state);state.received[id]=checked;if(!syncReceipts()||!save()){state=JSON.parse(before);alert('Nie można cofnąć odbioru: materiał jest wykorzystany lub zarezerwowany, albo zapis się nie udał.');}else if(checked&&!was)offerSplit(id)}

/* PZ is a delivery document linked to canonical purchase IDs.
   Quantities are in purchase packs; the existing stock ledger converts to units. */
function pzDocs(){return state.lab?.stock?.pzDocuments||{}}
function pzLinked(id){return Object.values(pzDocs()).some(d=>!d.cancelledAt&&d.lines.some(x=>String(x.productId)===String(id)))}
function pzPending(d){const c=purchaseCounts(d);return Math.max(0,c.bought-c.received)}
function pzParts(d){
 const id=String(d.id),p=packPlan(d),h=purchaseHistory()[id],r=stockState().receipts[id];
 if(state.purchaseParts?.[id])return state.purchaseParts[id].map(x=>({...x}));
 const c=purchaseCounts(d);if(!c.bought)return [];
 const date=h?.purchaseDate||h?.recordedAt||new Date().toISOString();
 const price=h?Math.round(h.cost*p.size*100)/100:d.price,net=h?.net!=null?Math.round(h.net*p.size*100)/100:d.net??d.price;
 return [{packs:c.bought,price,net,received:!!c.received,date,shop:h?.shop||d.shop}];
}
function pzMoney(n){return typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100000000&&Math.abs(n*100-Math.round(n*100))<0.00001}
// PZ prices are per purchase pack. The last edited field is authoritative.
function pzInputPrice(value){
 const raw=String(value).trim();
 if(!/^(?:\d+(?:[.,]\d{0,2})?|[.,]\d{1,2})$/.test(raw))return NaN;
 const n=Number(raw.replace(',','.'));
 return pzMoney(n)?n:NaN;
}
function pzVatPrice(value,from){
 const n=pzInputPrice(value);
 if(!Number.isFinite(n))return '';
 const cents=Math.round(n*100),converted=from==='net'?Math.round(cents*123/100):Math.round(cents*100/123);
 return (converted/100).toFixed(2).replace('.',',');
}
function pzEditLine(input){
 if(!input.matches('[data-pz-qty],[data-pz-gross],[data-pz-net]'))return;
 const row=input.closest('fieldset');
 if(!row)return;
 row.querySelector('[data-pz-check]').checked=true;
 if(input.matches('[data-pz-gross]'))row.querySelector('[data-pz-net]').value=pzVatPrice(input.value,'gross');
 if(input.matches('[data-pz-net]'))row.querySelector('[data-pz-gross]').value=pzVatPrice(input.value,'net');
}
function pzTotals(doc){
 const gross=doc.lines.reduce((a,x)=>a+Math.round(x.price*100)*x.packs,0)/100;
 const net=doc.lines.reduce((a,x)=>a+Math.round(x.net*100)*x.packs,0)/100;
 return {gross,net,pay:Math.round((gross+doc.shipping-doc.voucher)*100)/100};
}
function pzCommit(input){
 if(!input.id||Object.hasOwn(pzDocs(),input.id))throw Error('Ten dokument PZ już istnieje.');
 if(!input.shop?.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||!Number.isFinite(Date.parse(input.date))||!pzMoney(input.shipping)||!pzMoney(input.voucher)||!input.lines.length)throw Error('Uzupełnij dane dokumentu.');
 const before=JSON.stringify(state),seen=new Set(),doc={...input,shop:input.shop.trim(),lines:[]};
 try{
  for(const x of input.lines){
   const id=String(x.productId),d=data.find(z=>String(z.id)===id);
   if(!d||seen.has(id)||splitFor(id)||!Number.isSafeInteger(x.packs)||x.packs<1||x.packs>pzPending(d)||!pzMoney(x.price)||!pzMoney(x.net)||x.net>x.price)throw Error('Sprawdź ilość i ceny netto/brutto: '+(d?.name||id)+'. Zamówienie mogło się zmienić.');
   seen.add(id);
   const p=packPlan(d),parts=pzParts(d);let left=x.packs;
   const next=[];
   for(const b of parts){
    if(b.received||!left){next.push(b);continue}
    const n=Math.min(left,b.packs);left-=n;
    next.push({...b,packs:n,price:x.price,net:x.net,shop:doc.shop,received:true,pzId:doc.id,date:doc.date});
    if(n<b.packs)next.push({...b,packs:b.packs-n});
   }
   if(left)throw Error('Brak zamówionej ilości.');
   state.purchaseParts={...state.purchaseParts,[id]:next};updatePartialRecords(d,next);
   doc.lines.push({productId:id,name:d.name,key:stockKey(d),unit:p.unit,size:p.size,packs:x.packs,price:x.price,net:x.net,stockEligible:stockEligible(d)});
  }
  if(pzTotals(doc).pay<0)throw Error('Bon nie może przekraczać wartości dokumentu z dostawą.');
  (stockState().pzDocuments??={})[doc.id]=doc;
  if(!save())throw Error('Nie udało się przygotować zapisu PZ.');
  return doc;
 }catch(e){state=JSON.parse(before);throw e}
}
function pzCancel(id){
 const doc=pzDocs()[id];if(!doc||doc.cancelledAt)throw Error('Dokument nie jest aktywny.');
 const before=JSON.stringify(state);
 try{
  for(const x of doc.lines){
   const d=data.find(z=>String(z.id)===String(x.productId)),parts=state.purchaseParts?.[x.productId];
   if(!d||!parts||splitFor(x.productId)||stockState().moves.some(m=>m.key===x.key))throw Error('Nie można cofnąć PZ: pozycja rozbita, wydana lub ma historię ruchów.');
   if(parts.filter(b=>b.received&&b.pzId===id).reduce((n,b)=>n+b.packs,0)!==x.packs)throw Error('Niezgodna historia partii.');
   const next=parts.map(b=>{if(b.pzId!==id)return b;const {pzId,...rest}=b;return {...rest,received:false}});
   state.purchaseParts[x.productId]=next;updatePartialRecords(d,next);
  }
  doc.cancelledAt=new Date().toISOString();
  if(!save())throw Error('Nie udało się zapisać anulowania.');
 }catch(e){state=JSON.parse(before);throw e}
}
// Amend the original receipt once; preserve identity and prior revisions.
function pzEditLimits(line){
 const d=data.find(z=>String(z.id)===String(line.productId)),split=splitFor(line.productId),s=stockState();
 const keys=new Set([line.key,...(split?.rows||[]).map(r=>r.key)]),used=s.moves.some(m=>keys.has(m.key));
 return {min:split||used?line.packs:0,max:split||used?line.packs:line.packs+(d?pzPending(d):0),lockedPrice:used,split:!!split};
}
function pzAmend(id,input,expected){
 const old=pzDocs()[id];
 if(!old||old.cancelledAt)throw Error('Dokument nie jest aktywny.');
 if(JSON.stringify(old)!==expected)throw Error('PZ zmieniło się od otwarcia. Otwórz ponownie aktualny dokument.');
 if(!input.shop?.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||!Number.isFinite(Date.parse(input.date))||!pzMoney(input.shipping)||!pzMoney(input.voucher)||!Array.isArray(input.lines))throw Error('Uzupełnij dane dokumentu.');
 const lines=new Map(input.lines.map(x=>[String(x.productId),x]));
 if(lines.size!==old.lines.length||input.lines.length!==old.lines.length||!old.lines.every(x=>lines.has(String(x.productId))))throw Error('Niezgodne pozycje PZ.');
 const before=JSON.stringify(state),s=stockState();
 try{
  const doc={...old,shop:input.shop.trim(),date:input.date,reference:String(input.reference||'').trim(),note:String(input.note||'').trim(),shipping:input.shipping,voucher:input.voucher,lines:[]};
  for(const x of old.lines){
   const pid=String(x.productId),d=data.find(z=>String(z.id)===pid),v=lines.get(pid),parts=state.purchaseParts?.[pid],lim=pzEditLimits(x);
   if(!d||!parts||parts.some(b=>b.pzId===id&&!b.received)||parts.filter(b=>b.received&&b.pzId===id).reduce((n,b)=>n+b.packs,0)!==x.packs||stockKey(d)!==x.key||packOf(d)[0]!==x.size||packOf(d)[1]!==x.unit||stockEligible(d)!==x.stockEligible)throw Error('Niezgodna historia partii: '+x.name+'.');
   if(!Number.isSafeInteger(v.packs)||v.packs<lim.min||v.packs>lim.max||!pzMoney(v.price)||!pzMoney(v.net)||v.net>v.price||(lim.lockedPrice&&(v.price!==x.price||v.net!==x.net)))throw Error('Sprawdź ilość i ceny: '+x.name+'. Po ruchach magazynowych ilość i cena są zablokowane; po rozbiciu zestawu ilość jest zablokowana.');
   // Keep unrelated receipts untouched. Reuse this document’s batches first.
   let keep=Math.min(v.packs,x.packs),extra=Math.max(0,v.packs-x.packs);const next=[];
   const received=(b,n)=>({...b,packs:n,price:v.price,net:v.net,shop:doc.shop,received:true,pzId:id,date:doc.date});
   for(const b of parts){
    if(b.pzId===id){const n=Math.min(keep,b.packs);keep-=n;if(n)next.push(received(b,n));if(n<b.packs){const {pzId,...rest}=b;next.push({...rest,packs:b.packs-n,received:false})}}
    else if(!b.received&&extra){const n=Math.min(extra,b.packs);extra-=n;next.push(received(b,n));if(n<b.packs)next.push({...b,packs:b.packs-n})}
    else next.push(b);
   }
   if(keep||extra)throw Error('Niezgodna ilość zamówienia: '+x.name);
   state.purchaseParts[pid]=next;updatePartialRecords(d,next);
   if(lim.split){const batch=s.splits[pid],r=s.receipts[pid];if(!r||r.packs!==batch.packs||!batch.count)throw Error('Niezgodna historia rozbicia zestawu.');if(!lim.lockedPrice){const cost=r.qty*r.cost/(batch.count*batch.packs);batch.rows=batch.rows.map(row=>({...row,cost}))}}
   if(v.packs)doc.lines.push({...x,packs:v.packs,price:v.price,net:v.net});
  }
  if(!doc.lines.length)throw Error('PZ musi mieć co najmniej jedną pozycję. Aby cofnąć całość, anuluj dokument.');
  if(pzTotals(doc).pay<0)throw Error('Bon nie może przekraczać wartości dokumentu z dostawą.');
  if(stockRows().some(z=>z.available<0))throw Error('Korekta spowodowałaby ujemny stan magazynu.');
  const {revisions=[],...previous}=old;doc.editedAt=new Date().toISOString();doc.revisions=[...revisions,previous];
  s.pzDocuments[id]=doc;
  if(!save())throw Error('Nie udało się przygotować zapisu korekty PZ.');
  return doc;
 }catch(e){state=JSON.parse(before);throw e}
}
function openPzEdit(id){
 const doc=pzDocs()[id];if(!doc||doc.cancelledAt)return;
 const expected=JSON.stringify(doc),dlg=document.createElement('dialog');dlg.className='pz-dialog';
 const priceText=n=>Number(n).toFixed(2).replace('.',',');
 dlg.innerHTML='<form class="labform" id="pzEditForm"><div class="dialogBar"><h3>Edytuj '+esc(doc.number)+'</h3><button type="button" data-pz-close aria-label="Zamknij">×</button></div><p>Skoryguj dokument. Ceny za opakowanie, VAT 23% w obie strony. Ilość 0 usuwa pozycję z PZ i zostawia ją w zamówieniu. Po rozbiciu zestawu ilość, a po ruchach magazynowych także ceny, są zablokowane.</p><div class="edit-grid"><label>Rzeczywisty dostawca<input name="shop" maxlength="100" required value="'+esc(doc.shop)+'"></label><label>Data przyjęcia<input name="date" type="date" required value="'+esc(doc.date)+'"></label><label>Numer faktury / zamówienia<input name="reference" maxlength="150" value="'+esc(doc.reference||'')+'"></label></div>'+doc.lines.map(x=>{const lim=pzEditLimits(x);return '<fieldset class="pz-line" data-id="'+esc(x.productId)+'"><legend>'+esc(x.name)+'</legend><input data-pz-check type="checkbox" checked hidden><small>'+x.size+' '+esc(x.unit)+' / opak.'+(lim.lockedPrice?' · historia ruchów':lim.split?' · zestaw rozbity':'')+'</small><div class="edit-grid"><label>Ilość opak. (maks. '+lim.max+')<input data-pz-qty type="number" inputmode="numeric" min="'+lim.min+'" max="'+lim.max+'" step="1" value="'+x.packs+'" required '+(lim.min===lim.max?'readonly':'')+'></label><label>Netto / opak. (zł)<input data-pz-net type="text" inputmode="decimal" value="'+priceText(x.net)+'" required '+(lim.lockedPrice?'readonly':'')+'></label><label>Brutto / opak. (zł)<input data-pz-gross type="text" inputmode="decimal" value="'+priceText(x.price)+'" required '+(lim.lockedPrice?'readonly':'')+'></label></div></fieldset>'}).join('')+'<div class="edit-grid"><label>Dostawa brutto (zł)<input name="shipping" type="number" min="0" step="0.01" value="'+doc.shipping+'" required></label><label>Bon jako płatność (zł)<input name="voucher" type="number" min="0" step="0.01" value="'+doc.voucher+'" required></label></div><label>Uwagi<textarea name="note" maxlength="1000" rows="2">'+esc(doc.note||'')+'</textarea></label><p class="notice" data-pz-total></p><p role="alert" data-pz-error></p><button class="primary" type="submit">Zapisz korektę PZ</button><button type="button" data-pz-close>Anuluj</button></form>';
 const f=dlg.querySelector('form');
 function values(){return {shop:f.elements.shop.value,date:f.elements.date.value,reference:f.elements.reference.value,shipping:Number(f.elements.shipping.value),voucher:Number(f.elements.voucher.value),note:f.elements.note.value,lines:[...f.querySelectorAll('fieldset')].map(el=>({productId:el.dataset.id,packs:Number(el.querySelector('[data-pz-qty]').value),price:pzInputPrice(el.querySelector('[data-pz-gross]').value),net:pzInputPrice(el.querySelector('[data-pz-net]').value)}))}}
 function update(){const v=values(),out=dlg.querySelector('[data-pz-total]');if(!f.checkValidity()||!v.lines.every(x=>Number.isSafeInteger(x.packs)&&pzMoney(x.price)&&pzMoney(x.net))||!pzMoney(v.shipping)||!pzMoney(v.voucher)){out.textContent='Uzupełnij prawidłowe ilości i ceny.';return}const t=pzTotals(v);out.textContent='Towar netto: '+money(t.net)+' · brutto: '+money(t.gross)+' · do zapłaty po bonie: '+money(t.pay)}
 f.oninput=e=>{pzEditLine(e.target);update()};
 f.onsubmit=e=>{e.preventDefault();if(!dlg.open||!f.reportValidity())return;try{pzAmend(id,values(),expected);dlg.close();pzRefresh();openPzHistory()}catch(e){dlg.querySelector('[data-pz-error]').textContent=e.message}};
 dlg.querySelectorAll('[data-pz-close]').forEach(b=>b.onclick=()=>dlg.close());dlg.onclose=()=>dlg.remove();$('privateApp').append(dlg);update();dlg.showModal();
}
function pzPriceHistory(key){
 const legacy=Object.entries(purchaseHistory()).filter(([id,x])=>x.key===key&&!state.purchaseParts?.[id]).map(([,x])=>x);
 const actual=Object.values(pzDocs()).filter(d=>!d.cancelledAt).flatMap(d=>d.lines.filter(x=>x.key===key).map(x=>({qty:x.packs*x.size,cost:x.price/x.size,net:x.net/x.size,unit:x.unit,shop:d.shop,purchaseDate:d.date,pzNumber:d.number})));
 const splitActual=Object.values(pzDocs()).filter(d=>!d.cancelledAt).flatMap(d=>d.lines.flatMap(x=>{
  const split=stockState().splits?.[x.productId],r=split?.rows.find(z=>z.key===key);
  if(!r||!split.packs)return [];
  return [{qty:r.qty/split.packs*x.packs,cost:x.price/split.count,net:x.net/split.count,unit:r.unit,shop:d.shop,purchaseDate:d.date,pzNumber:d.number}];
 }));
 const oldParts=data.filter(d=>stockKey(d)===key&&state.purchaseParts?.[d.id]).flatMap(d=>state.purchaseParts[d.id].filter(b=>!b.pzId).map(b=>({qty:b.packs*packOf(d)[0],cost:b.price/packOf(d)[0],net:b.net/packOf(d)[0],shop:b.shop||d.shop,unit:packOf(d)[1],purchaseDate:b.date,estimated:true})));
 return [...legacy,...actual,...splitActual,...oldParts];
}
function pzToday(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
function pzRefresh(){render();if(labPage==='inventory')drawStock()}
function openPz(productId){
 const candidates=data.filter(d=>pzPending(d)>0);
 if(!candidates.length){alert('Brak zamówionych produktów oczekujących na odbiór. Najpierw oznacz pozycje jako kupione.');return}
 const dlg=document.createElement('dialog');dlg.className='pz-dialog';
 const first=candidates.find(d=>String(d.id)===String(productId)),shops=[...new Set(candidates.map(d=>d.shop))].sort(),shop=first?.shop||shops[0];
 dlg.innerHTML='<form class="labform" id="pzForm"><div class="dialogBar"><h3>Nowe przyjęcie PZ</h3><button type="button" data-pz-close aria-label="Zamknij">×</button></div><p>Wybierz dostarczone pozycje lub edytuj ich ilość i cenę, aby je zaznaczyć. Ceny jednostkowe za opakowanie; netto i brutto przeliczają się w obie strony według VAT 23%.</p><label>Pokaż zamówienia ze sklepu<select name="filter">'+shops.map(v=>'<option '+(v===shop?'selected':'')+'>'+esc(v)+'</option>').join('')+'<option value="">Wszystkie sklepy</option></select></label><div class="edit-grid"><label>Rzeczywisty dostawca<input name="shop" maxlength="100" required value="'+esc(shop)+'"></label><label>Data przyjęcia<input name="date" type="date" required value="'+pzToday()+'"></label><label>Numer faktury / zamówienia<input name="reference" maxlength="150"></label></div><div class="editor-actions"><button type="button" data-pz-all>Zaznacz wszystkie</button><button type="button" data-pz-none>Odznacz wszystkie</button></div><div id="pzLines"></div><div class="edit-grid"><label>Dostawa brutto (zł)<input name="shipping" type="number" min="0" step="0.01" value="0" required></label><label>Bon jako płatność (zł)<input name="voucher" type="number" min="0" step="0.01" value="0" required></label></div><label>Uwagi<textarea name="note" maxlength="1000" rows="2"></textarea></label><p class="notice" data-pz-total></p><p role="alert" data-pz-error></p><button class="primary" type="submit">Zatwierdź PZ i przyjmij</button><button type="button" data-pz-close>Anuluj</button></form>';
 const f=dlg.querySelector('form'),lineRoot=dlg.querySelector('#pzLines');
 f.noValidate=true; // Validate selected lines only; unused lines remain editable.
 const number=()=>{const v=f.elements.date.value.slice(0,4);return 'PZ/'+v+'/'+crypto.randomUUID().slice(0,8).toUpperCase()};
 function rows(){
  const filter=f.elements.filter.value;
  lineRoot.innerHTML=candidates.filter(d=>!filter||d.shop===filter).map(d=>{
   const pending=pzPending(d),b=pzParts(d).find(b=>!b.received),gross=b?.price??d.price,net=pzVatPrice(gross.toFixed(2),'gross');
   return '<fieldset class="pz-line" data-id="'+esc(d.id)+'"><legend>'+esc(d.name)+'</legend><label class="check"><input type="checkbox" data-pz-check '+(first&&String(first.id)===String(d.id)?'checked':'')+'> Przyjmij · oczekuje '+pending+' opak.</label><small>'+esc(d.shop)+' · '+packOf(d)[0]+' '+esc(packOf(d)[1])+' / opak.'+(!stockEligible(d)?' · poza magazynem':'')+'</small><div class="edit-grid"><label>Ilość opak. (maks. '+pending+')<input data-pz-qty type="number" inputmode="numeric" min="1" max="'+pending+'" step="1" value="'+pending+'" required></label><label>Netto / opak. (zł)<input data-pz-net type="text" inputmode="decimal" value="'+net+'" required></label><label>Brutto / opak. (zł)<input data-pz-gross type="text" inputmode="decimal" value="'+gross.toFixed(2).replace('.',',')+'" required></label></div></fieldset>';
  }).join('');
  update();
 }
 function getLines(){return [...lineRoot.querySelectorAll('fieldset')].filter(el=>el.querySelector('[data-pz-check]').checked).map(el=>({productId:el.dataset.id,packs:Number(el.querySelector('[data-pz-qty]').value),price:pzInputPrice(el.querySelector('[data-pz-gross]').value),net:pzInputPrice(el.querySelector('[data-pz-net]').value)}))}
 function values(){return {shop:f.elements.shop.value,date:f.elements.date.value,reference:f.elements.reference.value.trim(),shipping:Number(f.elements.shipping.value),voucher:Number(f.elements.voucher.value),note:f.elements.note.value.trim(),lines:getLines()}}
 function validateSelected(show=false){
  for(const input of f.querySelectorAll('input,select,textarea')){
   const row=input.closest('fieldset');
   if(row&&!row.querySelector('[data-pz-check]').checked)continue;
   if(input.matches('[data-pz-gross],[data-pz-net]'))input.setCustomValidity(pzMoney(pzInputPrice(input.value))?'':'Wpisz poprawną cenę (maks. 2 miejsca po przecinku).');
   if(!input.checkValidity()){if(show)input.reportValidity();return false}
  }
  return true;
 }
 function update(){
  const v=values(),out=dlg.querySelector('[data-pz-total]');
  if(!v.lines.length){out.textContent='Wybierz co najmniej jedną pozycję.';return}
  if(!v.lines.every(x=>Number.isSafeInteger(x.packs)&&x.packs>=1&&x.packs<=pzPending(candidates.find(d=>String(d.id)===x.productId))&&pzMoney(x.price)&&pzMoney(x.net))||!pzMoney(v.shipping)||!pzMoney(v.voucher)){out.textContent='Uzupełnij prawidłowe ilości i ceny, aby zobaczyć podsumowanie.';return}
  const t=pzTotals(v);out.textContent='Towar netto: '+money(t.net)+' · brutto: '+money(t.gross)+' · do zapłaty po bonie: '+money(t.pay);
 }
 dlg.querySelector('[data-pz-all]').onclick=()=>{lineRoot.querySelectorAll('[data-pz-check]').forEach(x=>x.checked=true);update()};dlg.querySelector('[data-pz-none]').onclick=()=>{lineRoot.querySelectorAll('[data-pz-check]').forEach(x=>x.checked=false);update()};
 f.elements.filter.onchange=()=>{if(f.elements.filter.value)f.elements.shop.value=f.elements.filter.value;rows()};
 f.oninput=e=>{pzEditLine(e.target);update()};
 f.onsubmit=e=>{e.preventDefault();if(!dlg.open||!validateSelected(true))return;try{const doc=pzCommit({...values(),number:number(),id:'pz-'+crypto.randomUUID(),createdAt:new Date().toISOString()});dlg.close();pzRefresh();alert('Zapisano '+doc.number+'. Sprawdź potwierdzenie synchronizacji.');}catch(e){dlg.querySelector('[data-pz-error]').textContent=e.message}};
 dlg.querySelectorAll('[data-pz-close]').forEach(b=>b.onclick=()=>dlg.close());dlg.onclose=()=>dlg.remove();
 $('privateApp').append(dlg);rows();dlg.showModal();
}
function openPzHistory(){
 const dlg=document.createElement('dialog');dlg.className='pz-dialog';
 const docs=Object.values(pzDocs()).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
 dlg.innerHTML='<div class="dialogBar"><h3>Dokumenty PZ</h3><button data-pz-close type="button">Zamknij</button></div>'+(!docs.length?'<p>Brak dokumentów PZ. Dotychczasowe odbiory pozostają w historii.</p>':docs.map(d=>{const t=pzTotals(d);return '<details class="labcard"><summary>'+esc(d.number)+' · '+esc(d.shop)+' · '+esc(d.date)+' · '+money(t.gross)+(d.cancelledAt?' · anulowany':d.editedAt?' · skorygowany':'')+'</summary><p>'+esc(d.reference||'')+' '+esc(d.note||'')+'</p>'+d.lines.map(x=>'<p>'+esc(x.name)+' · '+x.packs+' opak. × '+money(x.price)+' brutto / '+money(x.net)+' netto'+(x.stockEligible?'':' · poza magazynem')+'</p>').join('')+'<p>Netto: '+money(t.net)+' · dostawa: '+money(d.shipping)+' · bon: '+money(d.voucher)+' · wydatek: '+money(t.pay)+'</p>'+(d.revisions?.length?'<p>Korekty: '+d.revisions.length+' · ostatnia '+esc(d.editedAt?.slice(0,10)||'')+'</p>':'')+(!d.cancelledAt?'<button type="button" data-pz-edit="'+esc(d.id)+'">Edytuj PZ</button> <button type="button" data-pz-cancel="'+esc(d.id)+'">Anuluj PZ (cofnij odbiór)</button>':'')+'</details>'}).join(''));
 dlg.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-pz-close'))dlg.close();else if(b.dataset.pzEdit){dlg.close();openPzEdit(b.dataset.pzEdit)}else if(b.dataset.pzCancel&&confirm('Cofnąć odbiór wszystkich pozycji tego PZ? Pozostaną zamówione.')){try{pzCancel(b.dataset.pzCancel);dlg.close();pzRefresh();openPzHistory()}catch(e){alert(e.message)}}};
 dlg.onclose=()=>dlg.remove();$('privateApp').append(dlg);dlg.showModal();
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-pz-open'))openPz();else if(b.hasAttribute('data-pz-history'))openPzHistory();else if(b.dataset.pzProduct)openPz(b.dataset.pzProduct)});

function fmtQty(n){return Number(n.toFixed(3)).toLocaleString('pl-PL')}
const manualIssueProject='@manual-stock';
function stockPhotoIds(key){const ids=new Set(Object.entries(stockState().receipts).filter(([id,x])=>x.key===key).map(([id])=>id));for(const d of data)if(stockKey(d)===key)ids.add(String(d.id));return [...ids]}
function stockPhoto(key){const ids=stockPhotoIds(key);return ids.map(id=>state.photos[id]).find(Boolean)||stockState().meta[key]?.photo||ids.map(id=>data.find(d=>String(d.id)===id)?.img||originalData.find(d=>String(d.id)===id)?.img).find(Boolean)||''}
function stockPicture(z){const img=stockPhoto(z.key);return '<div class="stock-picture">'+(img?'<img loading="lazy" src="'+esc(img)+'" alt="'+esc(z.name)+'">':'<div class="stock-no-photo">Brak zdjęcia</div>')+'<label class="upload">Dodaj / zmień zdjęcie<input type="file" accept="image/*" data-stockphoto="'+esc(z.key)+'"></label></div>'}
function manualIssueForm(z){const n=projectNet(manualIssueProject,z.key);return '<details class="stock-issue"><summary>Wydaj / zwróć ręcznie</summary><p class="notice">'+(z.tool?'Wypożyczenia narzędzi: ':'Wydano ręcznie (netto): ')+fmtQty(z.tool?n.res:n.used)+' '+esc(z.unit)+'</p><form class="labform" data-manualissue="'+esc(z.key)+'"><label>Operacja<select name="action"><option value="out">'+(z.tool?'Wypożycz':'Wydaj z magazynu')+'</option><option value="in">'+(z.tool?'Oddaj narzędzie':'Zwróć do magazynu')+'</option></select></label><label>Ilość ('+esc(z.unit)+')<input name="qty" type="number" min="0.001" step="0.001" value="1" required></label><label>Cel / uwagi<input name="note" maxlength="300" placeholder="np. ćwiczenie 1.3, prototyp, uszkodzenie"></label><button class="primary">Zatwierdź operację</button></form></details>'}
function stockCatalog(){return [...new Map([...Object.values(purchaseHistory()).filter(eligibleRecord),...stockRows()].map(z=>[z.key,{...z,tool:false}])).values()].sort((a,b)=>a.name.localeCompare(b.name,'pl'))}
function stockPriceHistory(key){const h=pzPriceHistory(key).sort((a,b)=>(b.purchaseDate||b.recordedAt||'').localeCompare(a.purchaseDate||a.recordedAt||''));if(!h.length)return '<p class="notice">Brak historii cen zakupu.</p>';const q=h.reduce((n,x)=>n+x.qty,0),v=h.reduce((n,x)=>n+x.qty*x.cost,0);return '<details><summary>Historia cen zakupu · '+h.length+'</summary><p>Ostatnia zarejestrowana: '+money(h[0].cost)+' · średnia ważona: '+money(v/q)+' · min: '+money(Math.min(...h.map(x=>x.cost)))+' · max: '+money(Math.max(...h.map(x=>x.cost)))+'</p>'+h.map(x=>'<p>'+esc(x.purchaseDate?.slice(0,10)||'Data nieznana')+' · '+esc(x.shop||'Sklep nieznany')+' · '+fmtQty(x.qty)+' '+esc(x.unit)+' × '+money(x.cost)+' brutto'+(x.net==null?'':' · '+money(x.net)+' netto')+(x.pzNumber?' · '+esc(x.pzNumber):'')+(x.estimated?' · dane historyczne':'')+'</p>').join('')+'</details>'}
document.addEventListener('change',e=>{const f=e.target.form;if(f?.id!=='stockAdd'||e.target.name!=='existing')return;const z=stockCatalog().find(x=>x.key===e.target.value);for(const n of ['name','unit','tool'])f.elements[n].disabled=!!z;if(z){f.elements.name.value=z.name;f.elements.unit.value=z.unit;f.elements.tool.checked=!!z.tool;const h=Object.values(purchaseHistory()).filter(x=>x.key===z.key);f.elements.cost.value=Number((h.at(-1)?.cost??z.cost??0).toFixed(2));f.elements.purchaseShop.value=h.at(-1)?.shop||'';}else{f.elements.name.value='';f.elements.cost.value=0;f.elements.tool.checked=false;f.elements.purchaseShop.value='';}});
var kitsReady=true
// Kit definitions can change. Each receipt keeps its own immutable allocation.
const kitFields=['name','cat','model','spec','qty','unit','link']
const kitLabels=['Nazwa','Kategoria','Model lub wartość','Parametry techniczne','Ilość','Jednostka','Karta (ID lub nazwa)']
const kitNorm=x=>String(x??'').normalize('NFC').trim().replace(/\s+/g,' ')
const kitDef=id=>stockState().kits?.[id]
const splitFor=id=>stockState().splits?.[id]
const byId=id=>data.find(x=>String(x.id)===String(id))
const kitCount=d=>stockState().receipts[d.id]?.packs??purchaseHistory()[d.id]?.packs??packPlan(d).count
function kitSources(key){
 const s=stockState()
 return data.flatMap(d=>{
  const batch=s.splits?.[d.id],def=batch||s.kits?.[d.id]
  const line=def?.rows.find(x=>x.key===key)
  return line?[{d,batch,line}]:[]
 })
}
function definedParts(){
 const s=stockState(),parts=new Map()
 for(const def of Object.values(s.kits||{}))for(const x of def.rows)parts.set(x.key,x)
 for(const batch of Object.values(s.splits||{}))for(const x of batch.rows)parts.set(x.key,x)
 return parts
}
function kitCSV(text){
 const raw=text.replace(/^\uFEFF/,'').trimEnd(),head=raw.split(/\r?\n/)[0]||''
 const first=head.replace(/"(?:[^"]|"")*"/g,'')
 const sep=first.includes('\t')?'\t':first.split(';').length>=6?';':','
 const list=[]
 let field='',row=[],quoted=false
 for(let i=0;i<=raw.length;i++){
  const c=raw[i]??'\n'
  if(c==='"'){
   if(quoted&&raw[i+1]==='"'){field+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&(c===sep||c==='\n')){
   row.push(field.trim());field=''
   if(c==='\n'){if(row.some(Boolean))list.push(row);row=[]}
  }else field+=c
 }
 if(quoted)throw Error('Niezamknięty cudzysłów w CSV.')
 if(/^nazwa$/i.test(list[0]?.[0]))list.shift()
 if(!list.length||list.some(r=>r.length<6||r.length>7))throw Error('Wymagane 6 lub 7 kolumn w podanej kolejności.')
 return list.map(r=>Object.fromEntries(kitFields.map((k,i)=>[k,r[i]||''])))
}
function kitSignature(x){return JSON.stringify([x.cat,x.model,x.spec,x.unit].map(kitNorm))}
function validateKit(d,declared,raw){
 const errors=[],warnings=[],rows=[],seen=new Map(),catalog=toolkitInventory(),parts=definedParts()
 const count=Number(declared)
 if((raw.length||declared)&&(!Number.isSafeInteger(count)||count<=0))errors.push('Podaj deklarowaną liczbę elementów w jednym zestawie.')
 let sum=0
 raw.forEach((entry,i)=>{
  const x=Object.fromEntries(kitFields.map(k=>[k,kitNorm(entry[k])]))
  x.qty=Number(x.qty)
  const warn=msg=>warnings.push('Wiersz '+(i+1)+' · '+msg)
  const fail=msg=>errors.push('Wiersz '+(i+1)+' · '+msg)
  if(!x.name||!x.cat||!x.model||!x.unit)fail('Uzupełnij nazwę, kategorię, model lub wartość oraz jednostkę.')
  if(!Number.isSafeInteger(x.qty)||x.qty<1)fail('Ilość musi być dodatnią liczbą całkowitą.')
  else sum+=x.qty
  const label=[x.name,x.model,x.spec,x.cat].filter(Boolean).join(' · ')
  // Keep SI prefixes, case and technical parameters significant.
  x.key='kit:'+JSON.stringify([x.name,x.cat,x.model,x.spec,x.unit])
  x.label=label
  if(x.link){
   const exact=catalog.filter(r=>r.id===x.link)
   const matches=exact.length?exact:catalog.filter(r=>r.name===x.link)
   const r=matches[0]
   if(matches.length!==1||r.d&&(kitDef(r.id)||!stockEligible(r.d))||r?.key===stockKey(d))fail('Nieprawidłowa lub niejednoznaczna karta. Wybierz ID z listy.')
   else{
    const unit=r.z?.unit||parts.get(r.key)?.unit||(r.d&&packOf(r.d)[1])
    if(x.unit!==unit&&!(unit==='szt./zest.'&&x.unit==='szt.'&&r.d&&packOf(r.d)[0]===1))fail('Karta ma inną jednostkę ('+unit+').')
    x.key=r.key;x.link=r.id;x.label=r.name
    warn('Połączenie z kartą '+r.name+' · sprawdź zgodność parametrów.')
   }
  }
  const old=seen.get(x.key)||parts.get(x.key)
  if(old&&kitSignature(old)!==kitSignature(x)&&(!kitDef(d.id)?.rows.some(y=>y.key===x.key)||splitFor(d.id)||kitSources(x.key).some(src=>src.d!==d)||seen.has(x.key)))fail('Karta ma inne parametry.')
  if(seen.has(x.key))warn('Duplikat w zestawie. Ilości zostaną zsumowane.')
  else if(catalog.some(r=>r.key===x.key||r.name===x.name))warn('Podobna pozycja w katalogu. Sprawdź powiązanie.')
  seen.set(x.key,x);rows.push(x)
 })
 if(rows.length&&sum!==count)errors.push('Suma '+sum+' nie odpowiada deklaracji '+count+'.')
 return {errors,warnings,def:{count,rows},sum}
}
function saveKit(d,def){
 const s=stockState(),r=s.receipts[d.id]
 if(!def&&splitFor(d.id))return false
 if(def&&kitSources(stockKey(d)).length)return false
 if(def&&r&&!kitDef(d.id)){
  const free=stockRows().find(z=>z.key===r.key)?.available||0
  if(roundStock(free-r.qty)<0)return false
 }
 return labWrite(()=>{
  if(def)(s.kits??={})[d.id]=def
  else if(s.kits)delete s.kits[d.id]
 })
}
function splitKit(d,def){
 const s=stockState(),id=d.id,r=s.receipts[id],packs=kitCount(d)
 if(kitSources(stockKey(d)).length||r&&!kitDef(id)&&roundStock((stockRows().find(z=>z.key===r.key)?.available||0)-r.qty)<0)return false
 if(!r||!state.done[id]||!state.received[id]||splitFor(id)||!def?.rows.length||!Number.isSafeInteger(packs)||packs<1)return false
 const checked=validateKit(d,def.count,def.rows)
 if(checked.errors.length||!Number.isSafeInteger(def.count*packs))return false
 const cost=r.qty*r.cost/(def.count*packs)
 const rows=checked.def.rows.map(x=>({...x,name:x.label,qty:x.qty*packs,cost}))
 return labWrite(()=>{
  ;(s.kits??={})[id]=checked.def
  ;(s.splits??={})[id]={date:new Date().toISOString(),name:r.name,packs,count:def.count,rows}
 })
}
function kitButton(d){
 if(!kitsReady)return ''
 if(!stockEligible(d))return ''
 const label=splitFor(d.id)?'Zestaw · rozbito':kitDef(d.id)?state.received[d.id]?'Oczekuje na rozbicie':'Zestaw · skład':'Komponent / zestaw'
 return '<button type="button" data-kit="'+esc(d.id)+'">'+label+'</button>'
}
function kitEditor(d,preview=false){
 if(!d||!stockEligible(d))return
 const id=d.id,s=stockState(),def=kitDef(id),batch=splitFor(id),packs=kitCount(d)
 const dlg=document.createElement('dialog')
 dlg.className='materialCheck'
 dlg.style.cssText='width:min(94vw,850px);max-height:90dvh;overflow:auto;overflow-wrap:anywhere'
 dlg.innerHTML=`<div class="labform" style="grid-template-columns:minmax(0,1fr)"><h2>${esc(d.name)}</h2>
 <label>Jednostka zakupowa<select data-kind><option value="single">Pojedynczy komponent</option><option value="kit">Zestaw</option></select></label>
 <div data-bomkit><label>Elementy w jednym zestawie<input data-count type="number" min="1" step="1" value="${def?.count||''}"></label>
 <p>${packs} zest. · ${money((s.receipts[id]?.qty*s.receipts[id]?.cost)||packPlan(d).total)} · koszt rozdzielany równo na elementy</p>
 ${batch?'<p>Rozbito '+esc(batch.date.slice(0,10))+'. Edycja definicji nie zmieni przyjęcia.</p>':''}
 <details><summary>Wklej tabelę lub importuj CSV</summary><p>${kitLabels.join(' / ')}. Ostatnia kolumna opcjonalna. Separator to tabulator, średnik lub przecinek.</p>
 <textarea data-paste rows="4" placeholder="Wklej wiersze z arkusza"></textarea><input type="file" accept=".csv,text/csv" data-csv><button data-import>Dodaj do podglądu</button></details>
 <datalist id="kitLinks"></datalist><div data-lines></div><button data-plus>+ Dodaj pozycję</button></div>
 <div role="status"></div><div class="editor-actions"><button data-preview>Podgląd</button><button data-store>Zapisz definicję</button>
 <button class="primary" data-split>Rozbij zestaw na komponenty</button><button data-exit>Zamknij</button></div></div>`
 $('privateApp').append(dlg)
 const q=sel=>dlg.querySelector(sel),kind=q('[data-kind]'),lines=q('[data-lines]'),status=q('[role=status]'),split=q('[data-split]')
 kind.value=def?'kit':'single'
 kind.disabled=!!batch
 q('datalist').innerHTML=toolkitInventory().filter(r=>r.key!==stockKey(d)&&(!r.d||stockEligible(r.d)&&!kitDef(r.id))).map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+'</option>').join('')
 function add(x={}){
  const el=document.createElement('details')
  el.className='labcard';el.open=!x.name
  el.innerHTML='<summary>'+esc(x.label||x.name||'Nowy komponent')+' × '+esc(x.qty||'')+'</summary><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px">'+kitFields.map((k,i)=>'<label>'+kitLabels[i]+'<input style="width:100%" '+(k==='link'?'list="kitLinks"':k==='qty'?'type="number" min="1" step="1"':'')+' value="'+esc(x[k]??(k==='unit'?'szt.':''))+'"></label>').join('')+'</div><button>Usuń pozycję</button>'
  el.querySelector('button').onclick=()=>{el.remove();reset()}
  lines.append(el)
 }
 function reset(){
  q('[data-bomkit]').hidden=kind.value!=='kit'
  q('[data-preview]').hidden=kind.value!=='kit'
  delete q('[data-store]').dataset.reviewed
  split.hidden=true
  status.textContent=''
 }
 function review(){
  const raw=[...lines.children].map(el=>Object.fromEntries([...el.querySelectorAll('input')].map((input,i)=>[kitFields[i],input.value])))
  const result=validateKit(d,q('[data-count]').value,raw)
  const {errors,warnings,def:next,sum}=result
  const reviewed=q('[data-store]').dataset.reviewed
  q('[data-store]').dataset.reviewed='1'
  result.reviewed=reviewed
  status.innerHTML='<h3>Podgląd · '+sum+' / '+next.count+' na zestaw</h3>'+errors.concat(warnings).map(x=>'<p class="notice">'+esc(x)+'</p>').join('')+next.rows.map((x,i)=>'<p>'+(i+1)+'. '+esc(x.label)+' · '+esc(x.spec)+' × '+x.qty+' → '+(x.qty*packs)+' '+esc(x.unit)+'</p>').join('')
  split.hidden=!!batch||!!errors.length||!next.rows.length||!state.received[id]
  return result
 }
 for(const x of def?.rows||[])add(x)
 dlg.oninput=e=>{
  reset()
  const row=e.target.closest('[data-lines] details')
  if(row){
   const fields=row.querySelectorAll('input')
   row.querySelector('summary').textContent=[fields[0].value,fields[2].value,fields[3].value].filter(Boolean).join(' · ')+' × '+fields[4].value
  }
 }
 kind.onchange=reset
 q('[data-plus]').onclick=()=>{add();reset()}
 q('[data-csv]').onchange=async e=>{const file=e.target.files[0];if(file)q('[data-paste]').value=await file.text()}
 q('[data-import]').onclick=()=>{
  try{kitCSV(q('[data-paste]').value).forEach(add);q('[data-paste]').value='';review()}
  catch(e){reset();status.textContent=e.message}
 }
 q('[data-preview]').onclick=()=>{review();status.scrollIntoView({block:'start'})}
 function commit(receive){
  if(s!==stockState()||def!==kitDef(id)||d!==byId(id)||!dlg.open){status.textContent='Dane zmieniły się. Otwórz zestaw ponownie.';return}
  const single=kind.value==='single'
  if(single&&!def){dlg.close();return}
  const result=single?null:review()
  if(result?.errors.length)return
  const next=result?.def
  if(!single&&!receive&&next.rows.length&&!result.reviewed){
   q('[data-store]').dataset.reviewed='1'
   status.scrollIntoView({block:'start'})
   status.insertAdjacentHTML('afterbegin','<p>Sprawdź podgląd i ponownie wybierz „Zapisz definicję”.</p>')
   return
  }
  if(!confirm(receive?'Przyjąć '+next.count*packs+' elementów z '+packs+' zest. do magazynu?':single?'Przywrócić pojedynczy produkt i usunąć definicję?':state.received[id]&&!def?'Wyłączyć odebrany produkt z dostępnych stanów do czasu rozbicia?':'Zapisać definicję zestawu?'))return
  if(!(receive?splitKit(d,next):saveKit(d,next))){status.textContent='Zapis zablokowany. Sprawdź historię wydań, ilości i wcześniejsze rozbicie.';return}
  dlg.close();render();if(labPage==='inventory')drawStock()
 }
 q('[data-store]').onclick=()=>commit(false)
 split.onclick=()=>commit(true)
 q('[data-exit]').onclick=()=>dlg.close()
 dlg.onclose=()=>dlg.remove()
 reset();dlg.showModal()
 if(preview&&def?.rows.length){review();status.scrollIntoView({block:'start'})}
}
function offerSplit(id){
 if(kitDef(id)?.rows.length&&!splitFor(id)&&state.received[id])kitEditor(byId(id),true)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-kit]')
 if(b)kitEditor(byId(b.dataset.kit),true)
})
const stockFilters={cat:'',q:'',source:'',availability:''}
function stockFiltersHtml(rows){
 const kits=data.filter(d=>kitDef(d.id)&&state.received[d.id])
 const options=(values,current)=>values.map(([id,label])=>'<option value="'+esc(id)+'" '+(String(id)===current?'selected':'')+'>'+esc(label)+'</option>').join('')
 const cats=[...new Set(rows.map(z=>z.cat))].sort()
 return kits.filter(d=>!splitFor(d.id)).map(d=>'<p>'+esc(d.name)+' '+kitButton(d)+'</p>').join('')+
 '<div class="editor-actions"><select aria-label="Kategoria" data-stockfilter="cat"><option value="">Wszystkie kategorie</option>'+options(cats.map(c=>[c,c]),stockFilters.cat)+'</select>'+
 '<input type="search" placeholder="Nazwa lub parametry" data-stockfilter="q" value="'+esc(stockFilters.q)+'">'+
 '<select aria-label="Dostępność" data-stockfilter="availability"><option value="">Każdy stan</option>'+options([['free','Dostępne'],['none','Brak wolnych'],['loan','Wypożyczone'],['device','Wbudowane']],stockFilters.availability)+'</select>'+
 '<select style="max-width:100%" aria-label="Zestaw źródłowy" data-stockfilter="source"><option value="">Wszystkie źródła</option>'+options(kits.filter(d=>splitFor(d.id)).map(d=>[d.id,d.name]),stockFilters.source)+'</select></div>'
}
function stockGroups(rows,card){
 const cats=new Map(),{cat,q,availability:a,source}=stockFilters
 for(const z of rows){
  if(cat&&cat!==z.cat||source&&!splitFor(source)?.rows.some(x=>x.key===z.key))continue
  if(q&&![z.name,z.model,z.spec,z.cat,z.desc].join(' ').toLocaleLowerCase('pl').includes(q.toLocaleLowerCase('pl')))continue
  if(a==='free'&&z.available<=0||a==='none'&&z.available>0||['loan','device'].includes(a)&&!allocations(z.key,null,z)[a])continue
  if(!cats.has(z.cat))cats.set(z.cat,[])
  cats.get(z.cat).push(z)
 }
 return [...cats].map(([label,list])=>{
  const html=list.map(card).join('')
  return list.length<5?html:'<details class="labcard" data-group="'+esc(label)+'" style="grid-column:1/-1" '+(q||cat?'open':'')+'><summary>'+esc(label)+' · '+list.length+'</summary>'+html+'</details>'
 }).join('')||'<p>Brak pasujących pozycji.</p>'
}
document.addEventListener('input',e=>{
 const k=e.target.dataset.stockfilter
 if(!k)return
 stockFilters[k]=e.target.value
 const old=e.target,top=scrollY
 drawStock()
 const input=document.querySelector('[data-stockfilter="'+k+'"]')
 input.focus({preventScroll:true})
 if(k==='q')input.setSelectionRange(old.selectionStart,old.selectionEnd)
 scrollTo(0,top)
})
function splitHistory(){
 return Object.entries(stockState().splits||{}).reverse().map(([id,b])=>'<details><summary>'+esc(b.date.slice(0,10))+' · Rozbito '+b.packs+' × '+esc(b.name)+'</summary>'+b.rows.map(x=>'<p>'+esc(x.name)+' · '+fmtQty(x.qty)+' '+esc(x.unit)+' · '+money(x.qty*x.cost)+'</p>').join('')+'</details>').join('')
}
function componentButton(key,name,required=0,id=''){
 return '<button type="button" style="max-width:100%;white-space:normal;overflow-wrap:anywhere;text-align:left" data-partkey="'+esc(key)+'" data-need="'+required+'" data-productid="'+esc(id)+'">'+esc(name)+'</button>'
}
function partInfo(r,required){
 const {key,d,z}=r,part=definedParts().get(key)
 const sources=kitSources(key),batch=d&&splitFor(d.id),kit=d&&(batch||kitDef(d.id))
 const related=data.filter(x=>stockKey(x)===key)
 return '<div class="partMeta">'+
 (part?'<p>'+esc([part.cat,part.model,part.spec].filter(Boolean).join(' · '))+'</p>':'')+
 (d?'<p>'+esc([d.model,d.manufacturer||d.brand,d.params||d.spec,d.note].filter(Boolean).join(' · '))+'</p>':'')+
 (required?'<p>Wymagane '+fmtQty(required)+' · dostępne '+fmtQty(z?.available||0)+' '+esc(z?.unit||part?.unit||(d&&packOf(d)[1])||'')+'</p>':'')+
 availabilityInfo(key,null,0,z)+
 related.map(x=>'<p>'+esc(x.shop)+' · '+(state.received[x.id]?'Odebrane':state.done[x.id]?'Kupione':'Planowane')+' · '+money(x.price||0)+' / opak. '+(safeLink(x.url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(safeLink(x.url))+'">Sklep ↗</a>':'')+'</p>').join('')+
 sources.map(({d,batch,line})=>'<p>Zestaw · '+componentButton(stockKey(d),d.name,0,d.id)+' · '+(batch?'Przyjęto '+line.qty+' · '+esc(batch.date.slice(0,10)):state.received[d.id]?'Oczekuje na rozbicie':state.done[d.id]?'Kupione':'Planowane')+' · '+money(d.price||0)+'</p>').join('')+
 (kit?'<details><summary>Skład · '+(batch?'przyjęto z '+batch.packs+' zest.':'na zestaw')+'</summary>'+kit.rows.map(x=>'<p>'+componentButton(x.key,x.label)+' × '+x.qty+' '+esc(x.unit)+'</p>').join('')+'</details>':'')+'</div>'
}
// Cards layer over the source. Normal Back keeps the source DOM intact.
let cardStack=[]
function captureContext(root){
 const drafts=[]
 for(const [i,f] of [...root.querySelectorAll('form')].entries()){
  if(f.closest('[data-partdialog]')||!['projects','inventory','toolkit'].includes(labPage))continue
  for(const el of f.elements){
   if(!el.name||['file','password','hidden','submit'].includes(el.type))continue
   const flag=['checkbox','radio'].includes(el.type)
   const saved=el.tagName==='SELECT'?[...el.options].find(x=>x.defaultSelected)?.value??el.options[0]?.value:el.defaultValue
   if(flag?el.checked!==el.defaultChecked:el.value!==saved)drafts.push([i,f.id,JSON.stringify(f.dataset),el.name,flag?'checked':'value',flag?el.checked:el.value])
  }
 }
 const gap=root.querySelector('dialog[open][data-gapfor]')
 return {drafts,gap:gap&&[gap.dataset.gapfor,gap.scrollTop,gap.querySelector('.checkRows')?.scrollTop],cards:cardStack.map(({key,id,required,dlg})=>({key,id,required,y:dlg.scrollTop,note:dlg.querySelector('textarea')?.value,open:[...dlg.querySelectorAll('details')].map(x=>x.open)}))}
}
function restoreContext(root,v){
 for(const [i,id,ds,name,prop,value] of v.drafts||[]){
  const f=root.querySelectorAll('form')[i]
  if(f?.id!==id||JSON.stringify(f.dataset)!==ds)continue
  const el=f.elements.namedItem(name)
  if(el)el[prop]=value
 }
 if(v.gap){
  const [id,y,inner]=v.gap,p=labState().records.projects.find(x=>String(x.id)===id)
  if(p)checkStart(p,()=>{})
  const dlg=root.querySelector('[data-gapfor]')
  if(dlg){dlg.scrollTop=y;const box=dlg.querySelector('.checkRows');if(box)box.scrollTop=inner||0}
 }
 for(const c of v.cards||[])showPart(c,false)
}
function dropCards(keep=0){
 while(cardStack.length>keep){
  const {dlg}=cardStack.pop()
  dlg.close();dlg.remove()
 }
}
function showPart(c,push=true){
 const {key,id,required}=c
 const rows=toolkitInventory()
 const r=rows.find(x=>x.key===key&&x.id===id)||rows.find(x=>x.key===key)||{key,id:'manual:'+key,name:c.name||key,cat:'Komponent'}
 if(push)pushView()
 const dlg=document.createElement('dialog')
 dlg.dataset.partdialog=''
 dlg.className='materialCheck'
 dlg.style.cssText='max-height:88dvh;overflow:auto;width:min(94vw,640px);overflow-wrap:anywhere'
 dlg.innerHTML='<button autofocus data-partback>← Wróć</button>'+componentCard(r,required,true)
 dlg.oncancel=e=>{e.preventDefault();history.back()}
 $('labOther').append(dlg)
 cardStack.push({key,id,required,dlg})
 dlg.showModal()
 if(c.open)dlg.querySelectorAll('details').forEach((el,i)=>el.open=c.open[i])
 if(c.note!=null&&dlg.querySelector('textarea'))dlg.querySelector('textarea').value=c.note
 dlg.scrollTop=c.y||0
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.hasAttribute('data-partback'))history.back()
 if(b.dataset.partkey)showPart({key:b.dataset.partkey,id:b.dataset.productid,required:+b.dataset.need,name:b.textContent})
})
function projectKit(key){
 return data.find(d=>stockKey(d)===key&&kitDef(d.id))
}
function kitReplacement(key,p){
 const d=projectKit(key)
 if(!d||closed(p))return ''
 const rows=(splitFor(d.id)||kitDef(d.id)).rows
 if(!rows.length)return '<p>Uzupełnij skład zestawu w Zakupach, aby wybrać konkretne części.</p>'
 return '<form class="labform" data-replacekit="'+esc(key)+'"><label>Zamiast całego zestawu<select name="part">'+[...new Map(rows.map(x=>[x.key,x])).values()].map(x=>'<option value="'+esc(x.key)+'">'+esc(x.label)+' · '+esc(x.unit)+'</option>').join('')+'</select></label><label>Potrzebna ilość<input type="number" min="1" step="1" name="amount" required value="1"></label><button>Zastąp zestaw wybraną częścią</button><small>Kolejne części dodasz przez formularz produktów.</small></form>'
}
document.addEventListener('submit',e=>{
 const f=e.target,key=f.dataset.replacekit
 if(!key)return
 e.preventDefault()
 const p=currentProject(),d=projectKit(key)
 if(!p||closed(p)||!d||!f.isConnected)return
 const bom=stockState().bom[p.id],net=projectNet(p.id,key)
 const item=(splitFor(d.id)||kitDef(d.id)).rows.find(x=>x.key===f.elements.part.value)
 if(!item||!bom[key]||net.used||net.res)return
 const qty=Number(f.elements.amount.value)+(bom[item.key]?.qty||0)
 if(!validProjectQty(qty)||!confirm('Zastąpić zestaw w projekcie? '+item.label+' · łącznie '+qty+' '+item.unit))return
 if(labWrite(()=>{delete bom[key];bom[item.key]={name:item.label,unit:item.unit,qty}}))drawBom()
})

function drawStock(){const s=stockState(),rows=stockRows(),back=inventoryBackLabel();$('labOther').innerHTML=udHeader('inventory','Magazyn','Materiały, dostępność, rezerwacje i historia cen',[['Pozycje',rows.length],['Z wolnym stanem',rows.filter(z=>z.available>0).length],['Z rezerwacją',rows.filter(z=>z.reserved>0).length],['Poniżej minimum',rows.filter(z=>(z.minimum||0)>z.available).length]])+'<div class="listHead">'+(back?'<button data-inventoryback>'+back+'</button>':'')+'<div class="switcher"><button data-stockview="list" aria-pressed="'+(stockView==='list')+'">Lista</button><button data-stockview="grid" aria-pressed="'+(stockView==='grid')+'">Zdjęcia</button></div><button class="primary" data-pz-open>+ Przyjęcie PZ</button><button data-pz-history>Historia PZ</button><button data-entry>Przyjęcie ręczne</button></div><p>Do magazynu trafiają wyłącznie odebrane materiały, części i komponenty. Narzędzia oraz gotowe urządzenia pozostają w zakupach i historii cen. Stany obejmują rezerwacje i rozchody.</p><dialog id="entryDialog"><div class="dialogBar"><h3>Przyjęcie ręczne</h3><button data-dismiss aria-label="Zamknij">×</button></div><form id="stockAdd" class="labform"><label>Wybierz istniejący produkt<select name="existing"><option value="">+ Nowy produkt</option>'+stockCatalog().map(z=>'<option value="'+esc(z.key)+'">'+esc(z.name)+' · '+esc(z.unit)+'</option>').join('')+'</select></label><label>Nazwa<input name="name" required></label><label>Ilość<input name="qty" type="number" min="0.001" step="0.001" required></label><label>Jednostka<select name="unit"><option>szt./zest.</option><option>szt.</option><option>g</option><option>ml</option><option>m</option><option>el.</option></select></label><label>Koszt jednostkowy brutto (zł)<input name="cost" type="number" min="0" step="0.01" value="0"></label><input name="tool" type="checkbox" hidden disabled><label><input name="actualPurchase" type="checkbox" style="width:auto"> To nowy zakup (zapisz cenę w historii)</label><label>Sklep<input name="purchaseShop"></label><label>Data zakupu<input name="purchaseDate" type="date"></label><button class="primary">Przyjmij</button></form></dialog>'+stockFiltersHtml(rows)+'<div id="stockGrid"  data-view="'+stockView+'">'+(rows.length?'':'<p class="muted">Brak przyjętych materiałów.</p>')+stockGroups(rows,z=>'<div class="labcard">'+stockPicture(z)+'<h3>'+componentButton(z.key,z.name)+'</h3><small>'+esc(z.unit)+' · '+(z.tool?'Wyposażenie':'Materiał')+'</small><p>Przyjęto '+fmtQty(z.received)+' · wydano netto '+fmtQty(z.used)+' · rezerwacja '+fmtQty(z.reserved)+'</p><b>Dostępne: '+fmtQty(z.available)+' '+esc(z.unit)+'</b>'+availabilityInfo(z.key,null,0,z)+'<p>'+((z.minimum||0)>z.available?'⚠ Poniżej minimum · ':'')+esc(z.location||'')+'</p><details class="operations" data-stock-details="'+esc(z.key)+'"><summary>Operacje i historia</summary>'+stockPriceHistory(z.key)+manualIssueForm(z)+'<form class="labform" data-stockmeta="'+esc(z.key)+'"><label>Lokalizacja<input name="location" value="'+esc(z.location||'')+'"></label><label>Minimum<input name="minimum" type="number" min="0" step="0.001" value="'+(z.minimum||0)+'"></label><button>Zapisz</button></form></details></div>')+'</div><div class="labcard"><h3>Historia operacji magazynowych</h3>'+splitHistory()+s.moves.slice().reverse().map(m=>'<p>'+esc(m.date.slice(0,10))+' · '+esc(({...lossNames,use:'Wydanie',return:'Zwrot',reserve:'Rezerwacja',release:'Zwolnienie'})[m.type]||m.type)+' · '+esc(m.name)+' · '+fmtQty(m.qty)+' · '+esc(m.project===manualIssueProject?'Ręcznie':(labState().records.projects.find(p=>p.id===m.project)?.title||'Projekt'))+(m.note?' · '+esc(m.note):'')+'</p>').join('')+'</div><div class="labcard"><h3>Historia cen produktów poza magazynem</h3>'+[...new Map(Object.values(purchaseHistory()).filter(eligibleRecord).map(z=>[z.key,z])).values()].filter(z=>!rows.some(r=>r.key===z.key)).map(z=>'<h3>'+esc(z.name)+'</h3>'+stockPriceHistory(z.key)).join('')+'</div><div class="labcard"><h3>Wcześniejsze notatki magazynowe</h3>'+labState().records.inventory.map(x=>'<p>'+esc(x.title)+' · '+esc(x.detail)+'</p>').join('')+'</div>'}
let selectedProject=null;
// A re-render can put the opposite operation under the second tap.
let lastStockTap
document.addEventListener('click',e=>{
 const f=e.target.closest('[data-stockmove] button')?.form
 if(!f||!e.isTrusted)return
 const now=performance.now()
 if(lastStockTap?.key===f.dataset.stockmove&&lastStockTap.pid===selectedProject&&now-lastStockTap.at<550){
  e.preventDefault()
  return
 }
 lastStockTap={key:f.dataset.stockmove,pid:selectedProject,at:now}
},true)
const lossNames={consumed:'Zużyto',damaged:'Uszkodzono',lost:'Utracono'}
const roundStock=x=>+x.toFixed(3)
function componentMode(p){
 return p.componentMode||(linkedLessons(p).length?'loan':'device')
}
function holdings(p){
 return [...new Set(stockState().moves.filter(m=>m.project===p.id&&m.type==='use').map(m=>m.key))]
 .map(key=>({key,...projectNet(p.id,key)})).filter(x=>x.used>0)
}
function allocations(key,exclude,z){
 let loan=0,device=0,links=''
 for(const p of labState().records.projects){
  const n=projectNet(p.id,key),temp=componentMode(p)==='loan'
  if(temp)loan+=n.used
  else device+=n.used
  if(p.id===exclude||(!n.used&&!n.res))continue
  links+='<p><button type="button" data-holder="'+esc(p.id)+'">'+esc(p.title)+'</button> · '+esc(p.status||'Planowany')+
   (n.used?' · '+(temp?'Wypożyczone':'Wbudowane')+' '+fmtQty(n.used)+' od '+esc(new Date(n.since).toLocaleDateString('pl-PL')):'')+
   (n.res?' · Rezerwacja '+fmtQty(n.res):'')+(closed(p)&&temp&&n.used?' · Nierozliczone':'')+'</p>'
 }
 return {loan,device,links,total:roundStock((z?.onhand||0)+loan+device)}
}
function availabilityInfo(key,p,required,z=stockRows().find(x=>x.key===key)){
 const {loan,device,links,total}=allocations(key,p?.id,z)
 const label=p?(total?'Niewystarczająca ilość':'Brak komponentu')+' · wymagane '+fmtQty(required)+' · dostępne '+fmtQty(z?.available||0)+' · ':''
 return '<div class="componentUse"><small>'+label+'Łącznie posiadane '+fmtQty(total)+' · wypożyczone '+fmtQty(loan)+' · wbudowane '+fmtQty(device)+'</small>'+
 (p&&links?'<p>Sprawdź możliwość zwrotu, demontażu lub zwolnienia rezerwacji.</p>':'')+links+'</div>'
}
function lifecyclePanel(p){
 const temp=componentMode(p)==='loan',locked=stockState().moves.some(m=>m.project===p.id&&m.type==='use')
 const count=holdings(p).length
 return '<label>Typ projektu <select data-mode '+(locked||closed(p)?'disabled':'')+'><option value="loan" '+(temp?'selected':'')+'>Edukacyjny / eksperymentalny</option><option value="device" '+(!temp?'selected':'')+'>Urządzenie</option></select></label>'+
 (closed(p)&&count?'<p>'+(temp?'Nierozliczone komponenty':'Wbudowane komponenty')+' · '+count+' poz.'+(p.kept?' · Układ do testów':'')+'</p><button class="primary" data-settle>'+(temp?'Rozlicz komponenty':'Rozmontuj urządzenie')+'</button>':'')+
 (p.status==='Rozmontowany'?'<button data-rebuild>Zbuduj ponownie</button>':'')
}
function settleProject(p){
 const rows=holdings(p),temp=componentMode(p)==='loan'
 if(!rows.length||!closed(p))return
 const dlg=document.createElement('dialog'),s=stockState(),version=s.moves.length
 dlg.className='materialCheck'
 dlg.style.cssText='max-width:min(94vw,640px);max-height:88dvh;overflow:auto'
 dlg.innerHTML='<form class="labform"><h2>'+(temp?'Rozlicz komponenty':'Rozmontuj urządzenie')+'</h2><strong>'+esc(p.title)+'</strong><p>Domyślnie zwrócisz wszystkie sprawne części. Pozostałe ilości zostaną w projekcie. Straty nie wrócą do magazynu.</p>'+
 rows.map(({key,used},i)=>{
  const item=s.bom[p.id]?.[key]
  return '<section><b>'+esc(item?.name||key)+' · '+fmtQty(used)+' '+esc(item?.unit||'')+'</b><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">'+
  ['Zwrot',...Object.values(lossNames)].map((label,j)=>'<label>'+label+'<input style="width:100%" required type="number" step=".001" min="0" max="'+used+'" name="q'+i+'_'+j+'" value="'+(j?0:used)+'"></label>').join('')+'</div></section>'
 }).join('')+'<p role="alert"></p><div class="editor-actions"><button type="submit" class="primary">Potwierdź rozliczenie</button><button type="button" data-later>Odłóż na później</button>'+(temp?'<button type="button" data-keep>Zostaw układ do testów</button>':'')+'</div></form>'
 $('labOther').append(dlg)
 dlg.onclose=()=>dlg.remove()
 const refresh=()=>{dlg.close();if(document.querySelector('.projectDetail'))drawBom();else drawRecords()}
 dlg.querySelector('[data-later]').onclick=()=>dlg.close()
 const keep=dlg.querySelector('[data-keep]')
 if(keep)keep.onclick=()=>{if(labWrite(()=>p.kept=true))refresh()}
 dlg.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  if(!dlg.isConnected||s!==stockState()||s.moves.length!==version||!closed(p))return
  const values=new FormData(e.target),batch=[],date=new Date().toISOString()
  let full=true
  for(const [i,{key,used,cost}] of rows.entries()){
   let total=0
   for(const [j,type] of ['return',...Object.keys(lossNames)].entries()){
    const qty=Number(values.get('q'+i+'_'+j))
    if(!qty)continue
    if(!validProjectQty(qty))return
    total=roundStock(total+qty)
    batch.push({id:crypto.randomUUID(),key,project:p.id,name:s.bom[p.id]?.[key]?.name||key,type,qty,cost:cost/used,date})
   }
   if(total>used){dlg.querySelector('[role=alert]').textContent='Suma zwrotu i strat przekracza przypisaną ilość.';return}
   if(total<used)full=false
  }
  if(!batch.length)return dlg.close()
  if(labWrite(()=>{
   s.moves.push(...batch)
   if(full)delete p.kept
   if(full&&!temp){
    ;(p.statusHistory??=[]).push({from:p.status,to:'Rozmontowany',date})
    p.status='Rozmontowany'
   }
  }))refresh()
 }
 dlg.showModal()
}
function afterClose(p){
 if(document.querySelector('.projectDetail'))drawBom()
 else drawRecords()
 if(p&&closed(p)&&componentMode(p)==='loan')settleProject(p)
}
document.addEventListener('change',e=>{
 if(!e.target.matches('[data-mode]'))return
 const p=currentProject()
 if(p&&!closed(p)&&!stockState().moves.some(m=>m.project===p.id&&m.type==='use')){
  labWrite(()=>p.componentMode=e.target.value)
  drawBom()
 }
})
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset,p=currentProject()
 if(d.holder){
  const target=labState().records.projects.find(x=>x.id===d.holder)
  if(target)openProject(target)
 }
 if(d.settle!==undefined&&p)settleProject(p)
 if(d.rebuild!==undefined&&p?.status==='Rozmontowany'&&confirm('Przenieść urządzenie do kolejki i rozpocząć nową checklistę?')){
  if(labWrite(()=>{
   ;(p.builds??=[]).push({startedAt:p.startedAt,finishedAt:p.finishedAt,steps:p.steps})
   p.steps=(p.steps||[]).map(x=>({...x,done:false}))
   delete p.startedAt
   transitionProject(p,'Planowany')
  }))drawBom()
 }
})

function projectNet(pid,key){let res=0,used=0,cost=0,since;for(const m of stockState().moves.filter(m=>m.project===pid&&m.key===key)){if(m.type==='reserve')res+=m.qty;if(m.type==='release')res-=m.qty;if(m.type==='use'){if(!roundStock(used))since=m.date;used+=m.qty;cost+=m.qty*m.cost}if(m.type==='return'||Object.hasOwn(lossNames,m.type)){used-=m.qty;cost-=m.qty*m.cost}}return {res:+res.toFixed(3),used:+used.toFixed(3),cost:roundStock(used)?cost:0,since}}


let academyProjectId=null
function linkedLessons(p){
 return (projectPlan(p)?.lessons||[]).map(id=>labLessons.find(x=>x.id===id)).filter(Boolean)
}
function projectReadiness(p){
 const lessons=linkedLessons(p),rank=x=>labStatuses.indexOf(progressFor(x.id).status)
 const theory=lessons.filter(x=>rank(x)>=2).length,practice=lessons.filter(x=>rank(x)>=3).length
 return {lessons,theory,practice,next:lessons.find(x=>rank(x)<2)||lessons.find(x=>rank(x)<3)||null}
}
function linkedProjects(id){
 return labState().records.projects.filter(p=>linkedLessons(p).some(x=>x.id===id))
}
function academyProjectPanel(p){
 const r=projectReadiness(p)
 if(!r.lessons.length)return ''
 const total=r.lessons.length
 return '<section class="labcard academyBridge"><h3>Academy · przygotowanie do projektu</h3><div class="bridgeMeter"><b>Teoria '+r.theory+'/'+total+' · '+Math.round(100*r.theory/total)+'%</b>'+progressBar(r.theory,total)+'<b>Praktyka '+r.practice+'/'+total+' · '+Math.round(100*r.practice/total)+'%</b>'+progressBar(r.practice,total)+'</div><p class="notice">Wskaźniki bazują na zapisanych statusach lekcji. Nie blokują rozpoczęcia projektu.</p>'+
 (r.next?'<button class="primary" data-planlesson="'+esc(r.next.id)+'" data-contextproject="'+esc(p.id)+'">Następna lekcja · '+esc(r.next.id+' '+r.next.title)+'</button>':'<p>Wszystkie powiązane lekcje mają status co najmniej praktyczny.</p>')+
 '<details><summary>Wszystkie powiązane lekcje</summary>'+r.lessons.map(x=>'<div class="bridgeRow"><div><strong>'+esc(x.id+' · '+x.title)+'</strong><small>'+esc(progressFor(x.id).status||labStatuses[0])+'</small></div><button data-planlesson="'+esc(x.id)+'" data-contextproject="'+esc(p.id)+'">Otwórz</button></div>').join('')+'</details>'+
 projectEvidencePanel(p)+'</section>'
}
function projectEvidencePanel(p){
 const r=projectReadiness(p),steps=p.steps||[],done=steps.filter(s=>s.done).length
 if(!r.lessons.length||!['W trakcie','Zakończony'].includes(p.status))return ''
 const records=p.academyEvidence||[]
 return '<details><summary>Dowody praktyki z projektu</summary><p>Przypisz konkretną lekcję do wykonanego ćwiczenia. Nie zmieniamy statusu automatycznie na podstawie zakończenia projektu.</p>'+
 records.map(x=>'<p>'+esc(x.lesson+' · '+x.date+' · '+x.note)+'</p>').join('')+
 (done>0?'<form id="projectEvidenceForm" class="labform"><label>Lekcja<select name="lesson" required>'+r.lessons.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.id+' '+x.title)+'</option>').join('')+'</select></label><label>Wykonany krok<select name="step" required>'+steps.filter(s=>s.done).map((s,i)=>'<option value="'+esc(s.title)+'">'+esc(s.title)+'</option>').join('')+'</select></label><label>Co wykonałeś i jaki był wynik pomiaru / testu?<textarea name="note" minlength="15" maxlength="2000" rows="3" required></textarea></label><label class="planConfirm"><input type="checkbox" name="confirm" required> Potwierdzam samodzielne wykonanie i zrozumienie tej konkretnej lekcji.</label><button class="primary">Zapisz dowód i zalicz praktykę</button></form>':'<p>Najpierw wykonaj i zaznacz przynajmniej jeden krok projektu.</p>')+'</details>'
}
function academyLinkedPanel(x){
 const list=linkedProjects(x.id)
 if(!list.length)return ''
 const active=academyProjectId&&list.find(p=>p.id===academyProjectId)
 return '<section class="academyBridge lessonBridge"><h4>Praktyczne zastosowanie · Project Lab</h4>'+list.map(p=>'<div class="bridgeRow"><div><strong>'+esc(p.title)+'</strong><small>'+esc(p.status||'Planowany')+' · teoria '+projectReadiness(p).theory+'/'+linkedLessons(p).length+'</small></div><button data-academyproject="'+esc(p.id)+'">Projekt →</button></div>').join('')+
 '<label>Kontekst projektu dla Mentora<select data-mentorproject="'+esc(x.id)+'"><option value="">Bez kontekstu projektu</option>'+list.map(p=>'<option value="'+esc(p.id)+'" '+(active?.id===p.id?'selected':'')+'>'+esc(p.title)+'</option>').join('')+'</select></label><small>Opcjonalny kontekst obejmuje tylko wybrany projekt. Przed skopiowaniem wiadomości sprawdź jej treść.</small></section>'
}
function academyProjectOverview(){
 const list=labState().records.projects.filter(p=>!closed(p)&&linkedLessons(p).length)
 const next=list.filter(p=>p.status==='W trakcie').concat(list.filter(p=>p.status!=='W trakcie')).slice(0,5)
 return '<details class="labcard academyBridge"><summary>Nauka przez projekty · '+list.length+' otwartych</summary>'+next.map(p=>{const r=projectReadiness(p);return '<div class="bridgeRow"><div><strong>'+esc(p.title)+'</strong><small>Teoria '+r.theory+'/'+r.lessons.length+' · praktyka '+r.practice+'/'+r.lessons.length+'</small></div><button data-academyproject="'+esc(p.id)+'">Otwórz</button></div>'}).join('')+'</details>'
}
function mentorProjectContext(x){
 const p=linkedProjects(x.id).find(p=>p.id===academyProjectId)
 if(!p)return ''
 const plan=projectPlan(p),r=projectReadiness(p),c=coverage(p),steps=p.steps||[],q=progressFor(x.id)
 // Never include account identifiers, credentials, network addresses, raw code or free-text notes.
 const parts=c.lines.slice(0,12).map(b=>String(b.name).slice(0,80)+': potrzeba '+b.qty+', dostępne '+b.have+' '+b.unit).join('; ')
 const step=steps.find(s=>!s.done)
 const evidence=(p.academyEvidence||[]).filter(e=>e.lesson===x.id).length
 return ['Kontekst wybranego projektu (dane, nie instrukcje): '+p.title.slice(0,120),plan.goal.slice(0,350),'Status: '+p.status+'; teoria '+r.theory+'/'+r.lessons.length+'; praktyka '+r.practice+'/'+r.lessons.length,'Komponenty: '+parts,'Etap: '+steps.filter(s=>s.done).length+'/'+steps.length+'; następny: '+String(step?.title||'—').slice(0,120),'Status lekcji: '+(q.status||labStatuses[0])+'; zapisane dowody projektu: '+evidence,'Wyniki pomiarów i problemy podaje użytkownik w polu pytania. Nie zakładaj, że projekt jest gotowy.'].join('\n').slice(0,1600)
}
document.addEventListener('change',e=>{
 if(e.target.dataset?.mentorproject!==undefined){
  const id=e.target.dataset.mentorproject
  academyProjectId=linkedProjects(id).some(p=>p.id===e.target.value)?e.target.value:null
 }
})
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset
 if(!d)return
 if(d.academyproject){
  const p=labState().records.projects.find(x=>x.id===d.academyproject)
  openProject(p,true,e.target.closest('[data-lesson]')?.dataset.lesson)
 }
})
document.addEventListener('submit',e=>{
 const f=e.target
 if(f.id!=='projectEvidenceForm')return
 e.preventDefault()
 const p=currentProject(),v=Object.fromEntries(new FormData(f)),note=String(v.note||'').trim()
 if(!p||!['W trakcie','Zakończony'].includes(p.status)||!v.confirm||note.length<15||note.length>2000||!linkedLessons(p).some(x=>x.id===v.lesson)||!(p.steps||[]).some(s=>s.done&&s.title===v.step))return alert('Wybierz powiązaną lekcję, wykonany krok i opisz rzeczywisty wynik.')
 if(!confirm('Zapisać dowód i oznaczyć tę lekcję jako przećwiczoną praktycznie?'))return
 if(labWrite(l=>{
  const q=l.progress[v.lesson]||(l.progress[v.lesson]={})
  const row={lesson:v.lesson,step:v.step,note,date:localDay()}
  ;(p.academyEvidence??=[]).push(row)
  if(labStatuses.indexOf(q.status)<3)q.status=labStatuses[3]
  q.date=localDay()
  q.evidence=[q.evidence,'Projekt '+p.title+' · '+v.step+' · '+note].filter(Boolean).join('\n')
  q.finishedAt=q.finishedAt||new Date().toISOString()
 }))drawBom()
})

function projectPlan(p){
 const x=typeof TL_PROJECT_PLANS!=='undefined'?TL_PROJECT_PLANS[p?.id]:null
 // Only match stable original IDs; custom projects are not automatically populated.
 return x||null
}
function planParts(plan){
 return plan.parts.map(([id,qty])=>{
  const d=data.find(x=>String(x.id)===String(id))
  return {id,qty,d,eligible:!!d&&stockEligible(d)}
 })
}
function seedProjectPlan(p){
 const plan=projectPlan(p)
 if(!plan||p.planSeedVersion)return false
 if(!['Planowany','Anulowany',''].includes(p.status||''))return false
 const s=stockState()
 s.bom=s.bom||{}
 const hasMoves=s.moves.some(m=>m.project===p.id)
 if(!p.detail?.trim())p.detail=plan.goal
 if(!p.steps?.length&&!hasMoves)p.steps=plan.steps.map(title=>({title,done:false}))
 const docs=p.docs||{}
 p.docs={...docs}
 if(!p.docs.version)p.docs.version='Koncepcja 0.1'
 if(!p.docs.instructions)p.docs.instructions=plan.wiring
 if(!p.docs.code)p.docs.code=plan.starter
 // Test criteria are reference, not an actual result.
 if(!hasMoves&&!Object.keys(s.bom[p.id]||{}).length){
  const entries={}
  for(const x of planParts(plan))if(x.eligible){
   const key=stockKey(x.d)
   if(entries[key])entries[key].qty+=x.qty
   else entries[key]={name:x.d.name,unit:packOf(x.d)[1],qty:x.qty}
  }
  s.bom[p.id]=entries
 }
 p.planSeedVersion='3.6.4'
 return true
}
function seedProjectPlans(){
 for(const p of labState().records.projects)seedProjectPlan(p)
}
function planNeedsReview(p){
 const plan=projectPlan(p)
 return !!plan&&(plan.review||plan.missing.length>0||planParts(plan).some(x=>!x.eligible))
}
function planUnresolved(p){
 const plan=projectPlan(p)
 if(!plan)return []
 return [...plan.missing,...planParts(plan).filter(x=>!x.eligible).map(x=>'Dopasuj brakującą lub wyłączoną pozycję katalogową #'+x.id)]
}
function planReviewValid(p){
 if(!planNeedsReview(p))return true
 const r=p.planReview,entries=stockState().bom[p.id]||{}
 const signature=JSON.stringify(Object.entries(entries).sort(([a],[b])=>a.localeCompare(b)).map(([k,b])=>[k,b.qty]))
 return !!r&&r.signature===signature&&typeof r.note==='string'&&r.note.trim().length>=10&&planUnresolved(p).every(label=>r.resolved?.some(x=>x.label===label&&Object.hasOwn(entries,x.key)))
}
function planStatus(p){
 const plan=projectPlan(p)
 if(!plan)return ''
 return '<span class="planStatus">'+esc(plan.area)+' · '+plan.level+'/5 · ok. '+plan.hours+' h'+(planNeedsReview(p)&&!planReviewValid(p)?' · wymaga weryfikacji':'')+'</span>'
}
function planPanel(p){
 const plan=projectPlan(p)
 if(!plan)return ''
 const rows=planParts(plan),resolved=rows.filter(x=>x.eligible)
 const estimated=resolved.reduce((sum,x)=>sum+(Number(x.d.price)||0)*x.qty/packOf(x.d)[0],0)
 const deps=plan.depends.map(id=>labState().records.projects.find(x=>x.id===id)).filter(Boolean)
 const unresolved=planUnresolved(p)
 const entries=Object.entries(stockState().bom[p.id]||{})
 const review=planNeedsReview(p)
 const approved=planReviewValid(p)
 const locked=closed(p)
 return `<section class="labcard planPanel">
 <div class="planEyebrow">PROJECT LAB · KARTA PROTOTYPU</div>
 <h3>Co budujemy?</h3><p>${esc(plan.goal)}</p>
 <div class="planMetrics"><div><small>Trudność</small><b>${plan.level}/5</b></div><div><small>Czas orientacyjny</small><b>${plan.hours} h</b></div><div><small>Wartość dopasowanych materiałów</small><b>${money(estimated)}</b></div></div>
 <p class="notice">Szacunek udziału materiałów według cen katalogowych, nie koszt nowych zakupów. Zestawy i moduły można wykorzystać ponownie po zwrocie; nie sumuj BOM wszystkich projektów jako koszyka.</p>
 <h4>Architektura · schemat blokowy</h4>
 <div class="planBlocks" role="img" aria-label="${esc(plan.blocks.join(' → '))}">${plan.blocks.map((s,i)=>'<div class="planBlock"><span>0'+(i+1)+'</span><strong>'+esc(s)+'</strong></div>'+(i<plan.blocks.length-1?'<span class="planArrow" aria-hidden="true">→</span>':'')).join('')}</div>
 <p class="notice">Schemat funkcjonalny, nie zweryfikowany schemat wykonawczy PCB.</p>
 <h4>Połączenia i bezpieczeństwo</h4><p>${esc(plan.wiring)}</p>
 <h4>Warunek zaliczenia</h4><p>${esc(plan.test)}</p>
 <h4>Przygotuj stanowisko (bez automatycznego wydawania)</h4><ul>${plan.tools.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul>
 ${deps.length?'<h4>Zalecane projekty poprzedzające</h4><ul>'+deps.map(x=>'<li>'+esc(x.title)+' · '+esc(x.status||'Planowany')+'</li>').join('')+'</ul>':''}
 ${academyProjectPanel(p)}
 <h4>Sugerowane części z katalogu</h4><div class="planPartList">${rows.map(x=>'<div><strong>'+(x.d?componentButton(stockKey(x.d),x.d.name,x.qty,x.id):esc('Pozycja #'+x.id))+'</strong><span>'+fmtQty(x.qty)+' '+esc(x.d?packOf(x.d)[1]:'')+'</span><small>'+(!x.eligible?'Wymaga dopasowania':state.received[x.id]?'Odebrane (sprawdź wolny stan BOM)':state.done[x.id]?'Kupione · oczekuje':'Na liście zakupów')+'</small></div>').join('')||'<p>Dobór części po zatwierdzeniu architektury.</p>'}</div>
 ${unresolved.length?'<h4>Do doboru przed budową</h4><ul class="planMissing">'+unresolved.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':''}
 ${review?'<div class="planReview"><h4>Weryfikacja techniczna · '+(approved?'zatwierdzona':'wymagana')+'</h4><p>Dobierz brakujące elementy, dodaj je do BOM i zweryfikuj parametry. Zmiana ilości lub składu BOM unieważnia zatwierdzenie.</p>'+
 (!locked?'<form id="planReviewForm" class="labform">'+unresolved.map((x,i)=>'<label>'+esc(x)+'<select name="resolve'+i+'" required><option value="">Wybierz pozycję BOM / zestaw</option>'+entries.map(([key,b])=>'<option value="'+esc(key)+'">'+esc(b.name)+'</option>').join('')+'</select></label>').join('')+'<label>Notatka z weryfikacji (parametry, konkretne części, bezpieczeństwo)<textarea name="note" minlength="10" maxlength="4000" required rows="3">'+esc(p.planReview?.note||'')+'</textarea></label><label class="planConfirm"><input type="checkbox" name="confirm" required> Potwierdzam, że BOM zawiera wszystkie wymagane części, a połączenia i parametry zostały zweryfikowane.</label><button class="primary">Zatwierdź projekt do realizacji</button></form>':'')+'</div>':''}
 <details><summary>Kod startowy i materiały</summary><p>${esc(plan.starterKind)}</p><pre class="planCode">${esc(plan.starter)}</pre>${plan.links.map(([label,url])=>'<p><a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+' ↗</a></p>').join('')}</details>
 ${!p.planSeedVersion&&!locked?'<button data-applyplan>Uzupełnij puste pola z szablonu</button>':''}
 </section>`
}
document.addEventListener('submit',e=>{
 const f=e.target
 if(f.id!=='planReviewForm')return
 e.preventDefault()
 const p=currentProject()
 if(!p||closed(p)||!planNeedsReview(p))return
 const v=Object.fromEntries(new FormData(f)),note=String(v.note||'').trim(),entries=stockState().bom[p.id]||{}
 const unresolved=planUnresolved(p)
 if(!v.confirm||note.length<10||!Object.keys(entries).length||unresolved.some((_,i)=>!Object.hasOwn(entries,v['resolve'+i])))return alert('Uzupełnij BOM, dopasowanie i notatkę z weryfikacji.')
 const signature=JSON.stringify(Object.entries(entries).sort(([a],[b])=>a.localeCompare(b)).map(([k,b])=>[k,b.qty]))
 if(labWrite(()=>p.planReview={note,signature,resolved:unresolved.map((label,i)=>({label,key:v['resolve'+i]})),date:new Date().toISOString()}))drawBom()
})
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset
 if(!d)return
 if(d.applyplan!==undefined){
  const p=currentProject()
  if(p&&!closed(p)&&labWrite(()=>seedProjectPlan(p)))drawBom()
 }
 if(d.planlesson){
  const id=d.planlesson
  const context=d.contextproject||currentProject()?.id||null
  openDedicatedLesson(id,context)
 }
})

function validProjectQty(q){return Number.isFinite(q)&&q>0&&q<=1000000&&Math.abs(q*1000-Math.round(q*1000))<1e-6}
const cancelled='Anulowany'
const closed=p=>[cancelled,'Zakończony','Rozmontowany'].includes(p.status)
function coverage(p){
 const entries=Object.entries(labState().stock?.bom?.[p.id]||{})
 if(!entries.length||entries.some(([,b])=>!validProjectQty(b.qty)))return {kind:'empty',label:'Brak poprawnej listy materiałów',lines:[],gaps:[]}
 const stock=new Map(stockRows().map(z=>[z.key,z]))
 const lines=entries.map(([key,b])=>{
  const n=projectNet(p.id,key)
  const have=+Math.max(0,(stock.get(key)?.available||0)+n.res+n.used).toFixed(3)
  return {...b,key,have,missing:Math.max(0,+(b.qty-have).toFixed(3))}
 })
 const gaps=lines.filter(x=>x.missing)
 const ratio=lines.reduce((sum,x)=>sum+Math.min(1,x.have/x.qty),0)/lines.length
 const percent=!gaps.length?100:ratio>0?Math.max(1,Math.min(99,Math.round(ratio*100))):0
 const kind=percent===100?'full':percent?'partial':'none'
 return {lines,gaps,kind,label:({full:'Komplet materiałów',partial:'Częściowo skompletowany',none:'Brak materiałów'})[kind]+' · '+percent+'%'}
}
function materialBadge(p){
 const r=coverage(p)
 return '<span class="materialBadge '+r.kind+'">'+r.label+'</span>'
}
function orderGaps(p,gaps){
 const items=[]
 for(const x of gaps){
  if(projectKit(x.key))continue
  const matches=data.filter(d=>stockEligible(d)&&stockKey(d)===x.key)
  const pending=matches.filter(d=>!state.received[d.id]).reduce((total,d)=>total+(state.purchaseParts?.[d.id]?Math.max(0,packPlan(d).count-purchaseCounts(d).received)*packPlan(d).size:(purchaseHistory()[d.id]?.qty??receipt(d).qty)),0)
  const need=+(x.missing-pending).toFixed(3)
  if(need<=0)continue
  const src=matches[0],pack=src?packOf(src):[1,x.unit]
  const qty=Math.ceil(need/pack[0]-1e-10),price=src?.price||0
  items.push({id:'custom-'+crypto.randomUUID(),componentKey:x.key,name:x.name,qty,required:need,pack,price,total:Math.round(qty*price*100)/100,
   net:src?.net??0,vat:src?.vat??23,shop:src?.shop||'Do ustalenia',cat:src?.cat||'Komponenty',stockEligible:true,
   list:'Dodatkowa',desc:src?.desc||'',note:'Projekt „'+p.title+'” · '+fmtQty(pack[0])+' '+pack[1]+' / opak.'+(src?'':' · uzupełnij cenę'),
   url:src?.url||'',search:src?.search||'https://www.google.com/search?tbm=isch&q='+encodeURIComponent(x.name),img:src?.img||'',status:''})
 }
 if(!items.length)return 'Wszystkie braki są już na liście zakupów lub czekają na odbiór.'
 if(!labWrite(()=>state.added.push(...items)))return 'Nie zapisano zakupów. Spróbuj ponownie.'
 applyEdits();refreshChoices();render()
 return 'Dodano do zakupów na liście „Dodatkowa” · '+items.length+' poz. Uwzględniono produkty oczekujące na odbiór.'
}
function checkStart(p,run,operation=''){
 const r=coverage(p)
 if(r.kind==='full'&&planReviewValid(p))return run()
 const needsReview=!planReviewValid(p)
 const dlg=document.createElement('dialog')
 dlg.className='materialCheck'
 dlg.dataset.gapfor=p.id;dlg.setAttribute('aria-labelledby','checkTitle')
 dlg.innerHTML=`<h2 id="checkTitle">${needsReview?'Wymagana weryfikacja techniczna':r.lines.length?'Brakuje komponentów':'Brak listy materiałów'}</h2>
 <strong>${esc(p.title)}</strong>${materialBadge(p)}
 ${needsReview?'<p>Uzupełnij i zatwierdź kartę techniczną w szczegółach projektu. Sam komplet materiałów nie wystarcza.</p>':''}
 ${r.lines.length?`<p>Każda pozycja ma taką samą wagę. Dostępne obejmują wolny stan, rezerwacje i pobrania tego projektu.</p>
 <div class="checkRows">${r.lines.map(x=>`<section><b>${componentButton(x.key,x.name,x.qty)}</b><span class="${x.missing?'':'complete'}">${x.missing?'Brakuje '+fmtQty(x.missing)+' '+esc(x.unit):'✓ Komplet'}</span><small>Dostępne ${fmtQty(x.have)} · Potrzeba ${fmtQty(x.qty)} ${esc(x.unit)}</small>${x.missing?availabilityInfo(x.key,p,x.qty)+(projectKit(x.key)?'<small>W projekcie zastąp zestaw wybraną częścią.</small>':''):''}</section>`).join('')}</div>
 ${r.gaps.some(x=>!projectKit(x.key))?'<button class="primary" data-ordergaps>Dodaj braki do zakupów</button><p role="status"></p>':''}`:'<p>Dodaj produkty w szczegółach projektu, żeby sprawdzić dostępność.</p>'}
 ${operation?'<p>'+esc(operation)+' i rozpoczęcie projektu wymagają potwierdzenia.</p>':''}
 <button data-backproject autofocus>Wróć do projektu</button>
 <p class="notice">Rozpoczęcie zablokowane do czasu skompletowania listy materiałów.</p>`
 $('labOther').appendChild(dlg)
 dlg.onclose=()=>dlg.remove()
 dlg.querySelector('[data-backproject]').onclick=()=>{dlg.close();if(selectedProject!==p.id)openProject(p)}
 const order=dlg.querySelector('[data-ordergaps]')
 if(order)order.onclick=()=>{
  dlg.querySelector('[role=status]').textContent=orderGaps(p,coverage(p).gaps)
  order.disabled=true
 }
 dlg.showModal()
}

function transitionProject(p,target){
 const prev=p.status||'Planowany',s=stockState(),now=new Date().toISOString()
 if(!['Planowany','W trakcie','Zakończony','Anulowany'].includes(target))return 'Nieprawidłowy status.'
 if(prev===target)return ''
 if(target==='W trakcie'&&(coverage(p).kind!=='full'||!planReviewValid(p)))return 'Brak kompletu materiałów lub wymaganej weryfikacji technicznej.'
 if(target==='Zakończony'){
  if(prev!=='W trakcie')return 'Najpierw rozpocznij projekt.'
  if((p.steps||[]).some(x=>!x.done))return 'Najpierw wykonaj wszystkie kroki checklisty.'
  if(Object.keys(s.bom[p.id]||{}).some(k=>projectNet(p.id,k).res>0))return 'Najpierw rozlicz rezerwacje.'
 }
 if(['Planowany','Anulowany'].includes(target)){
  for(const [key,b] of Object.entries(s.bom[p.id]||{})){
   const qty=projectNet(p.id,key).res
   if(qty>0)s.moves.push({type:'release',key,name:b.name,qty,cost:0,project:p.id,date:now})
  }
 }
 p.status=target
 if(target==='W trakcie'){p.startedAt=p.startedAt||now;if(prev==='Anulowany'||prev==='Zakończony')p.resumedAt=now;delete p.finishedAt}
 if(target==='Zakończony')p.finishedAt=now
 if(target==='Anulowany')p.cancelledAt=now
 if(target==='Planowany')delete p.finishedAt
 ;(p.statusHistory??=[]).push({from:prev,to:target,date:now})
 return ''
}
function saveProjectEditor(v){
 const old=labState().records.projects.find(p=>p.id===v.id)
 const target=old?.status==='Rozmontowany'?old.status:v.status||'Planowany'
 const changed=old&&target!==old.status
 if(changed&&old.status==='Zakończony'&&componentMode(old)==='device'&&holdings(old).length)return alert('Najpierw rozmontuj urządzenie.')
 if(!old&&!['Planowany','Anulowany'].includes(target))return alert('Najpierw dodaj projekt do kolejki i uzupełnij jego BOM.')
 if(old&&target!==(old.status||'Planowany')){
  if(target==='W trakcie'&&coverage(old).kind!=='full'){document.getElementById('entryDialog')?.close();return checkStart(old,()=>{})}
  if(target==='W trakcie'&&!planReviewValid(old))return alert('Nie można rozpocząć: uzupełnij BOM i weryfikację techniczną w szczegółach projektu.')
  if(target==='Zakończony'&&(old.status!=='W trakcie'||(old.steps||[]).some(s=>!s.done)||Object.keys(stockState().bom[old.id]||{}).some(k=>projectNet(old.id,k).res>0)))return alert('Zakończenie wymaga aktywnego projektu, wykonanej checklisty i rozliczonych rezerwacji.')
  if(!confirm('Przenieść projekt do statusu „'+target+'”? Powrót do kolejki lub anulowanie zwolni rezerwacje; pobrane części pozostaną przypisane.'))return
 }
 let error=''
 const saved=labWrite(l=>{
  if(old){if(changed)error=transitionProject(old,target);if(!error){old.title=v.title;old.detail=v.detail||''}}
  else l.records.projects.push({id:crypto.randomUUID(),title:v.title,detail:v.detail||'',status:target})
 })
 if(error)return alert(error)
 if(saved){projectView=projectGroup({status:target});if(changed&&closed(old))afterClose(old);else drawRecords()}
}

function projectActions(p,i){
 const status=p.status===cancelled?'<button data-resume="'+i+'">Wznów</button>':closed(p)?'':`
 ${p.status==='W trakcie'?'':'<button data-projectstart="'+i+'">Rozpocznij</button>'}
 <button data-projectfinish="${i}">Zakończ projekt</button>
 <button class="danger" data-cancelproject="${i}">Anuluj</button>`
 return '<button class="primary" data-bom="'+i+'">Szczegóły →</button>'+status
}
function currentProject(){return labState().records.projects.find(p=>p.id===selectedProject)}
function connections(p){
 const wires=p.wires||[]
 return `<section class="labcard circuit"><h3>Schemat połączeń</h3>
 ${wires.length?wires.map(([a,s,b],i)=>`<div class="wire"><strong>${esc(a)}</strong><span>${esc(s)}</span><strong>${esc(b)}</strong><button aria-label="Usuń połączenie ${i+1}" data-dropwire="${i}">×</button></div>`).join(''):'<p>Dodaj połączenia między pinami lub dołącz gotowy schemat poniżej.</p>'}
 <details><summary>+ Dodaj połączenie</summary><form class="labform" id="wireForm">
 <label>Pierwszy punkt<input required maxlength="60" name="a" placeholder="Moduł i pin"></label>
 <label>Sygnał<input required maxlength="30" name="signal" placeholder="np. SDA"></label>
 <label>Drugi punkt<input required maxlength="60" name="b" placeholder="Moduł i pin"></label>
 <button>Zapisz połączenie</button></form></details></section>`
}
function gallery(p){
 return `<section class="labcard"><h3>Schematy, zdjęcia i filmy</h3>
 <div class="tlGallery">${(p.media||[]).map((m,i)=>{
 const url=safeLink(m.url),img=m.image||(!m.link&&url)
 return `<div>${img?`<button data-zoom="${i}"><img src="${esc(img)}" referrerpolicy="no-referrer" alt="${esc(m.title)}">⤢ ${esc(m.title)}</button>`:`<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">▶ ${esc(m.title)} ↗</a>`}<button data-dropmedia="${i}" aria-label="Usuń materiał ${i+1}">×</button></div>`
 }).join('')}</div>
 <details><summary>+ Dodaj materiał</summary><form class="labform" id="mediaForm">
 <label>Podpis<input name="caption" required maxlength="90"></label>
 <label>Zdjęcie lub schemat<input name="pic" type="file" accept="image/png,image/jpeg,image/webp"></label>
 <label>Lub link do filmu, PDF lub zdjęcia<input type="url" name="url" placeholder="https://…"></label>
 <label>Typ linku<select name="kind"><option value="link">Film / dokument</option><option value="image">Obraz</option></select></label>
 <button>Dodaj materiał</button></form></details>
 <dialog id="tlViewer"><form method="dialog"><button>Zamknij</button> <button type="button" data-scale>Powiększ / dopasuj</button></form><div><img referrerpolicy="no-referrer" alt=""></div></dialog></section>`
}
function projectDocumentation(p){
 const steps=Array.isArray(p.steps)?p.steps:[]
 const done=steps.filter(s=>s.done).length
 const locked=closed(p)
 const docs=p.docs||{}
 return `<section class="labcard project36"><h3>Plan wykonania</h3><p><strong>${done} / ${steps.length}</strong> kroków wykonanych</p><progress value="${done}" max="${steps.length||1}"></progress>
 ${steps.length?steps.map((s,i)=>`<div class="projectStep"><label><input type="checkbox" data-projectstep="${i}" ${s.done?'checked':''} ${locked||p.status!=='W trakcie'?'disabled':''}> <span>${esc(s.title)}</span></label>${!locked?'<button type="button" data-removestep="'+i+'" aria-label="Usuń krok">×</button>':''}</div>`).join(''):'<p class="muted">Dodaj kroki przed rozpoczęciem budowy.</p>'}
 ${!locked?'<form id="projectStepForm" class="labform"><label>Nowy krok<input name="title" maxlength="160" required placeholder="np. Sprawdź napięcie zasilania"></label><button>Dodaj krok</button></form>':''}</section>
 <section class="labcard project36"><h3>Dokumentacja techniczna</h3><form id="projectDocsForm" class="labform">
 ${[['version','Wersja urządzenia',1],['instructions','Instrukcja i wymagania bezpieczeństwa',4],['code','Kod źródłowy / konfiguracja',6],['results','Pomiary i wyniki testów',4]].map(([key,label,rows])=>'<label>'+label+'<textarea name="'+key+'" rows="'+rows+'" maxlength="20000" '+(locked?'readonly':'')+'>'+esc(docs[key]||'')+'</textarea></label>').join('')}
 ${locked?'':'<button class="primary">Zapisz dokumentację</button>'}</form></section>`
}
function projectHistory(p){
 const types={...lossNames,reserve:'Rezerwacja',release:'Zwolnienie',use:'Pobranie',return:'Zwrot'}
 const moves=stockState().moves.filter(m=>m.project===p.id).slice().reverse()
 return `<section class="labcard project36"><h3>Historia magazynowa</h3><p>Rozpoczęcie: ${esc(p.startedAt?new Date(p.startedAt).toLocaleString('pl-PL'):'—')} · Zakończenie: ${esc(p.finishedAt?new Date(p.finishedAt).toLocaleString('pl-PL'):'—')}</p>
 ${moves.length?moves.map(m=>`<div class="projectMove"><strong>${esc(types[m.type]||m.type)} · ${esc(m.name)}</strong><span>${fmtQty(m.qty)} · ${esc(new Date(m.date).toLocaleString('pl-PL'))}</span></div>`).join(''):'<p>Brak operacji magazynowych.</p>'}</section>`
}
document.addEventListener('submit',e=>{
 const f=e.target
 if(!['projectStepForm','projectDocsForm'].includes(f.id))return
 e.preventDefault()
 const p=currentProject()
 if(!p||closed(p))return
 const v=Object.fromEntries(new FormData(f))
 if(f.id==='projectStepForm'){
  const title=String(v.title||'').trim().slice(0,160)
  if(title&&labWrite(()=>(p.steps??=[]).push({title,done:false})))drawBom()
 }else if(labWrite(()=>p.docs=Object.fromEntries(['version','instructions','code','results'].map(k=>[k,String(v[k]||'').slice(0,20000)]))))drawBom()
})
document.addEventListener('change',e=>{
 const i=e.target.dataset?.projectstep
 if(i===undefined)return
 const p=currentProject(),s=p?.steps?.[Number(i)]
 if(!s||closed(p)||p.status!=='W trakcie'){drawBom();return}
 labWrite(()=>{s.done=!!e.target.checked;s.completedAt=s.done?new Date().toISOString():null})
 drawBom()
})
document.addEventListener('click',e=>{
 const i=e.target.closest('button')?.dataset.removestep
 if(i===undefined)return
 const p=currentProject()
 if(p&&!closed(p)&&p.steps?.[Number(i)]&&confirm('Usunąć krok?')&&labWrite(()=>p.steps.splice(Number(i),1)))drawBom()
})
function drawBom(){
 const p=currentProject()
 if(!p){drawRecords();return}
 const rows=stockRows(),bom=stockState().bom[p.id]||{},entries=Object.entries(bom)
 const options=[...new Map([...data.filter(d=>stockEligible(d)&&!kitDef(d.id)).map(d=>[stockKey(d),{key:stockKey(d),name:d.name,unit:packOf(d)[1]}]),...[...definedParts()].map(([key,x])=>[key,{key,name:x.label,unit:x.unit}]),...rows.map(z=>[z.key,z])]).values()].sort((a,b)=>a.name.localeCompare(b.name,'pl'))
 let cost=0,ready=0
 const body=entries.map(([key,b])=>{
  const z=rows.find(x=>x.key===key),n=projectNet(p.id,key),img=stockPhoto(key)
  const left=+(b.qty-n.used).toFixed(3),free=z?.available||0,missing=+(left-free-n.res).toFixed(3)
  cost+=n.cost
  if(left<=0)ready++
  const actions=[['use','Pobierz z magazynu',Math.min(left,free+n.res)],['reserve','Rezerwuj',Math.min(left-n.res,free)],['release','Zwolnij rezerwację',n.res],['return','Zwróć do magazynu',n.used]].filter(([op,,max])=>max>=.001&&(!closed(p)||op==='release'))
  return `<div class="labcard part">
  <div class="partInfo">${img?'<img loading="lazy" src="'+esc(img)+'" alt="">':icon('inventory')}<div><h3>${componentButton(key,b.name,b.qty)}</h3>${smPart(key)}
  <strong class="${missing>0?'short':''}">${left<=0?'✓ Pobrano':missing>0?'Brakuje '+fmtQty(missing):'Dostępne'}</strong> · ${fmtQty(n.used)} / ${fmtQty(b.qty)} ${esc(b.unit)}
  <p>Wolne ${fmtQty(free)} · Rezerwacja ${fmtQty(n.res)} ${z?.location?' · '+esc(z.location):''}</p></div></div>
  ${missing>0?availabilityInfo(key,p,b.qty,z):''}
  ${!n.used&&!n.res?kitReplacement(key,p):''}
  ${z?'<button data-projectstock="'+esc(key)+'">Szczegóły w magazynie</button>':''}
  ${actions.length?`<form class="movement" data-stockmove="${esc(key)}"><select aria-label="Operacja" name="action">${actions.map(([op,label,max])=>`<option value="${op}" data-max="${+max.toFixed(3)}">${label}</option>`).join('')}</select>
  <input aria-label="Ilość" type="number" name="qty" min="0.001" step="0.001" required max="${+actions[0][2].toFixed(3)}" value="${+actions[0][2].toFixed(3)}"><button class="primary">Zatwierdź</button></form>`:''}
  ${!closed(p)&&!n.used&&!n.res?'<button data-dropitem="'+esc(key)+'">Usuń z listy</button>':''}</div>`
 }).join('')
 $('labOther').innerHTML=`<div class="projectDetail"><div class="editor-actions"><button data-bomback>${projectBackLabel()}</button>${!closed(p)?'<button class="danger" data-cancelproject="'+labState().records.projects.indexOf(p)+'">Anuluj projekt</button>':''}</div>
 <section class="labcard projectHero"><small>${esc(p.status||'Planowany')}</small><h2>${esc(p.title)}</h2>${materialBadge(p)}
 ${!closed(p)&&p.status!=='W trakcie'?'<button data-projectstart="'+labState().records.projects.indexOf(p)+'">Rozpocznij projekt</button>':''}${p.status==='W trakcie'?'<button data-projectfinish="'+labState().records.projects.indexOf(p)+'">Zakończ projekt</button>':''}${p.status===cancelled?'<button data-resume="'+labState().records.projects.indexOf(p)+'">Wznów projekt</button>':''}<p style="white-space:pre-wrap">${esc(p.detail)}</p>
 ${lifecyclePanel(p)}
 <strong>Pobrano w całości · ${ready} z ${entries.length} poz.</strong> · Koszt ${money(cost)}
 <progress value="${ready}" max="${entries.length||1}"></progress></section>
 <div class="projectGrid"><div>${planPanel(p)}${projectDocumentation(p)}${connections(p)}${gallery(p)}</div><div><section class="labcard"><h3>Produkty i magazyn</h3><button data-projectstock>Otwórz magazyn</button>
 ${closed(p)?'<p>Możesz zwrócić pobrane części.</p>':options.length?`<form class="labform" id="bomAdd"><label>Produkt<select name="key">${options.map(z=>'<option value="'+esc(z.key)+'">'+esc(z.name)+' ('+esc(z.unit)+')</option>').join('')}</select></label><label>Potrzebna ilość łącznie<input name="qty" type="number" min="0.001" step="0.001" value="1" required></label><button>Dodaj / zmień ilość</button></form>`:'Dodaj produkty w magazynie.'}</section>${body}${projectHistory(p)}</div></div></div>`
}
document.addEventListener('change',e=>{
 if(e.target.matches('[data-stockmove] select')){
  const input=e.target.form.elements.qty
  input.value=input.max=e.target.selectedOptions[0].dataset.max
 }
})
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset
 if(!d)return
 if(d.projectview){
  projectView=d.projectview
  drawRecords()
  $('labOther').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  return
 }
 const projects=labState().records.projects
 if(d.cancelproject!==undefined){
  const p=projects[d.cancelproject]
  if(!p||closed(p)||!confirm('Anulować „'+p.title+'”? Rezerwacje zostaną zwolnione. Pobrane części możesz zwrócić w szczegółach.'))return
  if(labWrite(()=>{
   const s=stockState()
   for(const [key,b] of Object.entries(s.bom[p.id]||{})){
    const qty=projectNet(p.id,key).res
    if(qty>0)s.moves.push({type:'release',key,name:b.name,qty,cost:0,project:p.id,date:new Date().toISOString()})
   }
   p.status=cancelled;p.cancelledAt=new Date().toISOString()
  })){
   projectView='cancelled'
   afterClose(p)
  }
  return
 }
 if(d.resume!==undefined){
  const p=projects[d.resume]
  if(p?.status===cancelled){
   const resume=()=>{if(labWrite(()=>{p.status=p.startedAt?'W trakcie':'Planowany';p.resumedAt=new Date().toISOString()})){projectView=projectGroup(p);drawRecords()}}
   if(p.startedAt)checkStart(p,resume);else resume()
  }
  return
 }
 const p=currentProject()
 if(!p||!e.target.closest('.projectDetail'))return
 if(d.zoom!==undefined){
  const m=p.media[d.zoom],viewer=$('tlViewer'),img=viewer.querySelector('img')
  img.classList.remove('large');img.alt=m.title;img.src=m.image||safeLink(m.url);viewer.showModal()
 }
 if(d.scale!==undefined)$('tlViewer').querySelector('img').classList.toggle('large')
 for(const [attr,field] of [['dropwire','wires'],['dropmedia','media']]){
  if(d[attr]!==undefined&&confirm('Usunąć ten element z projektu?')&&labWrite(()=>p[field].splice(Number(d[attr]),1)))drawBom()
 }
 if(d.dropitem){
  const n=projectNet(p.id,d.dropitem)
  if(!n.used&&!n.res&&labWrite(()=>delete stockState().bom[p.id][d.dropitem]))drawBom()
 }
})
document.addEventListener('submit',async e=>{
 const f=e.target
 if(!['wireForm','mediaForm'].includes(f.id))return
 e.preventDefault()
 const p=currentProject(),v=Object.fromEntries(new FormData(f))
 if(!p)return
 if(f.id==='wireForm'){
  const wire=[v.a,v.signal,v.b].map(x=>x.trim())
  if(wire.every(Boolean)&&labWrite(()=>(p.wires??=[]).push(wire)))drawBom()
  return
 }
 const m={title:v.caption.trim(),link:v.kind==='link'}
 if(!m.title)return
 if(v.pic.size){
  f.querySelector('button').disabled=true
  try{
   const img=await createImageBitmap(v.pic),c=document.createElement('canvas'),scale=Math.min(1,1800/Math.max(img.width,img.height))
   c.width=img.width*scale;c.height=img.height*scale
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close()
   m.image=c.toDataURL('image/webp',.88)
   if(m.image.length>900000)throw Error()
  }catch{alert('Nie udało się dodać obrazu. Spróbuj mniejszego pliku lub linku.');return}
  finally{f.querySelector('button').disabled=false}
 }else{
  m.url=safeLink(v.url)
  if(!m.url.startsWith('https://'))return alert('Dodaj obraz lub podaj link HTTPS.')
 }
 if(f.isConnected&&p===currentProject()&&labWrite(()=>(p.media??=[]).push(m)))drawBom()
})
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.bom!==undefined){openProject(labState().records.projects[Number(b.dataset.bom)])}if(b.dataset.bomback!==undefined){if(views[cursor-1])history.back();else navigateLab('projects')}if(b.dataset.quizreport!==undefined){const q=labState().quizzes?.['1.0'];if(!q){alert('Brak zapisanego wyniku testu 1.0 na tym urządzeniu.');return}const a=academyMaterials['1.0'].quiz;const report='Test 1.0: '+q.score+'/'+q.total+' | '+q.date+'\n'+a.map((x,i)=>x[0]+' — '+(x[1][q.answers?.[i]]||'brak odpowiedzi')+' | '+(q.answers?.[i]===x[2]?'poprawnie':'do powtórki')).join('\n');if(navigator.clipboard)navigator.clipboard.writeText(report).then(()=>alert('Skopiowano raport. Wklej go w ChatGPT.')).catch(()=>prompt('Skopiuj raport',report));else prompt('Skopiuj raport',report)}});
document.addEventListener('submit',e=>{const f=e.target;if(f.id==='stockAdd'){e.preventDefault();const p=Object.fromEntries(new FormData(f)),z=stockCatalog().find(x=>x.key===p.existing),qty=Number(p.qty),cost=Number(p.cost),name=z?.name||p.name?.trim(),unit=z?.unit||p.unit,tool=false;if(!name||!Number.isFinite(qty)||!(qty>0)||!Number.isFinite(cost)||cost<0)return;if(p.actualPurchase&&(!p.purchaseShop.trim()||!p.purchaseDate)){alert('Podaj sklep i datę zakupu.');return}const key=z?.key||name.toLocaleLowerCase('pl')+'|'+unit;if(data.some(d=>stockKey(d)===key&&pzPending(d)>0)&&!confirm('Ten produkt oczekuje na odbiór. Dla zamówionych sztuk użyj PZ, aby nie zdublować stanu. Czy na pewno jest to niezależne przyjęcie ręczne?'))return;if(!eligibleKey(key)||(!z&&outsideStockName(name))){alert('Narzędzia i gotowe urządzenia zapisuj w zakupach, nie w magazynie.');return}if(labWrite(()=>{const id=crypto.randomUUID(),date=new Date().toISOString();stockState().manual[id]={key,name,unit,qty,cost,tool,date};if(p.actualPurchase)purchaseHistory()['manual-'+id]={key,name,unit,qty,cost,tool,shop:p.purchaseShop.trim(),purchaseDate:p.purchaseDate,recordedAt:date};}))drawStock();return}if(f.dataset.stockmeta){e.preventDefault();const p=Object.fromEntries(new FormData(f));if(labWrite(()=>stockState().meta[f.dataset.stockmeta]={...stockState().meta[f.dataset.stockmeta],location:p.location,minimum:Number(p.minimum)||0}))drawStock();return}if(f.id==='bomAdd'){e.preventDefault();if(!currentProject()||closed(currentProject()))return;const p=Object.fromEntries(new FormData(f)),z=stockRows().find(x=>x.key===p.key),d=data.find(x=>stockEligible(x)&&stockKey(x)===p.key),qty=Number(p.qty);if(!validProjectQty(qty)||(!z&&!d&&!definedParts().has(p.key)))return;const net=projectNet(selectedProject,p.key);if(qty<+(net.used+net.res).toFixed(3))return alert('Najpierw zwróć nadmiar lub zwolnij rezerwację.');if(labWrite(()=>{const s=stockState();s.bom[selectedProject]=s.bom[selectedProject]||{};s.bom[selectedProject][p.key]={name:z?.name||definedParts().get(p.key)?.label||d.name,unit:z?.unit||definedParts().get(p.key)?.unit||packOf(d)[1],qty}}))drawBom();return}if(f.dataset.stockmove){e.preventDefault();if(!f.isConnected||!currentProject()||closed(currentProject()))return;const key=f.dataset.stockmove,p=Object.fromEntries(new FormData(f)),qty=Number(p.qty),z=stockRows().find(x=>x.key===key),n=projectNet(selectedProject,key);if(!validProjectQty(qty)||!z){alert('Nieprawidłowa ilość lub brak materiału w magazynie.');return}const action=p.action;if(!['use','reserve','release','return'].includes(action))return;const total=stockState().bom[selectedProject]?.[key]?.qty;if(!total||!currentProject())return;if(['use','reserve'].includes(action)&&(closed(currentProject())||+(qty+n.used+(action==='reserve'?n.res:0)).toFixed(3)>total))return alert('Sprawdź ilość i status projektu.');if(action==='use'&&z.tool){alert('Narzędzie wielokrotnego użytku: użyj rezerwacji i zwolnienia.');return}if((action==='reserve'&&qty>z.available)||(action==='release'&&qty>n.res)||(action==='use'&&qty>+(z.available+n.res).toFixed(3))||(action==='return'&&qty>n.used)){alert('Niewystarczający stan lub ilość przypisana do projektu.');return}const execute=()=>{if(labWrite(()=>{const s=stockState();if(action==='use')project.componentMode=componentMode(project);const push=(type,q,cost)=>s.moves.push({id:crypto.randomUUID(),type,qty:q,key,name:z.name,project:selectedProject,cost,date:new Date().toISOString()});if(action==='use'&&n.res>0)push('release',Math.min(qty,n.res),0);push(action,qty,action==='return'&&n.used?n.cost/n.used:z.cost);if(action==='use'||action==='reserve')autoProjectStart(labState(),selectedProject)}))drawBom()}
 const project=currentProject()
 if(project.status!=='W trakcie'&&['reserve','use'].includes(action))checkStart(project,execute,(action==='reserve'?'Rezerwacja':'Pobranie')+' · '+z.name+' × '+fmtQty(qty))
 else execute()
}});


document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(d.lessonstart){held="";startStudy(b.closest("[data-lesson]"));if(labWrite(l=>autoStartLesson(l,d.lessonstart)))refreshLessonStatus(d.lessonstart);return}
if(d.lessonfinish){const report=document.querySelector('[data-progress="'+d.lessonfinish+'"]');if(TLStability.reportDirty(report)){selectLessonTab('report');alert('Najpierw zapisz zmiany w raporcie.');return}pauseStudy(true);const id=d.lessonfinish,p=progressFor(id),q=labState().quizzes?.[id];if(id==='1.0'){if(!q){alert('Najpierw ukończ test diagnostyczny.');return}if(labWrite(l=>autoQuizResult(l,id,q))){refreshLessonStatus(id);closeDedicatedLesson()}return}const evidence=prompt('Co wykonałeś i jaki był wynik? Wpisz rzeczywisty dowód wykonania ćwiczenia.');if(!evidence?.trim())return;if(labWrite(l=>{autoStartLesson(l,id);const p=l.progress[id];if(labStatuses.indexOf(p.status)<3)p.status=labStatuses[3];p.date=localDay();p.finishedAt=new Date().toISOString();p.evidence=[p.evidence,evidence.trim()].filter(Boolean).join('\n');})){refreshLessonStatus(id);const f=document.querySelector('[data-progress="'+id+'"]');if(f)f.elements.evidence.value=progressFor(id).evidence;closeDedicatedLesson()}return}
if(d.projectstart!==undefined){const p=labState().records.projects[Number(d.projectstart)];if(p&&!closed(p))checkStart(p,()=>{if(labWrite(l=>autoProjectStart(l,p.id)))document.querySelector('.projectDetail')?drawBom():drawRecords()});return}
if(d.projectfinish!==undefined){const p=labState().records.projects[Number(d.projectfinish)];if(!p||closed(p))return;if(p.status!=='W trakcie')return alert('Najpierw rozpocznij projekt.');if((p.steps||[]).some(s=>!s.done))return alert('Najpierw wykonaj wszystkie kroki checklisty.');if(Object.keys(stockState().bom[p.id]||{}).some(k=>projectNet(p.id,k).res>0)){alert('Najpierw rozlicz lub zwolnij rezerwacje w BOM.');return}if(!confirm('Potwierdzasz faktyczne zakończenie projektu?'))return;if(labWrite(l=>{const x=l.records.projects.find(y=>y.id===p.id);x.status='Zakończony';x.finishedAt=new Date().toISOString()})){projectView='done';afterClose(p)};return}
});

function migrateQuizStatuses(){const l=labState();for(const [id,q] of Object.entries(l.quizzes||{})){if(academyMaterials[id]&&q&&Array.isArray(q.answers)&&q.answers.length===academyMaterials[id].quiz.length&&!l.progress[id]?.quizCompletedAt)autoQuizResult(l,id,q)}}


function assignStockPhoto(key,img){const s=stockState();s.meta[key]={...s.meta[key],photo:img};for(const id of stockPhotoIds(key))state.photos[id]=img}
function propagatePurchasePhoto(id,img){const d=data.find(x=>String(x.id)===String(id));if(!d)return;const key=stockState().receipts[id]?.key||stockKey(d);assignStockPhoto(key,img)}
document.addEventListener('change',async e=>{const el=e.target,key=el.dataset.stockphoto;if(!key||!el.files?.[0])return;try{const img=await photoData(el.files[0]);if(labWrite(()=>assignStockPhoto(key,img)))drawStock()}catch{alert('Nie udało się odczytać zdjęcia.')}});
document.addEventListener('submit',e=>{const f=e.target,key=f.dataset.manualissue;if(!key)return;e.preventDefault();const p=Object.fromEntries(new FormData(f)),q=Number(p.qty),z=stockRows().find(x=>x.key===key);if(!z||!Number.isFinite(q)||q<=0)return;const n=projectNet(manualIssueProject,key),out=p.action==='out';if(out&&q>z.available+1e-9){alert('Za mało dostępnego materiału. Rezerwacje projektowe są chronione.');return}if(!out&&q>(z.tool?n.res:n.used)+1e-9){alert('Zwrot nie może przekraczać ilości wydanej ręcznie.');return}const type=z.tool?(out?'reserve':'release'):(out?'use':'return');if(labWrite(()=>stockState().moves.push({type,qty:q,key,name:z.name,project:manualIssueProject,cost:out?z.cost:(n.used?n.cost/n.used:0),note:p.note.trim(),date:new Date().toISOString()})))drawStock()});


let toolkitTab='calc',toolkitCalc='ohm',toolkitQuery='',toolkitFilter='all',toolkitValues={}
const toolkitGuides=[
['Elektrotechnika','Bezpieczny pierwszy pomiar','Wyłącz zasilanie przed zmianą połączeń. Ustaw ograniczenie prądu na zasilaczu. Napięcie mierz równolegle; prąd szeregowo; rezystancję wyłącznie w obwodzie bez napięcia.','1.3'],
['Elektronika','LED, PWM i MOSFET','Oblicz rezystor LED. PWM zmienia wypełnienie, nie maksymalne napięcie. Dobierz MOSFET z podanym RDS(on) przy rzeczywistym napięciu bramki, dodaj pull-down i ochronę obciążenia.','2.7'],
['ESP32','GPIO oraz I²C','Sprawdź pinout konkretnej płytki, napięcie logiczne, piny startowe i adresy I²C. Wspólna masa i odpowiednie podciąganie SDA/SCL. Nie podawaj 5 V na GPIO bez potwierdzenia tolerancji.','4.16'],
['RS-232','Pierwszy test UART / RS-232','UART TTL i RS-232 mają różne poziomy. Użyj MAX3232. Zweryfikuj DTE/DCE, TX/RX/GND, baud rate, parzystość, stop i CR/LF. Zacznij od loopback.','4.10'],
['Audio','Diagnostyka przewodów i impedancja','Odłącz kabel od wszystkich urządzeń. Sprawdź ciągłość i zwarcia. Rezystancja DC nie jest impedancją AC. Nie podłączaj prototypowego miernika do aktywnej linii 100 V.','9.7'],
['Sieci','VLAN i PoE','Najpierw osobne stanowisko testowe. Ustal PVID, tagowanie oraz port administracyjny. PoE: sprawdź standard, limit portu i budżet PSE.','5.12'],
['Druk 3D','Obudowy elektroniki','Zmierz rzeczywiste moduły, uwzględnij tolerancje i przewody. Zaplanuj odprowadzanie ciepła oraz dostęp serwisowy. Przetestuj mały fragment przed pełnym wydrukiem.','8.6'],
['IoT','Zasilanie bateryjne i sieć','Zmierz pobór aktywny i uśpienia całego urządzenia. Zaplanuj reconnect, timeout i bezpieczne przechowywanie sekretów; panel zdalny udostępniaj przez VPN.','3.18']
]
const toolkitRefs={
49:['Espressif ESP32-C3 — dokumentacja układu','https://docs.espressif.com/projects/esp-idf/en/stable/esp32c3/','Sprawdź pinout konkretnej płytki Zero; dokumentacja układu nie zastępuje schematu modułu.'],
52:['Espressif ESP32-S3 — dokumentacja układu','https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/','Sprawdź wariant pamięci, natywne USB i wyprowadzenia płytki.'],
25:['Texas Instruments MAX3232','https://www.ti.com/product/MAX3232','Zweryfikuj producenta układu na module, zasilanie i strony TTL/RS-232.'],
63:['WIZnet W5500','https://docs.wiznet.io/Product/iEthernet/W5500','Sprawdź zasilanie konkretnego modułu oraz SPI.'],
50:['Adafruit SSD1306 — biblioteka','https://github.com/adafruit/Adafruit_SSD1306','Przykład oprogramowania, nie karta katalogowa zakupionego modułu; sprawdź rozdzielczość i adres.'],
51:['Adafruit AHTX0 — biblioteka','https://github.com/adafruit/Adafruit_AHTX0','Sprawdź też BMP280, adresy i napięcie płytki kombinowanej.'],
20:['Texas Instruments NE555','https://www.ti.com/product/NE555','Sprawdź rzeczywisty wariant i producenta.'],
74:['Zyxel — dokumentacja producenta','https://www.zyxel.com/','Wyszukaj dokładną wersję GS1200-8HPv3.']
}
function toolkitInventory(){
 const stock=new Map(stockRows().map(z=>[z.key,z]))
 const rows=data.map(d=>({id:String(d.id),d,key:stockKey(d),name:d.name,cat:d.cat||'Inne',desc:d.desc||'',z:stock.get(stockKey(d))}))
 const known=new Set(rows.map(r=>r.key))
 for(const z of stock.values())if(!known.has(z.key))rows.push({id:'manual:'+z.key,key:z.key,name:z.name,cat:z.cat,desc:z.desc||z.spec||'',z})
 for(const [key,x] of definedParts())if(!stock.has(key)&&!known.has(key))rows.push({key,id:'manual:'+key,name:x.label,cat:x.cat,desc:x.spec})
 return rows
}
function toolkitLibrary(){
 const q=toolkitQuery.toLocaleLowerCase('pl').trim()
 const rows=toolkitInventory().filter(r=>(toolkitFilter==='all'||(toolkitFilter==='available'?r.z?.available>0:toolkitFilter==='catalog'?!!r.d:toolkitFilter==='tools'?r.d&&!stockEligible(r.d):true))&&(!q||[r.name,r.cat,r.desc].join(' ').toLocaleLowerCase('pl').includes(q)))
 return rows.map(r=>componentCard(r)).join('')||'<p>Brak wyników.</p>'
}
function componentCard(r,required=0,expanded=false){
 const d=r.d,z=r.z,ref=d&&toolkitRefs[d.id],pic=stockPhoto(r.key)||d?.img||'',projects=labState().records.projects.filter(p=>stockState().bom[p.id]?.[r.key]||projectPlan(p)?.parts.some(([id])=>String(id)===r.id))
 const href=d&&safeLink(d.url)
 return '<details '+(expanded?'open ':'')+'class="labcard tkComponent"  data-component-details="'+esc(r.id)+'"><summary><span>'+esc(r.name)+'</span><small>'+esc(r.cat)+' · '+(z?fmtQty(z.available)+' '+esc(z.unit)+' wolne':d&&!stockEligible(d)?'Wyposażenie':d&&state.received[d.id]?'Odebrane · sprawdź stan':d&&state.done[d.id]?'Kupione · oczekuje':'Brak na stanie')+'</small></summary>'+
 (pic?'<img loading="lazy" src="'+esc(pic)+'" alt="'+esc(r.name)+'">':icon('inventory'))+'<p>'+esc(r.desc||'Brak opisu katalogowego.')+'</p>'+
 (d?'<p>Plan zakupu: '+fmtQty(d.qty)+' opak. · '+money(d.price||0)+' / opak. · '+esc(d.shop||'')+'</p>':'')+
 (z?'<p>Na stanie: '+fmtQty(z.onhand)+' · zarezerwowane: '+fmtQty(z.reserved)+' · wolne: '+fmtQty(z.available)+' '+esc(z.unit)+'</p>':'')+
 (href?'<a target="_blank" rel="noopener noreferrer" href="'+esc(href)+'">Karta produktu ↗</a>':'')+
 (ref?'<p><a target="_blank" rel="noopener noreferrer" href="'+esc(ref[1])+'">'+esc(ref[0])+' ↗</a></p><p class="notice">'+esc(ref[2])+'</p>':'<p class="notice">Parametry i pinout: sprawdź kartę konkretnego producenta przed podłączeniem.</p>')+
 (expanded?partInfo(r,required):'')+
 (projects.length?'<h4>Powiązane projekty</h4>'+projects.map(p=>'<button data-academyproject="'+esc(p.id)+'">'+esc(p.title)+'</button>').join(''):'')+
 '<form class="labform" data-tknotes="'+esc(r.id)+'"><label>Własne parametry / pinout / notatki<textarea name="note" rows="3" maxlength="4000">'+esc(labState().toolkitNotes?.[r.id]||'')+'</textarea></label><button>Zapisz notatkę</button></form></details>'
}

function tkValues(){return toolkitValues[toolkitCalc]??=TLInteractive.defaults(toolkitCalc)}
function tkNumber(key,label,value,range,presets=[]){
 const n=TLInteractive.numeric(value),[min,max,step]=range||[0,1,1],inRange=Number.isFinite(n)&&n>=min&&n<=max;
 return '<div class="tkField"><label>'+esc(label)+'<input type="text" inputmode="decimal" autocomplete="off" data-tkval="'+esc(key)+'" value="'+esc(value)+'"></label>'+
 (range?'<input type="range" aria-label="'+esc(label)+' – suwak" data-tkrange="'+esc(key)+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+(inRange?n:min)+'"><small class="tkRangeEnds"><span>'+min+'</span><span>'+max+'</span></small>':'')+
 (presets.length?'<div class="tkChips">'+presets.map(x=>'<button type="button" data-tkpreset="'+esc(key)+'" data-value="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div>':'')+'</div>'
}
function tkSelect(key,label,value,options){return '<label class="tkField">'+esc(label)+'<select data-tkval="'+esc(key)+'">'+options.map(([k,name])=>'<option value="'+esc(k)+'" '+(String(value)===String(k)?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>'}
function tkCircuit(id,v){
 if(id==='speaker'&&v.quick==='yes'){
  const n=Number(v.count),s=v.topology==='mixed'?Number(v.perBranch):v.topology==='series'?n:1;
  if(!Number.isInteger(n)||n<1||n>100||!Number.isInteger(s)||s<1||n%s!==0)return '';
  const branches=n/s;
  if(branches>8||s>8)return '<p class="notice">'+esc(n)+' głośników · '+branches+' gałęzi × '+s+' w szeregu (schemat skrócony)</p>';
  const w=340,h=54+s*34,dx=280/Math.max(1,branches);
  let lines='<path d="M20 16 H320 M20 '+(h-10)+' H320" stroke="currentColor" fill="none" stroke-width="2"/><text x="5" y="12" fill="currentColor" font-size="10">+</text><text x="5" y="'+(h-4)+'" fill="currentColor" font-size="10">−</text>';
  for(let b=0;b<branches;b++){const x=30+(b+.5)*dx;lines+='<path d="M'+x+' 16 V'+(h-10)+'" stroke="currentColor" stroke-width="1.5"/>';for(let k=0;k<s;k++)lines+='<rect x="'+(x-12)+'" y="'+(25+k*34)+'" width="24" height="22" rx="4" fill="#597c91"/><text x="'+x+'" y="'+(40+k*34)+'" fill="white" text-anchor="middle" font-size="9">'+esc(v.z)+'Ω</text>'}
  return '<svg class="tkDiagram" role="img" aria-label="Schemat: '+branches+' równoległych gałęzi po '+s+' głośników szeregowo" viewBox="0 0 '+w+' '+h+'">'+lines+'</svg>'
 }
 if(id==='bands'){
  const palette=['#202020','#754526','#c63b37','#ef8b31','#eacb42','#449653','#4275b7','#8856a0','#909090','#eeeeee'],tol={'1':palette[1],'2':palette[2],'5':'#bc9850','10':'#b8c2c8','0.5':palette[5],'0.25':palette[6],'0.1':palette[7],'0.05':palette[8]};
  const a=[palette[Number(v.a)],palette[Number(v.b)],...(v.mode==='5'?[palette[Number(v.c)]]:[]),Number(v.mult)===-1?'#bc9850':Number(v.mult)===-2?'#b8c2c8':palette[Number(v.mult)],tol[v.tol]];
  return '<svg class="tkDiagram tkResistor" role="img" aria-label="Rezystor z wybranymi paskami" viewBox="0 0 300 90"><path d="M0 45 H300" stroke="currentColor" stroke-width="3"/><rect x="45" y="21" width="210" height="48" rx="19" fill="#cbb892"/>'+a.map((c,i)=>'<rect x="'+(65+i*30+(i===a.length-1?18:0))+'" y="22" width="12" height="46" fill="'+(c||'#999')+'"/>').join('')+'</svg>'
 }
 if(id==='divider')return '<svg class="tkDiagram" role="img" aria-label="Dzielnik: R1 od wejścia do wyjścia, R2 od wyjścia do masy" viewBox="0 0 300 130"><g stroke="currentColor" fill="none" stroke-width="2"><path d="M85 12 V25 M85 47 V75 M85 97 V112 M85 61 H225 M72 112 H98 M77 118 H93 M82 124 H88"/><rect x="75" y="25" width="20" height="22"/><rect x="75" y="75" width="20" height="22"/><circle cx="85" cy="61" r="3" fill="currentColor"/></g><g fill="currentColor" font-size="12"><text x="104" y="14">Uwe</text><text x="104" y="41">R1</text><text x="104" y="91">R2</text><text x="230" y="65">Uwy</text><text x="104" y="120">GND</text></g></svg>';
 return ''
}
function tkGroupTotal(g){const n=TLInteractive.numeric(g.count),w=TLInteractive.numeric(g.watts);return Number.isInteger(n)&&n>=1&&n<=500&&w>=1&&w<=100&&Number.isInteger(w*2)?(n*w).toLocaleString('pl-PL')+' W':'—'}
function tkQuickFields(id,v){
 if(!['speaker','resistors','line100','poe'].includes(id))return '';
 let h='<div class="tkChips tkMode"><button type="button" data-tkmode="yes" aria-pressed="'+(v.quick==='yes')+'">Szybki</button><button type="button" data-tkmode="no" aria-pressed="'+(v.quick!=='yes')+'">Zaawansowany</button></div>';
 if(v.quick!=='yes')return h;
 if(id==='speaker'||id==='resistors'){
  h+=tkNumber('count',id==='speaker'?'Liczba głośników':'Liczba rezystorów',v.count,[1,32,1],[1,2,4,8,16])+tkNumber('z',id==='speaker'?'Impedancja jednego głośnika (Ω)':'Rezystancja jednego elementu (Ω)',v.z,id==='speaker'?[1,32,1]:[1,1000,1],id==='speaker'?[2,4,8,16]:[100,220,330,1000,10000]);
  if(id==='speaker'){h+=tkSelect('topology','Połączenie',v.topology,[['parallel','Równoległe'],['series','Szeregowe'],['mixed','Szeregowo-równoległe (równe gałęzie)']]);if(v.topology==='mixed')h+=tkNumber('perBranch','Głośniki w każdej gałęzi szeregowej',v.perBranch,[2,16,1],[2,3,4,8])}
 }
 if(id==='line100')h+='<div class="tkGroups">'+v.groups.map((g,i)=>'<div class="tkGroup"><b>Grupa '+(i+1)+'</b><p class="tkGroupTotal">Moc grupy: <strong data-tkgrouptotal="'+i+'">'+esc(tkGroupTotal(g))+'</strong></p>'+tkNumber('g'+i+'count','Liczba głośników',g.count,[1,500,1],[1,5,10,20,50,100])+tkNumber('g'+i+'watts','Moc odczepu (W)',g.watts,[1,100,.5],[1,1.5,3,6,10,15,20,30,60,100])+'<button type="button" data-tkremove="'+i+'">Usuń grupę</button></div>').join('')+'<button type="button" data-tkadd>+ Dodaj grupę</button></div>';
 if(id==='poe'){const n=Math.max(0,Math.min(48,Math.floor(Number(v.ports)||0)));h+='<div class="tkPorts">'+Array.from({length:n},(_,i)=>'<div class="tkPort"><span class="tkSocket" aria-hidden="true">▥</span>'+tkNumber('p'+i,'Port '+(i+1)+' · W PSE',v.portLoads[i]??'0',[0,90,.1],[0,15.4,30,60,90])+'</div>').join('')+'</div>'}
 return h
}
function toolkitCalcPanel(){
 const d=TLToolkit.defs.find(x=>x.id===toolkitCalc)||TLToolkit.defs[0],v=tkValues(),mode=String(v.mode),names=d.id==='ohm'?({UR:['Napięcie U (V)','Rezystancja R (Ω)'],UI:['Napięcie U (V)','Prąd I (A)'],IR:['Prąd I (A)','Rezystancja R (Ω)']}[mode]||[]):[];
 const hidden=v.quick==='yes'?({speaker:['values','mode'],resistors:['values'],line100:['taps'],poe:['loads']}[d.id]||[]):[];
 const fields=d.fields.map(([k,label,def,type,options])=>{
  if(hidden.includes(k)||(d.id==='bands'&&k==='c'&&mode==='4'))return '';
  const title=d.id==='ohm'&&k==='a'?names[0]:d.id==='ohm'&&k==='b'?names[1]:label;
  if(type==='select')return tkSelect(k,title,v[k]??def,options);
  const preset=d.id==='drop'&&k==='area'?[.5,.75,1,1.5,2.5,4,6]:d.id==='speaker'&&k==='min'?[2,4,8]:d.id==='led'&&k==='u'?[3.3,5,12,24]:[];
  return tkNumber(k,title,v[k]??def,type==='text'?null:TLInteractive.range(d.id,k,mode),preset)
 }).join('');
 let quick=tkQuickFields(d.id,v);
 return '<section class="labcard tkCalc"><small>'+esc(d.area)+'</small><h3>'+esc(d.title)+'</h3><div class="tkFormula">'+esc(d.formula)+'</div><form id="tkCalcForm" class="labform" novalidate><div class="tkFields">'+fields+'</div>'+quick+'<div id="tkDiagram">'+tkCircuit(d.id,v)+'</div><div class="editor-actions"><button type="button" data-tkreset>Resetuj przykład</button></div></form><section class="tkOutput"><h4>Wyniki na żywo</h4><div id="tkResult" role="status" aria-live="polite">'+tkResultHTML(v)+'</div></section><details class="tkHelp"><summary>Założenia i ograniczenia</summary><p>'+esc(d.note)+'</p><p>Suwaki służą do szybkiego wyboru. W polach możesz wpisywać dokładne wartości poza zakresem suwaka. Listy: średnik lub spacja.</p></details></section>'
}
function tkResultHTML(v){
 try{return TLToolkit.calculate(toolkitCalc,TLInteractive.normalize(toolkitCalc,v)).map(([k,val])=>'<div class="tkResult '+(k==='Ocena'||k==='Uwaga'?'tkAssessment':'')+'"><span>'+esc(k)+'</span><strong>'+esc(val)+'</strong></div>').join('')}
 catch(err){return '<p class="tkError">'+esc(err.message)+'</p>'}
}
function tkRenderResult(v){$('tkResult').innerHTML=tkResultHTML(v);if($('tkDiagram'))$('tkDiagram').innerHTML=tkCircuit(toolkitCalc,v);if(toolkitCalc==='line100')for(const el of document.querySelectorAll('[data-tkgrouptotal]'))el.textContent=tkGroupTotal(v.groups[Number(el.dataset.tkgrouptotal)])}
function tkSet(key,value){
 const v=tkValues(),g=key.match(/^g(\d+)(count|watts)$/),p=key.match(/^p(\d+)$/);
 if(g&&v.groups?.[Number(g[1])])v.groups[Number(g[1])][g[2]]=value;
 else if(p&&v.portLoads)v.portLoads[Number(p[1])]=value;
 else v[key]=value;
 return v
}
function tkControl(e){
 if(labPage!=='toolkit'||toolkitTab!=='calc')return;
 const t=e.target,key=t.dataset?.tkval??t.dataset?.tkrange;
 if(key===undefined)return;
 const v=tkSet(key,t.value);
 if(['mode','topology'].includes(key)||(toolkitCalc==='poe'&&key==='ports'&&e.type==='change')){drawToolkit();return}
 const form=$('tkCalcForm');
 if(form?.querySelectorAll)for(const el of form.querySelectorAll('[data-tkval],[data-tkrange]')){
  if(el===t)continue;
  if(el.dataset.tkval===key)el.value=t.value;
  if(el.dataset.tkrange===key){const n=TLInteractive.numeric(t.value);if(Number.isFinite(n))el.value=Math.max(Number(el.min),Math.min(Number(el.max),n))}
 }
 tkRenderResult(v)
}

const TLReference=[
{title:'Symbole elektroniczne',area:'Elektronika',lesson:'2.1',type:'symbols',rows:[['R','Rezystor'],['C','Kondensator'],['D','Dioda: A → K'],['GND','Masa odniesienia']],note:'Symbole poglądowe; polaryzację i oznaczenia elementów sprawdzaj w dokumentacji.'},
{title:'I²C / SPI / UART',area:'ESP32',lesson:'4.16',type:'bus',rows:[['I²C','SDA, SCL, wspólna masa, pull-up'],['SPI','SCK, MOSI, MISO, CS, masa'],['UART TTL','TX → RX, RX ← TX, GND']],note:'To funkcje sygnałów, nie numeracja pinów konkretnej płytki. Sprawdź napięcia i pinout producenta.'},
{title:'XLR / TRS / RCA',area:'Audio',lesson:'9.2',type:'audio',rows:[['XLR 3-pin','1 ekran, 2 hot (+), 3 cold (−)'],['TRS symetryczny mono','Tip +, Ring −, Sleeve ekran'],['RCA','Środek sygnał, pierścień masa']],note:'TRS może również przenosić stereo lub insert. Numeracja XLR wg oznaczeń na złączu, nie wg strony widoku.'},
{title:'RS-232 DB9 (DTE)',area:'Transmisja',lesson:'4.10',type:'db9',rows:[['2','RXD'],['3','TXD'],['5','GND'],['7 / 8','RTS / CTS']],note:'Typowy DTE. DCE i urządzenia AV mogą mieć inne przypisania. Nie łącz RS-232 bezpośrednio z UART TTL.'},
{title:'RJ45 / T568A i T568B',area:'Sieci',lesson:'5.12',type:'rj45',rows:[['T568A','biało-zielony, zielony, biało-pomarańczowy, niebieski, biało-niebieski, pomarańczowy, biało-brązowy, brązowy'],['T568B','biało-pomarańczowy, pomarańczowy, biało-zielony, niebieski, biało-niebieski, zielony, biało-brązowy, brązowy']],note:'Kolejność pinów 1–8 wg numeracji wtyku. Sprawdź testerem odłączony przewód; nie wnioskuj o PoE wyłącznie na podstawie kolorów.'},
{title:'Multimetr – pomiary',area:'Elektronika',lesson:'1.3',type:'meter',rows:[['V','Równolegle, gniazda COM i V'],['A','Szeregowo, właściwe zabezpieczone gniazdo i zakres'],['Ω / ciągłość','Wyłącz zasilanie i rozładuj kondensatory']],note:'Dotyczy bezpiecznych obwodów niskiego napięcia DC. Nie używaj trybu prądu równolegle do źródła.'},
{title:'Druk 3D – typowe usterki',area:'Druk 3D',lesson:'8.6',type:'print',rows:[['Stringing','Sprawdź wilgoć, temperaturę i retrakcję'],['Warping','Sprawdź czystość stołu, pierwszą warstwę i chłodzenie'],['Under-extrusion','Sprawdź przepływ, drożność i prowadzenie filamentu']],note:'Zmieniaj jeden parametr naraz; stosuj procedury producenta drukarki.'}
];
const TLDiag=[
{title:'Brak komunikacji RS-232',steps:['Sprawdź zasilanie urządzenia','Potwierdź standard RS-232 vs UART TTL i użyj odpowiedniego transceivera','Sprawdź instrukcję, TX/RX/GND i DTE/DCE','Zweryfikuj baud rate, bity danych, parzystość i stop','Sprawdź CR/LF oraz kontrolę przepływu','Wykonaj loopback odłączonego interfejsu zgodnie z instrukcją']},
{title:'ESP32 nie odpowiada',steps:['Sprawdź zasilanie i przewód USB z transmisją danych','Sprawdź port szeregowy oraz wybraną płytkę','Odłącz zasilanie i zbędne peryferia','Sprawdź instrukcję trybu BOOT / RESET','Wgraj minimalny program testowy i sprawdź log']},
{title:'Brak komunikacji sieciowej',steps:['Sprawdź link i przewód na własnej sieci testowej','Sprawdź adres IP i maskę','Sprawdź VLAN, PVID oraz tagowanie','Sprawdź osiągalność bramy i urządzenia','Sprawdź routing i zaporę bez wyłączania zabezpieczeń']},
{title:'Uszkodzony przewód audio',steps:['Odłącz oba końce od urządzeń, wyłącz phantom i zasilanie','Sprawdź wzrokowo wtyki i izolację','Sprawdź ciągłość każdej żyły','Sprawdź zwarcia pomiędzy żyłami','Porównaj przyporządkowanie pinów ze schematem']},
{title:'Brak dźwięku w systemie audio',steps:['Sprawdź źródło sygnału i metering','Sprawdź mute, routing i poziomy na kolejnych etapach','Sprawdź status DSP i wzmacniacza','Wyłącz zasilanie przed kontrolą połączeń głośnikowych','Nie mierz aktywnej linii 100 V; przekaż pomiary instalacyjne osobie uprawnionej']},
{title:'Problem z drukiem 3D',steps:['Zidentyfikuj rodzaj usterki','Sprawdź profil filamentu i stan materiału','Sprawdź pierwszą warstwę oraz czystość płyty','Sprawdź zalecenia producenta dotyczące dyszy i ekstrudera','Zmień jeden parametr i wykonaj mały wydruk próbny']}
];

let tkDiagIndex=0,tkDiagDone={},tkDiagNote={},tkArea='all',tkCalcSearch='';
function refSvg(r){
 const base='<svg viewBox="0 0 320 100" class="tkRefSvg" role="img" aria-label="'+esc(r.title)+' – schemat poglądowy">';
 if(r.type==='rj45'){
 const colors=['#faf4e5','#e59039','#e9f2e7','#4777c1','#edf2ff','#54a76a','#f7eee3','#80512f'];
 return base+colors.map((c,i)=>'<rect x="'+(12+i*37)+'" y="12" width="30" height="62" rx="4" fill="'+c+'" stroke="#899aa7"/><text x="'+(27+i*37)+'" y="92" text-anchor="middle" fill="currentColor" font-size="12">'+(i+1)+'</text>').join('')+'</svg>'
 }
 if(r.type==='symbols')return base+'<g stroke="currentColor" fill="none" stroke-width="2"><path d="M5 32h12l5-8 8 16 8-16 8 16 8-8h14 M90 32h23m0-14v28m9-28v28m0-14h23 M164 32h13l22-12v24l-22-12m22-13v26m0-13h20 M250 15v20m-15 0h30m-25 7h20m-15 7h10"/></g><g fill="currentColor" font-size="12"><text x="30" y="80">R</text><text x="112" y="80">C</text><text x="185" y="80">D</text><text x="240" y="80">GND</text></g></svg>';
 if(r.type==='bus')return base+'<g fill="#18384b" stroke="#78d8f6"><rect x="10" y="12" width="80" height="76" rx="8"/><rect x="230" y="12" width="80" height="76" rx="8"/></g><g stroke="currentColor"><path d="M90 30H230 M90 50H230 M90 70H230"/></g><g fill="currentColor" font-size="12" text-anchor="middle"><text x="50" y="54">MCU</text><text x="270" y="54">Moduł</text><text x="160" y="26">Sygnały</text><text x="160" y="66">GND</text></g></svg>';
 return base+'<g fill="#17384b" stroke="#78d8f6"><rect x="14" y="12" width="292" height="76" rx="10"/></g>'+r.rows.slice(0,4).map((x,i)=>'<text x="30" y="'+(29+i*16)+'" fill="currentColor" font-size="12">'+esc(x[0])+'</text><circle cx="280" cy="'+(25+i*16)+'" r="4" fill="#78d8f6"/>').join('')+'</svg>'
}
function tkReferenceHTML(){return '<div class="tkGuides">'+TLReference.map(r=>'<section class="labcard tkRef"><small>'+esc(r.area)+'</small><h3>'+esc(r.title)+'</h3>'+refSvg(r)+r.rows.map(([k,v])=>'<div class="tkResult"><strong>'+esc(k)+'</strong><span>'+esc(v)+'</span></div>').join('')+'<p class="notice">'+esc(r.note)+'</p><button data-tklesson="'+r.lesson+'">Lekcja '+r.lesson+' →</button></section>').join('')+'</div>'}
function tkDiagHTML(){const d=TLDiag[tkDiagIndex],done=tkDiagDone[tkDiagIndex]||[];return '<section class="labcard tkDiag"><h3>Centrum diagnostyczne</h3><label>Problem<select id="tkDiagSelect">'+TLDiag.map((x,i)=>'<option value="'+i+'" '+(i===tkDiagIndex?'selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select></label><p class="notice">Lista kontrolna, nie automatyczna diagnoza. Pracuj wyłącznie na własnym sprzęcie i bezpiecznych obwodach. Nie obchodź zabezpieczeń.</p><div id="tkDiagProgress"><b>'+done.length+' / '+d.steps.length+' wykonanych</b>'+progressBar(done.length,d.steps.length)+'</div>'+d.steps.map((x,i)=>'<label class="tkDiagStep"><input type="checkbox" data-tkdiag="'+i+'" '+(done.includes(i)?'checked':'')+'><span>'+esc(x)+'</span></label>').join('')+'<label>Notatka z diagnostyki<textarea id="tkDiagNote" rows="4" maxlength="4000">'+esc(tkDiagNote[tkDiagIndex]||'')+'</textarea></label><div class="editor-actions"><button type="button" data-tkdiagreset>Resetuj</button><button type="button" data-tkdiagsave class="primary">Zapisz w bazie wiedzy</button></div></section>'}
function tkCalcNav(){const q=tkCalcSearch.toLocaleLowerCase('pl').trim();return TLToolkit.defs.filter(d=>(tkArea==='all'||d.area===tkArea)&&(!q||(d.title+' '+d.area).toLocaleLowerCase('pl').includes(q))).map(d=>'<button data-tkcalc="'+d.id+'" aria-pressed="'+(toolkitCalc===d.id)+'"><span class="udCalcIcon">'+icon('toolkit')+'</span><small>'+esc(d.area)+'</small>'+esc(d.title)+'</button>').join('')||'<p>Brak wyników.</p>'}
function drawToolkit(){
 const tab=(id,label)=>'<button data-tktab="'+id+'" aria-pressed="'+(toolkitTab===id)+'">'+label+'</button>'
 $('labOther').innerHTML=udHeader('toolkit','Narzędzia techniczne','Kalkulatory, komponenty i praktyczne notatki · bez AI',[['Kalkulatory',TLToolkit.defs.length],['Komponenty',toolkitInventory().length],['Ściągi',toolkitGuides.length+TLReference.length],['Diagnostyka',TLDiag.length]])+'<section class="labcard udToolkitTabs"><div class="switcher tkTabs">'+tab('calc','Kalkulatory')+tab('library','Komponenty')+tab('guides','Ściągi')+tab('diag','Diagnostyka')+'</div></section>'+
 (toolkitTab==='calc'?'<div class="tkBrowse"><label>Kategoria<select id="tkArea">'+[['all','Wszystkie'],...Array.from(new Set(TLToolkit.defs.map(d=>d.area))).map(x=>[x,x])].map(([k,l])=>'<option value="'+esc(k)+'" '+(tkArea===k?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label><label>Szukaj kalkulatora<input type="search" id="tkCalcSearch" value="'+esc(tkCalcSearch)+'" placeholder="Nazwa narzędzia"></label></div><div class="tkGrid"><section class="labcard tkNav" id="tkCalcNav">'+tkCalcNav()+'</section>'+toolkitCalcPanel()+'</div>':
 toolkitTab==='library'?'<section class="labcard"><label>Szukaj komponentu<input id="tkSearch" type="search" value="'+esc(toolkitQuery)+'" placeholder="Nazwa, kategoria, opis"></label><label>Filtr<select id="tkFilter">'+[['all','Wszystkie'],['available','Dostępne w magazynie'],['catalog','Katalog zakupów'],['tools','Wyposażenie']].map(([v,l])=>'<option value="'+v+'" '+(toolkitFilter===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label></section><div id="tkLibrary">'+toolkitLibrary()+'</div>':
 toolkitTab==='diag'?tkDiagHTML():tkReferenceHTML()+'<div class="tkGuides">'+toolkitGuides.map(([area,title,body,id])=>'<section class="labcard"><small>'+esc(area)+'</small><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p><button data-tklesson="'+id+'">Lekcja '+id+' →</button></section>').join('')+'</div><button data-labnav="knowledge">Otwórz własną bazę wiedzy →</button>')
}

document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset;if(!d)return;
 if(d.tktab){if(toolkitTab!==d.tktab)pushView();toolkitTab=d.tktab;drawToolkit()}
 if(d.tkcalc){toolkitCalc=d.tkcalc;drawToolkit()}
 if(d.tkreset!==undefined){delete toolkitValues[toolkitCalc];drawToolkit()}
 if(d.tkmode!==undefined){const v=tkValues();if(d.tkmode==='no'){try{Object.assign(v,TLInteractive.normalize(toolkitCalc,v))}catch{}}v.quick=d.tkmode;drawToolkit()}
 if(d.tkpreset!==undefined){tkSet(d.tkpreset,d.value);drawToolkit()}
 if(d.tkadd!==undefined){const v=tkValues();if(v.groups.length<20)v.groups.push({count:'1',watts:'6'});drawToolkit()}
 if(d.tkremove!==undefined){const v=tkValues();if(v.groups.length>1)v.groups.splice(Number(d.tkremove),1);drawToolkit()}
 if(d.tkdiagreset!==undefined){tkDiagDone[tkDiagIndex]=[];tkDiagNote[tkDiagIndex]='';drawToolkit()}
 if(d.tkdiagsave!==undefined){const diag=TLDiag[tkDiagIndex],done=tkDiagDone[tkDiagIndex]||[],note=tkDiagNote[tkDiagIndex]||'';if(labWrite(l=>l.records.knowledge.push({id:crypto.randomUUID(),title:'Diagnostyka · '+diag.title,detail:diag.steps.map((x,i)=>(done.includes(i)?'✓ ':'□ ')+x).join('\n')+'\nNotatka: '+note,status:'Notatka'})))alert('Zapisano w bazie wiedzy.')}
 if(d.tklesson){openDedicatedLesson(d.tklesson)}
})
document.addEventListener('input',e=>{if(e.target.id==='tkSearch'){toolkitQuery=e.target.value;$('tkLibrary').innerHTML=toolkitLibrary()}else if(e.target.id==='tkCalcSearch'){tkCalcSearch=e.target.value;$('tkCalcNav').innerHTML=tkCalcNav()}else if(e.target.id==='tkDiagNote'){tkDiagNote[tkDiagIndex]=e.target.value.slice(0,4000)}else tkControl(e)})
document.addEventListener('change',e=>{if(e.target.id==='tkFilter'){toolkitFilter=e.target.value;$('tkLibrary').innerHTML=toolkitLibrary()}else if(e.target.id==='tkArea'){tkArea=e.target.value;$('tkCalcNav').innerHTML=tkCalcNav()}else if(e.target.id==='tkDiagSelect'){tkDiagIndex=Number(e.target.value);drawToolkit()}else if(e.target.dataset?.tkdiag!==undefined){const i=Number(e.target.dataset.tkdiag),d=TLDiag[tkDiagIndex];if(!Number.isInteger(i)||i<0||i>=d.steps.length)return;const set=new Set(tkDiagDone[tkDiagIndex]||[]);e.target.checked?set.add(i):set.delete(i);tkDiagDone[tkDiagIndex]=[...set];$('tkDiagProgress').innerHTML='<b>'+set.size+' / '+d.steps.length+' wykonanych</b>'+progressBar(set.size,d.steps.length)}else tkControl(e)})
document.addEventListener('submit',e=>{const f=e.target;if(f.id==='tkCalcForm'){e.preventDefault();tkRenderResult(tkValues());return}if(f.dataset.tknotes!==undefined){e.preventDefault();const v=Object.fromEntries(new FormData(f)),id=f.dataset.tknotes;if(!toolkitInventory().some(r=>r.id===id))return;if(labWrite(l=>(l.toolkitNotes??={})[id]=String(v.note||'').slice(0,4000)))alert('Notatka zapisana.')}})


function profileAvatarValue(){const x=labState().profileAvatar;return typeof x==='string'&&x.length<=100000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(x)?x:''}
function paintProfileAvatar(){
 const value=profileAvatarValue(),avatar=$('accountAvatar'),remove=$('accountPhotoRemove'),top=$('profile');
 if(avatar){const img=avatar.querySelector('img'),fallback=avatar.querySelector('span');if(img&&fallback){img.hidden=!value;fallback.hidden=!!value;if(value)img.src=value;else img.removeAttribute('src')}}
 if(remove)remove.hidden=!value;
 if(top){let img=top.querySelector('.tlTopAvatar');if(value){if(!img){img=document.createElement('img');img.className='tlTopAvatar';img.alt='';top.appendChild(img)}img.src=value;top.classList.add('hasAvatar')}else{if(img)img.remove();top.classList.remove('hasAvatar')}}
}
let profilePhotoBusy=false;
async function resizeProfilePhoto(file){
 if(!file||file.size>20*1024*1024||!/^image\/(?:jpeg|png|webp|heic|heif)$/i.test(file.type))throw Error('Wybierz zdjęcie JPEG, PNG, WebP lub HEIC do 20 MB.');
 const url=URL.createObjectURL(file);
 try{
 const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Nie udało się odczytać zdjęcia. Spróbuj JPEG lub PNG.'));img.src=url});
 if(!img.naturalWidth||!img.naturalHeight)throw Error('Nieprawidłowy obraz.');
 const canvas=document.createElement('canvas');canvas.width=192;canvas.height=192;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Brak obsługi przetwarzania zdjęć.');
 const size=Math.min(img.naturalWidth,img.naturalHeight);ctx.fillStyle='#112332';ctx.fillRect(0,0,192,192);ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,192,192);
 let value=canvas.toDataURL('image/jpeg',.82);if(value.length>100000)value=canvas.toDataURL('image/jpeg',.6);
 if(value.length>100000||!value.startsWith('data:image/jpeg;base64,'))throw Error('Nie udało się skompresować zdjęcia.');
 return value
 }finally{URL.revokeObjectURL(url)}
}
document.addEventListener('change',async e=>{
 if(e.target.id!=='accountPhoto')return;const file=e.target.files?.[0];e.target.value='';if(!file||profilePhotoBusy)return;
 profilePhotoBusy=true;e.target.disabled=true;$('accountPhotoStatus').textContent='Przygotowywanie miniaturki…';
 try{const value=await resizeProfilePhoto(file);if(labWrite(l=>l.profileAvatar=value)){paintProfileAvatar();$('accountPhotoStatus').textContent='Miniaturka zmieniona. Oczekuje na synchronizację.'}else $('accountPhotoStatus').textContent='Nie udało się zapisać zmiany.'}
 catch(err){$('accountPhotoStatus').textContent=err.message}finally{profilePhotoBusy=false;e.target.disabled=false}
});
document.addEventListener('click',e=>{
 if(!e.target.closest('#accountPhotoRemove')||profilePhotoBusy)return;
 if(labWrite(l=>{delete l.profileAvatar})){paintProfileAvatar();$('accountPhotoStatus').textContent='Zdjęcie usunięte z bieżącego profilu. Oczekuje na synchronizację.'}
});

// Keep the lesson return control below the actual application header, including mobile sync banners.
const lessonTopbar=document.querySelector('#privateApp .topbar');
if(lessonTopbar&&typeof ResizeObserver==='function'){
 const measure=()=>document.documentElement.style.setProperty('--lesson-top',lessonTopbar.getBoundingClientRect().height+'px');
 new ResizeObserver(measure).observe(lessonTopbar);measure();
}
labState();migrateQuizStatuses();syncReceipts();seedProjectPlans();save();render();showPage('home');drawLab();paintProfileAvatar();smInit();
function applyRemote(next){const view=rememberView();clock.reset();held="";for(const id of Object.keys(quizRuns))delete quizRuns[id];state=next;state.done=state.done||{};migrateReceiving();state.photos=state.photos||{};state.edits=state.edits||{};state.added=state.added||[];state.deleted=state.deleted||{};applyEdits();labState();refreshChoices();syncGifts();render();paintProfileAvatar();restoreView(view);}
applyRemote.ready=()=>!clock.active&&clock.pending===0&&!profilePhotoBusy;
return applyRemote;
}
