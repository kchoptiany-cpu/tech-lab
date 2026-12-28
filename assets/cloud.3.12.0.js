(()=>{'use strict';
const URL_BASE='https://dssbzdmpueshlrczqpgn.supabase.co', KEY="sb_publishable_V7vrkUAsV-3HIPGrt_Ps6A_UiHmM73N", legacyKey='techlab-catalog-v9';
const gate=document.getElementById('authGate'), app=document.getElementById('privateApp'), form=document.getElementById('authForm'), msg=document.getElementById('authStatus'), status=document.getElementById('syncStatus');
let session=null,revision=0,pending=null,baseline=null,busy=false,blocked=false,timer=null,refreshing=null,legacyMigrated=false,applyRemote=null,draft=false,rememberUntil=0,loggingOut=false;
const authKey='techlab-auth-v342',ttl=7*86400000;
const writer=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
let sources=[],storageOK=true,lastConfirmed=null,conflictGroups=[],recovering=false;
const prefix=()=> 'techlab-outbox-v1:'+session?.user?.id+':';
const queueKey=()=>prefix()+writer;
function persistOutbox(){
 if(!session?.user?.id)return false;
 try{
  if(pending!==null)localStorage.setItem(queueKey(),JSON.stringify({version:1,base:baseline||'{}',pending,at:Date.now()}));
  else localStorage.removeItem(queueKey());
  if(!blocked){TLSync.removeUnchanged(localStorage,sources);sources=[]}
  storageOK=true;return true;
 }catch{storageOK=false;return false}
}
function recoverOutbox(initial){
 let found;try{found=TLSync.entries(localStorage,prefix())}catch{storageOK=false;return initial}
 if(!found.length)return initial;
 let merged=initial;
 for(const x of found){
  const e=x.entry,r=TLSync.merge(JSON.parse(e.base),JSON.parse(e.pending),merged);
  if(!r.ok){blocked=true;conflictGroups=r.conflicts;baseline=e.base;pending=e.pending;sources=found;return JSON.parse(pending)}
  merged=r.value;
 }
 sources=found;pending=TLSync.equal(merged,initial)?null:JSON.stringify(merged);
 persistOutbox();return merged;
}
function remoteReady(){return !editingNow()&&(!applyRemote?.ready||applyRemote.ready())}
function updateConfirmed(row){lastConfirmed=row?.updated_at||lastConfirmed}
function currentRows(jwt){return request('/rest/v1/tech_lab_state?select=payload,revision,updated_at&user_id=eq.'+encodeURIComponent(session.user.id),{},jwt)}
async function reconcile(jwt){
 const rows=await currentRows(jwt);
 if(!Array.isArray(rows)||rows.length!==1)throw Error('Nie można pobrać wersji chmury.');
 if(loggingOut||pending===null||!remoteReady()){setStatus('Nowsze dane czekają – zakończ edycję lub naukę');return}
 const row=rows[0],local=JSON.parse(pending),base=JSON.parse(baseline||'{}');
 const merged=TLSync.merge(base,local,row.payload);
 if(!merged.ok){blocked=true;conflictGroups=merged.conflicts;persistOutbox();setStatus('Konflikt synchronizacji – pobierz kopię i wybierz wersję chmury lub odtwórz zmiany ręcznie');return}
 revision=row.revision;baseline=JSON.stringify(row.payload);updateConfirmed(row);
 pending=TLSync.equal(merged.value,row.payload)?null:JSON.stringify(merged.value);
 persistOutbox();applyRemote(JSON.parse(JSON.stringify(merged.value)));
 setStatus(pending===null?'Zmiany już zapisane w chmurze':'Połączono niezależne zmiany – oczekują na zapis');
 if(pending!==null)schedule();
}

function readRemember(){try{const x=JSON.parse(localStorage.getItem(authKey)||'null');return x&&x.until>Date.now()&&typeof x.refresh==='string'?x:null}catch{return null}}
function clearRemember(){try{localStorage.removeItem(authKey)}catch{}}
function persist(){if(!rememberUntil)return;try{localStorage.setItem(authKey,JSON.stringify({refresh:session.refresh_token,until:rememberUntil,uid:session.user.id}))}catch{setStatus('Nie można zapamiętać sesji na tym urządzeniu')}}
function installSession(x){session={...x,expiresAt:Date.now()+x.expires_in*1000};if(!x.user?.id||!x.refresh_token)throw Error('Nieprawidłowa sesja');}
async function locked(fn){if(navigator.locks?.request)return navigator.locks.request('techlab-auth-refresh',fn);return fn()}
async function refreshSession(saved){return locked(async()=>{const current=rememberUntil?readRemember():null;if(rememberUntil&&!current)throw Error('Zapamiętana sesja wygasła lub została wylogowana');const refresh=current?.refresh||saved;const x=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:refresh})});if(loggingOut)throw Error('Wylogowano');installSession(x);persist();return x})}
// The Academy report draft follows the actual form, not a stale global flag.
function reportDraft(){const root=document.getElementById('labOther');return !!root&&!root.hidden&&app.dataset.page==='academy'&&TLStability.reportDirty(root.querySelector('[data-progress]'))}
function editingNow(){return draft||reportDraft()||!!document.querySelector('dialog[open]:not(#accountMenu)')||!!document.activeElement?.matches('input:not([type=checkbox]),textarea,select,[contenteditable=true]')}
app.addEventListener('input',e=>{if(!e.target.closest('[data-progress]')&&(e.target.closest('form')||e.target.matches('input[type=file]')))draft=true},true);
app.addEventListener('change',e=>{if(!e.target.closest('[data-progress]')&&(e.target.closest('form')||e.target.matches('input[type=file]')))draft=true},true);
app.addEventListener('click',e=>{if(e.target.closest('[data-labnav],[data-clearrecord],#cancelEditor,[data-pz-close],[data-bomback],[data-netcancel],[data-nextlesson],[data-jumpbom],[data-netcalc],[data-printcalc],[data-lessonback],[data-lessonnext],[data-openlesson],[data-startacademy],[data-planlesson],[data-academyproject],[data-tklesson]'))draft=false},true);
window.addEventListener('popstate',e=>{if(e.state?.navSession)draft=false});
app.addEventListener('close',e=>{if(e.target?.matches('.pz-dialog'))draft=false},true);

