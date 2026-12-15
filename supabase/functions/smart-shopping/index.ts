import {offer,inspect,kitPrice} from './shops.mjs'
Deno.serve(async req=>{
 if(req.method!=='POST'||Number(req.headers.get('content-length')||999)>150)return new Response(null,{status:400})
 const ticket=(await req.json().catch(()=>null))?.ticket
 if(typeof ticket!=='string'||!/^[-a-f0-9]{36}$/.test(ticket))return new Response(null,{status:403})
 async function rpc(name,params={}){
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const res=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/tl_'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({ticket,...params})})
  if(!res.ok)throw Error('RPC '+name+' '+res.status)
  return name==='claim'?res.json():null
 }
 const start=Date.now(),items=await rpc('claim')
 if(!items)return new Response(null,{status:403})
 const groups=new Map()
 for(const d of items){
  const a=offer(d.url),k=a?.key||'-'
  if(!groups.has(k))groups.set(k,{a,rows:[]})
  groups.get(k).rows.push(d)
 }
 const lanes=new Map()
 for(const g of groups.values()){
  const shop=g.a?.shop||'-'
  if(!lanes.has(shop))lanes.set(shop,[])
  lanes.get(shop).push(g)
 }
 let complete=true
 await Promise.all([...lanes.values()].map(async lane=>{
  for(const {a,rows} of lane){
   if(Date.now()-start>88000){complete=false;break}
   const r=await inspect(a)
   let kit
   if(a?.key==='Techrebal:334'&&rows.some(d=>d.id==='30')){
    await new Promise(resolve=>setTimeout(resolve,1300))
    kit=kitPrice(r,await inspect(offer('https://techrebal.pl/pl/p/Groty-5szt.-aluminium-Techrebal/1499')),2)
   }
   const measurements=rows.map(d=>{
    const result=kit&&d.id==='30'?kit:r
    const vat=Number(d.vat??23)
    return {...d,...result,net:result.gross&&vat>=0&&vat<=100?Math.round(result.gross*100/(1+vat/100))/100:null}
   })
   await rpc('record',{measurements,complete:false})
   await new Promise(resolve=>setTimeout(resolve,1200))
  }
 }))
 if(complete)await rpc('record',{measurements:[],complete})
 return Response.json({complete})
})
