const shops = [
 ['SmartPlaneta','smartplaneta.pl',/^\/pl\/products\/[\w-]+-(\d+)\.html$/i],
 ['AllegroProduct','allegro.pl',/^\/produkt\/[\w-]+-([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i],
 ['Kamami','kamami.pl',/^\/[\w-]+\/(\d+)-[\w-]+\.html$/i],
 ['3DFL','3dfl.pl',/^\/pl\/p\/[\w.-]+\/(\d+)$/i],
 ['Techrebal','techrebal.pl',/^\/pl\/p\/[\w.-]+\/(\d+)$/i],
 ['Gotronik','gotronik.pl',/^\/[\w-]+-p-(\d+)\.html$/i],
 ['Botland','botland.com.pl',/^\/[\w-]+\/(\d+)-[\w-]+\.html$/i],
 ['AVT','sklep.avt.pl',/^\/pl\/products\/[\w-]+-(\d+)\.html$/i],
 ['Mikrobot','mikrobot.pl',/^\/(?:pl\/p\/[\w.-]+\/(\d+)|[\w.-]{10,})\/?$/i],
 ['Amazon','amazon.pl',/^\/(?:[\w-]+\/)?dp\/([a-z0-9]{10})\/?$/i],
 ['Allegro','allegro.pl',/^\/oferta\/(?:[\w-]+-)?(\d+)$/i]
]
export function offer(link){
 try{
  const u=new URL(link)
  if(u.protocol!=='https:'||u.port||u.username||u.password||link.length>=1500)return
  const shop=shops.find(([,h,re])=>[h,'www.'+h].includes(u.hostname)&&re.test(u.pathname))
  const match=shop?.[2].exec(u.pathname)
  if(!match||/search|szukaj|listing/i.test(u.pathname))return
  u.hash='';u.search=''
  return {url:u.href,shop:shop[0],key:shop[0]+':'+(match[1]||u.pathname)}
 }catch{}
}
const error=reason=>({status:'error',reason})
export function parse(html,a){
 if(/<title[^>]*>[^<]*(?:captcha|just a moment|access denied|robot check|attention required)/i.test(html))return error('Blokada')
 const products=[], fragments=[]
 for(const m of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){
  try{
   for(const node of [JSON.parse(m[1])].flat()){
    for(const p of node?.['@graph']||[node]){
     if(['Mikrobot','3DFL'].includes(a?.shop) && p?.offers?.['@id'] && p['@id']===p.offers['@id'] && offer(new URL(p['@id'],a.url).href)?.key===a.key)fragments.push(p.offers)
     else if([p?.['@type']].flat().includes('Product') && (p.name||p.offers))products.push(p)
    }
   }
  }catch{}
 }
 if(fragments.length){
  for(const key of ['price','availability','priceCurrency','@id'])if(new Set(fragments.map(f=>f[key]).filter(Boolean)).size>1)return error('Sprzeczne dane')
  products.push({offers:Object.assign({},...fragments)})
 }
 if(products.length>1)return error('Wiele produktów')
 let offers=[products[0]?.offers].flat()
 if(offers.length!==1)return error('Wiele ofert')
 let o=offers[0]
 if(!o){
  const meta={}
  for(const [tag] of html.matchAll(/<(?:meta|link)\s[^>]*>/gi)){
   const k=tag.match(/(?:property|itemprop)=["']([^"']+)/i)?.[1]
   if(k)meta[k]=(tag.match(/(?:content|href)=["']([^"']+)/i)||[])[1]
  }
  if(a?.shop==='Techrebal'){
   const prices=[...html.matchAll(/<span[^>]*itemprop=["']price["'][^>]*>\s*([\d.,]+)\s*<\/span>/gi)]
   if(prices.length!==1)return error('Niejasna cena')
   meta.price=prices[0][1]
  }
  if(a?.shop!=='Techrebal'&&!products.length&&!/product/i.test(meta['og:type']))return error('Brak danych produktu')
  o={price:meta['product:price:amount']||meta.price,priceCurrency:meta['product:price:currency']||meta.priceCurrency,availability:meta['product:availability']||meta.availability}
 }
 let status=({instock:'in',limitedavailability:'low',outofstock:'out',soldout:'out',discontinued:'out',preorder:'soon',backorder:'soon',presale:'soon'})[String(o.availability).split('/').pop().replace(/\s/g,'').toLowerCase()]
 if(!status)return error('Niejasna dostępność')
 const price=String(o.price).replace(',','.')
 const gross=String(o.valueAddedTaxIncluded)!=='false'&&o.priceCurrency==='PLN'&&/^\d{1,7}(\.\d{1,4})?$/.test(price)&&+price>0?Math.round(+price*100)/100:null
 const eta=String(o.availabilityStarts||'').slice(0,10)
 return {status,gross,eta:status==='soon'&&/^\d{4}-\d\d-\d\d$/.test(eta)?eta:null,reason:gross?null:'Brak pewnej ceny PLN'}
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function read(a,fetcher){
 let url=a.url
 for(let i=0;i<3;i++){
  const res=await fetcher(url,{redirect:'manual',signal:AbortSignal.timeout(a.shop==='AVT'?11000:7500),headers:{Accept:'text/html','User-Agent':'TechLabAvailability/1.0'}})
  if(!res.ok){
   await res.body?.cancel()
   if([404,410].includes(res.status))return {status:'dead',reason:'HTTP '+res.status}
   if([301,302,303,307,308].includes(res.status)){
    const dest=offer(new URL(res.headers.get('location'),url).href)
    if(a.shop==='Mikrobot'&&dest?.shop===a.shop&&a.key.startsWith('Mikrobot:/')&&dest.url.includes('/pl/p/'))a=dest
    if(dest?.key!==a.key)return error('Zmiana adresu')
    url=dest.url; continue
   }
   return error('HTTP '+res.status)
  }
  let html='',bytes=0
  const decoder=new TextDecoder()
  for await(const buf of res.body){
   bytes+=buf.length
   if(bytes>3000000)return error('Limit rozmiaru')
   html+=decoder.decode(buf,{stream:true})
  }
  return parse(html+decoder.decode(),a)
 }
 return error('Przekierowania')
}
export async function inspect(a,fetcher=fetch){
 if(!a)return {status:'fix'}
 if(['Amazon','Allegro','AllegroProduct'].includes(a.shop))return {status:'off',reason:'Wymagany autoryzowany dostęp API'}
 try{return await read(a,fetcher)}catch(ex){
  if(ex.name==='TimeoutError')return error('Timeout')
  await sleep(1200)
  try{return await read(a,fetcher)}catch(e){return error(e.name==='TimeoutError'?'Timeout':'Sieć')}
 }
}

// A failed accessory check cannot be reported as a successful bundle.
export function kitPrice(iron,tips,qty){
 if(![iron,tips].every(x=>['low','in','soon','out'].includes(x.status)&&x.gross>0))
  return error('Nie potwierdzono obu ofert zestawu')
 const status=['out','soon','low','in'].find(k=>[iron.status,tips.status].includes(k))
 return {status,gross:Math.round((iron.gross+qty*tips.gross)*100)/100}
}
