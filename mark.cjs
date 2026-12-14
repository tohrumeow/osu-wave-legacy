// Rasterize the wave mark at native tray and Windows icon resolutions.
function bitmap(size){
  const pixels=Buffer.alloc(size*size*4)
  const bars=[[29,58,70],[46,45,83],[63,32,96],[80,49,79],[98,39,66]]
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
    const p=(row*size+col)*4
    let white=0,rose=0
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=(col+(i+.5)/4)/size*128,y=(row+(j+.5)/4)/size*128
      const r=Math.hypot(x-64,y-64)
      if(r>63)continue
      if(r>54 || Math.hypot(x-98,y-82)<5.6 ||
         bars.some(([cx,a,b])=>Math.hypot(x-cx,Math.max(a-y,0,y-b))<5))white++
      else rose++
    }
    const t=row/size
    for(const [k,c] of [175-33*t,116-49*t,255-18*t].entries())
      pixels[p+k]=Math.round((255*white+c*rose)/16)
    pixels[p+3]=Math.round(255*(white+rose)/16)
  }
  return pixels
}

module.exports=bitmap
if(require.main===module){
  const sizes=[16,32,48,64,128,256]
  const header=Buffer.alloc(6+16*sizes.length)
  header.writeUInt16LE(1,2)
  header.writeUInt16LE(sizes.length,4)
  let offset=header.length
  const frames=sizes.map((n,i)=>{
    const data=bitmap(n)
    const stride=n*4
    const frame=Buffer.alloc(40+n*stride+n*Math.ceil(n/32)*4)
    frame.writeUInt32LE(40,0)
    frame.writeUInt32LE(n,4)
    frame.writeUInt32LE(n*2,8)
    frame.writeUInt16LE(1,12)
    frame.writeUInt16LE(32,14)
    frame.writeUInt32LE(n*stride,20)
    for(let y=0;y<n;y++)data.copy(frame,40+(n-1-y)*stride,y*stride,(y+1)*stride)
    const entry=6+i*16
    header[entry]=header[entry+1]=n%256
    header.writeUInt16LE(1,entry+4)
    header.writeUInt16LE(32,entry+6)
    header.writeUInt32LE(frame.length,entry+8)
    header.writeUInt32LE(offset,entry+12)
    offset+=frame.length
    return frame
  })
  require('node:fs').writeFileSync('dist/beatloop.ico',Buffer.concat([header,...frames]))
}
