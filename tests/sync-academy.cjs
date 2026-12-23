/* node --test tests/sync-academy.cjs — offline, synthetic fixtures only. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const core=vm.runInNewContext(fs.readFileSync('assets/sync-core.3.11.5.js','utf8')+'\nTLSync');
const row=(topic,ms,date='2026-01-01')=>({source:'timer',topic,date,ms,minutes:Number((ms/60000).toFixed(5))});
const manual=(topic,minutes)=>({topic,date:'2026-01-01',minutes});
const state=(sessions=[],extra={})=>({lab:{sessions,...extra},done:{item:true}});
const result=(b,l,r)=>{const m=core.merge(b,l,r);assert.equal(m.ok,true,JSON.stringify(m));return JSON.parse(JSON.stringify(m.value));};
const sessions=(b,l,r)=>result(state(b),state(l),state(r)).lab.sessions;
const conflict=(b,l,r,group)=>{const m=core.merge(b,l,r);assert.equal(m.ok,false);assert.ok(m.conflicts.includes(group));};

test('concurrent timer increases use max, repeat recovery never inflates',()=>{
 const b=[row('1.0',18000),row('1.1',27000)];
 const l=[row('1.0',40000),row('1.1',40000)];
 const r=[row('1.0',27000),row('1.1',27000)];
 const merged=sessions(b,l,r);assert.deepEqual(merged,l);
 assert.deepEqual(sessions(b,l,merged),merged);
 assert.deepEqual(sessions(b,r,merged),merged);
});
test('independent lessons and dates merge, including newly created timer buckets',()=>{
 const b=[row('1.0',10)];
 const l=[row('1.0',40),row('2.1',50)];
 const r=[row('1.0',10),row('2.2',80),row('2.1',70,'2026-01-02')];
 const m=sessions(b,l,r);
 assert.equal(m.length,4);assert.equal(m.reduce((n,x)=>n+x.ms,0),240);
 assert.equal(m.find(x=>x.topic==='1.0').ms,40);
});
test('concurrent first write to the same bucket does not duplicate it',()=>{
 assert.deepEqual(sessions([], [row('1.0',20)], [row('1.0',30)]),[row('1.0',30)]);
});
test('manual journal changes merge with timer increments; duplicate manual entries retained',()=>{
 const entry=manual('ćwiczenie',5),b=[row('1.0',10),entry],l=[row('1.0',10),entry,entry],r=[row('1.0',50),entry];
 assert.deepEqual(sessions(b,l,r),[row('1.0',50),entry,entry]);
});
test('conflicting manual edits, reset vs increment and malformed timer stay blocked',()=>{
 const b=state([row('1.0',20),manual('A',1)]);
 conflict(b,state([row('1.0',20),manual('A',2)]),state([row('1.0',20),manual('A',3)]),'studyTime');
 conflict(b,state([manual('A',1)]),state([row('1.0',30),manual('A',1)]),'studyTime');
 conflict(b,state([row('1.0',10),manual('A',1)]),state([row('1.0',30),manual('A',1)]),'studyTime');
 conflict(b,state([row('1.0',30),row('1.0',40),manual('A',1)]),state([row('1.0',50),manual('A',1)]),'studyTime');
});
test('timer and quiz updates in the same lesson do not block and evidence is preserved',()=>{
 const b=state([row('1.1',20)],{progress:{'1.1':{status:'started'}},quizzes:{}});
 const l=structuredClone(b),r=structuredClone(b);
 l.lab.sessions[0]=row('1.1',80);r.lab.quizzes['1.1']={score:6,total:6};r.lab.progress['1.1']={status:'learned',evidence:'retained'};
 const m=result(b,l,r);assert.deepEqual(m.lab.sessions,l.lab.sessions);assert.deepEqual(m.lab.quizzes,r.lab.quizzes);assert.deepEqual(m.lab.progress,r.lab.progress);
});
test('independent lessons merge atomically, same-lesson quiz/draft conflict blocks',()=>{
 const b=state([],{progress:{},quizzes:{},quizDrafts:{},mentor:{}});
 const l=structuredClone(b),r=structuredClone(b);
 l.lab.progress['1.1']={status:'started'};l.lab.quizDrafts['1.1']={i:1};
 r.lab.progress['1.2']={status:'learned'};r.lab.quizzes['1.2']={score:5};
 const m=result(b,l,r);assert.deepEqual(m.lab.progress,{'1.1':{status:'started'},'1.2':{status:'learned'}});assert.deepEqual(m.lab.quizDrafts,l.lab.quizDrafts);assert.deepEqual(m.lab.quizzes,r.lab.quizzes);
 r.lab.quizzes['1.1']={score:4};conflict(b,l,r,'academy');
});
test('warehouse and projects remain one conservative atomic group',()=>{
 const b=state();b.lab.records={projects:[]};b.lab.stock={count:2};
 const l=structuredClone(b),r=structuredClone(b);
 l.lab.stock.count=1;r.lab.records.projects.push({id:'p'});
 conflict(b,l,r,'workshop');
});
test('outbox replay preserves cloud-only changes and accounts remain isolated',()=>{
 const b=state([row('1.0',10)]),left=state([row('1.0',20)]),right=state([row('1.0',30)],{quizzes:{'1.2':{score:5}}});
 const copies=[{base:b,state:left},{base:b,state:left},{base:b,state:state([row('1.0',40)])}];
 let cloud=right;for(const x of copies)cloud=result(x.base,x.state,cloud);
 assert.equal(cloud.lab.sessions[0].ms,40);assert.deepEqual(cloud.lab.quizzes,right.lab.quizzes);
 const raw=JSON.stringify({version:1,base:'{}',pending:'{"x":1}',at:1}), values=new Map([['u1-a',raw],['u2-a',raw]]);
 const store={get length(){return values.size},key(i){return [...values.keys()][i]},getItem(k){return values.get(k)??null},removeItem(k){values.delete(k)}};
 const found=core.entries(store,'u1-');assert.equal(found.length,1);values.set('u1-a',raw+' ');core.removeUnchanged(store,found);assert.ok(values.has('u1-a'));assert.ok(values.has('u2-a'));
});
