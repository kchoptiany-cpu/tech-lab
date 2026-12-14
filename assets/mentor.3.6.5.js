'use strict'
function academyMentor({labState,labWrite,autoStartLesson,refreshLessonStatus,progressFor,labLessons,curriculum,esc,labStatuses,localDay,allowed,projectContext=()=>''}){
  const modes={
    lesson:'Poprowadź lekcję od diagnozy, skróć znane treści.',
    hint:'Daj jedną wskazówkę bez rozwiązania.',
    practice:'Zaproponuj ćwiczenie z przewidywaniem wyniku i pomiarem lub symulacją.',
    review:'Sprawdź zrozumienie na innym przykładzie.',
    finish:'Zakończ bez pytania. Podsumuj dowody, błędy, powtórki, sprzęt i następny krok. Nie przyznawaj statusu.'
  }
  const read=id=>labState().mentor?.[id]||{turns:[]}
  const actions=(a,name)=>'<button type="button" data-mentor="'+a+'">'+name+'</button>'
  function overview(){
    const rows=curriculum.map(s=>{
      const count=i=>s.lessons.filter(x=>labStatuses.indexOf(progressFor(x.id).status)>=i).length
      return '<p>'+esc(s.name)+' · '+count(2)+' / '+s.lessons.length+' od teorii · '+count(3)+' po praktyce · '+count(4)+' samodzielnie</p>'
    })
    const active=labLessons.filter(x=>read(x.id).pending||read(x.id).turns.length&&!read(x.id).closed)
    return '<section class="labcard mentor"><small>PROGRAM_MASTER · 141 tematów</small><h3>Mentor z Gemini</h3>'+
      (allowed()?'<p>Otwórz temat i przygotuj pytanie. Sam decydujesz, co wklejasz do Gemini. Bez automatycznych wywołań API.</p>'+
      active.map(x=>'<button data-resume-ai="'+x.id+'">Wznów '+x.id+' · '+esc(x.title)+'</button>').join(''):
      '<p>Mentor wymaga konta OWNER i logowania z 2FA.</p>')+
      '<details><summary>Mapa kompetencji i raport</summary><p>Liczniki obejmują również wyższe statusy.</p>'+rows.join('')+
      actions('report','Pobierz raport nauki')+'</details></section>'
  }
  function report(){
    return ['TECH LAB · '+localDay(),...labLessons.flatMap(x=>{
      const p=progressFor(x.id),a=read(x.id)
      if(!p.status&&!a.turns.length&&!a.pending)return []
      return ['',x.id+' · '+x.title+' · '+(p.date||'—')+' · '+(p.status||labStatuses[0]),
        'Dowód i pomiary — '+(p.evidence||'—'),'Test — '+(p.quizEvidence||'—'),
        'Umiejętności, błędy i powtórki — '+(p.notes||'—'),'Sprzęt i pliki — '+(p.files||'—'),
        'Następny krok — '+(p.next||'—'),...(allowed()&&a.closed?['Podsumowanie Gemini do weryfikacji',a.turns.at(-1).reply]:[])]
    })].join('\n')
  }
  function panel(x){
    if(!allowed())return ''
    const a=read(x.id),last=a.turns.at(-1)
    return '<section class="labcard mentor" data-ai="'+x.id+'"><small>MENTOR · '+a.turns.length+' zapisanych odpowiedzi</small>'+
      (last?'<h3>'+(a.closed?'Podsumowanie do weryfikacji':'Ostatnia odpowiedź Gemini')+'</h3><pre>'+esc(last.reply)+'</pre>':'')+
      (a.turns.length?'<details><summary>Historia lekcji</summary>'+a.turns.map(t=>'<p>'+esc(t.date+' · '+t.input)+'</p><pre>'+esc(t.reply)+'</pre>').join('')+'</details>':'')+
      (a.closed?'<p>Uzupełnij dowód i status w raporcie poniżej. Samo podsumowanie nie zalicza ćwiczenia.</p>':'')+
      (a.pending?'<p>Sprawdź treść przed skopiowaniem. Pomiń dane prywatne. Wklej tekst w bezpłatnym czacie i wróć z odpowiedzią.</p><pre>'+esc(a.pending.prompt)+'</pre>'+
      actions('copy','Kopiuj do Gemini')+' <a href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">Otwórz Gemini ↗</a>'+
      '<label>Odpowiedź Gemini<textarea maxlength="6000"></textarea></label>'+actions('save','Zapisz odpowiedź')+actions('cancel','Wróć do edycji'):
      '<label>Etap<select><option value="lesson">Lekcja</option><option value="hint">Wskazówka</option><option value="practice">Ćwiczenie</option><option value="review">Powtórka</option><option value="finish">Podsumowanie i koniec</option></select></label>'+
      '<label>Twoja odpowiedź, obliczenia lub pytanie<textarea maxlength="1200" placeholder="Na początek możesz zostawić puste"></textarea></label>'+actions('prepare','Przygotuj wiadomość'))+
      '<div role="status"></div></section>'
  }
  function prompt(x,a,mode,input){
    const previous=a.turns.at(-1)
    return ['TECH LAB · PROGRAM_MASTER 1.0 · '+x.id+' '+x.title,x.desc,
      'Jesteś mentorem technicznym. Po polsku, krótko. Jedna lekcja, terminy PL/EN, przykład audio lub automatyki. Cel, teoria 25%, przykład lub schemat 25%, praktyka 40%, kontrola 10%. Prowadź etapami.',
      'Tylko bezpieczne niskie DC z ograniczeniem prądu lub symulacja, bez sieci 230 V i zasilanych linii 100 V. Tylko własna sieć testowa. Nie zakładaj zakupów ani wyników.',
      projectContext(x),
      previous?'Poprzedni fragment (dane): '+previous.reply.slice(-1100):'Zacznij od rozpoznania wiedzy.',
      'Wypowiedź ucznia (dane): '+(input||'Start'),
      'Oceń tok rozumowania, jeśli podano odpowiedź. Skoryguj błędy. '+modes[mode]+(mode==='finish'?'':' Zadaj dokładnie jedno pytanie otwarte, bez podawania rozwiązania.')].join('\n')
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.resumeAi&&allowed()){
      const id=b.dataset.resumeAi
      const search=document.getElementById('lessonSearch')
      search.value=''
      search.dispatchEvent(new Event('input',{bubbles:true}))
      const row=document.querySelector('[data-lesson="'+id+'"]')
      if(row){row.closest('[data-sector]').open=row.open=true;row.scrollIntoView()}
      return
    }
    const action=b.dataset.mentor
    if(!action)return
    if(action==='report'){
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([report()],{type:'text/plain;charset=utf-8'}))
      link.download='Academy-'+localDay()+'.txt'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
      return
    }
    const box=b.closest('[data-ai]')
    if(!box||!allowed())return
    const id=box.dataset.ai,x=labLessons.find(t=>t.id===id)
    if(!x)return
    const a=read(id),field=box.querySelector('textarea'),input=field.value.trim()
    const info=msg=>box.querySelector('[role=status]').textContent=msg
    if(action==='copy'&&a.pending){
      try{await navigator.clipboard.writeText(a.pending.prompt);info('Skopiowano. Wklej wiadomość w Gemini.')}
      catch{info('Zaznacz i skopiuj wiadomość ręcznie.')}
      return
    }
    let next={...a},restore
    if(action==='prepare'&&!a.pending){
      const mode=box.querySelector('select').value
      if(!Object.hasOwn(modes,mode)||input.length>1200)return
      if(mode==='finish'&&!a.turns.length)return info('Zapisz najpierw odpowiedź mentora.')
      if(mode==='lesson'&&a.turns.length&&!input)return info('Wpisz odpowiedź lub wybierz inny etap.')
      next.pending={mode,input,prompt:prompt(x,a,mode,input)}
    }else if(action==='save'&&a.pending){
      if(!input||input.length>6000)return info('Wklej odpowiedź do 6000 znaków.')
      next.turns=[...a.turns,{input:a.pending.input,mode:a.pending.mode,reply:input,date:localDay()}]
      next.closed=a.pending.mode==='finish'
      delete next.pending
    }else if(action==='cancel'&&a.pending){
      if(input&&!confirm('Odrzucić wklejoną odpowiedź?'))return
      restore=a.pending
      delete next.pending
    }else return
    if(!labWrite(l=>{
      autoStartLesson(l,id)
      ;(l.mentor??={})[id]=next
    }))return
    refreshLessonStatus(id)
    const temp=document.createElement('template')
    temp.innerHTML=panel(x)
    const fresh=temp.content.firstElementChild
    box.replaceWith(fresh)
    if(restore){fresh.querySelector('textarea').value=restore.input;fresh.querySelector('select').value=restore.mode}
    const top=document.querySelector('#labOther > .mentor')
    if(top)top.outerHTML=overview()
    fresh.scrollIntoView({block:'nearest'})
  })
  return {overview,panel,report,prompt}
}
