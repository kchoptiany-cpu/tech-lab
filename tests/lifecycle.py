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
 for src in scripts:
  if 'cloud.' in src or 'pwa.' in src:continue
  code=Path(src).read_text().replace('return applyRemote;',"""window.api={stockRows,projectNet,componentMode,coverage,labState,setPurchased,setReceived,openProject,navigateLab,linkedLessons,checkStart,drawBom,holdings};return applyRemote;""")
  page.add_script_tag(content=code)
 page.evaluate("""()=>{
 privateApp.hidden=false
 const part={name:'ESP Test',qty:4,unit:'szt.'},key='esp test|szt.'
 const catalog=[{...part,id:991,pack:[1,'szt.'],price:20,net:16,total:80,shop:'Test',cat:'Test',list:'Test',url:'',stockEligible:true}]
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
 a=client()
 ev=a.evaluate
 def check(js):
  assert ev(js), (js,errors,ev("document.querySelector('#labOther').innerText.slice(0,350)"))
 check("api.componentMode(projects()[2])==='loan'")
 ev("api.setPurchased(991,true)")
 check("free()===0")
 ev("api.setReceived(991,true);openP(0)")
 check("free()===4")
 base=ev("snapshot")
 ev("issue()")
 check("free()===0 && snapshot.lab.stock.moves.length===1")
 ev("api.setReceived(991,false)")
 check("free()===0 && api.stockRows()[0].received===4")
 ev("openP(1);click('[data-projectstart]')")
 check("document.querySelector('dialog[open] [data-holder]').textContent==='LED' && api.coverage(projects()[1]).kind==='none'")
 ev("click('dialog[open] [data-holder]')")
 check("document.querySelector('[data-bomback]').textContent==='Wróć do projektu'")
 ev("click('[data-projectfinish]');click('[data-later]')")
 check("projects()[0].status==='Zakończony' && free()===0")
 ev("""click('[data-settle]');document.querySelector('dialog[open] [name=q0_0]').value=2;const f=document.querySelector('dialog[open] form');f.requestSubmit();f.requestSubmit()""")
 check("free()===2 && api.coverage(projects()[1]).kind==='partial'")
 ev("click('[data-settle]');document.querySelector('dialog[open] form').requestSubmit()")
 check("free()===4 && api.coverage(projects()[1]).kind==='full' && projects()[0].status==='Zakończony'")
 ev("openP(1);issue();click('[data-projectfinish]')")
 check("free()===0 && !document.querySelector('dialog[open]')")
 ev("click('[data-settle]');document.querySelector('dialog[open] [name=q0_0]').value=1;document.querySelector('dialog[open] form').requestSubmit()")
 check("free()===1 && projects()[1].status==='Zakończony'")
 ev("click('[data-settle]');document.querySelector('dialog[open] form').requestSubmit()")
 check("free()===4 && projects()[1].status==='Rozmontowany' && projects()[1].docs.code==='test'")
 ev("click('[data-rebuild]');issue()")
 check("free()===0 && projects()[1].status==='W trakcie'")
 print('PASS purchases, loans, duplicate submits, shortage, deferred/partial/full returns, device, rebuild')
 b=client(True)
 b.evaluate("x=>apply(x)",base)
 b.evaluate("openP(0);issue();click('[data-cancelproject]');click('[data-keep]')")
 assert b.evaluate("projects()[0].kept && free()===0 && projects()[0].status==='Anulowany'")
 b.evaluate("""click('[data-settle]');for(let i=0;i<4;i++)document.querySelector('dialog[open] [name=q0_'+i+']').value=1;document.querySelector('dialog[open] form').requestSubmit()""")
 assert b.evaluate("free()===1 && !api.holdings(projects()[0]).length")
 assert not ev("([base,other])=>TLSync.merge(base,snapshot,other).ok",[base,b.evaluate("snapshot")])
 b.evaluate("x=>apply(x)",ev("snapshot"))
 assert b.evaluate("free()===0 && api.holdings(projects()[1])[0].used===4")
 print('PASS cancellation, losses, merge conflict, desktop → mobile snapshot')
 ev("api.navigateLab('academy');window.lesson=api.linkedLessons(projects()[2])[0].id")
 ev("""const row=document.querySelector('[data-lesson="'+lesson+'"]');row.open=true;row.querySelector('[data-academyproject="plan-0"]').click()""")
 check("document.querySelector('[data-bomback]').textContent==='Wróć do lekcji'")
 ev("click('[data-projectstock]');click('[data-holder]')")
 for sel in ['[data-bomback]','[data-inventoryback]','[data-bomback]']:
  ev("s=>click(s)",sel)
  a.wait_for_timeout(180)
 check("""document.querySelector('[data-lesson="'+lesson+'"]').open && snapshot.lab.quizzes.sample.score===2 && snapshot.lab.progress['1.1'].evidence==='OK'""")
 assert not errors,errors
 print('PASS Academy → project → inventory → project and back')
