/* TECHLAB: deterministic, conservative three-way merge and account-scoped durable outbox. */
const TLSync=(function syncCore(){
 const copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
 const canonical=x=>x===undefined?'undefined':x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
 const equal=(a,b)=>canonical(a)===canonical(b);
 const paths={academy:[['lab','progress'],['lab','quizzes'],['lab','quizDrafts'],['lab','mentor']],studyTime:[['lab','sessions']],profile:[['lab','profileAvatar']],toolkit:[['lab','toolkitNotes']],knowledge:[['lab','records','knowledge']],printing:[['lab','records','printing']],network:[['lab','records','network'],['lab','networkLab']],ideas:[['lab','records','ideas']]};
 function take(obj,path){let n=obj;for(const k of path.slice(0,-1)){if(!n||typeof n!=='object'||!Object.hasOwn(n,k))return undefined;n=n[k]}const k=path.at(-1);if(!n||typeof n!=='object'||!Object.hasOwn(n,k))return undefined;const v=n[k];delete n[k];return v}
 function put(obj,path,v){if(v===undefined)return;let n=obj;for(const k of path.slice(0,-1)){if(!n[k]||typeof n[k]!=='object'||Array.isArray(n[k]))n[k]={};n=n[k]}n[path.at(-1)]=copy(v)}
 function split(s){const rest=copy(s),groups={};for(const [name,ps] of Object.entries(paths))groups[name]=ps.map(p=>take(rest,p));if(rest.lab?.records&&Object.keys(rest.lab.records).length===0)delete rest.lab.records;if(rest.lab&&Object.keys(rest.lab).length===0)delete rest.lab;return {...groups,workshop:rest}}
 // Three-way selection: same state, or a single changed branch.
 function pick(base,local,remote){
  if(equal(local,remote)||equal(base,remote))return {ok:true,value:local};
  if(equal(base,local))return {ok:true,value:remote};
  return {ok:false};
 }
 // Progress, quiz result, draft and mentor belong to one lesson; never split
 // conflicting edits to the same lesson into an inconsistent result.
 function mergeAcademy(base,local,remote){
  const groups=[base,local,remote];
  if(groups.some(g=>g.some(v=>v!==undefined&&(!v||typeof v!=='object'||Array.isArray(v)))))return {ok:false};
  const ids=new Set(groups.flatMap(g=>g.flatMap(v=>Object.keys(v||{}))));
  if([...ids].some(id=>!/^\d+\.\d+$/.test(id)))return {ok:false};
  const result=local.map((v,i)=>groups.some(g=>g[i]!==undefined)?Object.create(null):undefined);
  for(const id of ids){
   const rows=groups.map(g=>g.map(v=>v&&Object.hasOwn(v,id)?v[id]:undefined));
   const merged=pick(...rows);
   if(!merged.ok)return {ok:false};
   merged.value.forEach((v,i)=>{if(v!==undefined)result[i][id]=v});
  }
  return {ok:true,value:result};
 }
 // Legacy automatic timers are cumulative (one row per day and lesson).
 // Concurrent increments may cover the same interval; choose the larger
 // cumulative value rather than summing overlapping or replayed snapshots.
 function splitSessions(value){
  if(value!==undefined&&!Array.isArray(value))return null;
  const rows=value||[],timers=new Map(),manual=[];
  for(const row of rows){
   if(!row||typeof row!=='object'||Array.isArray(row))return null;
   if(row.source!=='timer'){manual.push(row);continue}
   if(typeof row.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row.date)||typeof row.topic!=='string'||!row.topic||
      !Number.isSafeInteger(row.ms)||row.ms<0)return null;
   const key=JSON.stringify([row.date,row.topic]);
   if(timers.has(key))return null;
   timers.set(key,row);
  }
  return {rows,timers,manual};
 }
 function timerMeta(row){if(!row)return undefined;const {ms,minutes,...rest}=row;return rest}
 function mergeSessions(base,local,remote){
  const a=splitSessions(base[0]),b=splitSessions(local[0]),c=splitSessions(remote[0]);
  if(!a||!b||!c)return {ok:false};
  const manuals=pick(a.manual,b.manual,c.manual);
  if(!manuals.ok)return {ok:false};
  const keys=new Set([...a.timers.keys(),...b.timers.keys(),...c.timers.keys()]),merged=new Map();
  for(const key of keys){
   const old=a.timers.get(key),left=b.timers.get(key),right=c.timers.get(key),selected=pick(old,left,right);
   if(selected.ok){if(selected.value!==undefined)merged.set(key,selected.value);continue}
   if(!left||!right||!equal(timerMeta(left),timerMeta(right))||
      (old&&(!equal(timerMeta(old),timerMeta(left))||left.ms<old.ms||right.ms<old.ms)))return {ok:false};
   const row={...left,ms:Math.max(left.ms,right.ms)};
   row.minutes=Number((row.ms/60000).toFixed(5));
   merged.set(key,row);
  }
  // Keep the order of the selected manual journal and existing cloud rows.
  const preferred=equal(manuals.value,c.manual)?c:b,other=preferred===c?b:c;
  const result=[],used=new Set();
  for(const row of preferred.rows){
   if(row.source!=='timer'){result.push(row);continue}
   const key=JSON.stringify([row.date,row.topic]);
   if(merged.has(key)){result.push(merged.get(key));used.add(key)}
  }
  for(const row of [...other.rows,...a.rows]){
   if(row.source!=='timer')continue;
   const key=JSON.stringify([row.date,row.topic]);
   if(merged.has(key)&&!used.has(key)){result.push(merged.get(key));used.add(key)}
  }
  return {ok:true,value:[result]};
 }
 function merge(base,local,remote){
  const a=split(base),b=split(local),c=split(remote),result={},conflicts=[];
  for(const k of Object.keys(a)){
   let m=pick(a[k],b[k],c[k]);
   if(!m.ok&&k==='academy')m=mergeAcademy(a[k],b[k],c[k]);
   if(!m.ok&&k==='studyTime')m=mergeSessions(a[k],b[k],c[k]);
   if(m.ok)result[k]=m.value;else conflicts.push(k);
  }
  if(conflicts.length)return {ok:false,conflicts};
  const value=copy(result.workshop);
  for(const [k,ps] of Object.entries(paths))ps.forEach((p,i)=>put(value,p,result[k][i]));
  return {ok:true,value};
 }
 const valid=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 function decode(raw){try{const e=JSON.parse(raw);if(e.version!==1||typeof e.pending!=='string'||typeof e.base!=='string'||!valid(JSON.parse(e.base))||!valid(JSON.parse(e.pending)))return null;return e}catch{return null}}
 function entries(storage,prefix){const result=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(prefix))continue;const raw=storage.getItem(key),entry=decode(raw);if(entry)result.push({key,raw,entry})}return result.sort((a,b)=>(a.entry.at||0)-(b.entry.at||0))}
 function removeUnchanged(storage,items){for(const x of items)if(storage.getItem(x.key)===x.raw)storage.removeItem(x.key)}
 return {equal,merge,decode,entries,removeUnchanged};
})();