async function request(path,opts={},token=null){const res=await fetch(URL_BASE+path,{...opts,cache:'no-store',headers:{apikey:KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(opts.headers||{})}});let body;try{body=await res.json()}catch{body=null}if(!res.ok){const error=Error(body?.msg||body?.message||body?.error_description||('HTTP '+res.status));error.status=res.status;error.code=body?.error_code;throw error;}return body}
async function token(){if(!session)throw Error('Brak sesji');if(rememberUntil&&Date.now()>=rememberUntil){clearRemember();rememberUntil=0}if(Date.now()<session.expiresAt-60000)return session.access_token;if(!refreshing)refreshing=refreshSession(session.refresh_token).then(x=>x.access_token).finally(()=>refreshing=null);return refreshing}
function setStatus(t){const warning=storageOK?'':pending!==null?' · Zmiany tylko w pamięci! Pobierz kopię, nie zamykaj aplikacji.':' · Nie udało się uporządkować lokalnej kolejki.';status.textContent=t+warning;const panel=document.getElementById('syncDetail'),last=document.getElementById('syncLast'),resolve=document.getElementById('syncUseCloud');if(panel){panel.textContent=t+warning;panel.dataset.state=blocked?'conflict':pending!==null?(!navigator.onLine?'offline':'pending'):/Brak połączenia|Brak zapisu/.test(t)?'offline':'ok'}if(last)last.textContent=lastConfirmed?'Ostatni potwierdzony zapis: '+new Date(lastConfirmed).toLocaleString('pl-PL'):'Brak potwierdzonego zapisu';if(resolve)resolve.hidden=!blocked;document.dispatchEvent(new Event('techlab-sync-status'))}
function schedule(){clearTimeout(timer);timer=setTimeout(flush,450)}
function onSave(serialized,timerOnly=false){
 if(!timerOnly)draft=false;
 if(pending===null&&baseline&&TLSync.equal(JSON.parse(serialized),JSON.parse(baseline)))return {durable:true,confirmed:true};
 pending=serialized;const durable=persistOutbox();
 setStatus(blocked?'Konflikt – pobierz kopię':navigator.onLine?'Zmiany oczekują na zapis':'Offline – zmiany oczekują na wysłanie');
 if(!blocked)schedule();
 // Accepted in RAM even when localStorage is full. Never report a durable
 // write or roll back the UI while the same snapshot remains queued to cloud.
 return {durable,confirmed:false};
}
async function flush(){
 if(!session||busy||blocked||pending===null||loggingOut)return;
 if(!navigator.onLine){if(!storageOK)persistOutbox();setStatus('Offline – zmiany oczekują na wysłanie');return}
 busy=true;const snapshot=pending;
 try{
  setStatus('Trwa synchronizacja…');
  const jwt=await token(),uid=session.user.id,body={payload:JSON.parse(snapshot),revision:revision+1,updated_at:new Date().toISOString()};
  let rows;
  try{
   if(revision===0)rows=await request('/rest/v1/tech_lab_state',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({...body,user_id:uid})},jwt);
   else rows=await request('/rest/v1/tech_lab_state?user_id=eq.'+encodeURIComponent(uid)+'&revision=eq.'+revision,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(body)},jwt);
  }catch(e){if(e.status===409||/duplicate|conflict|konflikt/i.test(e.message)){await reconcile(jwt);return}throw e}
  if(!Array.isArray(rows)||rows.length!==1){await reconcile(jwt);return}
  revision=rows[0].revision;baseline=snapshot;updateConfirmed(rows[0]);
  if(pending===snapshot)pending=null;
  persistOutbox();
  if(legacyMigrated){localStorage.removeItem(legacyKey);legacyMigrated=false}
  setStatus(pending===null?'Wszystkie dane zsynchronizowane':'Kolejne zmiany oczekują na zapis');
 }catch(e){setStatus((blocked?'Konflikt: ':'Brak zapisu: ')+e.message)}
 finally{busy=false;if(pending!==null&&!blocked&&pending!==snapshot)schedule()}
}
async function pull(){
 if(!session||busy||pending!==null||blocked||document.hidden||loggingOut||!remoteReady())return;
 busy=true;
 try{
  const jwt=await token(),path='/rest/v1/tech_lab_state?user_id=eq.'+encodeURIComponent(session.user.id),rows=await request(path+'&select=revision,updated_at',{},jwt);
  if(Array.isArray(rows)&&rows[0]&&rows[0].revision!==revision){
   if(!remoteReady()||pending!==null){setStatus('Nowsze dane czekają – zakończ edycję lub naukę');return}
   const full=await currentRows(jwt);
   if(!Array.isArray(full)||!full[0]||pending!==null||!remoteReady()||loggingOut)return;
   const next=full[0];applyRemote(JSON.parse(JSON.stringify(next.payload)));revision=next.revision;baseline=JSON.stringify(next.payload);updateConfirmed(next);setStatus('Pobrano zmiany z chmury');
  }else if(rows?.[0]){updateConfirmed(rows[0]);setStatus('Wszystkie dane zsynchronizowane')}
 }catch(e){setStatus('Brak połączenia: '+e.message)}
 finally{busy=false;if(pending!==null&&!blocked)schedule()}
}
function aal(jwt){try{let p=jwt.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(p.padEnd(Math.ceil(p.length/4)*4,'='))).aal}catch{return null}}
const mfaGate=document.getElementById('mfaGate'),mfaFactor=document.getElementById('mfaFactor'),mfaCode=document.getElementById('mfaCode');
let mfaPending=null,mfaEnrollment=null;
async function getFactors(jwt){const u=await request('/auth/v1/user',{},jwt);return (u.factors||[]).filter(f=>f.factor_type==='totp'&&f.status==='verified')}
async function verifyFactor(id,code,jwt){if(!/^\d{6}$/.test(code))throw Error('Wpisz sześć cyfr');const path='/auth/v1/factors/'+encodeURIComponent(id),challenge=await request(path+'/challenge',{method:'POST',body:'{}'},jwt);const x=await request(path+'/verify',{method:'POST',body:JSON.stringify({challenge_id:challenge.id,code})},jwt);if(!x.user)x.user=await request('/auth/v1/user',{},x.access_token);if(aal(x.access_token)!=='aal2')throw Error('Nie potwierdzono poziomu MFA');return x}
async function openSession(x){if(x.user?.app_metadata?.tech_lab_access!==true&&x.user?.app_metadata?.tech_lab_access!=='true')throw Error('Konto nie ma uprawnień do TECH LAB.');const factors=await getFactors(x.access_token);if(factors.length&&aal(x.access_token)!=='aal2'){mfaPending=x;mfaFactor.replaceChildren(...factors.map((f,i)=>new Option(f.friendly_name||('Metoda '+(i+1)),f.id)));form.hidden=true;mfaGate.hidden=false;msg.textContent='Wymagana weryfikacja dwuskładnikowa';return}mfaPending=null;mfaGate.hidden=true;const rows=await request('/rest/v1/tech_lab_state?select=payload,revision,updated_at&user_id=eq.'+encodeURIComponent(x.user.id),{},x.access_token);if(!Array.isArray(rows))throw Error('Nieprawidłowa odpowiedź bazy');let initial={};if(rows.length){initial=rows[0].payload;revision=rows[0].revision;baseline=JSON.stringify(initial);updateConfirmed(rows[0])}else{const old=localStorage.getItem(legacyKey);if(old&&confirm('Zaimportować dotychczasowe lokalne dane do prywatnej bazy?')){initial=JSON.parse(old);legacyMigrated=true}}const catalogs=await request('/rest/v1/tech_lab_catalog?select=items,projects&id=eq.1',{},x.access_token);if(catalogs?.length!==1||!Array.isArray(catalogs[0].items)||!Array.isArray(catalogs[0].projects)||!catalogs[0].items.length)throw Error('Katalog jest niedostępny. Spróbuj ponownie.');if(!(await sessionAction('register')).active)throw Error('Sesja zakończona');initial=recoverOutbox(initial);applyRemote=startTechLab(initial,onSave,catalogs[0].items,catalogs[0].projects,{async shopping(action,id){
 const jwt=await token()
 if(action==='check'){
  ownerCheck()
  if(!navigator.onLine)throw Error('Brak połączenia z internetem')
  if(draft)throw Error('Zapisz lub anuluj otwartą edycję')
  if(blocked)throw Error('Rozwiąż konflikt synchronizacji w ustawieniach')
  for(let i=0;i<30&&(busy||pending!==null);i++){
   if(!busy&&pending!==null){await flush();if(!busy&&pending!==null)throw Error('Nie udało się zapisać zmian. Sprawdź status synchronizacji')}
   if(blocked)throw Error('Konflikt synchronizacji')
   if(busy||pending!==null)await new Promise(r=>setTimeout(r,200))
  }
  if(blocked||busy||pending!==null||draft)throw Error('Synchronizacja nadal trwa. Spróbuj ponownie')
  return request('/rest/v1/rpc/tl_check',{method:'POST',body:JSON.stringify({product_id:id}),signal:AbortSignal.timeout(20000)},await token())
 }
 const path=action==='prices'?'tl_prices?order=product':'tl_changes?product=eq.'+encodeURIComponent(id)+'&order=attempted.desc'
 return request('/rest/v1/'+path+'&select=product,shop,url,attempted,success,status,confirmed,reason,gross,net,eta',{},jwt)
},canMentor:()=>session?.user?.app_metadata?.tech_lab_role==="owner"&&aal(session.access_token)==="aal2"&&!loggingOut,confirmed(id,q){try{const saved=JSON.parse(baseline||'null')?.lab?.quizzes?.[id];return !!saved&&saved.date===q.date&&saved.score===q.score&&saved.total===q.total&&JSON.stringify(saved.answers)===JSON.stringify(q.answers)}catch{return false}},status(){return blocked?'Konflikt synchronizacji – pobierz kopię; nie zamykaj aplikacji.':pending!==null?status.textContent:'Brak potwierdzenia zapisu – spróbuj ponownie.'},retry(){if(pending!==null&&!blocked)flush()}});const owner=x.user.app_metadata.tech_lab_role==='owner';document.getElementById('accountName').textContent=owner?'Kajetan Choptiany':(typeof x.user.user_metadata?.full_name==='string'?x.user.user_metadata.full_name.slice(0,100):'Użytkownik');document.getElementById('accountRole').textContent=owner?'OWNER':'Użytkownik';document.getElementById('accountEmail').textContent=x.user.email||'';document.querySelector('#accountAvatar span').textContent=owner?'KC':'U';gate.hidden=true;app.hidden=false;document.getElementById('ownerCenter').hidden=x.user.app_metadata.tech_lab_role!=='owner';setStatus(blocked?'Konflikt odzyskanych zmian – pobierz kopię':pending!==null?'Odzyskano lokalne zmiany – oczekują na zapis':'Połączono · rewizja '+revision);persist();if(pending!==null)schedule();setInterval(checkDevice,12000);document.addEventListener('visibilitychange',checkDevice);setInterval(()=>{if(pending!==null&&!blocked)flush();else pull()},12000)}
const loginButton=form.querySelector('button');
document.getElementById('mfaVerify').onclick=async()=>{if(!mfaPending)return;const b=document.getElementById('mfaVerify');b.disabled=true;try{const x=await verifyFactor(mfaFactor.value,mfaCode.value.trim(),mfaPending.access_token);mfaCode.value='';installSession(x);await openSession(x)}catch(e){msg.textContent=e.message}finally{b.disabled=false}};
document.getElementById('mfaCancel').onclick=()=>{clearRemember();location.reload()};

