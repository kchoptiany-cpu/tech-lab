/* node tests/academy-diagrams.cjs — no paid APIs or user data. */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({window:{}});
const old=fs.readFileSync('assets/workshop.3.11.0.js','utf8'),app=fs.readFileSync('assets/workshop.3.11.3.js','utf8');
for(const f of fs.readdirSync('assets').filter(f=>/^academy-sector-\d\d\.3\.11\.0\.js$/.test(f)))vm.runInContext(fs.readFileSync('assets/'+f,'utf8'),context);
vm.runInContext(fs.readFileSync('assets/academy-diagrams.3.11.1.js','utf8'),context);
const keys=vm.runInContext('Object.entries(window.TLAcademyComplete).filter(([id,m])=>m.schematic).map(([id])=>id)',context);
const ids=vm.runInContext('window.TLAcademyDiagrams.ids',context);
assert.equal(keys.length,40);assert.equal(ids.length,44);assert.ok(keys.every(id=>ids.includes(id)));
const bank=app.slice(app.indexOf('const academyMaterials='),app.indexOf('const quizRuns={}'));
const renderer=app.slice(app.indexOf('function diagramFor('),app.indexOf('function paintQuiz('));
vm.runInContext('const esc=s=>String(s??"").replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));'+bank+renderer,context);
const all=vm.runInContext('Object.keys(academyMaterials)',context);
assert.equal(all.length,141);
for(const id of all){
 context.id=id;
 const result=vm.runInContext('academyContent({id})',context);
 assert.ok(result.includes('data-quizbox="'+id+'"'));
 if(ids.includes(id)){
  assert.ok(result.includes('<figure class="academy-drawing"'));
  assert.ok(result.includes('<svg')&&result.includes('<title>')&&result.includes('<desc>')&&result.includes('<figcaption'));
  assert.ok(result.includes('viewBox="0 0 360 ')&&result.includes('max-height:none'));
  assert.ok(!result.includes('<strong>Schemat poglądowy:</strong><br>'));
 }
}
const existingBank=s=>s.match(/^const academyMaterials=(.*);$/m)[1];
assert.equal(existingBank(old),existingBank(app),'original lesson bank unchanged');
const existingCurriculum=s=>s.match(/^const curriculum=(.*);$/m)[1];
assert.equal(existingCurriculum(old),existingCurriculum(app));
const html=fs.readFileSync(fs.existsSync('index.shopping.html')?'index.shopping.html':'index.html','utf8');
assert.ok(html.indexOf('academy-diagrams.3.11.1.js')>=0&&html.indexOf('academy-diagrams.3.11.1.js')<html.indexOf('workshop.3.11.3.js'));
assert.ok(html.includes('v3.11.3 BETA'));
console.log('PASS: 44 SVG drawings, all 141 lesson cards, existing content unchanged, script order and version verified.');

