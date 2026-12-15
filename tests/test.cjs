const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const scan=require('../src/scan.cjs')
test('stable: group difficulties, skip missing files and paths outside the map',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'beatloop-test-'))
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
  const folder=path.join(root,'Songs','123')
  fs.mkdirSync(folder,{recursive:true})
  const put=(name,data='')=>fs.writeFileSync(path.join(folder,name),data)
  put('audio file.mp3')
  put('фон.jpg')
  put('../outside.mp3')
  for(const [i,name] of ['audio file.mp3','audio file.mp3','missing.mp3','../outside.mp3'].entries()){
    put(i+'.osu','[General]\r\nAudioFilename: '+name+'\r\n[Metadata]\r\nTitle:Звук\r\nArtist:Artist\r\nCreator:me\r\n[Events]\r\n0,0,"фон.jpg",0,0')
  }
  const {tracks,errors}=scan([root,path.join(root,'Songs')])
  assert.deepEqual(errors,[])
  assert.ok(tracks[0].added>0)
  assert.ok(['0.osu','1.osu'].includes(path.basename(tracks[0].map)))
  assert.deepEqual(tracks.map(({added,map,...track})=>track),[{audio:path.join(folder,'audio file.mp3'),cover:path.join(folder,'фон.jpg'),title:'Звук',artist:'Artist',mapper:'me',source:'stable'}])
})
test('unavailable folders return warnings',()=>assert.equal(scan(['missing-example-folder']).errors.length,1))


const watchLibrary=require('../src/watch.cjs')
const createLibrary=require('../src/library.cjs')

for(const type of ['stable','lazer']){
  test(type+': notify once for a burst of file writes and stop when disconnected',async t=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'beatloop-watch-'))
    const sub=path.join(root,type==='stable'?'Songs':'files')
    const db=path.join(root,'client.realm')
    fs.mkdirSync(sub)
    if(type==='lazer')fs.writeFileSync(db,'')
    let changes=0
    const stop=watchLibrary(root,()=>changes++,{quiet:80,maxWait:500})
    t.after(()=>{stop();fs.rmSync(root,{recursive:true,force:true})})
    const write=()=>{
      if(type==='lazer')fs.appendFileSync(db,'import')
      else fs.appendFileSync(path.join(sub,'map.osu'),'[General]')
    }
    write()
    write()
    const wait=ms=>new Promise(r=>setTimeout(r,ms))
    for(let i=0;i<30 && !changes;i++)await wait(50)
    assert.equal(changes,1)
    if(type==='lazer'){
      fs.writeFileSync(path.join(sub,'hash'),'audio')
      await wait(250)
      assert.equal(changes,2)
    }
    stop()
    write()
    await wait(200)
    assert.equal(changes,type==='lazer'?2:1)
  })
}

test('sync only dirty sources, retain tracks during read failure, clean up removed folders',async t=>{
  const roots=['lazer','stable']
  const callbacks=new Map()
  let failed=false,reads
  const library=createLibrary(()=>{}, async changed=>{
    reads=changed
    return changed.map(root=>failed ? {errors:['locked']} :
      {tracks:[{audio:path.resolve(root,'song.mp3')}],errors:[]})
  },(root,mark)=>{
    callbacks.set(root,()=>mark(root))
    return ()=>callbacks.delete(root)
  })
  t.after(library.close)
  const initial=await library.refresh(roots)
  assert.equal(initial.tracks.length,2)
  assert.equal(await library.refresh(roots,true),undefined)
  callbacks.get('lazer')()
  failed=true
  const retry=await library.refresh(roots,true)
  assert.deepEqual(reads,['lazer'])
  assert.deepEqual(retry.tracks,initial.tracks)
  assert.deepEqual(retry.errors,['locked'])
  failed=false
  assert.equal((await library.refresh(['stable'])).tracks.length,1)
  assert.equal(callbacks.has('lazer'),false)
})
test('lazer: import from a live synthetic Realm while it stays open',{timeout:20000},async t=>{
  const {fork}=require('node:child_process')
  const {once}=require('node:events')
  const fixture=fork(path.join(__dirname,'fixture.cjs'))
  const waitForChange=Promise.withResolvers()
  const library=createLibrary(waitForChange.resolve)
  t.after(()=>{
    library.close()
    if(fixture.connected)fixture.disconnect()
  })
  const [root]=await Promise.race([
    once(fixture,'message'),
    once(fixture,'exit').then(()=>{throw Error('Fixture stopped early')})
  ])
  const empty=await library.refresh([root])
  assert.deepEqual(empty.errors,[])
  assert.equal(empty.tracks.length,0)
  fixture.send('add')
  await waitForChange.promise
  const result=await library.refresh([root],true)
  assert.deepEqual(result.errors,[])
  assert.equal(result.tracks.length,1)
  assert.equal(result.tracks[0].title,'Fixture')
  assert.ok(result.tracks[0].added>0)
})
const {placement,contentBox}=require('../src/taskbar.cjs')
const {parseTiming,nextHit}=require('../src/nightcore.js')