form.addEventListener('submit',async e=>{e.preventDefault();loginButton.disabled=true;msg.textContent='Logowanie…';try{const x=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:form.elements.email.value.trim(),password:form.elements.password.value})});form.elements.password.value='';installSession(x);clearRemember();rememberUntil=form.elements.remember.checked?Date.now()+ttl:0;await openSession(x)}catch(e){session=null;rememberUntil=0;clearRemember();msg.textContent=e.message;loginButton.disabled=false}});
(async()=>{const saved=readRemember();if(!saved){clearRemember();return}loginButton.disabled=true;msg.textContent='Przywracanie sesji…';rememberUntil=saved.until;try{const x=await refreshSession(saved.refresh);await openSession(x)}catch(e){session=null;rememberUntil=0;clearRemember();msg.textContent='Zaloguj się ponownie: '+e.message;loginButton.disabled=false}})();
const ownerDialog=document.getElementById('ownerDialog'), ownerStatus=document.getElementById('ownerStatus'), ownerHistory=document.getElementById('ownerHistory');
let ownerBusy=false;
async function sessionAction(operation, target = null) {
  return request('/rest/v1/rpc/tech_lab_session', {
    method: 'POST', body: JSON.stringify({operation, target})
  }, await token());
}

async function checkDevice() {
  if (!session || loggingOut || document.hidden) return;
  try {
    const result = await sessionAction('check');
    if (result.active) return;
  } catch (error) {
    if (error.status !== 401 && !['refresh_token_not_found','session_not_found','refresh_token_already_used'].includes(error.code)) return;
  }
  clearRemember();
  session = null;
  loggingOut = true;
  if (pending !== null && confirm('Ta sesja została zakończona. Pobrać kopię niezapisanych zmian?')) {
    document.getElementById('syncBackup').click();
  }
  pending = null;
  location.reload();
}

