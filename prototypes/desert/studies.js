// Each field defines distance to a moving front, lighting, and edge softness.
// The back of the storm follows the same route, exposing the second page.
const {sin,cos,abs,sqrt,atan2,floor,max,min,exp} = Math;
const clamp = x => max(0,min(1,x));
const mix = (a,b,t) => a+(b-a)*t;
const random = new Float32Array(256*256);
for(let i=0;i<random.length;i++) random[i]=Math.random()-.5;
function noise(x,y) {
  const u=floor(x),v=floor(y),a=u&255,b=(u+1)&255,r=(v&255)*256,s=((v+1)&255)*256;
  let f=x-u,g=y-v;
  f*=f*(3-2*f); g*=g*(3-2*g);
  return mix(mix(random[r+a],random[r+b],f),mix(random[s+a],random[s+b],f),g);
}
function cloud(x,y) {
  return noise(x,y)+.52*noise(x*2.2,y*2.2)+.26*noise(x*5,y*5)+.13*noise(x*12,y*12);
}
const studies = [
  // Long asymmetric slip faces overtaking one another.
  ['Dune train', [85,35,19,255,209,136], (x,y,u,v,t,f,out)=>{
    const ridge=.27*x+.73*y+.09*sin(x*6+t*4)+.025*sin(13*x-t*7);
    const d=f-ridge;
    const crest=3.68*t-ridge+.062*sin(x*7-5*t);
    const face=(crest+.035*sin(x*14+t*7))*4;
    const slope=face-floor(face);
    out(d,.19+.69*slope**.6+.13*cos(x*5+t)+.22*exp(-abs(d)*70),.006);
  }],
  ['Haboob', [57,28,20,255,208,135], (x,y,u,v,t,f,out)=>{
    const haze=cloud(u*4-t*2,v*5+t*.6);
    const roll=cloud(u*10-t*7+haze*2,v*11+haze);
    const d=f-u+.24*haze+.11*roll;
    out(d,.48+.54*haze+.38*roll+.31*exp(-abs(d)*18)-.19*y,.103);
  }],
  // Fine strands of sand, each travelling at a different speed.
  ['Jetstream', [94,45,20,255,228,170], (x,y,u,v,t,f,out)=>{
    const lane=v+.065*sin(7*u-t*5)+.02*sin(18*u-12*t);
    const rush=noise(lane*32,t*3), hairs=noise(lane*200,u*7-t*17);
    const d=f-u+.42*rush+.18*hairs;
    out(d,.54+.5*rush+.53*hairs+.12*sin(lane*250)+.17*cos(9*u-t*13),.028);
  }],
  ['Dust devil', [62,24,12,255,198,111], (x,y,u,v,t,f,out)=>{
    const a=x-.5,b=y-.5,r=sqrt(a*a+b*b);
    const angle=atan2(b,a)-r*12+7*t;
    const swirl=sin(3*angle)*.15+sin(6*angle)*.045;
    const wake=cloud(6*r-t*2,cos(angle)*3+sin(angle));
    const d=f-(.65*u+.35*(1-r*1.5))+swirl+.11*wake;
    out(d,.46+.29*sin(angle*3)+.27*wake+.15*cos(65*r-14*t),.041);
  }],
  ['Gold dust', [123,62,15,255,237,150], (x,y,u,v,t,f,out)=>{
    const speck=noise(x*261+t*80,y*169+t*50);
    const patch=noise(x*14-t*6,y*12-t*3);
    const d=f-u+.62*speck+.3*patch;
    out(d,.5+.88*speck+.3*patch+.09*sin(v*12+t*9),.012);
  }],
  ['Slipstream', [104,40,16,255,219,158], (x,y,u,v,t,f,out)=>{
    const line=v+.19*sin(u*5-t*5)+.08*sin(8*u+v*5-t*6);
    const arc=sin(21*line+t*3);
    const d=f-u+.19*arc+.1*sin(42*line+t*6);
    out(d,.5+.21*arc+.22*cos(line*42+t*6)+.12*sin(line*125+t*18),.013);
  }],
  ['Eclipse', [31,19,16,255,170,73], (x,y,u,v,t,f,out)=>{
    const r=sqrt(x*x+y*y)/Math.SQRT2;
    const a=atan2(y,x);
    const d=f-r+.025*noise(a*65,t*8);
    const corona=exp(-abs(d)*34);
    out(d,.065+.12*cloud(x*5,y*5-t)+corona*(1.3+.6*noise(a*210,t*4))+.2*exp(-abs(d)*6),.009);
  }],
  ['Shale', [75,40,26,239,192,129], (x,y,u,v,t,f,out)=>{
    const a=x*20-y*3,b=y*13+x*2;
    const i=floor(a),j=floor(b),facet=a-i+b-j>1?1:0;
    const seed=noise(i+facet*53,j+facet*31);
    const d=f-u+.37*seed;
    out(d,.5+.46*seed+.17*facet+.15*sin(i*.7+j*.3-t*4),.018);
  }],
  ['Breakers', [91,44,22,255,231,186], (x,y,u,v,t,f,out)=>{
    // Separate plumes burst through the edge, expand and merge.
    let d=f-u-.1;
    for(let i=-1;i<=1;i++){
      const lane=floor(v*5)+i;
      const cy=(lane+.5)*.2+.04*sin(lane*9+t*5);
      const radius=.11+.075*cos(lane*3+t*8);
      const gap=v-cy;
      d=max(d,f-u+.12*sin(lane*7+t*5)+sqrt(max(0,radius*radius-gap*gap))-abs(gap)*.6);
    }
    const foam=cloud(u*19-t*12,v*25+t*4);
    d+=foam*.065;
    out(d,.42+.28*foam+.5*exp(-abs(d)*16)+.11*sin((d+(t>=.5?1.84:0))*35),.046);
  }],
  ['Whiteout', [178,112,63,255,249,222], (x,y,u,v,t,f,out)=>{
    const mist=cloud(u*2-t*1.5,v*3+sin(t*3+u*4)*.6);
    const d=f-u+.27*mist;
    out(d,.65+.38*mist+.2*sin(u*6-t*4),.32);
  }],
];

