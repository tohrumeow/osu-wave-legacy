const {app,BrowserWindow,Tray,Menu,nativeImage,ipcMain,dialog,screen}=require('electron')
const fs=require('node:fs'),path=require('node:path')
const createLibrary=require('./library.cjs')
const {pathToFileURL}=require('node:url')
const join=path.join
let win,tray,view='full',fullBounds,roots,detachBar
const library=createLibrary(()=>send('sync'))
const config=join(app.getPath('userData'),'folders.json')
const cache=join(app.getPath('userData'),'library-v1.json')
function logo(){
  return nativeImage.createFromBitmap(require('./mark.cjs')(64),{width:64,height:64})
}
function mode(next){
  if(view==='full')fullBounds=win.getBounds()
  detachBar?.()
  detachBar=null
  view=next
  const bar=next==='bar'
  if(win.isMinimized())win.restore()
  if(bar)win.hide()
  win.setMinimumSize(1,1)
  win.setResizable(true)
  win.setFocusable(!bar)
  win.setSkipTaskbar(bar)
  win.setAlwaysOnTop(false)
  win.setHasShadow(!bar)
  if(bar){
    win.setResizable(false)
    detachBar=require('./taskbar.cjs').attach(win,screen)
    return
  }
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
function send(action){
  if(win && !win.isDestroyed())win.webContents.send('action',action)
}
function status(_,label,playing,speed){
  label=String(label||'osu!wave').slice(0,120)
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
    {label:'На панели задач',click:()=>mode('bar')},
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
  if(cmd==='menu')tray.popUpContextMenu()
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
  win.on('closed',()=>{detachBar?.();library.close();app.quit()})
  tray=new Tray(icon)
  tray.on('click',()=>mode(view==='bar'?'full':'mini'))
  status()
  app.on('second-instance',()=>mode('full'))
  win.loadFile(join(__dirname,'index.html'))
})
