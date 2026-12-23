/* Run with node tests/academy-complete.cjs. No APIs or user data required. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const old=fs.readFileSync('assets/workshop.3.10.0.js','utf8'), app=fs.readFileSync('assets/workshop.3.11.6.js','utf8');
const readConst=(source,key)=>JSON.parse(source.match(new RegExp('^const '+key+'=(.*);$','m'))[1]);
const existing=readConst(old,'academyMaterials'), c=readConst(app,'curriculum'), oldC=readConst(old,'curriculum');
oldC.find(x=>x.id==='08').lessons.find(x=>x.id==='8.1').desc=c.find(x=>x.id==='08').lessons.find(x=>x.id==='8.1').desc;
assert.deepEqual(c,oldC,'Only descriptive printer update allowed');
assert.deepEqual(readConst(app,'academyMaterials'),existing);
const ctx=vm.createContext({console,window:{},document:{addEventListener(){},querySelector(){return null},querySelectorAll(){return []}},Date});
for(const f of fs.readdirSync('assets').filter(x=>/^academy-sector-.*3\.11\.0\.js$/.test(x)).sort())vm.runInContext(fs.readFileSync('assets/'+f,'utf8'),ctx);
const raw=app.slice(app.indexOf('const academyMaterials='),app.indexOf('function autoProjectStart('));
vm.runInContext(`
const labStatuses=['Nierozpoczęte','W trakcie nauki','Zrozumiane teoretycznie','Przećwiczone praktycznie','Opanowane samodzielnie'];
const quizSync={confirmed:()=>true,status:()=>'',retry:()=>{}};
let l={progress:{'1.1':{status:labStatuses[4],evidence:'retained'}},quizzes:{},quizDrafts:{}};
const labState=()=>l,labWrite=fn=>{fn(l);return true},pauseStudy=()=>{},paintClock=()=>{},progressFor=id=>l.progress[id]||{},save=()=>true;
`+raw,ctx);
const bank=vm.runInContext('JSON.stringify(academyMaterials)',ctx), mats=JSON.parse(bank), ids=c.flatMap(s=>s.lessons.map(x=>x.id));
assert.equal(ids.length,141);assert.equal(new Set(ids).size,141);assert.equal(Object.keys(mats).length,141);
assert.deepEqual(Object.keys(mats).sort(),ids.sort());
for(const [id,m] of Object.entries(existing))assert.deepEqual(mats[id],m);
let count=0,questions=0,schematics=0;
for(const [id,m] of Object.entries(mats)){
 if(existing[id])continue;
 count++;questions+=m.quiz.length;if(m.schematic)schematics++;
 assert.ok(m.theory&&m.example&&m.exercise&&m.theoryPoints.length===5,id);
 assert.ok(m.quiz.length>=5&&m.quiz.length<=10,id);
 for(const [q,options,correct,why] of m.quiz){assert.ok(q&&why,id);assert.ok(options.length>=2&&new Set(options).size===options.length,id);assert.ok(Number.isInteger(correct)&&correct>=0&&correct<options.length,id)}
 assert.equal(new Set(m.quiz.map(x=>x[0])).size,m.quiz.length,id);
}
assert.equal(count,129);assert.equal(questions,645);
// Use the actual app quiz click handler with controlled state and DOM stubs.
const segment=app.slice(app.indexOf("document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;\nif(d.quizanswer)"),app.indexOf("if(d.quizreset){const id=d.quizreset;if(storeQuizRun(id,{i:0,answers:[],checked:false}))paintQuiz(id)}")+("if(d.quizreset){const id=d.quizreset;if(storeQuizRun(id,{i:0,answers:[],checked:false}))paintQuiz(id)}").length+4);
vm.runInContext(`let handler;document.addEventListener=(name,fn)=>{handler=fn};const paintQuiz=()=>{};function click(dataset){handler({target:{closest:()=>({dataset})}})};`+segment,ctx);
for(const id of Object.keys(mats).filter(x=>!existing[x])){
 ctx.id=id;
 vm.runInContext(`
  for(let i=0;i<academyMaterials[id].quiz.length;i++){
   const q=academyMaterials[id].quiz[i];click({quizanswer:id,choice:String(q[2])});
   if(i===0){delete quizRuns[id];if(!quizRun(id).checked||quizRun(id).answers.length!==1)throw Error('draft restore '+id)}
   click({quiznext:id});
  }
  if(l.quizzes[id].score!==5||l.quizzes[id].total!==5||l.progress[id].status!==labStatuses[2])throw Error('grade '+id);
  if(l.quizDrafts[id])throw Error('draft not removed '+id);
  click({quizreset:id});
  for(let i=0;i<5;i++){const q=academyMaterials[id].quiz[i];click({quizanswer:id,choice:String((q[2]+1)%q[1].length)});click({quiznext:id})}
  if(l.quizzes[id].score!==0||l.progress[id].status!==labStatuses[2])throw Error('retry grade '+id);
 `,ctx);
}
assert.equal(vm.runInContext('l.progress["1.1"].evidence',ctx),'retained');
assert.equal(vm.runInContext('l.progress["1.1"].status',ctx),'Opanowane samodzielnie');
const html=fs.readFileSync(fs.existsSync('index.shopping.html')?'index.shopping.html':'index.html','utf8');
assert.equal((html.match(/academy-sector-\d\d\.3\.11\.0\.js/g)||[]).length,8);
assert.ok(html.indexOf('academy-sector-09.3.11.0.js')<html.indexOf('workshop.3.11.6.js'));
assert.ok(html.includes('v3.11.6 BETA'));
console.log('PASS: 141 lessons, 129 new, 645 questions, '+schematics+' new schematics; 258 full quiz runs (perfect and wrong), 129 draft restores, existing materials/progress unchanged, version/script order.');

