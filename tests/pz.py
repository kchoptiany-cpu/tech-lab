"""Run from repo root with Playwright and system Chromium. No network."""
from pathlib import Path
import re, shutil
from playwright.sync_api import sync_playwright
html=Path("index.html").read_text()
scripts=re.findall(r'<script src="./(assets/[^"]+\.js)"></script>',html)
html=re.sub(r'<script src="[^"]+"></script>','',html)
errors=[]
def client(mobile=False):
 page=browser.new_page(viewport=dict(width=390 if mobile else 1300,height=844),is_mobile=mobile,has_touch=mobile)
 page.on('pageerror',lambda e: errors.append(e.stack))
 page.on('dialog',lambda d:d.accept())
 page.route('**/*',lambda r:r.fulfill(body=html,content_type='text/html') if r.request.is_navigation_request() else r.abort())
 page.goto('https://test.invalid/')
 for css in re.findall(r'href="(?:./)?([^"?]+\.css)',html):
  if Path(css).is_file():page.add_style_tag(content=Path(css).read_text())
 for src in scripts:
  if 'cloud.' in src or 'pwa.' in src:continue
  code=Path(src).read_text().replace('return applyRemote;',"""window.api={pzCommit,pzCancel,pzPending,pzDocs,pzPriceHistory,stockRows,projectNet,componentMode,coverage,labState,setPurchased,setReceived,openProject,navigateLab,linkedLessons,checkStart,drawBom,holdings,kitCSV,validateKit,splitKit,kitDef,saveKit,byId,stockState,kitEditor,assignStockPhoto,toolkitInventory};return applyRemote;""")
  page.add_script_tag(content=code)
 page.evaluate("""()=>{
 privateApp.hidden=false
 const part={name:'ESP Test',qty:4,unit:'szt.'},key='esp test|szt.'
 const catalog=[{...part,id:991,pack:[1,'szt.'],price:20,net:16,total:80,shop:'Test',cat:'Test',list:'Test',url:'',stockEligible:true}]
 for(const id of [992,993])catalog.push({...catalog[0],id,name:"Kit "+id,qty:id===992?2:1,price:12,pack:[3,"el."],total:id===992?24:12})
 const projects=[{id:'a',title:'LED',componentMode:'loan'},{id:'b',title:'Radio',docs:{code:'test'}},{id:'plan-0',title:'Academy'}]
 const initial={lab:{stock:{receipts:{},manual:{},moves:[],meta:{},bom:{a:{[key]:part},b:{[key]:part}}},progress:{'1.1':{evidence:'OK'}},quizzes:{sample:{score:2}}}}
 window.apply=startTechLab(initial,x=>window.snapshot=JSON.parse(x),catalog,projects)
 window.projects=()=>api.labState().records.projects
 window.openP=i=>api.openProject(window.projects()[i])
 window.click=s=>document.querySelector(s).click()
 window.free=()=>api.stockRows()[0]?.available||0
 window.issue=()=>{const f=document.querySelector('[data-stockmove]');f.requestSubmit();f.requestSubmit()}
 }""")
 return page

