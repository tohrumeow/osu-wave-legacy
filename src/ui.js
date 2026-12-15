const $=id=>document.getElementById(id)
const audio=document.querySelector('audio')
document.querySelectorAll('[data-win]').forEach(el=>el.onclick=()=>player.window(el.dataset.win))
document.querySelectorAll('.exit').forEach(el=>el.onclick=()=>el.parentNode.close())

let all=[],visible=[],queue=[],current,filter='Все',busy=false,pending=false,timer,historyStack=[]
let order=localStorage.order||'recent'
const fav=new Set(JSON.parse(localStorage.favorites||'[]'))
const speeds={ht:0.75,nm:1,dt:1.5,nc:1.5}
const nightcore=createNightcore(audio,$('drums'))
let speed=Object.hasOwn(speeds,localStorage.speed)?localStorage.speed:'nm'
function toast(s){
  $('toast').textContent=s
  $('toast').hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>$('toast').hidden=true,4200)
}
function tag(name,text,cls=''){
  const el=document.createElement(name)
  el.textContent=text||''
  el.className=cls
  return el
}
function favorite(t){
  if(!t)return
  if(t.pool && t.source==='превью'&&!all.some(item=>item.audio===t.audio)){
    all.push({...t,pool:undefined,added:Date.now()})
  }
  if(fav.has(t.audio))fav.delete(t.audio)
  else fav.add(t.audio)
  localStorage.favorites=JSON.stringify([...fav])
  if(filter==='fav')render(true)
  update()
}
function drawRow(t,index){
  const row=tag('div','','row')
  row.tabIndex=0
  row.track=t
  row.dataset.index=index
  row.style.top=index*rowHeight+'px'
  row.classList.toggle('selected',t.audio===current?.audio)
  row.title=[t.artist+' — '+t.title,t.mapper].filter(Boolean).join(' · ')
  const number=tag('span',String(index+1).padStart(2,'0'),'index')
  const thumb=tag('span','','thumb')
  row.append(number,thumb)
  if(t.cover){
    const img=new Image()
    img.alt=''
    img.decoding='async'
    img.onerror=()=>img.remove()
    img.src=t.pool&&t.source==='превью'?t.cover.replace('cover.jpg','list.jpg'):t.cover
    thumb.append(img)
  }
  const meta=tag('div','','meta'),heart=tag('button')
  meta.append(tag('div',t.title),tag('small',t.artist))
  heart.innerHTML=icon('heart')
  heart.title=tr('В любимые')
  heart.setAttribute('aria-label',heart.title)
  heart.classList.toggle('active',fav.has(t.audio))
  heart.onclick=e=>{e.stopPropagation();favorite(t)}
  row.onclick=()=>{
    if(t.audio===current?.audio && !audio.paused)return audio.pause()
    queue=visible
    historyStack=[]
    if(t.audio===current?.audio && t.pool===current.pool)start()
    else select(t,true)
  }
  row.onkeydown=e=>{
    if(e.target!==row)return
    if(e.key==='Enter')row.click()
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault()
      const next=index+(e.key==='ArrowDown'?1:-1)
      if(!visible[next])return
      list.querySelector('[data-index="'+next+'"]')?.focus()
    }
  }
  if(t.pool)tournaments.decorate(row,t,meta)
  else row.append(meta,tag('small',tr(t.source)),heart)
  return row
}

