(()=>{
  const names={play:'Играть / пауза',prev:'Предыдущий',next:'Следующий',ht:'HT · Half Time',
    nm:'1×',dt:'DT · Double Time',nc:'NC · Nightcore',mini:'Мини-плеер',bar:'Капсула на панели задач',full:'Библиотека'}
  let bindings={...shortcuts.defaults,...JSON.parse(localStorage.keys||'{}')}
  let editing=null,failed=[],revision=0
  $('lang').value=language()
  $('global').checked=localStorage.global!=='false'
  const hint='Нажмите сочетание для замены. Delete сбрасывает клавиши, Esc отменяет ввод.'
  function draw(){
    $('keyList').replaceChildren()
    $('keyHint').textContent=tr(editing?'Нажмите сочетание':failed.length?'Клавиши уже заняты':hint)
    for(const [id,title] of Object.entries(names)){
      const row=tag('div'),button=tag('button',editing===id?'…':bindings[id]?.replaceAll('+',' + ')||'—')
      button.dataset.key=id
      button.classList.toggle('recording',editing===id)
      button.classList.toggle('failed',failed.includes(id))
      button.title=tr(failed.includes(id)?'Клавиши уже заняты':'Нажмите сочетание')
      button.onclick=()=>{
        editing=editing===id?null:id
        apply()
      }
      row.append(tag('span',tr(title)),button)
      $('keyList').append(row)
    }
  }
  async function apply(){
    const token=++revision
    localStorage.keys=JSON.stringify(bindings)
    localStorage.global=$('global').checked
    draw()
    const result=await player.setup(language(),$('global').checked&&!editing?bindings:{})
    if(token===revision){
      failed=result
      draw()
      if(failed.length&&!$('preferences').open)toast(tr('Клавиши уже заняты')+' · '+failed.map(id=>bindings[id]).join(', '))
    }
  }
  $('lang').onchange=()=>{
    editing=null
    localStorage.lang=$('lang').value
    setLanguage(localStorage.lang)
    account.updateMenu()
    themes.translate()
    tournaments.options()
    sortLibrary()
    caption()
    render(true)
    apply()
  }
  function tab(keys){
    $('keyTab').classList.toggle('active',keys)
    $('lookTab').classList.toggle('active',!keys)
    $('keyPane').hidden=!keys
    $('lookPane').hidden=keys
    if(editing){editing=null;apply()}
  }
  $('lookTab').onclick=()=>tab(false)
  $('keyTab').onclick=()=>tab(true)
  $('preferences').onclose=()=>tab(false)
  $('global').oninput=()=>{editing=null;apply()}
  $('resetKeys').onclick=()=>{editing=null;bindings={...shortcuts.defaults};apply()}
  window.addEventListener('keydown',event=>{
    const combo=shortcuts.accelerator(event)
    if(editing){
      event.preventDefault()
      event.stopImmediatePropagation()
      if(event.repeat||['Control','Alt','Shift','Meta'].includes(event.key))return
      if(event.code==='Delete'||event.code==='Backspace')bindings[editing]=''
      else if(event.code!=='Escape'){
        if(!combo){$('keyHint').textContent=tr('Удерживайте Ctrl или Alt либо нажмите F1–F24');return}
        if(Object.keys(bindings).some(id=>id!==editing&&bindings[id]===combo)){
          $('keyHint').textContent=tr('Клавиши уже заняты')
          return
        }
        bindings[editing]=combo
      }
      editing=null
      apply()
      return
    }
    if(!combo||event.repeat||document.querySelector('dialog[open]'))return
    const id=Object.keys(bindings).find(id=>bindings[id]===combo)
    if(!id||($('global').checked&&!failed.includes(id)))return
    event.preventDefault()
    event.stopImmediatePropagation()
    if(id==='bar')player.window('toggleBar')
    else if(id==='mini'||id==='full')player.window(id)
    else if(Object.hasOwn(speeds,id))setSpeed(id)
    else $(id).click()
  },true)
  apply()
})()
