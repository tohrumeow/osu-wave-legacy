const {app,BrowserWindow,Tray,Menu,nativeImage,ipcMain,dialog,screen}=require('electron')
const fs=require('node:fs'),path=require('node:path')
const createLibrary=require('./library.cjs')
const {pathToFileURL}=require('node:url')
const join=path.join
let win,tray,view='full',fullBounds,roots
let pill,pillReady=false,detachBar,customCursor=true
let barMode='auto'
let media={label:'osu!wave',playing:false,speed:'nm',volume:40}
let menuKey
const library=createLibrary(()=>send('sync'))
const config=join(app.getPath('userData'),'folders.json')
const cache=join(app.getPath('userData'),'library-v1.json')
function logo(){
  const file=join(__dirname,'..','wave.png')
  return nativeImage.createFromPath(fs.existsSync(file)?file:join(__dirname,'..','dist','wave.png'))
}
function mode(next){
  if(next==='bar'){
    showBar()
    win.hide()
    return
  }
  if(win.isMinimized())win.restore()
  if(view===next)return win.show()
  if(view==='full')fullBounds=win.getBounds()
  view=next
  win.setMinimumSize(1,1)
  win.setResizable(true)
  win.setAlwaysOnTop(false)
  if(next==='mini'){
    const {x,y,width,height}=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
    win.setBounds({x:x+width-438,y:y+height-168,width:420,height:150})
    win.setResizable(false)
  }else{
    win.setBounds(fullBounds)
    win.setMinimumSize(820,550)
  }
  win.show()
  if(next==='mini')win.setAlwaysOnTop(true,'floating')
}
function send(action,value){
  if(win && !win.isDestroyed())win.webContents.send('action',action,value)
}

function showBar(){
  if(barMode==='off')return send('taskbar',true)
  barMode='visible'
  syncBar()
  updateTray()
}
function stopProbe(){
  detachBar?.()
  detachBar=null
}