// Only decode the cover art near the viewport, even in a five-digit library.
const list=$('list')
const rowHeight=64
const rows=tag('div','','rows')
function viewport(){
  if(!visible.length || !list.clientHeight)return
  const start=Math.max(0,Math.floor(list.scrollTop/rowHeight)-3)
  const end=Math.min(visible.length,Math.ceil((list.scrollTop+list.clientHeight)/rowHeight)+3)
  const mounted=new Set()
  for(const row of [...rows.children]){
    const i=Number(row.dataset.index)
    if(i<start||i>=end)row.remove()
    else mounted.add(i)
  }
  for(let i=start;i<end;i++)if(!mounted.has(i)){
    const row=drawRow(visible[i],i)
    if(Number(rows.firstChild?.dataset.index)>i)rows.prepend(row)
    else rows.append(row)
  }
}
list.onscroll=viewport
new ResizeObserver(viewport).observe(list)
function render(preserve=false){
  const q=$('query').value.toLowerCase().trim()
  const top=list.scrollTop
  const anchor=visible[Math.floor(top/rowHeight)]?.audio
  tournaments.show()
  const pool=tournaments.active()
  visible=(pool?tournaments.tracks():all).filter(t=>(pool||filter==='Все'||filter===t.source||filter==='fav'&&fav.has(t.audio))
    && (!q||[t.title,t.artist,t.mapper].join(' ').toLowerCase().includes(q)))
  $('count').textContent=visible.length.toLocaleString(language())
  rows.replaceChildren()
  rows.style.height=visible.length*rowHeight+'px'
  list.replaceChildren(rows)
  const i=preserve && top>0?visible.findIndex(t=>t.audio===anchor):-1
  list.scrollTop=i>=0?i*rowHeight+top%rowHeight:preserve?top:0
  viewport()
  if(!visible.length){
    list.append(tag('p',!pool&&!all.length?tr('Укажите папку с картами osu!'):filter==='fav'&&!q?tr('Отметьте любимые треки сердечком.'):tr('Треков не найдено')))
    if(!pool&&!all.length)list.append(Object.assign(tag('button',tr('Добавить папку'),'pink'),{onclick:()=>load('add')}))
  }
}
$('query').oninput=()=>render()
document.querySelectorAll('[data-filter]').forEach(el=>el.onclick=async()=>{
  document.querySelector('nav .active').classList.remove('active')
  el.classList.add('active')
  filter=el.dataset.filter
  if(tournaments.active()){
    $('query').value=''
    await tournaments.prepare()
  }
  render()
})
const collator=new Intl.Collator('ru',{numeric:true,sensitivity:'base'})
function sortLibrary(){
  $('sort').querySelector('span').textContent=order==='recent'?tr('Сначала новые'):tr('По названию')
  all.sort((a,b)=>(order==='recent' && (b.added||0)-(a.added||0))||collator.compare(a.title,b.title))
}
$('sort').onclick=()=>{
  localStorage.order=order=order==='recent'?'title':'recent'
  sortLibrary()
  render()
}
sortLibrary()
function showFolders(roots,errors){
  $('roots').replaceChildren()
  roots.forEach((root,i)=>{
    const row=tag('div',root),remove=tag('button')
    remove.innerHTML=icon('close')
    remove.title=tr('Убрать из плеера')
    remove.onclick=()=>load(i)
    row.append(remove)
    $('roots').append(row)
  })
  for(const err of errors)$('roots').append(tag('p',err))
}
let loaded=false,installPending=false
async function load(action){
  const automatic=action==='auto'
  if(busy){
    if(action==='install')installPending=true
    if(automatic)pending=true
    return
  }
  busy=true
  $('refresh').classList.add('busy')
  $('add').disabled=true
  try{
    const result=await player.library(action)
    if(!result)return
    const {tracks,errors,roots}=result
    $('downloads').hidden=!result.hasDownloads
    showFolders(roots,errors)
    if(errors.length && !automatic)toast(tr('Не все папки прочитаны. Подробности в настройках папок.'))
    const old=new Map(all.map(t=>[t.audio,t]))
    const incoming=tracks.filter(t=>!old.has(t.audio))
    if(automatic && !incoming.length && tracks.length===all.filter(t=>t.source!=='превью').length &&
      tracks.every(t=>{
        const prev=old.get(t.audio)
        return prev.title===t.title && prev.cover===t.cover && prev.artist===t.artist && prev.added===t.added && prev.mapper===t.mapper && prev.map===t.map && prev.setId===t.setId && prev.mapId===t.mapId
      }))return
    const fullQueue=queue===all || (!queue[0]?.pool&&queue.length===all.length)
    all=[...all.filter(t=>t.source==='превью'),...tracks]
    sortLibrary()
    const byPath=new Map(all.map(t=>[t.audio,t]))
    const resolvePool=tournaments.index()
    const refreshed=t=>t.pool?resolvePool(t.pool):byPath.get(t.audio)
    queue=fullQueue?all:queue.map(refreshed).filter(Boolean)
    if(!queue.length)queue=all
    historyStack=historyStack.map(refreshed).filter(Boolean)
    if(current && !current.pool && !byPath.has(current.audio)){
      audio.pause()
      current=null
      audio.removeAttribute('src')
      audio.load()
    }
    render(loaded)
    if(!current)select(all.find(t=>t.audio===localStorage.last)||all.find(t=>t.cover)||all[0])
    else if(current.pool && current.audio!==refreshed(current).audio){
      const replacement=refreshed(current)
      if(fav.delete(current.audio)){
        fav.add(replacement.audio)
        localStorage.favorites=JSON.stringify([...fav])
      }
      select(replacement,!audio.paused && replacement.source!=='превью')
    }
    else{
      if(!current.pool)current=byPath.get(current.audio)
      caption()
      publish()
    }
    if(loaded && incoming.length && automatic && innerWidth>600){
      toast(tr('Новых треков в библиотеке')+' · '+incoming.length)
    }
    loaded=true
  }catch(e){toast(e.message);render(true)}
  finally{
    busy=false
    $('add').disabled=false
    $('refresh').classList.remove('busy')
    if(installPending){installPending=false;load('install')}
    else if(pending){pending=false;load('auto')}
  }
}
$('refresh').onclick=()=>load()
$('settings').onclick=()=>$('folders').showModal()
$('add').onclick=()=>load('add')
$('online').onclick=()=>$('web').showModal()
document.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  const id=$('url').value.trim().match(/^(?:https?:\/\/osu\.ppy\.sh\/(?:beatmapsets|s)\/)?(\d{1,10})(?:[/?#].*)?$/i)?.[1]
  $('message').textContent=tr('Ищем превью…')
  try{
    const t=id && await player.preview(id)
    if(!t)throw Error()
    t.added=Date.now()
    all=[t,...all.filter(x=>x.audio!==t.audio)]
    $('query').value=''
    document.querySelector('[data-filter="Все"]').click()
    $('web').close()
    $('message').textContent=''
    queue=[t]
    historyStack=[]
    select(t,true)
  }catch{$('message').textContent=tr('Превью недоступно. Проверьте ссылку и подключение.')}
}
function caption(){
  nightcore.track(current?.map)
  $('title').textContent=$('title').title=current?.title||'osu!wave'
  $('artist').textContent=$('artist').title=current?.artist||tr('Выберите трек')
  themes.setTrack(current)
}
function select(t,play=false){
  current=t
  caption()
  if(t){
    if(t.source!=='превью')localStorage.last=t.audio
    audio.src=t.audio
    audio.playbackRate=speeds[speed]
    if(play)start()
  }
  update()
}
function update(){
  document.body.classList.toggle('playing',!audio.paused)
  $('play').innerHTML=icon(audio.paused?'play':'pause')
  $('like').classList.toggle('active',fav.has(current?.audio))
  for(const row of rows.children){
    row.classList.toggle('selected',row.track.audio===current?.audio)
    if(!row.track.pool)row.lastChild.classList.toggle('active',fav.has(row.track.audio))
  }
  publish()
}
function publish(){
  player.status({
    label:current?current.artist+' — '+current.title:'osu!wave',
    playing:!audio.paused,speed,cover:current?.cover,
    volume:audio.muted?0:Math.round(audio.volume*100)
  })
}
function start(){audio.play().catch(e=>{if(e.name!=='AbortError')toast(tr('Не удалось воспроизвести трек'))})}
function step(n){
  if(!queue.length)return
  const i=queue.findIndex(t=>current?.pool?t.pool===current.pool:t.audio===current?.audio)
  if(n<0 && historyStack.length)return select(historyStack.pop(),true)
  if(n>0 && $('shuffle').classList.contains('active') && queue.length>1){
    historyStack.push(current)
    n=1+Math.floor(Math.random()*(queue.length-1))
  }
  select(queue[(i+n+queue.length)%queue.length],true)
}
$('next').onclick=()=>step(1)
$('prev').onclick=()=>step(-1)
$('play').onclick=()=>{
  if(current)return audio.paused?start():audio.pause()
  if(innerWidth<600)player.window('full')
  else if(!busy)$('folders').showModal()
}
$('like').onclick=()=>favorite(current)
$('shuffle').onclick=()=>$('shuffle').classList.toggle('active')
$('repeat').onclick=()=>audio.loop=$('repeat').classList.toggle('active')
audio.onplay=audio.onpause=update
audio.onended=()=>{if(current?.pool||current?.source!=='превью')step(1)}
audio.onerror=()=>{if(current)toast(tr('Файл недоступен или формат не поддерживается'))}
function clock(s){return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')}
function paint(el){el.style.setProperty('--progress',el.value/el.max*100+'%')}
function progress(){
  const d=Number.isFinite(audio.duration)?audio.duration:0
  $('elapsed').textContent=clock(audio.currentTime/speeds[speed])
  $('duration').textContent=clock(d/speeds[speed])
  $('seek').value=d?1000*audio.currentTime/d:0
  paint($('seek'))
  surface.draw()
}
audio.ontimeupdate=audio.ondurationchange=audio.onemptied=progress
$('seek').oninput=()=>{if(audio.duration)audio.currentTime=audio.duration*$('seek').value/1000}
function setSpeed(id){
  localStorage.speed=speed=id
  audio.preservesPitch=id!=='nc'
  audio.defaultPlaybackRate=audio.playbackRate=speeds[id]
  nightcore.enable(id==='nc')
  for(const key of Object.keys(speeds)){
    $(key).classList.toggle('active',key===id)
    $(key).setAttribute('aria-pressed',String(key===id))
  }
  $('miniSpeed').textContent=id==='nm'?'1×':id.toUpperCase()
  $('miniSpeed').classList.toggle('active',id!=='nm')
  progress()
  update()
}
for(const id of Object.keys(speeds))$(id).onclick=()=>setSpeed(id===speed?'nm':id)
$('miniSpeed').onclick=()=>setSpeed({nm:'dt',dt:'nc',nc:'ht',ht:'nm'}[speed])
$('volume').value=localStorage.volume??40
$('volume').oninput=()=>{
  audio.volume=$('volume').value/100
  localStorage.volume=$('volume').value
  audio.muted=false
  paint($('volume'))
  $('mute').innerHTML=icon(audio.volume?'volume':'silent')
}
$('volume').oninput()
$('mute').onclick=()=>{
  audio.muted=!audio.muted
  $('mute').innerHTML=icon(audio.muted?'silent':'volume')
}
audio.addEventListener('volumechange',publish)
player.listen((id,value)=>{
  if(id==='sync')load('auto')
  else if(id==='barState'){
    $('bar').setAttribute('aria-pressed',String(value))
    $('bar').title=tr(value?'Скрыть с панели задач':'Показать на панели задач')
  }
  else if(id==='taskbar'){
    $('taskbar').checked=value
    $('taskbar').oninput()
  }
  else if(id==='volume'){
    $('volume').value=value
    $('volume').oninput()
  }
  else if(Object.hasOwn(speeds,id))setSpeed(id)
  else $(id).click()
})
document.onkeydown=e=>{
  if(e.target.matches('input,select')||document.querySelector('dialog[open]'))return
  if(e.code==='Space'&&!e.target.matches('button')){
    e.preventDefault()
    $('play').click()
  }
}
setSpeed(speed)
// Show the last local snapshot first, then reconcile in the background.
load('cache').then(()=>load())
