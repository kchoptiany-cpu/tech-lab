"""Run from repository root with a local, sanitised catalog/price fixture."""
from playwright.sync_api import sync_playwright
import json,pathlib,os,sys
data=json.load(open(sys.argv[1]))
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 errors=[]
 def device(width):
  p=browser.new_page(viewport=dict(width=width,height=844),is_mobile=width<600,has_touch=width<600)
  p.set_default_timeout(4000)
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.route('**/*',lambda r:r.abort() if 'cloud.3.' in r.request.url or not r.request.url.startswith('file:') else r.continue_())
  p.goto((pathlib.Path.cwd()/'index.html').as_uri())
  p.evaluate("""c=>{document.querySelector('#privateApp').hidden=false;document.querySelector('#authGate').hidden=true
  window.calls=[];window.saved=[]; window.apply=startTechLab(c.state,s=>saved.push(s),c.items,c.projects,{canMentor:()=>true,shopping:async(a,id)=>{if(a==='check'){calls.push(id);return calls.length<=2}return a==='history'?c.prices.filter(x=>x.product===id):c.prices}})}""",data)
  return p
 p=device(390)
 print(p.locator('#smHome').inner_text()[:360])
 p.locator('[data-smgo="in"]').click()
 assert p.locator('#items article').count()>0
 p.locator('#smFilter').select_option('')
 assert p.locator('#items article').count()==84
 assert p.evaluate('document.body.scrollWidth')<=390
 p.locator('[data-smrun="18"]').click()
 p.locator('#smFull').click()
 p.locator('#smFull').click()
 assert p.evaluate('calls')==['18',None,None]
 assert 'limit' in p.locator('#smMsg').inner_text()
 print('check, full, throttle OK')
 p.locator('[data-smhist="18"]').click()
 assert p.locator('#smContent svg').count()
 p.keyboard.press('Escape')
 for i,n in [(18,5),(58,10),(59,10),(17,10),(46,40),(13,2000)]:
  p.locator(f'[data-id="{i}"]').check()
  assert not p.evaluate(f'JSON.parse(saved.at(-1)).lab.stock.receipts[{i}]')
  p.locator(f'[data-received="{i}"]').check()
  rec=p.evaluate(f'JSON.parse(saved.at(-1)).lab.stock.receipts[{i}]')
  print(i,rec['qty'],rec['cost'])
  assert rec['qty']==n and abs(rec['cost']*n-data['items'][i]['total'])<.001
 p.locator('[data-id="29"]').check()
 p.locator('[data-received="29"]').check()
 assert not p.evaluate('JSON.parse(saved.at(-1)).lab.stock.receipts[29]')
 p.locator('[data-id="58"]').uncheck()
 assert not p.evaluate('JSON.parse(saved.at(-1)).lab.stock.receipts[58]')
 p.locator('[data-edit="60"]').first.click()
 assert p.locator('[name=packSize]').input_value()=='10'
 p.locator('#productForm [name=qty]').fill('11')
 p.locator('#productForm button[type=submit]').click()
 assert p.evaluate('JSON.parse(saved.at(-1)).edits[60].qty')==2
 assert p.evaluate('JSON.parse(saved.at(-1)).edits[60].total')==19.8
 print('editor rounding OK')
 p.evaluate("""()=>{for(const [id,value] of [['giftAmazon',200],['giftBotland',100]]){const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('input'))}
 const f=document.querySelector('[data-delivery]');f.value='13.45';f.dispatchEvent(new Event('change',{bubbles:true}))}""")
 assert '13,45' in p.locator('#deliveryValue').text_content()
 assert '300' in p.locator('#giftUsed').text_content()
 remote=device(1280)
 remote.evaluate('s=>apply(JSON.parse(s))',p.evaluate('saved.at(-1)'))
 assert remote.locator('[data-received="18"]').is_checked()
 assert '13,45' in remote.locator('#deliveryValue').text_content()
 assert remote.evaluate('TLSync.merge({done:{}},{done:{1:true}},{done:{2:true}}).ok')==False
 assert remote.evaluate('TLSync.merge({done:{}},{done:{1:true}},{done:{},lab:{progress:{a:1}}}).ok')
 print('sync and vouchers OK')
 p.evaluate("document.getElementById('quickHome').click()")
 p.locator('[data-labnav="projects"]:visible').first.click()
 p.locator('[data-bom]:visible').first.click()
 print(p.locator('.partInfo').first.inner_text()[:160])
 assert p.locator('.partInfo').count()>0
 before=p.evaluate('saved.at(-1)')
 p.locator('[data-projectstart]:visible').first.click()
 assert 'Rozpoczęcie zablokowane' in p.locator('dialog.materialCheck[open]').inner_text()
 assert before==p.evaluate('saved.at(-1)')
 p.locator('[data-backproject]').click()
 print('project start guard OK')
 p.evaluate("document.getElementById('quickHome').click()")
 p.locator('[data-labnav="inventory"]:visible').first.click()
 assert 'IRLZ44N' in p.locator('#labOther').inner_text()
 assert not errors,errors
 print('OK')
