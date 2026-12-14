(()=>{
 const el=id=>document.getElementById(id)
 const app=el('privateApp'),rail=el('rail'),toggle=el('menuToggle')
 const mobile=matchMedia('(max-width: 900px)')
 function menu(open){
   const show=open&&mobile.matches
   app.classList.toggle('showRail',show)
   rail.inert=mobile.matches&&!show
   el('veil').hidden=!show
   toggle.setAttribute('aria-expanded',String(show))
   for(const node of app.querySelectorAll(':scope > :is(section,.topbar)'))node.inert=show
   if(show)el('closeRail').focus()
 }
 menu(false)
 mobile.addEventListener('change',()=>menu(false))
 toggle.onclick=()=>menu(true)
 function dismiss(){menu(false);toggle.focus()}
 el('veil').onclick=el('closeRail').onclick=dismiss
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&app.classList.contains('showRail'))dismiss()})
 rail.addEventListener('click',e=>{if(e.target.closest('[data-labnav]'))menu(false)})
 el('profile').onclick=()=>el('accountMenu').showModal()
 el('ownerCenter').addEventListener('click',()=>el('accountMenu').close())
 el('shortcuts').innerHTML=[['shopping','Produkt'],['inventory','Przyjęcie magazynowe'],['projects','Projekt'],['ideas','Pomysł'],['knowledge','Notatka'],['printing','Wydruk 3D'],['network','Urządzenie']].map(([key,title])=>'<button data-create="'+key+'">'+title+' <span>＋</span></button>').join('')
 el('quickAdd').onclick=()=>el('addMenu').showModal()
 app.addEventListener('click',e=>{const b=e.target.closest('[data-dismiss]');if(b)b.closest('dialog').close()})
 app.addEventListener('close',e=>{
   if(e.target.id!=='entryDialog')return
   if(el('recordForm')){
     el('recordForm').reset()
     el('recordForm').elements.id.value=''
     el('entryTitle').textContent='Dodaj pozycję'
   }
   if(el('stockAdd')){
     el('stockAdd').reset()
     for(const key of ['name','unit'])el('stockAdd').elements[key].disabled=false
     el('stockAdd').elements.tool.disabled=true
   }
 },true)
 function sync(){
   const status=el('syncStatus')
   el('syncDetail').textContent=status.textContent
   status.dataset.level=/^(Połączono|Pobrano|Zsynchronizowano)/.test(status.textContent)?'ok':/^(Konflikt|Brak|Nie |Sesja)/.test(status.textContent)?'error':'wait'
 }
 document.addEventListener('techlab-sync-status',sync)
 sync()
})()
