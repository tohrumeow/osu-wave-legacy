const tournaments=(()=>{
  let catalogue,fetching,lastFilter,working,offline=false
  const get=id=>document.getElementById(id)
  const rounds={'Grand Finals':'Гранд-финал','Finals':'Финал','Semifinals':'Полуфинал',
    'Quarterfinals':'Четвертьфинал','Round of 16':'1/8','Round of 32':'1/16',
    'Group stage':'Групповой этап','Qualifiers':'Квалификация','3rd Place Playoffs':'За 3-е место'}
  const round=s=>{const [key,n]=s.split(' week ');return tr(rounds[key]||key)+(n?' · '+n:'')}
  const edition=y=>'OWC '+(y<4?'#':'')+y
  const active=()=>filter==='owc'||filter==='custom'
  const choices=(id,items,value)=>{
    const select=get(id)
    select.replaceChildren(...items.map(([id,text])=>new Option(text,id)))
    if(items.some(([id])=>String(id)===value))select.value=value
  }
  async function prepare(){
    if(!catalogue){
      fetching??=player.catalogue()
      catalogue=await fetching
    }
    return catalogue
  }
  function options(reset=false){
    if(!catalogue||!active())return
    const custom=filter==='custom'
    const entries=custom?catalogue.filter(t=>t.custom):catalogue
    const years=[...new Set(entries.map(t=>t.year))].map(y=>[y,edition(y)])
    if(custom)years.unshift(['',tr('Все годы')])
    choices('year',years,reset?null:get('year').value)
    const year=Number(get('year').value)
    const stages=[...new Set(entries.filter(t=>!year||t.year===year).map(t=>t.stage))]
    choices('stage',[['',tr('Все этапы')],...stages.map(s=>[s,round(s)])],reset?null:get('stage').value)
    choices('mod',[['',tr('Все моды')],...['NM','HD','HR','DT','FM','TB'].map(m=>[m,m])],reset?null:get('mod').value)
    get('onDisk').setAttribute('aria-pressed',String(offline))
  }
  function show(){
    const on=active()
    for(const id of ['pool','year'])get(id).hidden=!on
    for(const id of ['libraryTitle','sort'])get(id).hidden=on
    if(on&&lastFilter!==filter){
      offline=false
      options(true)
    }
    lastFilter=filter
  }
  function index(){
    const maps=new Map(),sets=new Map(),names=new Map()
    const label=t=>(t.artist+'|'+t.title).trim().toLowerCase()
    for(const track of all){
      if(track.source==='превью')continue
      if(track.mapId)maps.set(track.mapId,track)
      if(track.setId&&!sets.has(track.setId))sets.set(track.setId,track)
      if(!track.setId)names.set(label(track),track)
    }
    return row=>{
      const local=maps.get(row.mapId)||sets.get(row.setId)||names.get(label(row))
      const online={source:'превью',audio:'https://b.ppy.sh/preview/'+row.setId+'.mp3',
        cover:'https://assets.ppy.sh/beatmaps/'+row.setId+'/covers/cover.jpg'}
      return {...row,...(local||online),pool:row}
    }
  }
  function tracks(){
    const year=Number(get('year').value),stage=get('stage').value,mod=get('mod').value
    return (catalogue||[]).filter(t=>(filter!=='custom'||t.custom)&&(!year||t.year===year)&&
      (!stage||stage===t.stage)&&(!mod||t.mod===mod)).map(index()).filter(t=>!offline||t.source!=='превью')
  }
  function button(shape,title,action){
    const b=tag('button')
    b.innerHTML=icon(shape)
    b.title=tr(title)
    b.setAttribute('aria-label',b.title)
    b.onclick=e=>{e.stopPropagation();action()}
    return b
  }
  function decorate(el,t,meta){
    const item=t.pool
    const slot=item.mod+(item.mod==='TB'?'':item.slot)
    el.classList.add('poolRow')
    el.firstChild.textContent=slot
    el.firstChild.dataset.mod=item.mod
    const info=(filter==='custom'?edition(item.year)+' · ':'')+round(item.stage)
    meta.lastChild.textContent=t.artist+' · '+info
    el.title+=' · '+[item.year,round(item.stage),slot].join(' · ')
    el.append(meta,tag('small',tr(t.source),'origin'))
    const open=()=>player.map('site',item.mapId).catch(()=>toast(tr('Не удалось загрузить. Откройте карту на osu! и импортируйте .osz')))
    const site=button('site','Открыть на osu!',open)
    if(t.source==='превью'&&item.downloadable){
      const loading=working===item.mapId
      const download=button(loading?'wait':'import',loading?'Скачивание…':'Скачать карту',()=>install(item))
      if(loading)download.classList.add('loading')
      el.append(download)
    }else if(t.source==='превью'){
      site.title=tr('Открыть страницу карты для скачивания')
      site.setAttribute('aria-label',site.title)
    }
    el.append(site)
  }
  async function install(item){
    if(working)return toast(tr('Уже идёт загрузка'))
    working=item?.mapId||-1
    get('importMap').disabled=true
    if(item){toast(tr('Скачивание…')+' '+item.title);render(true)}
    try{
      const result=await player.map(item?'download':'import',item?.mapId)
      if(result==null)return
      if(!Number.isInteger(result))throw Error()
      get('downloads').hidden=false
      toast(tr('Карта добавлена'))
      await load('install')
    }catch{toast(tr('Не удалось загрузить. Откройте карту на osu! и импортируйте .osz'))}
    finally{working=null;get('importMap').disabled=false;render(true)}
  }
  get('year').onchange=()=>{get('stage').value='';options();render()}
  get('stage').onchange=get('mod').onchange=()=>render()
  get('onDisk').onclick=()=>{offline=!offline;options();render()}
  get('importMap').onclick=()=>install()
  get('downloads').onclick=()=>player.map('folder')
  return {prepare,show,tracks,options,active,decorate,index}
})()
