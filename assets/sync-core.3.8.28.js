/* TECHLAB: deterministic, conservative three-way merge and account-scoped durable outbox. */
const TLSync=(function syncCore(){
 const copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
 const canonical=x=>x===undefined?'undefined':x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
 const equal=(a,b)=>canonical(a)===canonical(b);
 const paths={academy:[['lab','progress'],['lab','sessions'],['lab','quizzes'],['lab','quizDrafts'],['lab','mentor']],profile:[['lab','profileAvatar']],toolkit:[['lab','toolkitNotes']],knowledge:[['lab','records','knowledge']],printing:[['lab','records','printing']],network:[['lab','records','network'],['lab','networkLab']],ideas:[['lab','records','ideas']]};
 function take(obj,path){let n=obj;for(const k of path.slice(0,-1)){if(!n||typeof n!=='object'||!Object.hasOwn(n,k))return undefined;n=n[k]}const k=path.at(-1);if(!n||typeof n!=='object'||!Object.hasOwn(n,k))return undefined;const v=n[k];delete n[k];return v}
 function put(obj,path,v){if(v===undefined)return;let n=obj;for(const k of path.slice(0,-1)){if(!n[k]||typeof n[k]!=='object'||Array.isArray(n[k]))n[k]={};n=n[k]}n[path.at(-1)]=copy(v)}
 function split(s){const rest=copy(s),groups={};for(const [name,ps] of Object.entries(paths))groups[name]=ps.map(p=>take(rest,p));if(rest.lab?.records&&Object.keys(rest.lab.records).length===0)delete rest.lab.records;if(rest.lab&&Object.keys(rest.lab).length===0)delete rest.lab;return {...groups,workshop:rest}}
 function merge(base,local,remote){const a=split(base),b=split(local),c=split(remote),result={},conflicts=[];for(const k of Object.keys(a)){if(equal(b[k],c[k])||equal(a[k],c[k]))result[k]=b[k];else if(equal(a[k],b[k]))result[k]=c[k];else conflicts.push(k)}if(conflicts.length)return {ok:false,conflicts};const value=copy(result.workshop);for(const [k,ps] of Object.entries(paths))ps.forEach((p,i)=>put(value,p,result[k][i]));return {ok:true,value}}
 const valid=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 function decode(raw){try{const e=JSON.parse(raw);if(e.version!==1||typeof e.pending!=='string'||typeof e.base!=='string'||!valid(JSON.parse(e.base))||!valid(JSON.parse(e.pending)))return null;return e}catch{return null}}
 function entries(storage,prefix){const result=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(prefix))continue;const raw=storage.getItem(key),entry=decode(raw);if(entry)result.push({key,raw,entry})}return result.sort((a,b)=>(a.entry.at||0)-(b.entry.at||0))}
 function removeUnchanged(storage,items){for(const x of items)if(storage.getItem(x.key)===x.raw)storage.removeItem(x.key)}
 return {equal,merge,decode,entries,removeUnchanged};
})();