with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=shutil.which("chromium"),args=['--no-sandbox'])
 for mobile in [False,True]:
  a=client(mobile)
  e=a.evaluate
  e("api.navigateLab('shopping'); api.setPurchased(991,true); api.setPurchased(992,true); api.setPurchased(993,true)")
  e("click('[data-pz-open]')")
  assert a.locator('#pzForm').is_visible()
  qty=a.locator('#pzForm [data-id="991"] [data-pz-qty]')
  net=a.locator('#pzForm [data-id="991"] [data-pz-net]')
  gross=a.locator('#pzForm [data-id="991"] [data-pz-gross]')
  checked=a.locator('#pzForm [data-id="991"] [data-pz-check]')
  assert qty.is_enabled() and net.is_enabled() and gross.is_enabled() and not checked.is_checked()
  qty.fill("2")
  assert checked.is_checked()
  net.fill("20,00")
  assert gross.input_value()=="24,60"
  gross.fill("17.50")
  assert net.input_value()=="14,23"
  assert gross.input_value()=="17.50"
  a.locator('[data-id="992"] [data-pz-check]').check()
  a.locator('[data-id="992"] [data-pz-qty]').fill("1")
  a.locator('#pzForm [name=shop]').fill("Botland")
  a.locator('#pzForm [name=shipping]').fill("10")
  a.locator('#pzForm [name=voucher]').fill("20")
  a.locator('#pzForm button[type=submit]').click()
  assert e("Object.keys(api.pzDocs()).length===1 && api.pzPending(api.byId(991))===2 && api.stockRows().find(x=>x.name==='ESP Test').available===2")
  assert e("snapshot.done[991] && !snapshot.received[991] && snapshot.lab.stock.receipts[991].cost===17.5 && snapshot.lab.stock.pzDocuments[Object.keys(api.pzDocs())[0]].shop==='Botland'")
  assert e("snapshot.lab.stock.receipts[992].qty===3 && api.pzPriceHistory(api.stockRows()[0].key).some(x=>x.shop==='Botland'&&x.cost===17.5)")
  doc=e("Object.values(api.pzDocs())[0]")
  assert e("(d)=>{try{api.pzCommit(d);return false}catch{return true}}",doc)
  assert e("api.stockRows().find(x=>x.name==='ESP Test').available===2")
  e("window.apply(snapshot)")
  assert e("api.stockRows().find(x=>x.name==='ESP Test').available===2 && Object.keys(api.pzDocs()).length===1")
  e("api.navigateLab('inventory');click('[data-pz-history]')")
  assert a.locator('.pz-dialog').is_visible()
  a.locator('.pz-dialog details').first.locator('summary').click()
  a.locator('[data-pz-edit]').click()
  assert a.locator('#pzEditForm').is_visible()
  a.locator('#pzEditForm [data-id="991"] [data-pz-qty]').fill('3')
  a.locator('#pzEditForm [data-id="991"] [data-pz-net]').fill('10,00')
  assert a.locator('#pzEditForm [data-id="991"] [data-pz-gross]').input_value()=='12,30'
  a.locator('#pzEditForm [name=reference]').fill('FV-CORRECTION')
  a.locator('#pzEditForm button[type=submit]').click()
  assert e("Object.keys(api.pzDocs()).length===1 && api.pzPending(api.byId(991))===1 && api.stockRows().find(x=>x.name==='ESP Test').available===3")
  assert e("Object.values(api.pzDocs())[0].reference==='FV-CORRECTION' && Object.values(api.pzDocs())[0].revisions.length===1 && api.stockRows().find(x=>x.name==='ESP Test').cost===12.3")
  a.locator('.pz-dialog details').first.locator('summary').click()
  a.locator('[data-pz-edit]').click()
  a.locator('#pzEditForm [data-id="991"] [data-pz-qty]').fill('1')
  a.locator('#pzEditForm [data-pz-close]').last.click()
  assert e("api.stockRows().find(x=>x.name==='ESP Test').available===3")
  e("click('[data-pz-history]')")
  a.locator('.pz-dialog details').first.locator('summary').click()
  a.locator('[data-pz-cancel]').click()
  assert e("api.stockRows().length===0 && api.pzPending(api.byId(991))===4 && !!Object.values(api.pzDocs())[0].cancelledAt")
  a.locator('[data-pz-close]').click()
  e("api.navigateLab('shopping');click('[data-pz-open]');click('[data-pz-all]')")
  a.locator('#pzForm button[type=submit]').click()
  assert e("snapshot.received[991] && snapshot.received[992] && snapshot.received[993] && api.pzPending(api.byId(991))===0")
  assert e("api.stockRows().find(x=>x.name==='ESP Test').available===4")
  a.close()
 assert not errors,errors
 print('PZ desktop/mobile: OK')