function renderer(canvas,width,height,preview) {
  const ctx=canvas.getContext('2d');
  const ratio=min(devicePixelRatio,(preview?390:1580)/max(width,height));
  const w=canvas.width=Math.round(width*ratio),h=canvas.height=Math.round(height*ratio);
  const field=document.createElement('canvas');
  const scale=min(1,(preview?224:540)/max(w,h));
  const fw=field.width=Math.ceil(w*scale),fh=field.height=Math.ceil(h*scale);
  const fog=field.getContext('2d'),frame=fog.createImageData(fw,fh);
  const dust=document.createElement('canvas');
  dust.width=dust.height=256;
  const dc=dust.getContext('2d'),tile=dc.createImageData(256,256);
  random.forEach((r,i)=>tile.data.set(r>0?[255,239,193,r*96]:[65,26,10,-r*96],4*i));
  dc.putImageData(tile,0,0);
  const texture=ctx.createPattern(dust,'repeat');
  const motes=Array.from({length:Math.ceil(w*h/115)},()=>({
    x:Math.random(),y:Math.random(),speed:.3+Math.random(),z:Math.random()
  }));
  return (id,t,reverse=false)=>{
    const [,palette,paint]=studies[id];
    const entering=t<.5;
    const f=(entering?t:t-.5)*3.68-.42;
    const cover=clamp(1-abs(t-.5)*22);
    const fade=clamp(min(t,1-t)*22);
    let k=0;
    function pixel(d,light,soft){
      const a=clamp(.5+(entering?d:-d)/soft);
      frame.data[k++]=mix(palette[0],palette[3],light);
      frame.data[k++]=mix(palette[1],palette[4],light);
      frame.data[k++]=mix(palette[2],palette[5],light);
      frame.data[k++]=255*fade*max(cover,a*a*(3-2*a));
    }
    for(let j=0;j<fh;j++){
      const y=1-j/fh;
      for(let i=0;i<fw;i++){
        const x=1-i/fw;
        paint(x,y,(x+y)/2,x-y,t,f,pixel);
      }
    }
    fog.putImageData(frame,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.save();
    if(reverse) ctx.setTransform(-1,0,0,-1,w,h);
    ctx.imageSmoothingEnabled=id!==4;
    ctx.drawImage(field,0,0,w,h);
    ctx.save();
    ctx.globalCompositeOperation='source-atop';
    ctx.globalAlpha=id===9?.32:.85;
    ctx.translate(-(w*t*.8)%256,-(h*t*.8)%256);
    ctx.fillStyle=texture;
    ctx.fillRect(0,0,w+256,h+256);
    ctx.restore();
    const count=id===4?motes.length:Math.ceil(motes.length*(id===2?.33:.1));
    for(let i=0;i<count;i++){
      const g=motes[i], travel=t*g.speed;
      const x=(g.x+travel)%1, y=(g.y+travel*.94+.025*sin(t*8+g.z*41)+1)%1;
      const dist=f-(id===6?sqrt(x*x+y*y)/Math.SQRT2:(x+y)/2);
      const falloff=clamp(1-abs(dist)/(id===4?.48:.23));
      if(!falloff) continue;
      ctx.globalAlpha=fade*(.2+.8*g.z)*falloff;
      ctx.fillStyle=g.z>.5?'#fff0b5':'#7c3712';
      const size=(preview?.45:1)*(.6+g.z**3*2.7);
      const px=(1-x)*w,py=(1-y)*h;
      ctx.fillRect(px,py,size,size);
      if(id===2 || (id===4 && g.z>.85)){
        const len=id===2?14:4;
        for(let s=1;s<len;s++){
          ctx.globalAlpha*=.84;
          ctx.fillRect(px+s*size,py+s*size*h/w,size,size*.65);
        }
      }
    }
    ctx.restore();
  };
}

const el=id=>document.getElementById(id);
const stage=el('stage'), grid=el('grid'), screens=document.querySelectorAll('iframe');
const sound=new Audio('../../public/storm.mp3');
sound.volume=.55;
const number=id=>String(id+1).padStart(2,'0');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let current=0, playing=false, animation, timer, hover, trigger, direction=false;
const duration=1450;
function showBlog(visible){
  screens[0].hidden=visible;
  screens[1].hidden=!visible;
}
function tour(value){
  playing=value;
  clearTimeout(timer);
  el('tour').textContent=playing?'Stop':'Play all';
}
function play(id,reverse=false,auto=false){
  if(stage.hidden){
    trigger=document.activeElement;
    stage.hidden=false;
    document.querySelector('main').inert=true;
    document.body.style.overflow='hidden';
    el('exit').focus({preventScroll:true});
  }
  cancelAnimationFrame(animation);
  tour(auto);
  current=(id+studies.length)%studies.length;
  direction=reverse;
  el('name').textContent=number(current)+' · '+studies[current][0];
  showBlog(reverse);
  const render=renderer(el('veil'),innerWidth,innerHeight,false);
  sound.currentTime=0;
  sound.play().catch(()=>{});
  const start=performance.now();
  let swapped=false;
  function tick(now){
    const t=clamp((now-start)/duration);
    if(!swapped && t>=.5){ showBlog(!reverse); swapped=true; }
    render(current,t,reverse);
    if(t<1) animation=requestAnimationFrame(tick);
    else if(playing){
      if(current===9) tour(false);
      else timer=setTimeout(()=>play(current+1,false,true),1000);
    }
  }
  animation=requestAnimationFrame(tick);
}
function closeGalleryPreview(){
  cancelAnimationFrame(animation);
  tour(false);
  sound.pause();
  stage.hidden=true;
  document.querySelector('main').inert=false;
  document.body.style.overflow='';
  trigger?.focus({preventScroll:true});
}

studies.forEach(([name],id)=>{
  const button=document.createElement('button');
  button.innerHTML='<canvas></canvas><small>'+number(id)+'</small><strong>'+name+'</strong>';
  grid.append(button);
  const render=renderer(button.querySelector('canvas'),340,220,true);
  const still=()=>render(id,.266);
  still();
  button.onclick=()=>play(id);
  button.onpointerenter=e=>{
    if(reduced.matches || e.pointerType==='touch') return;
    const start=performance.now();
    function tick(now){
      if(!stage.hidden) return still();
      const t=(now-start)/duration;
      if(t>=1) return still();
      render(id,clamp(t));
      hover=requestAnimationFrame(tick);
    }
    hover=requestAnimationFrame(tick);
  };
  button.onpointerleave=()=>{cancelAnimationFrame(hover);still()};
});
el('all').onclick=()=>play(0,false,true);
el('tour').onclick=()=>playing?tour(false):play(0,false,true);
el('exit').onclick=closeGalleryPreview;
el('prev').onclick=()=>play(current-1);
el('next').onclick=()=>play(current+1);
el('play').onclick=()=>play(current,direction);
el('back').onclick=()=>play(current,!direction);
window.addEventListener('keydown',event=>{
  if(event.metaKey||event.ctrlKey||event.altKey||event.repeat)return;
  const key=event.key.toLowerCase();
  if(/^[0-9]$/.test(key)) play((Number(key)+9)%10);
  else if(stage.hidden) return;
  else if(key==='escape') closeGalleryPreview();
  else if(key==='arrowright') play(current+1);
  else if(key==='arrowleft') play(current-1);
  else if(key==='r') play(current,!direction);
  else if(key===' ') play(current,direction);
  else return;
  event.preventDefault();
});
