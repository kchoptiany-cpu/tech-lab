// Disabled reference adapter. Never imported by the Pages client.
// authorize must validate the session server-side, reserve must be atomic across workers.
export async function generate({authorize,reserve,send,key,prompt,enabled=false}){
  if(!enabled || !key)return {status:503}
  const user=await authorize()
  if(!user?.active||user.role!=='owner'||user.aal!=='aal2'||!user.access)return {status:403}
  if(typeof prompt!=='string'||!prompt.trim()||prompt.length>4500)return {status:400}
  const id=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(user.id+'\n'+prompt))
  const status=await reserve({id:Array.from(new Uint8Array(id)).join('-'),minute:12,day:450})
  if(status!=='ok')return {status:status==='duplicate'?409:429}
  try{
    const response=await send('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',{
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
      signal:AbortSignal.timeout(25000),redirect:'error',
      body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:850}})
    })
    if(response.status===429)return {status:429}
    if(!response.ok)return {status:502}
    const candidate=(await response.json()).candidates?.[0]
    const reply=candidate?.content?.parts?.filter(p=>!p.thought).map(p=>p.text).join('').trim()
    return candidate?.finishReason==='STOP'&&reply?{status:200,reply}:{status:502}
  }catch{return {status:503}}
}
