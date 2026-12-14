const $=id=>document.getElementById(id)
const audio=document.querySelector('audio')
const icons={
  play:'M6 3L21 12L6 21Z',pause:'M6 4H10V20H6ZM14 4H18V20H14Z',
  next:'M4 5L16 12L4 19ZM17 5H20V19H17Z',prev:'M20 5L8 12L20 19ZM4 5H7V19H4Z',
  shuffle:'M3 6H6C11 6 13 18 18 18H21M18 15L21 18L18 21M3 18H6L9 15M14 9L17 6H21M18 3L21 6L18 9',
  repeat:'M3 11V8Q3 6 6 6H20L17 3M20 6L17 9M21 13V16Q21 18 18 18H4L7 21M4 18L7 15',
  heart:'M12 21L3 12C-2 5 7 0 12 6C17 0 26 5 21 12Z',
  folder:'M2 5H9L12 8H22V20H2Z',close:'M6 6L18 18M6 18L18 6',
  mini:'M2 4H22V20H2ZM12 11H19V17H12Z',min:'M5 12H19',down:'M5 9L12 16L19 9',
  list:'M3 5H21M3 12H21M3 19H21',search:'M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10M16 16L22 22',
  link:'M10 14L14 10M9 8L13 4A5 5 0 0 1 20 11L16 15M15 16L11 20A5 5 0 0 1 4 13L8 9',
  refresh:'M21 10A9 9 0 1 0 20 16M21 4V10H15',
  volume:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
  silent:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15'
}
function icon(name){return '<svg viewBox="0 0 24 24" data-shape="'+name+'"><path d="'+icons[name]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
document.querySelectorAll('[data-win]').forEach(el=>el.onclick=()=>player.window(el.dataset.win))
document.querySelectorAll('.exit').forEach(el=>{el.innerHTML=icon('close');el.onclick=()=>el.parentNode.close()})
let all=[],visible=[],queue=[],current,filter='Все',limit=0,busy=false,timer,historyStack=[]
const fav=new Set(JSON.parse(localStorage.favorites||'[]'))
function toast(s){
  $('toast').textContent=s
  $('toast').hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>$('toast').hidden=true,5500)
}
function tag(name,text,cls=''){
  const el=document.createElement(name)
  el.textContent=text||''
  el.className=cls
  return el
}
function favorite(t){
  if(!t)return
  if(fav.has(t.audio))fav.delete(t.audio)
  else fav.add(t.audio)
  localStorage.favorites=JSON.stringify([...fav])
  if(filter==='fav')render()
  update()
}
function more(){
  for(const t of visible.slice(limit,limit+60)){
    const row=tag('div','','row')
    row.tabIndex=0
    row.track=t
    row.classList.toggle('selected',t.audio===current?.audio)
    row.title=t.artist+' — '+t.title+' · '+(t.mapper||t.source)
    const thumb=tag('div','','thumb'),meta=tag('div','','meta'),heart=tag('button')
    if(t.cover){
      const img=new Image()
      img.loading='lazy'
      img.onerror=()=>img.remove()
      img.src=t.cover
      thumb.append(img)
    }
    meta.append(tag('div',t.title),tag('small',t.artist))
    heart.innerHTML=icon('heart')
    heart.title='В любимые'
    heart.classList.toggle('active',fav.has(t.audio))
    heart.onclick=e=>{e.stopPropagation();favorite(t)}
    row.onclick=()=>{queue=visible;historyStack=[];select(t,true)}
    row.onkeydown=e=>{if(e.key==='Enter'&&e.target===row)row.click()}
    row.append(thumb,meta,tag('small',t.source),heart)
    $('list').append(row)
  }
  limit+=60
}
$('list').onscroll=()=>{
  const el=$('list')
  if(limit<visible.length && el.scrollTop+el.clientHeight>el.scrollHeight-400)more()
}
function render(){
  const q=$('query').value.toLowerCase().trim()
  visible=all.filter(t=>(filter==='Все'||filter===t.source||filter==='fav'&&fav.has(t.audio))
    && (!q||[t.title,t.artist,t.mapper].join(' ').toLowerCase().includes(q)))
  $('count').textContent=visible.length.toLocaleString('ru')
  $('list').replaceChildren()
  $('list').scrollTop=limit=0
  more()
  if(!visible.length){
    $('list').append(tag('p',!all.length?'Укажите папку с картами osu!':filter==='fav'?'Отметьте любимые треки сердечком.':'Треков не найдено'))
    if(!all.length)$('list').append(Object.assign(tag('button','Добавить папку','pink'),{onclick:()=>load('add')}))
  }
}
$('query').oninput=render
document.querySelectorAll('[data-filter]').forEach(el=>el.onclick=()=>{
  document.querySelector('nav .active').classList.remove('active')
  el.classList.add('active')
  filter=el.dataset.filter
  render()
})
async function load(action){
  if(busy)return
  busy=true
  $('refresh').classList.add('active')
  try{
    const result=await player.library(action)
    if(!result)return
    const {tracks,errors,roots}=result
    $('roots').replaceChildren()
    roots.forEach((root,i)=>{
      const row=tag('div',root),remove=tag('button')
      remove.innerHTML=icon('close')
      remove.title='Убрать из плеера'
      remove.onclick=()=>load(i)
      row.append(remove)
      $('roots').append(row)
    })
    for(const err of errors)$('roots').append(tag('p',err))
    if(errors.length)toast('Не все папки прочитаны. Подробности в настройках папок.')
    all=tracks.sort((a,b)=>a.title.localeCompare(b.title))
    queue=all
    historyStack=[]
    if(current && !all.some(t=>t.audio===current.audio)){
      audio.pause()
      current=null
      audio.removeAttribute('src')
      audio.load()
    }
    render()
    if(!current)select(all.find(t=>t.audio===localStorage.last)||all.find(t=>t.cover)||all[0])
  }catch(e){toast(e.message);render()}
  finally{busy=false;$('refresh').classList.remove('active')}
}
$('refresh').onclick=()=>load()
$('settings').onclick=()=>$('folders').showModal()
$('add').onclick=()=>load('add')
$('online').onclick=()=>$('web').showModal()
document.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  const id=$('url').value.trim().match(/^(?:https?:\/\/osu\.ppy\.sh\/(?:beatmapsets|s)\/)?(\d{1,10})(?:[/?#].*)?$/i)?.[1]
  $('message').textContent='Ищем превью…'
  try{
    const t=id && await player.preview(id)
    if(!t)throw Error()
    all=[t,...all.filter(x=>x.audio!==t.audio)]
    $('query').value=''
    document.querySelector('[data-filter="Все"]').click()
    $('web').close()
    $('message').textContent=''
    queue=[t]
    historyStack=[]
    select(t,true)
  }catch{$('message').textContent='Превью недоступно. Проверьте ссылку и подключение.'}
}
function select(t,play=false){
  current=t
  $('title').textContent=t?.title||'Beatloop'
  $('artist').textContent=t?.artist||'Выберите трек'
  if(t?.cover)$('image').src=t.cover
  else $('image').removeAttribute('src')
  if(t){
    if(t.source!=='превью')localStorage.last=t.audio
    audio.src=t.audio
    if(play)start()
  }
  update()
}
$('image').onerror=()=>$('image').removeAttribute('src')
function update(){
  $('play').innerHTML=icon(audio.paused?'play':'pause')
  $('like').classList.toggle('active',fav.has(current?.audio))
  for(const row of document.querySelectorAll('.row')){
    row.classList.toggle('selected',row.track.audio===current?.audio)
    row.lastChild.classList.toggle('active',fav.has(row.track.audio))
  }
  player.status(current?current.artist+' — '+current.title:'Beatloop',!audio.paused)
}
function start(){audio.play().catch(e=>{if(e.name!=='AbortError')toast('Не удалось воспроизвести трек')})}
function step(n){
  if(!queue.length)return
  let i=queue.findIndex(t=>t.audio===current?.audio)
  if(n<0 && historyStack.length)return select(historyStack.pop(),true)
  if(n>0 && $('shuffle').classList.contains('active') && queue.length>1){
    historyStack.push(current)
    n=1+Math.floor(Math.random()*(queue.length-1))
  }
  select(queue[(i+n+queue.length)%queue.length],true)
}
$('next').onclick=()=>step(1)
$('prev').onclick=()=>step(-1)
$('play').onclick=()=>!current?$('folders').showModal():audio.paused?start():audio.pause()
$('like').onclick=()=>favorite(current)
$('shuffle').onclick=()=>$('shuffle').classList.toggle('active')
$('repeat').onclick=()=>audio.loop=$('repeat').classList.toggle('active')
audio.onplay=audio.onpause=update
audio.onended=()=>{if(current?.source!=='превью')step(1)}
audio.onerror=()=>{if(current)toast('Файл недоступен или формат не поддерживается')}
function clock(s){return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')}
function paint(el){el.style.setProperty('--progress',el.value/el.max*100+'%')}
audio.ontimeupdate=audio.ondurationchange=audio.onemptied=()=>{
  const d=Number.isFinite(audio.duration)?audio.duration:0
  $('elapsed').textContent=clock(audio.currentTime)
  $('duration').textContent=clock(d)
  $('seek').value=d?1000*audio.currentTime/d:0
  paint($('seek'))
}
$('seek').oninput=()=>{if(audio.duration)audio.currentTime=audio.duration*$('seek').value/1000}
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
player.listen(id=>$(id).click())
document.onkeydown=e=>{
  if(e.code==='Space' && !e.target.matches('input,button')&&!document.querySelector('dialog[open]')){
    e.preventDefault()
    $('play').click()
  }
}
load()
