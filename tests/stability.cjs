const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const workshop=fs.readFileSync('assets/workshop.3.11.6.js','utf8'),cloud=fs.readFileSync('assets/cloud.3.11.6.js','utf8');
const ctx=vm.createContext({URL});
vm.runInContext(workshop.slice(0,workshop.indexOf('function studyDuration(')),ctx);
const stable=vm.runInContext('TLStability',ctx);
const backup=()=>({format:'tech-lab-v2',state:{added:[],edits:{},done:{},deleted:{},photos:{}}});
const product=(id='custom-1')=>({id,name:'Rezystor',shop:'AVT',cat:'Elektronika',price:1,total:2,qty:2,list:'3D',url:'https://example.com/product'});
test('backup: valid data preserved, source unmodified, unsafe links removed',()=>{
 const b=backup();b.state.added.push(product());b.state.edits['1']=product('1');b.state.edits['1'].url='javascript:alert(1)';
 const out=stable.validateBackup(b,[{id:1}]);assert.equal(out.added[0].list,'3D');assert.equal(out.added[0].qty,2);assert.equal(out.edits['1'].url,'');assert.equal(out.edits['1'].id,undefined);assert.equal(b.state.edits['1'].id,'1');
});
test('backup: rejects malformed data, injection, duplicates and unsafe keys',()=>{
 for(const mutate of [
  b=>b.state.added.push(product('x\" onclick=\"alert(1)')),
  b=>b.state.added.push(product('1')),
  b=>b.state.added.push(product(),product()),
  b=>b.state.edits['1']=product('2'),
  b=>b.state.lab={progress:[]},
  b=>b.state.lab={stock:{receipts:{a:{qty:-1,key:'a'}},manual:{},bom:{},meta:{},moves:[]}},
  b=>b.state.done=JSON.parse('{"__proto__":true}'),
  b=>b.state.photos['1']='data:image/svg+xml;base64,abc',
  b=>b.state.added.push({...product(),qty:0})
 ]){const b=backup();mutate(b);const snapshot=JSON.stringify(b);assert.throws(()=>stable.validateBackup(b,[{id:1}]),/Nieprawidłowa kopia/);assert.equal(JSON.stringify(b),snapshot)}
});
test('report: draft follows actual fields, navigation clears generic flag, correct defaults after submit',()=>{
 const input={name:'notes',tagName:'TEXTAREA',value:'draft',defaultValue:''},select={name:'status',tagName:'SELECT',value:'done',options:[{value:'todo',defaultSelected:true},{value:'done',defaultSelected:false}]},report={elements:[input,select]};
 const listeners={},root={hidden:false,querySelector:()=>report},app={dataset:{page:'academy'},addEventListener:(k,fn)=>listeners[k]=fn};
 const env=vm.createContext({draft:false,TLStability:stable,app,document:{getElementById:()=>root,querySelector:()=>null,activeElement:null},window:{addEventListener:(k,fn)=>listeners[k]=fn}});
 vm.runInContext(cloud.slice(cloud.indexOf('function reportDraft()'),cloud.indexOf('async function request(')),env);
 const editing=()=>vm.runInContext('editingNow()',env);
 assert.equal(editing(),true);root.hidden=true;assert.equal(editing(),false);root.hidden=false;
 listeners.input({target:{closest:()=>true}});assert.equal(env.draft,false);assert.equal(editing(),true);
 stable.commitReportDefaults(report);assert.equal(editing(),false);assert.equal(select.options[1].defaultSelected,true);
 env.draft=true;listeners.click({target:{closest:()=>true}});assert.equal(editing(),false);
 env.draft=true;listeners.popstate({state:{navSession:'x'}});assert.equal(editing(),false);
 input.value='new draft';assert.equal(editing(),true);app.dataset.page='projects';assert.equal(editing(),false);
});
test('outbox: quota error retains snapshot in RAM and never claims durable save',()=>{
 let quota=true,schedules=0;const messages=[],values=new Map();
 const env=vm.createContext({session:{user:{id:'local'}},queueKey:()=> 'outbox',pending:null,baseline:'{}',draft:true,storageOK:true,blocked:false,sources:[],navigator:{onLine:false},TLSync:{equal:(a,b)=>JSON.stringify(a)===JSON.stringify(b),removeUnchanged(){}},localStorage:{setItem(k,v){if(quota)throw Error('quota');values.set(k,v)},removeItem(k){values.delete(k)}},setStatus:t=>messages.push(t),schedule:()=>schedules++});
 vm.runInContext(cloud.slice(cloud.indexOf('function persistOutbox()'),cloud.indexOf('function recoverOutbox('))+cloud.slice(cloud.indexOf('function onSave('),cloud.indexOf('async function flush()')),env);
 const save=vm.runInContext('onSave',env);
 const payload='{"done":{"1":true}}';const result=save(payload);
 assert.equal(result.durable,false);assert.equal(result.confirmed,false);assert.equal(env.pending,payload);assert.equal(env.storageOK,false);assert.equal(env.draft,false);assert.equal(schedules,1);
 quota=false;assert.equal(vm.runInContext('persistOutbox()',env),true);assert.equal(JSON.parse(values.get('outbox')).pending,payload);assert.equal(env.storageOK,true);
 env.pending=null;env.baseline=payload;assert.equal(save(payload).confirmed,true);
});
