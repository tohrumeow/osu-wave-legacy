const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {join}=require('node:path')
const {existsSync}=require('node:fs')

// The widget floats over unused taskbar space. With a full tray, an
// auto-hidden bar or an unavailable geometry probe, stay above the work area.
function placement(display,gap){
  const area=display.workArea
  const bottom=display.bounds.y+display.bounds.height
  const width=gap && Math.floor(Math.min(162,gap.width-16))
  if(gap && width>=114 && gap.height>=29 && gap.height<=106 &&
    Math.abs(bottom-gap.y-gap.height)<=3 && bottom-area.y-area.height>=25){
    const height=Math.min(32,gap.height-4)
    return {x:Math.floor(gap.x+gap.width-width-8),y:Math.round(gap.y+(gap.height-height)/2),width,height}
  }
  return {x:area.x+area.width-170,y:area.y+area.height-38,width:162,height:32}
}

function capsule(width,height){
  const r=height/2
  return Array.from({length:height},(_,y)=>{
    const x=Math.round(r-Math.sqrt(r*r-(y+.5-r)**2))
    return {x,y,width:width-2*x,height:1}
  })
}
function attach(win,screen){
  const exe=join(__dirname,'bar-metrics.exe')
  const child=spawn(existsSync(exe)?exe:join(__dirname,'dist','bar-metrics.exe'),[],{windowsHide:true})
  let last='missing',closed=false
  function position(line){
    if(closed||win.isDestroyed())return
    last=line
    if(line==='fullscreen')return win.hide()
    const [x,y,right,bottom,covered]=line.split(' ').map(Number)
    const gap=right>x && bottom>y ? screen.screenToDipRect(null,{x,y,width:right-x,height:bottom-y}):null
    const rect=placement(screen.getPrimaryDisplay(),gap)
    win.setBounds(rect)
    win.setShape(capsule(rect.width,rect.height))
    // On Windows a hidden window can lose its topmost flag when shown.
    if(!win.isVisible())win.showInactive()
    if(!win.isAlwaysOnTop()||covered){
      win.setAlwaysOnTop(true,'screen-saver')
      win.moveTop()
    }
  }
  const relayout=()=>position(last)
  const lines=createInterface({input:child.stdout})
  lines.on('line',position)
  child.once('error',()=>position('missing'))
  child.once('exit',()=>position('missing'))
  const timer=setTimeout(()=>{if(last==='missing')relayout()},1400)
  screen.on('display-metrics-changed',relayout)
  return ()=>{
    closed=true
    clearTimeout(timer)
    screen.off('display-metrics-changed',relayout)
    if(!win.isDestroyed())win.setShape([])
    lines.close()
    child.stdin.end()
  }
}

module.exports={attach,placement}