async function renderDevices() {
  const panel = document.getElementById('ownerDevices');
  const log = document.getElementById('ownerLogins');
  const result = await sessionAction('list');
  if (!Array.isArray(result.sessions)) throw Error('Sesja zakończona');
  const label = row => row.device + ' · ' + new Date(row.time).toLocaleString('pl-PL');
  panel.replaceChildren();
  for (const row of result.sessions) {
    const item = document.createElement('p');
    item.textContent = label(row) + (row.current ? ' · ta sesja' : ' ');
    if (!row.current) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Wyloguj tę sesję';
      button.onclick = () => ownerAction(async () => {
        if (!confirm('Wylogować ' + label(row) + '?')) return;
        const result = await sessionAction('revoke', row.id);
        await renderDevices();
        ownerStatus.textContent = result.revoked ? 'Wylogowano wybraną sesję.' : 'Ta sesja już się zakończyła.';
      });
      item.append(button);
    }
    panel.append(item);
  }
  log.replaceChildren(...result.history.map(row => {
    const item = document.createElement('li');
    item.textContent = label(row);
    return item;
  }));
}

function ownerCheck(){if(!session||session.user?.app_metadata?.tech_lab_role!=='owner'||loggingOut)throw Error('Wymagane uprawnienia OWNER')}
function ownerInfo(){ownerCheck();document.getElementById('ownerAccount').textContent='Konto: '+session.user.email+' · OWNER';document.getElementById('ownerSession').textContent=rememberUntil?'Sesja zapamiętana do: '+new Date(rememberUntil).toLocaleString('pl-PL'):'Sesja nie jest zapamiętana na tym urządzeniu'}
function ownerDownload(payload,rev){const a=document.createElement('a');const url=URL.createObjectURL(new Blob([JSON.stringify({format:'tech-lab-v2',state:payload},null,2)],{type:'application/json'}));a.href=url;a.download='TECH_LAB_v'+rev+'_'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
async function ownerRows(fields,rev){ownerCheck();const jwt=await token();const rows=await request('/rest/v1/tech_lab_backups?select='+fields+'&user_id=eq.'+encodeURIComponent(session.user.id)+(rev===undefined?'&order=revision.desc&limit=30':'&revision=eq.'+encodeURIComponent(rev)),{},jwt);if(!Array.isArray(rows))throw Error('Nieprawidłowa odpowiedź bazy');return rows}
async function ownerList(){ownerInfo();await renderDevices();await ownerMfaInfo();ownerHistory.replaceChildren();ownerStatus.textContent='Pobieranie historii…';const rows=await ownerRows('revision,saved_at');ownerStatus.textContent='Kopie: '+rows.length+'/30 · aktualna lokalna wersja: '+revision;for(const row of rows){const card=document.createElement('div');card.className='labcard';const h=document.createElement('h3');h.textContent='Wersja '+row.revision+(String(row.revision)===String(revision)?' · bieżąca':'');const date=document.createElement('p');date.textContent=new Date(row.saved_at).toLocaleString('pl-PL');const dl=document.createElement('button');dl.type='button';dl.textContent='Pobierz JSON';dl.onclick=()=>ownerAction(async()=>{const [b]=await ownerRows('revision,payload',row.revision);if(!b)throw Error('Kopia już niedostępna');ownerDownload(b.payload,b.revision);ownerStatus.textContent='Przygotowano kopię wersji '+b.revision});const restore=document.createElement('button');restore.type='button';restore.textContent='Przywróć';restore.disabled=String(row.revision)===String(revision);restore.onclick=()=>ownerAction(()=>restoreVersion(row.revision));const buttons=document.createElement('div');buttons.className='editor-actions';buttons.append(dl,restore);card.append(h,date,buttons);ownerHistory.append(card)}}
async function ownerAction(fn){if(ownerBusy)return;ownerBusy=true;try{ownerCheck();await fn()}catch(e){ownerStatus.textContent='Błąd: '+e.message}finally{ownerBusy=false}}
async function restoreVersion(target){if(busy||pending!==null||blocked||draft)throw Error('Najpierw zakończ edycję i zsynchronizuj wszystkie zmiany.');if(!revision)throw Error('Brak bieżącej wersji');if(!confirm('Przywrócić CAŁE dane z wersji '+target+'? Zastąpi to aktualne dane we wszystkich urządzeniach. Obecna wersja pozostanie w historii.'))return;busy=true;try{const expected=revision;const [b]=await ownerRows('revision,payload',target);if(!b||!b.payload||typeof b.payload!=='object'||Array.isArray(b.payload))throw Error('Nieprawidłowa lub niedostępna kopia');ownerCheck();if(pending!==null||blocked||draft)throw Error('Wykryto niezapisane zmiany. Przerwano przywracanie.');const jwt=await token(),uid=session.user.id;const next=Number(expected)+1;if(!Number.isSafeInteger(next))throw Error('Nieprawidłowa wersja');const rows=await request('/rest/v1/tech_lab_state?user_id=eq.'+encodeURIComponent(uid)+'&revision=eq.'+encodeURIComponent(expected),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({payload:b.payload,revision:next,updated_at:new Date().toISOString()})},jwt);if(!Array.isArray(rows)||rows.length!==1)throw Error('Inne urządzenie zmieniło dane. Zamknij panel, zsynchronizuj i spróbuj ponownie.');revision=rows[0].revision;baseline=JSON.stringify(rows[0].payload);updateConfirmed(rows[0]);try{applyRemote(rows[0].payload)}catch(e){setStatus('Przywrócono w bazie. Uruchom aplikację ponownie.');throw Error('Przywrócono w bazie, ale widok wymaga ponownego uruchomienia.')}setStatus('Przywrócono wersję '+target+' jako '+revision);await ownerList();ownerStatus.textContent='Przywrócono wersję '+target+' jako nową wersję '+revision;}finally{busy=false;if(pending!==null&&!blocked)schedule()}}
const mfaSetup=document.getElementById('ownerMfaSetup'),mfaSecret=document.getElementById('ownerMfaSecret'),ownerMfaCode=document.getElementById('ownerMfaCode');
async function ownerMfaInfo(){const jwt=await token(),f=await getFactors(jwt);document.getElementById('ownerMfaState').textContent='2FA TECH LAB: '+(f.length?'skonfigurowane ('+f.length+' metod), sesja '+(aal(jwt)==='aal2'?'zweryfikowana':'bez drugiego składnika'):'nieaktywne');}
function clearMfaSetup(){mfaSecret.value='';ownerMfaCode.value='';mfaSetup.hidden=true;mfaEnrollment=null}
document.getElementById('ownerMfaEnroll').onclick=()=>ownerAction(async()=>{if(mfaEnrollment)throw Error('Dokończ lub anuluj bieżącą konfigurację');if(busy||pending!==null||draft||blocked)throw Error('Najpierw zakończ edycję i zsynchronizuj dane');const jwt=await token();const f=await request('/auth/v1/factors',{method:'POST',body:JSON.stringify({factor_type:'totp',friendly_name:'TECH LAB '+new Date().toISOString().slice(0,19),issuer:'TECH LAB'})},jwt);if(!f.id||!f.totp?.secret)throw Error('Brak klucza konfiguracji');mfaEnrollment=f.id;mfaSecret.value=f.totp.secret;mfaSetup.hidden=false;ownerStatus.textContent='Dodaj klucz w aplikacji Hasła i potwierdź kod.'});
document.getElementById('ownerMfaCopy').onclick=()=>ownerAction(async()=>{if(mfaEnrollment)await navigator.clipboard.writeText(mfaSecret.value)});
document.getElementById('ownerMfaConfirm').onclick=()=>ownerAction(async()=>{if(!mfaEnrollment)return;if(busy||pending!==null||blocked)throw Error('Najpierw zsynchronizuj dane');busy=true;try{const x=await verifyFactor(mfaEnrollment,ownerMfaCode.value.trim(),await token());installSession(x);persist();clearMfaSetup();await ownerMfaInfo();ownerStatus.textContent='2FA skonfigurowane. Kolejne logowanie będzie wymagało kodu.'}finally{busy=false}});
document.getElementById('ownerMfaCancel').onclick=()=>ownerAction(async()=>{if(mfaEnrollment)await request('/auth/v1/factors/'+encodeURIComponent(mfaEnrollment),{method:'DELETE'},await token());clearMfaSetup();ownerStatus.textContent='Anulowano konfigurację'});
document.getElementById('ownerCenter').onclick=()=>ownerAction(async()=>{if(!ownerDialog.open)ownerDialog.showModal();await ownerList()});
document.getElementById('ownerClose').onclick=()=>{if(!ownerBusy&&!mfaEnrollment){ownerDialog.close();pull()}};
ownerDialog.addEventListener('cancel',e=>{if(ownerBusy||mfaEnrollment)e.preventDefault()});
document.getElementById('ownerRefresh').onclick=()=>ownerAction(ownerList);
document.getElementById('ownerForget').onclick=()=>ownerAction(async()=>{rememberUntil=0;clearRemember();ownerInfo();ownerStatus.textContent='Usunięto zapamiętaną sesję. Po ponownym uruchomieniu wymagane będzie logowanie.'});
document.getElementById('syncNow').onclick=()=>{if(pending!==null&&!storageOK)persistOutbox();if(blocked){setStatus('Konflikt – pobierz kopie i wybierz sposób odzyskania');return}if(pending!==null)flush();else pull()};
document.getElementById('syncQueueBackup').onclick=()=>{
 if(!session)return;let all=[];try{all=TLSync.entries(localStorage,prefix()).map(x=>({format:'tech-lab-v2',state:JSON.parse(x.entry.pending),base:JSON.parse(x.entry.base),savedAt:x.entry.at}))}catch{}
 if(pending!==null&&!all.some(x=>TLSync.equal(x.state,JSON.parse(pending))))all.push({format:'tech-lab-v2',state:JSON.parse(pending),base:JSON.parse(baseline||'{}')});
 if(!all.length){setStatus('Brak lokalnej kolejki do pobrania');return}
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify({format:'tech-lab-outbox-v1',copies:all},null,2)],{type:'application/json'}));a.href=url;a.download='TECH_LAB_niezapisane_kopie.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
};
document.getElementById('syncUseCloud').onclick=async()=>{
 if(!session||busy||!blocked)return;
 if(!confirm('Czy pobrano kopie niezapisanych zmian? Wybranie wersji chmury odrzuci lokalną kolejkę tego konta na tym urządzeniu, także kolejki innych otwartych kart.'))return;
 busy=true;
 try{
  const localBefore=pending,observed=TLSync.entries(localStorage,prefix()),rows=await currentRows(await token());
  if(!rows?.[0])throw Error('Brak wersji chmury.');
  if(pending!==localBefore||!remoteReady())throw Error('Wykryto nową zmianę. Zakończ edycję lub naukę przed przywróceniem.');
  TLSync.removeUnchanged(localStorage,observed);sources=[];pending=null;blocked=false;conflictGroups=[];revision=rows[0].revision;baseline=JSON.stringify(rows[0].payload);updateConfirmed(rows[0]);persistOutbox();applyRemote(JSON.parse(baseline));setStatus('Przywrócono wersję chmury');
 }catch(e){setStatus('Nie udało się rozwiązać konfliktu: '+e.message)}finally{busy=false}
};
document.getElementById('syncBackup').onclick=()=>{const value=pending||baseline;if(!value)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'tech-lab-v2',state:JSON.parse(value)},null,2)],{type:'application/json'}));a.download='TECH_LAB_kopia.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
document.getElementById('syncLogout').onclick=async()=>{if(busy){setStatus('Trwa zapis – spróbuj ponownie.');return}if(pending!==null&&!blocked)await flush();if(pending!==null&&!confirm(storageOK?'Są niezapisane zmiany. Wylogować? Kolejka pozostanie na tym urządzeniu i zostanie odzyskana po ponownym logowaniu.':'Są niezapisane zmiany, których nie udało się trwale zapisać lokalnie. Pobierz kopię przed wylogowaniem. Wylogować mimo to?'))return;let jwt;try{jwt=await token()}catch{}loggingOut=true;clearRemember();rememberUntil=0;try{if(jwt)await request('/auth/v1/logout?scope=local',{method:'POST'},jwt)}catch{}session=null;location.reload()};
window.addEventListener('online',()=>{if(pending!==null)flush();else pull()});document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(pending!==null)flush();else pull()}});window.addEventListener('pageshow',()=>{if(pending!==null)flush();else pull()});window.addEventListener('offline',()=>setStatus('Offline – zmiany będą oczekiwać na wysłanie'));window.addEventListener('pagehide',()=>{if(pending!==null)persistOutbox()});window.addEventListener('storage',e=>{if(e.key===authKey&&!e.newValue&&rememberUntil){rememberUntil=0;session=null;loggingOut=true;if(pending!==null){setStatus('Sesja wylogowana w innej karcie – pobierz kopię');return}location.reload()}});window.addEventListener('beforeunload',e=>{if(pending!==null||draft||reportDraft()){e.preventDefault();e.returnValue=''}});
})();