// Keep playback and library in the original window. Start the lightweight
// controller and the geometry probe only when the capsule is actually needed.
function syncBar(){
  if(barMode!=='visible'){
    if(pill && !pill.isDestroyed())pill.destroy()
    return
  }
  if(!pill){
    pill=new BrowserWindow({width:162,height:32,minWidth:1,minHeight:1,show:false,frame:false,resizable:false,
      focusable:false,skipTaskbar:true,hasShadow:false,thickFrame:false,roundedCorners:false,
      transparent:true,backgroundColor:'#00000000',
      webPreferences:{preload:join(__dirname,'pill-preload.cjs'),sandbox:true}})
    pill.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    pill.webContents.on('will-navigate',e=>e.preventDefault())
    pill.webContents.once('did-finish-load',()=>{pillReady=true;syncBar()})
    pill.on('closed',()=>{
      stopProbe()
      pillReady=false
      pill=null
    })
    pill.loadFile(join(__dirname,'pill.html'))
  }
  if(pillReady){
    pill.webContents.send('media',{...media,customCursor})
    detachBar??=require('./taskbar.cjs').attach(pill,screen)
  }
}
ipcMain.on('pill',(event,id,value)=>{
  if(event.sender!==pill?.webContents)return
  if(['play','prev','next'].includes(id))send(id)
  if(id==='volume' && Number.isInteger(value) && value>=0 && value<=100)send(id,value)
  if(id==='full'||id==='mini')mode(id)
  if(id==='hide')send('taskbar',false)
  if(id==='menu')tray.popUpContextMenu()
})
ipcMain.on('appearance',(_,enabled,cursor)=>{
  customCursor=cursor
  if(!enabled)barMode='off'
  else if(barMode==='off')barMode='visible'
  syncBar()
  updateTray()
})
function status(_,state){
  media=state
  media.label=String(media.label||'osu!wave').slice(0,120)
  // Leave the play control available on pause. Hiding it is persistent.
  if(media.playing && barMode==='auto')barMode='visible'
  syncBar()
  updateTray()
}
function updateTray(){
  const {label,playing,speed}=media
  const key=JSON.stringify([label,playing,speed,barMode])
  if(key===menuKey)return
  menuKey=key
  tray.setToolTip(label)
  tray.setContextMenu(Menu.buildFromTemplate([
    {label,enabled:false},
    ...[['Назад','prev'],[playing?'Пауза':'Играть','play'],['Дальше','next']].map(([label,id])=>({label,click:()=>send(id)})),
    {type:'separator'},
    ...[['HT   ×0,75','ht'],['Обычная   ×1','nm'],['DT   ×1,5','dt'],['NC   ×1,5','nc']].map(([label,id])=>({
      label,type:'radio',checked:(speed||'nm')===id,click:()=>send(id)
    })),
    {type:'separator'},{label:'Библиотека',click:()=>mode('full')},
    {label:'Мини-плеер',click:()=>mode('mini')},
    barMode==='visible'
      ? {label:'Скрыть с панели задач',click:()=>send('taskbar',false)}
      : {label:'Показать на панели задач',click:showBar},
    {label:'Оставить только капсулу',click:()=>mode('bar')},
    {type:'separator'},{label:'Выход',click:()=>app.quit()}
  ]))
}
ipcMain.handle('library',async(_,action)=>{
  if(action==='cache')return library.restore(roots,cache)
  if(action==='add'){
    const result=await dialog.showOpenDialog(win,{title:'Папка Songs или папка с client.realm',properties:['openDirectory']})
    if(result.canceled)return
    roots=[...new Set([...roots,...result.filePaths])]
  }else if(Number.isInteger(action) && action>=0) roots.splice(action,1)
  if(action!=='auto')fs.writeFileSync(config,JSON.stringify(roots))
  const result=await library.refresh(roots,action==='auto')
  if(result && !result.errors.length)await library.save(roots,cache).catch(()=>{})
  return result
})
ipcMain.handle('wallpaper',async()=>{
  const result=await dialog.showOpenDialog(win,{title:'Фон мини-плеера',properties:['openFile'],
    filters:[{name:'Изображения',extensions:['png','jpg','jpeg','webp']}]})
  if(result.canceled)return
  return pathToFileURL(result.filePaths[0]).href
})
ipcMain.handle('preview',async(_,id)=>{
  if(!/^\d{1,10}$/.test(id))return
  const url='https://osu.ppy.sh/beatmapsets/'+id
  const html=await (await fetch(url,{signal:AbortSignal.timeout(9000)})).text()
  for(const [,body] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)){
    if(!body.includes('"preview_url"'))continue
    const data=JSON.parse(body)
    if(data.id===Number(id) && data.preview_url)return {
      artist:data.artist,title:data.title,mapper:data.creator,source:'превью',
      audio:'https://b.ppy.sh/preview/'+id+'.mp3',
      cover:'https://assets.ppy.sh/beatmaps/'+id+'/covers/cover.jpg'
    }
  }
})
ipcMain.on('status',status)
ipcMain.on('window',(_,cmd)=>{
  if(cmd==='mini')mode(view==='mini'?'full':'mini')
  if(cmd==='bar'||cmd==='full')mode(cmd)
  if(cmd==='hide')win.hide()
  if(cmd==='min')win.minimize()
  if(cmd==='quit')app.quit()
})
if(!app.requestSingleInstanceLock())app.quit()
else app.whenReady().then(()=>{
  const icon=logo()
  try{roots=JSON.parse(fs.readFileSync(config,'utf8'))}
  catch{roots=[join(app.getPath('appData'),'osu'),join(process.env.LOCALAPPDATA,'osu!','Songs')].filter(p=>fs.existsSync(p))}
  win=new BrowserWindow({width:1160,height:760,minWidth:820,minHeight:550,frame:false,icon,
    backgroundColor:'#141416',webPreferences:{preload:join(__dirname,'preload.cjs'),sandbox:true,backgroundThrottling:false}})
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.on('closed',()=>{stopProbe();library.close();app.quit()})
  tray=new Tray(icon)
  tray.on('click',()=>mode(win.isVisible() && view==='full'?'mini':'full'))
  updateTray()
  app.on('second-instance',()=>mode('full'))
  win.loadFile(join(__dirname,'index.html'))
})
