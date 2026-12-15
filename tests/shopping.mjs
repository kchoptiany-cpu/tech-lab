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
