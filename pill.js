const $=id=>document.getElementById(id)
const level=$('barLevel')
const cover=$('barCover')
let closeVolume,art

function showVolume(open){
  clearTimeout(closeVolume)
  $('barMedia').hidden=open
  level.hidden=!open
  if(open)closeVolume=setTimeout(()=>showVolume(false),3200)
}
function drawVolume(){
  level.style.setProperty('--progress',level.value+'%')
  $('barSound').innerHTML=icon(+level.value?'volume':'silent')
  $('barSound').title='Громкость '+level.value+'% · колесо мыши или щелчок'
}
$('barSound').onclick=()=>showVolume(level.hidden)
level.oninput=()=>{
  drawVolume()
  capsule.action('volume',Number(level.value))
  showVolume(true)
}
$('pill').onwheel=e=>{
  e.preventDefault()
  level.value=Number(level.value)-Math.sign(e.deltaY)*5
  level.oninput()
}
$('pill').onmouseleave=()=>showVolume(false)
document.oncontextmenu=e=>{e.preventDefault();capsule.action('menu')}
document.onauxclick=e=>{if(e.button===1)capsule.action('hide')}
for(const id of ['Prev','Play','Next'])$('bar'+id).onclick=()=>capsule.action(id.toLowerCase())
for(const button of document.querySelectorAll('[data-win]'))button.onclick=()=>capsule.action(button.dataset.win)
cover.onerror=()=>cover.removeAttribute('src')
capsule.listen(state=>{
  document.documentElement.classList.toggle('custom',state.customCursor)
  document.body.classList.toggle('playing',state.playing)
  $('barReturn').title=state.label+' · Библиотека'
  $('barMini').title=state.label+' · Мини-плеер'
  $('barPlay').innerHTML=icon(state.playing?'pause':'play')
  if(art!==state.cover){
    art=state.cover
    if(art)cover.src=art
    else cover.removeAttribute('src')
  }
  if(!level.matches(':active'))level.value=state.volume
  drawVolume()
})
