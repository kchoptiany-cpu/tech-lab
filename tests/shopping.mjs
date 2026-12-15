import {offer,parse,inspect} from '../supabase/functions/smart-shopping/shops.mjs'
import assert from 'node:assert/strict'
const a=offer('https://botland.com.pl/test/1234-model.html?ref=2')
assert.equal(a.key,'Botland:1234')
for(const url of ['https://botland.com.pl/szukaj?s=x','https://botland.com.pl@127.0.0.1/test/1234-model.html','http://botland.com.pl/test/1234-model.html','https://botland.com.pl.evil.com/test/1234-model.html','https://allegro.pl/listing?string=xyz','https://www.amazon.pl/s?k=a','https://mikrobot.pl/pl/searchquery/item'])assert.equal(offer(url),undefined)
for(const [code,status] of [[404,'dead'],[410,'dead'],[403,'error'],[429,'error'],[500,'error']]){
 assert.equal((await inspect(a,async()=>new Response('',{status:code}))).status,status)
}
let calls=0
assert.equal((await inspect(a,async()=>{calls++;return Response.redirect('https://localhost/')})).status,'error')
assert.equal(calls,1)
assert.equal((await inspect(a,async()=>{throw Error('offline')})).status,'error')
const page=o=>'<script type="application/ld+json">'+JSON.stringify({'@type':'Product',offers:o})+'</script>'
for(const [availability,status] of Object.entries({InStock:'in',LimitedAvailability:'low',OutOfStock:'out',BackOrder:'soon'})){
 const x=parse(page({availability,priceCurrency:'PLN',price:'12.30'}))
 assert.equal(x.gross,12.3);assert.equal(x.status,status)
}
assert.equal(parse(page({price:10})).status,'error')
assert.equal(parse('<title>Captcha</title>').status,'error')
assert.equal(parse(page({availability:'InStock',priceCurrency:'USD',price:8})).gross,null)
assert.equal((await inspect(offer('https://www.amazon.pl/dp/1234567890'))).status,'off')
assert.equal((await inspect(offer('https://allegro.pl/oferta/123'))).status,'off')
console.log('OK')
const {kitPrice}=await import('../supabase/functions/smart-shopping/shops.mjs')
assert.equal(kitPrice({status:'in',gross:36.26},{status:'in',gross:11.06},2).gross,58.38)
assert.equal(kitPrice({status:'in',gross:36.26},{status:'error'},2).status,'error')
assert.equal(offer('https://kamami.pl.attacker.test/abc/123-aa.html'),undefined)
assert.equal(offer('https://techrebal.pl/pl/p/test/334').key,'Techrebal:334')
assert.equal(offer('https://www.smartplaneta.pl/pl/products/abc-21.html').key,'SmartPlaneta:21')
assert.equal(parse('<span itemprop="price">1.99</span><meta itemprop="priceCurrency" content="PLN"><link itemprop="availability" href="https://schema.org/InStock">',{shop:'Techrebal'}).gross,1.99)
