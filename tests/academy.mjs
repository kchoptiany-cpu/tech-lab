import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
import {generate} from '../server/gemini.mjs'
const load=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8')
function setup(owner=true,initial={}){
  const events={},nodes={}
  let saved,dlg
  const node=()=>({value:'',dataset:{},elements:new Proxy({},{get:()=>node()}),style:{},classList:{toggle(){},add(){},remove(){}},addEventListener(){},replaceChildren(){},querySelectorAll:()=>[],append(){},appendChild(){},scrollIntoView(){}})
  const document={getElementById:id=>nodes[id]??=node(),querySelectorAll:()=>[],querySelector:()=>null,
    createElement:tag=>tag==="dialog"?(dlg={setAttribute(){},showModal(){},close(){},controls:{},querySelector(k){return this.controls[k]??={}}}):({...node(),content:{firstElementChild:node()}}),
    addEventListener:(k,fn)=>(events[k]??=[]).push(fn)}
  const ctx=vm.createContext({document,crypto:{randomUUID:()=>"test-id"},URL,confirm:()=>true,FormData:class{constructor(f){return Object.entries(f.values)}},window:{scrollTo(){}},Option:class{},console,Intl,alert(msg){throw Error(msg)}})
  for(const path of ['mentor.js','assets/workshop.3.5.4.js'])vm.runInContext(load(path),ctx,{filename:path})
  const apply=ctx.startTechLab(initial,s=>saved=JSON.parse(s),[],[],{canMentor:()=>owner})
  async function click(dataset,input='',mode='lesson'){
    const box={dataset:{ai:'1.1'},replaceWith(){},querySelector:s=>({value:s==='select'?mode:input})}
    const button={dataset,closest:s=>s==='[data-ai]'?box:null}
    for(const fn of events.click)await fn({target:{closest:s=>s==='button'?button:null,dataset}})
  }
  return {click,apply,dialog:()=>dlg,press:k=>dlg.querySelector("[data-"+k+"]").onclick(),async submit(id,values,dataset={}){for(const fn of events.submit)await fn({target:{id,values,dataset,isConnected:true},preventDefault(){}})},home:()=>nodes.labHome.innerHTML,state:()=>saved,html:()=>nodes.labOther.innerHTML}
}
test('141 tematów i blokada panelu w UI',async()=>{
  for(const owner of [true,false]){
    const a=setup(owner)
    await a.click({labnav:'academy'})
    assert.equal(a.html().split('data-ai=').length-1,owner?141:0)
    assert.equal(a.html().split('data-lesson=').length-1,141)
  }
})
test('przygotowanie, wznowienie, zapis jako tekst, zamknięcie bez nadania kompetencji',async()=>{
  const a=setup()
  await a.click({mentor:'prepare'},'5 V')
  const s=a.state()
  assert.match(s.lab.mentor['1.1'].pending.prompt,/5 V/)
  const b=setup(true,s)
  await b.click({labnav:'academy'})
  assert.match(b.html(),/Kopiuj do Gemini/)
  await b.click({mentor:'save'},'  ')
  assert.equal(b.state().lab.mentor['1.1'].turns.length,0)
  await b.click({mentor:'save'},'<script>test</script>')
  await b.click({mentor:'save'},'powtórka')
  await b.click({labnav:'academy'})
  assert.match(b.html(),/&lt;script&gt;/)
  await b.click({mentor:'prepare'},'','finish')
  await b.click({mentor:'save'},'Wynik')
  const l=b.state().lab
  assert.equal(l.mentor['1.1'].turns.length,2)
  assert.equal(l.mentor['1.1'].closed,true)
  assert.equal(l.progress['1.1'].status,'W trakcie nauki')
})
test('adapter wyłączony domyślnie, odmowa dostępu i brak ponowień',async()=>{
  let calls=0
  const auth={active:true,access:true,role:'owner',aal:'aal2',id:'mock'}
  const p={key:'mock',authorize:async()=>auth,reserve:async q=>{assert.equal(q.minute,12);assert.equal(q.day,450);return 'ok'},prompt:'test',send:async()=>{calls++;return {status:429}}}
  assert.equal((await generate(p)).status,503)
  p.enabled=true
  for(const change of [{aal:'aal1'},{role:'user'},{active:false},{access:false}]){
    assert.equal((await generate({...p,authorize:async()=>({...auth,...change})})).status,403)
  }
  for(const [result,code] of [['duplicate',409],['minute',429],['day',429]])assert.equal((await generate({...p,reserve:async()=>result})).status,code)
  assert.equal(calls,0)
  assert.equal((await generate(p)).status,429)
  assert.equal(calls,1)
  assert.equal((await generate({...p,send:async()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'OK'}]}}]})})).reply,'OK')
})
test('pulpit i wszystkie moduły bez zmiany zapisanych danych',async()=>{
 const a=setup(true,{lab:{records:{projects:[{id:'p',title:'ESP32',status:'W trakcie'},{id:'q',title:'Test',status:'Planowany'}]}}})
 const before=JSON.stringify(a.state())
 for(const labnav of ['home','shopping','inventory','ideas','knowledge','printing','network','projects','academy','home']){
   await a.click({labnav})
   if(labnav==='projects'){
     assert.match(a.html(),/class="kanban"/)
     assert.match(a.html(),/data-bom="1">Szczegóły/)
   }
   if(labnav==='inventory')assert.match(a.html(),/data-stockview="grid"/)
 }
 assert.equal(JSON.stringify(a.state()),before)
})
const clockEnv=vm.createContext({})
vm.runInContext(load('assets/workshop.3.5.4.js'),clockEnv)
test('pomiar przerywa bezczynność, pauza nie dubluje zapisu, kolejna lekcja ma osobny czas',()=>{
 let time=0
 const rows=[]
 const clock=clockEnv.studyClock(()=>time,(id,n)=>rows.push([id,n]))
 clock.start('1.1')
 time=10000;clock.tick();clock.start('1.1')
 time=25600;clock.pause();clock.pause()
 time=300000;clock.start('1.1')
 time+=5000;clock.start('1.2')
 time+=600000;clock.tick()
 assert.equal(clock.active,false)
 assert.deepEqual(rows,[['1.1',25600],['1.1',5000],['1.2',120000]])
 time+=9000;clock.start('1.2')
 time+=4000;clock.pause()
 assert.equal(rows.at(-1)[1],4000)
})
test('historia pomija noc, otwartą sesję oraz powtórne dodanie ręcznie zarejestrowanego dnia',()=>{
 const l={sessions:[],progress:{
  '1.0':{startedAt:'2026-12-11T19:00:00Z',quizCompletedAt:'2026-12-12T08:00:00Z'},
  '1.1':{startedAt:'2026-12-12T12:00:00Z',quizCompletedAt:'2026-12-12T12:01:00Z',finishedAt:'2026-12-12T12:01:46Z'},
  '1.2':{startedAt:'2026-12-12T12:05:00Z'}
 }}
 assert.equal(clockEnv.studyStats(l).total,106000)
 const a=setup(true,{lab:l})
 assert.match(a.home(),/≈ 1 min 46 s/)
 l.sessions.push({minutes:3,date:'2026-12-12'},{ms:2500,source:'timer',date:'2026-12-15'})
 assert.equal(clockEnv.studyStats(l).total,182500)
 assert.equal(clockEnv.studyStats(l).estimate,0)
})
test('projekt, schemat, multimedia, częściowe wydanie, anulowanie, zwrot i wznowienie',async()=>{
 const key='czujnik|szt.',stock={manual:{x:{key,name:'Czujnik',unit:'szt.',qty:2,cost:10}},receipts:{},moves:[],bom:{},meta:{}}
 const a=setup(true,{lab:{records:{projects:[{id:'p',title:'Stacja',status:'Planowany'}]},stock}})
 await a.click({labnav:'projects'})
 await a.click({bom:'0'})
 await a.submit('wireForm',{a:'A',signal:'SDA',b:'B'})
 await a.submit('mediaForm',{caption:'Instrukcja',kind:'link',url:'https://example.org/doc',pic:{size:0}})
 await a.submit('bomAdd',{key,qty:2})
 const move=(action,qty)=>a.submit('',{action,qty},{stockmove:key})
 await move('reserve',2)
 await move('use',1)
 assert.match(a.html(),/SDA/)
 assert.match(a.html(),/Instrukcja/)
 assert.match(a.html(),/10,00/)
 await assert.rejects(move('use',2))
 await a.click({cancelproject:'0'})
 assert.equal(a.state().lab.records.projects[0].status,'Anulowany')
 await a.click({bom:'0'})
 assert.doesNotMatch(a.html(),/Pobierz z magazynu/)
 await move('return',1)
 assert.equal(a.state().lab.stock.moves.map(x=>x.type).join(),'reserve,release,use,release,return')
 await a.click({bomback:''})
 await a.click({resume:'0'})
 assert.equal(a.state().lab.records.projects[0].status,'W trakcie')
})
test('braki blokują start i rezerwację, zamówienie uwzględnia paczki oraz zakup w dostawie',async()=>{
 const key='led|szt.',part={key,name:'LED',unit:'szt.',qty:10,cost:1}
 const stock={manual:{x:part},receipts:{},moves:[{key,project:'other',type:'reserve',qty:5}],bom:{p:{[key]:{...part,qty:100}}},meta:{}}
 const item={id:6,name:'LED',shop:'Test',cat:'Test',price:8,net:6.5,total:8,qty:1,stockEligible:true}
 const a=setup(true,{added:[item],done:{6:true},lab:{records:{projects:[{id:'p',title:'Test',status:'Planowany'}]},stock}})
 await a.click({labnav:'projects'})
 assert.match(a.html(),/Częściowo skompletowany · 5%/)
 await a.click({projectstart:'0'})
 assert.match(a.dialog().innerHTML,/Brakuje 95 szt./)
 a.press('ordergaps')
 assert.equal(a.state().added[1].qty,1)
 assert.equal(a.state().added[1].pack[0],80)
 assert.equal(a.state().lab.records.projects[0].status,'Planowany')
 a.press('backproject')
 await a.submit('',{action:'reserve',qty:1},{stockmove:key})
 assert.equal(a.state().lab.stock.moves.length,1)
 a.press('ordergaps')
 assert.equal(a.state().added.length,2)
 a.press('anyway')
 assert.equal(a.state().lab.stock.moves.length,2)
 assert.equal(a.state().lab.records.projects[0].status,'W trakcie')
})
