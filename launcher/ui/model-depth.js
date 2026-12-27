'use strict';
// The packer bakes this same set of material maps into the game atlas.
// The launcher and web store only calculate the tiles currently in view.
globalThis.RebackOrbTexture=(()=>{
  const cache=[];
  const palettes=['EC0016 FF4206','FF1035 FF9D09','C00800 FF5A02','D62402 FFC818','B20026 FF1468',
    '4521C2 FBB1FF','9F4817 FFE394','005CCB 49FCFF','008D58 D6FF39','0D1757 608CFF',
    '00988B 6DFAFF','D11A66 FFA3CF','EF4B01 FFDF30','4E16A3 C18EFF','1939CB 05FFFF',
    'BD4A7D FFDEE0','058778 91FFF7','BD1409 FFA00B','5124B0 FB5BFF','2469D1 D5FFFF'];
  return id=>{
    if(cache[id])return cache[id];
    const tile=new Uint8ClampedArray(80*80*4);
    const [a,b]=(palettes[id]||'FFFFFF FFFFFF').split(' ').map(s=>s.match(/../g).map(k=>parseInt(k,16)));
    const {sin,cos,hypot,atan2,exp,abs,pow,max,min}=Math;
    const gauss=x=>exp(-x*x);
    for(let j=0;j<80;j++)for(let i=0;i<80;i++){
      const x=(i-39.5)/39.5,y=(j-39.5)/39.5,r=hypot(x,y),t=atan2(y,x);
      const grain=sin((i*15.37+j*4.91+id)*31.293)*.027;
      const offset=4*(i+80*j);
      if(id>=20){
        const vein=sin(14*x+3*sin(y*8)+y*16+1.6*cos(9*x));
        const brush=sin(137*y+8*x)*.032+cos(81*y-31*x)*.018;
        const stripe=gauss((y+.47*x+.31)*7);
        const l=id===20?.84+.1*vein+.07*sin(8*t+28*r)+.08*stripe:
          id===21?.76+brush+.22*stripe+.095*sin(9*y+4*x):
          id===22?.78+.13*vein+.16*gauss(vein*6)+.14*stripe:
          .9+.07*cos(9*x)*cos(y*8)+brush;
        tile.fill(255*(l+grain),offset,offset+3);tile[offset+3]=255;continue;
      }
      const family=id%5,whirl=sin(5*t-10*r+1.15*cos(9*x+7*y)+id);
      const glass=sin(x*14+y*6+2.7*sin(x*5-y*8)+id*.8);
      const strands=sin(10*t+24*r+2.2*glass);
      const vein=gauss((glass+.21*strands)*5);
      let light=.22+.48*(1-r)+.22*whirl,hot=0;
      if(family===0){
        light+=.28*glass+.25*pow(max(0,strands),3);hot=.47*vein+.55*gauss((r-.61-.072*whirl)*20);
      }else if(family===1){
        light+=.33*cos(3*t-9*r)+.18*glass;hot=gauss((r-.53+.21*whirl)*16)+.28*vein;
      }else if(family===2){
        light+=.27*strands+.15*sin(t*34);hot=.76*gauss((r-.59)*12)+.26*vein;
        if(id===2&&hypot(x*3.1,y)<.52){hot=0;light=.015}
      }else if(family===3){
        light+=.23*Math.floor(4*sin(9*t+2*r))/4+.17*glass;hot=.74*vein+.46*gauss((r-.47)*21);
      }else{
        light+=.29*glass+.19*cos(11*y-4*t);hot=.21*whirl+.74*gauss(strands*5)*gauss((r-.58)*3);
      }
      const rim=gauss((r-.91)*19);
      const gloss=gauss((x+.41)*6)*gauss((y+.48+x*.28)*14)
        +.72*gauss((r-.76)*20)*gauss((t+2.13)*2.5)+.78*gauss((x-.48)*11)*gauss((y-.55)*12);
      for(let k=0;k<3;k++){
        tile[offset+k]=10+max(0,light+grain)*a[k]+max(0,hot+.6*rim)*b[k]+244*gloss+(k===2?16:0);
      }
      tile[offset+3]=255;
    }
    return cache[id]=tile;
  };
})();
// A single scratch surface for all cards. The two preview hosts share this file.
// X and Y are projected model coordinates. Higher Z is closer to the viewer.
globalThis.RebackModelDepth = (() => {
  let scratch, ctx, rgba, depth;
  function reserve(w,h) {
    if (scratch && scratch.width>=w && scratch.height>=h) return;
    scratch=document.createElement('canvas');
    scratch.width=Math.max(rgba?.width||0,Math.ceil(w/64)*64);
    scratch.height=Math.max(rgba?.height||0,Math.ceil(h/64)*64);
    ctx=scratch.getContext('2d');
    rgba=ctx.createImageData(scratch.width,scratch.height);
    depth=new Float32Array(scratch.width*scratch.height);
  }
  function triangle(a,b,c,col,w,h,material) {
    const stride=rgba.width, data=rgba.data;
    const ax=a[0],ay=a[1],az=a[2];
    let bx=b[0]-ax,by=b[1]-ay,cx=c[0]-ax,cy=c[1]-ay;
    const det=bx*cy-cx*by;
    if (Math.abs(det)<1e-8) return;
    const x0=Math.max(0,Math.floor(Math.min(ax,b[0],c[0])));
    const x1=Math.min(w,Math.ceil(Math.max(ax,b[0],c[0])));
    const y0=Math.max(0,Math.floor(Math.min(ay,b[1],c[1])));
    const y1=Math.min(h,Math.ceil(Math.max(ay,b[1],c[1])));
    const dz1=b[2]-az,dz2=c[2]-az;
    bx/=det; by/=det; cx/=det; cy/=det;
    for(let y=y0;y<y1;y++) {
      let u=(x0+.5-ax)*cy-(y+.5-ay)*cx,v=(y+.5-ay)*bx-(x0+.5-ax)*by;
      for(let x=x0,i=y*stride+x0;x<x1;x++,i++,u+=cy,v-=by){
        if(u< -1e-7 || v< -1e-7 || u+v>1.0000001)continue;
        const z=az+u*dz1+v*dz2;
        if(z<depth[i])continue;
        depth[i]=z;
        const k=i*4;
        if(material){
          const [tile,x,y,dx,dy,ex,ey]=material;
          const sample=4*(Math.round(x+u*dx+v*ex)+80*Math.round(y+u*dy+v*ey));
          for(let channel=0;channel<3;channel++)data[k+channel]=col[channel]*tile[sample+channel]/255;
        }else{data[k]=col[0];data[k+1]=col[1];data[k+2]=col[2]}
        data[k+3]=255;
      }
    }
  }
  return function paint(c,faces) {
    if(!faces.length)return;
    const m=c.getTransform();
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for(const f of faces)for(let i=0;i<3;i++){
      const [x,y,z]=f[i],u=m.a*x+m.c*y+m.e,v=m.b*x+m.d*y+m.f;
      f[i]=[u,v,z];
      x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);
    }
    x0=Math.max(0,Math.floor(x0));y0=Math.max(0,Math.floor(y0));
    const width=Math.min(c.canvas.width,Math.ceil(x1))-x0;
    const height=Math.min(c.canvas.height,Math.ceil(y1))-y0;
    if(!(width>0&&height>0))return;
    const aa=Math.min(2,1024/Math.max(width,height),Math.sqrt(300000/(width*height)));
    const w=Math.ceil(aa*width),h=Math.ceil(aa*height);
    reserve(w,h);
    for(let i=0;i<h;i++){
      const start=i*rgba.width;
      depth.fill(-Infinity,start,start+w);
      rgba.data.fill(0,start*4,(start+w)*4);
    }
    for(const f of faces){
      for(let j=0;j<3;j++){f[j][0]=(f[j][0]-x0)*w/width;f[j][1]=(f[j][1]-y0)*h/height}
      triangle(f[0],f[1],f[2],f[3],w,h,f[4]);
    }
    ctx.putImageData(rgba,0,0,0,0,w,h);
    c.save();c.resetTransform();c.imageSmoothingEnabled=true;
    c.drawImage(scratch,0,0,w,h,x0,y0,width,height);
    c.restore();
  };
})();

// Etched damascene and feather grain. Shared 80px material tiles are also baked by collection.cjs.
globalThis.RebackEtching=(()=>{
 const tiles=new Map();
 return id=>{
  if(tiles.has(id))return tiles.get(id);
  const a=new Uint8ClampedArray(80*80*4),{sin,cos,hypot,atan2,abs,exp}=Math,d=id%2;
  for(let y=0;y<80;y++)for(let x=0;x<80;x++){
   const u=(x-39.5)/39.5,v=(y-39.5)/39.5,r=hypot(u,v),p=atan2(v,u);
   const vein=sin(abs(u)*23+v*32+sin(v*12+id)*1.8);
   const ray=cos((4+id%7)*p+id*.53+r*3),grain=sin(198*x+337*y+id)*5;
   const channel=exp(-((sin(15*r+ray*1.6)*6)**2)),light=exp(-(((u+v*.54+.24)*7)**2));
   const g=199+grain+(d?23:9)*vein+13*ray+35*light+channel*(d?-45:26)+18*cos(r*8+id);
   a.set([g+7,g,d?g+10:g-4,255],4*(x+y*80));
  }
  tiles.set(id,a);return a;
 };
})();