test('Windows icon frames have a transparent surround, dark disc, white play symbol and pink rim',()=>{
  const bitmap=require('../scripts/mark.cjs')
  for(const size of [16,24,32,64,256]){
    const bytes=bitmap(size)
    assert.equal(bytes.length,size*size*4)
    assert.equal(bytes[3],0)
    let pink=0,disc=0,white=0
    for(let i=0;i<bytes.length;i+=4){
      const [b,g,r,a]=bytes.subarray(i,i+4)
      if(a>180 && r>b && b>g && r-g>40)pink++
      if(a===255 && Math.max(r,g,b)<90)disc++
      if(a===255 && Math.min(r,g,b)>240)white++
    }
    assert.ok(pink>size*size*.05 && disc>size*size*.2 && white>size*size*.03)
  }
})

test('taskbar uses space left of the notification area and fits smaller gaps',()=>{
  const display={bounds:{x:0,y:0,width:1920,height:1080},workArea:{x:0,y:0,width:1920,height:1032}}
  assert.deepEqual(placement(display,{x:1181,y:1032,width:513,height:48}),
    {x:1524,y:1040,width:162,height:32})
  assert.equal(placement(display,{x:1440,y:1032,width:150,height:48}).width,134)
  const short=placement({...display,workArea:{...display.workArea,height:1050}},{x:1181,y:1050,width:513,height:30})
  assert.equal(short.height,26)
  assert.equal(short.y,1052)
  for(const gap of [null,{x:1630,y:1032,width:120,height:48}]){
    const box=placement(display,gap)
    assert.ok(box.y+box.height<=display.workArea.height)
  }
})
test('visible capsule stays centred between the desktop and screen edge at different scales',()=>{
  for(const height of [30,39,40,47,48,60]){
    const display={bounds:{x:0,y:0,width:1536,height:864},workArea:{x:0,y:0,width:1536,height:864-height}}
    const gap={x:915,y:864-height,width:389,height}
    const target=placement(display,gap)
    for(const host of [target,{x:target.x-4,y:target.y-5,width:target.width+8,height:target.height+7}]){
      const rect=contentBox(target,host)
      assert.equal(host.x+rect.left+rect.width,gap.x+gap.width-8)
      assert.ok(Math.abs(host.y+rect.top+rect.height/2-(gap.y+height/2))<=.5)
    }
  }
})
test('NC skips inherited points, resets on tempo changes and follows seeks',()=>{
  const grid=parseTiming('[TimingPoints]\r\n100,500,4,0,0,100,1,0\r\n200,-50,4,0,0,90,0,0\r\n1500,250,3,1,0,90,1,0\r\n[HitObjects]\r\n50,60,1')
  assert.equal(grid.length,2)
  assert.deepEqual(nextHit(grid,0),{time:100,kick:true,crash:true})
  assert.deepEqual(nextHit(grid,101),{time:600,kick:false,crash:false})
  assert.deepEqual(nextHit(grid,1300),{time:1500,kick:true,crash:true})
  assert.deepEqual(nextHit(grid,2250),{time:2250,kick:true,crash:false})
  assert.deepEqual(nextHit(grid,4500),{time:4500,kick:true,crash:true})
  assert.equal(nextHit([],0),undefined)
})
test('warm start loads saved tracks, respects folder changes and reconciles new imports',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'beatloop-index-'))
  const file=path.join(dir,'library.json')
  let title='First'
  const open=()=>createLibrary(()=>{},async()=>[{errors:[],tracks:[{audio:path.join(dir,'x.mp3'),title}]}],()=>()=>{})
  const first=open(),second=open()
  t.after(()=>{first.close();second.close();fs.rmSync(dir,{recursive:true,force:true})})
  assert.equal(await first.restore([dir],file),undefined)
  await first.refresh([dir])
  await first.save([dir],file)
  assert.equal(await second.restore([],file),undefined)
  title='Changed'
  assert.equal((await second.restore([dir],file)).tracks[0].title,'First')
  assert.equal((await second.refresh([dir])).tracks[0].title,'Changed')
})
