'use strict';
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
  function triangle(a,b,c,col,w,h) {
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
        data[k]=col[0];data[k+1]=col[1];data[k+2]=col[2];data[k+3]=255;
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
      triangle(f[0],f[1],f[2],f[3],w,h);
    }
    ctx.putImageData(rgba,0,0,0,0,w,h);
    c.save();c.resetTransform();c.imageSmoothingEnabled=true;
    c.drawImage(scratch,0,0,w,h,x0,y0,width,height);
    c.restore();
  };
})();
