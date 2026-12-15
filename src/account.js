const account=(()=>{
  let profile=JSON.parse(localStorage.osuProfile||'null'),syncing=false
  const stats=JSON.parse(localStorage.listening||'{"tracks":{},"days":{},"modes":{}}')
  let state,dirty=false,previous=0
  const local=()=>filter==='profile'&&!$('landing').hidden
  function save(){
    if(!dirty)return
    localStorage.listening=JSON.stringify(stats)
    dirty=false
  }
  function baseline(){
    if(!state)return
    state.now=performance.now()
    state.position=audio.currentTime
  }
  function reset(){
    state={seconds:0,counted:false}
    baseline()
  }
  function tick(){
    if(!state||!current||current.source==='превью'||audio.paused||audio.seeking||!Number.isFinite(audio.duration))return
    if(audio.loop&&state.position>audio.duration-1&&audio.currentTime<1&&state.position>audio.currentTime)reset()
    const sample=music.sample(state,audio.currentTime,performance.now(),audio.playbackRate,audio.duration)
    if(!sample)return
    music.record(stats,current,sample.seconds,sample.played,speed)
    dirty=true
    if(sample.played||performance.now()-previous>5000){
      previous=performance.now()
      save()
      if(local()&&!$('landing').matches(':focus-within'))render(true)
    }
  }
  function disconnect(){
    profile=null
    localStorage.removeItem('osuProfile')
    render(true)
  }
  async function sync(key,manual){
    if(syncing)return
    syncing=true
    const form=$('connect').querySelector('form')
    form.querySelector('button').disabled=true
    $('linkStatus').textContent=tr('Синхронизация…')
    if(local())render(true)
    try{
      const data=await player.profile(key)
      if(!data)throw Error()
      localStorage.osuProfile=JSON.stringify(data)
      profile=data
      if(manual)$('connect').close()
      if(manual)toast(tr('Профиль обновлён'))
    }catch{
      const message=tr('Проверьте ник и соединение. Профиль не удалось загрузить.')
      if($('connect').open)$('linkStatus').textContent=message
      else if(manual)toast(message)
    }finally{
      syncing=false
      form.querySelector('button').disabled=false
      if(local())render(true)
    }
  }
  function init(){
    $('connect').querySelector('form').onsubmit=e=>{
      e.preventDefault()
      sync($('username').value,true)
    }
    if(profile&&Date.now()-profile.updated>86400000)sync(String(profile.id),false)
    audio.addEventListener('seeking',()=>{
      if(audio.loop&&state?.position>audio.duration-1&&audio.currentTime<0.15)reset()
      else baseline()
    })
    for(const event of ['playing','seeked','ratechange'])audio.addEventListener(event,baseline)
    audio.addEventListener('timeupdate',tick)
    audio.addEventListener('pause',save)
    window.addEventListener('beforeunload',save)
  }
  function duration(seconds){
    const value=(n,unit)=>new Intl.NumberFormat(language(),{style:'unit',unit,unitDisplay:'short'}).format(n)
    if(seconds<60)return value(Math.floor(seconds),'second')
    const m=Math.floor(seconds/60)
    if(m<60)return value(m,'minute')
    return value(Math.floor(m/60),'hour')+' '+value(m%60,'minute')
  }
  function draw(root,open){
    const hero=tag('div','','profileHero')
    if(profile?.banner){
      const cover=new Image()
      cover.className='profileCover'
      cover.alt=''
      cover.src=profile.banner
      cover.onerror=()=>cover.remove()
      hero.append(cover)
    }
    const avatar=tag('div','','avatar')
    avatar.innerHTML=icon('user')
    if(profile){
      const photo=new Image()
      photo.alt=''
      photo.src=profile.avatar
      photo.onload=()=>avatar.replaceChildren(photo)
    }
    const name=tag('div','','identity')
    name.append(tag('h2',profile?.username||tr('Мой профиль')))
    hero.append(avatar,name)
    if(profile){
      const updated=new Date(profile.updated).toLocaleString(language(),{dateStyle:'short',timeStyle:'short'})
      name.append(tag('small',syncing?tr('Синхронизация…'):tr('Обновлено')+' '+updated))
      const refresh=tournaments.button('refresh','Обновить профиль',()=>sync(String(profile.id),true))
      const unlink=tournaments.button('unlink','Отключить профиль',disconnect)
      refresh.disabled=unlink.disabled=syncing
      hero.append(refresh,unlink)
    }else{
      const link=tag('button',tr('Подключить osu!'),'linkProfile')
      link.onclick=()=>{$('linkStatus').textContent='';$('connect').showModal();$('username').focus()}
      name.append(link)
    }
    root.append(hero)
    if(profile){
      const links=tag('div','','osuLists')
      for(const [name,shape,songs] of [['Избранное osu!','heart',profile.favorites],['Часто играемые','cup',profile.played]]){
        const b=tag('button',tr(name))
        b.insertAdjacentHTML('afterbegin',icon(shape))
        b.append(tag('span',String(songs.length)))
        b.onclick=()=>open({name,songs})
        links.append(b)
      }
      root.append(links)
    }
    const songs=Object.values(stats.tracks).sort((a,b)=>b.plays-a.plays||b.time-a.time)
    const total=songs.reduce((n,t)=>n+t.time,0)
    const plays=songs.reduce((n,t)=>n+t.plays,0)
    const number=n=>n.toLocaleString(language())
    const summary=tag('div','','totals')
    for(const [label,value] of [['Время прослушивания',duration(total)],['Прослушивания',number(plays)],['Треки',number(songs.length)]]){
      const field=tag('div')
      field.append(tag('b',value),tag('small',tr(label)))
      summary.append(field)
    }
    root.append(summary)
    const days=Array.from({length:7},(_,i)=>{
      const date=new Date()
      date.setDate(date.getDate()-6+i)
      return {date,time:stats.days[music.day(date)]||0}
    })
    const highest=Math.max(1,...days.map(d=>d.time))
    const graph=tag('div','','listeningGraph')
    const label=tag('h3',tr('За 7 дней'))
    label.append(tag('span',duration(days.reduce((n,d)=>n+d.time,0))))
    const bars=tag('div','','days')
    for(const {date,time} of days){
      const col=tag('div'),bar=tag('i')
      col.title=date.toLocaleDateString(language())+' · '+duration(time)
      bar.style.height=Math.round(51*time/highest)+'px'
      col.append(bar,tag('small',date.toLocaleDateString(language(),{weekday:'short'})))
      bars.append(col)
    }
    graph.append(label,bars)
    root.append(graph)
    const modes=Object.entries(stats.modes).sort((a,b)=>b[1]-a[1])
    const favorite=songs.find(t=>fav.has(music.key(t)))
    if(modes.length){
      const artists=new Map()
      for(const t of songs)if(t.artist)artists.set(t.artist,(artists.get(t.artist)||0)+t.time)
      const best=[...artists].sort((a,b)=>b[1]-a[1])[0]
      const details=tag('div','','facts')
      const mode=modes[0][0]
      for(const [label,value] of [['Исполнитель',best?.[0]],['Любимый режим',mode==='nm'?'1×':mode.toUpperCase()],['В топе любимых',favorite?.title]]){
        if(!value)continue
        const line=tag('div')
        line.append(tag('small',tr(label)),tag('b',value))
        line.title=value
        details.append(line)
      }
      root.append(details)
    }
    root.append(tag('h3',tr('Чаще всего слушаю')))
    const resolve=music.index(all)
    if(!songs.length)root.append(tag('p',tr('Включите полный трек. Здесь появится ваша история прослушивания.')))
    const playable=songs.map(resolve).filter(Boolean)
    for(const row of songs.slice(0,20)){
      const track=resolve(row)
      const button=tag('button','','ranking')
      const thumb=tag('span','','thumb')
      if(track?.cover){
        const img=new Image()
        img.alt=''
        img.src=track.cover
        img.onerror=()=>img.remove()
        thumb.append(img)
      }
      const meta=tag('div','','meta')
      meta.append(tag('div',row.title),tag('small',row.artist))
      button.append(thumb,meta,tag('small',duration(row.time)),tag('b','×'+number(row.plays)))
      button.disabled=!track
      button.onclick=()=>{queue=playable;historyStack=[];select(track,true)}
      root.append(button)
    }
    root.append(tag('p',tr('Прослушивание засчитывается через 30 секунд или половину короткого трека. Превью не учитываются.')))
  }
  return {draw,init,reset,tick}
})()
