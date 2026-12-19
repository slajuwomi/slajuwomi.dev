// A travelling noise field shapes both the leading wall and the thinning wake.
(() => {
  const gust = new Audio(new URL('storm.mp3', document.currentScript.src).href);
  gust.volume = .55;

  function makeStorm(reverse) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483647;pointer-events:none';
    // Turn the entire field, including airborne grains and the trailing wake.
    if (reverse) canvas.style.transform = 'rotate(180deg)';
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const scale = Math.min(devicePixelRatio, 1500 / Math.max(innerWidth, innerHeight));
    const w = canvas.width = Math.ceil(innerWidth * scale);
    const h = canvas.height = Math.ceil(innerHeight * scale);
    const field = document.createElement('canvas');
    const fw = field.width = Math.ceil(w / 3);
    const fh = field.height = Math.ceil(h / 3);
    const fog = field.getContext('2d');
    const frame = fog.createImageData(fw, fh);
    const noise = new Float32Array(256 * 256);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() - .5;
    function sample(x, y) {
      const u = Math.floor(x), v = Math.floor(y);
      let a = x-u, b = y-v;
      a *= a*(3-2*a);
      b *= b*(3-2*b);
      const row = (v & 255)*256, next = ((v+1) & 255)*256;
      const l = u & 255, r = (u+1) & 255;
      return (noise[row+l]*(1-a)+noise[row+r]*a)*(1-b)
        + (noise[next+l]*(1-a)+noise[next+r]*a)*b;
    }
    // Bake the turbulent layers once. Scroll them at different speeds per frame.
    const stride = fw*2, clouds = new Float32Array(stride*fh*2);
    for (let y=0; y<fh*2; y++) {
      for (let x=0; x<stride; x++) {
        const u = (x+y)*5/Math.max(fw,fh), v = (x-y)*8/Math.max(fw,fh);
        const warp = sample(u,v);
        clouds[y*stride+x] = warp + .55*sample(u*2+warp,v*2)
          + .26*sample(u*5,v*6+warp*3) + .14*sample(u*11,v*14) + .07*sample(u*23,v*32);
      }
    }
    const dust = document.createElement('canvas');
    dust.width = dust.height = 256;
    const grain = dust.getContext('2d');
    const tile = grain.createImageData(256,256);
    noise.forEach((value,i) => tile.data.set(value>0 ? [255,232,172,value*110] : [68,29,7,-value*110],4*i));
    grain.putImageData(tile,0,0);
    const pattern = ctx.createPattern(dust,'repeat');
    const grains = Array.from({length: Math.ceil(w*h/470)}, () => ({
      x: Math.random(), y: Math.random(), speed: .38+Math.random()*.85,
      phase: Math.random()*Math.PI*2, size: .4+Math.random()**3*1.6,
    }));
    const phase = Math.random()*Math.PI*2;
    document.body.append(canvas);
    const clamp = x => Math.max(0, Math.min(1,x));
    return {
      canvas,
      paint(progress, time) {
        const travel = 1-Math.exp(-time*.88);
        const surge = Math.sin(time*7+phase);
        const turbulence = Math.sin(progress*Math.PI);
        const density = clamp(Math.min(progress,1-progress)*16);
        const cover = clamp(1-Math.abs(progress-.5)*15);
        const shift = Math.floor(fw*travel*.92)%fw + stride*(Math.floor(fh*travel*.82)%fh);
        const drift = Math.floor(fw*travel*.5)%fw + stride*(Math.floor(fh*travel*.4)%fh);
        const front = progress*2.6-.3 + .035*surge*turbulence;
        let i = 0;
        for (let y=0; y<fh; y++) {
          const ridge = Math.sin(y/fh*14+time*6+phase);
          const curl = Math.sin(y/fh*26-time*9+phase);
          for (let x=0; x<fw; x++) {
            const k = y*stride+x;
            const haze = clouds[k+drift];
            const bend = Math.round(fw*(.028*ridge+.013*curl+.09*haze)*turbulence);
            const cloud = clouds[Math.max(0,Math.min(clouds.length-1,k+shift+bend))];
            const depth = front - 1 + .5*(x/fw+y/fh) + .27*cloud + .14*haze + .046*ridge;
            const edge = Math.min(depth,1.6-depth);
            const alpha = density*Math.max(cover,clamp(.5 + edge*5));
            const billow = cloud*(53+13*surge)+haze*39;
            const light = billow + 38*Math.exp(-Math.abs(edge)*14) - 22*y/fh;
            frame.data[i++] = 204+light;
            frame.data[i++] = 137+light+8*surge;
            frame.data[i++] = 77+light*.84+9*surge;
            frame.data[i++] = 255*alpha*alpha*(3-2*alpha);
          }
        }
        fog.putImageData(frame,0,0);
        ctx.clearRect(0,0,w,h);
        ctx.drawImage(field,0,0,w,h);
        ctx.save();
        ctx.globalCompositeOperation = 'source-atop';
        ctx.translate(-time*460%256,-time*360%256);
        ctx.fillStyle = pattern;
        ctx.fillRect(0,0,w+256,h+256);
        ctx.restore();

        // Flecks race ahead of the wall, then scatter into small crosswinds.
        ctx.save();
        for (const g of grains) {
          const swirl = Math.sin(time*9+g.phase);
          const x = (g.x - time*g.speed + .028*swirl + 12)%1;
          const y = (g.y - time*g.speed*.78 - .043*swirl + 12)%1;
          const depth = front-1+.5*(x+y);
          const edge = Math.min(depth,1.6-depth);
          if (edge < -.21) continue;
          ctx.globalAlpha = density*clamp((edge+.21)*7)*(.28+.2*swirl);
          ctx.fillStyle = g.phase < 3 ? '#ffe7ad' : '#55260c';
          ctx.fillRect(x*w,y*h,g.size*1.6,g.size);
        }
        ctx.restore();
      }
    };
  }

  let busy = false;
  window.sandstorm = async function transition(change, reverse = false) {
    if (busy) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
    const storm = makeStorm(reverse);
    if (!storm) return change();
    busy = true;
    gust.currentTime = 0;
    gust.play().catch(() => {});
    let frame, swapped = false;
    const start = performance.now();
    try {
      await new Promise((resolve,reject) => {
        let reveal;
        function tick(now) {
          const elapsed = Math.max(0, now-start);
          const p = reveal === undefined ? Math.min(.5,elapsed/1450) : .5+(now-reveal)/1450;
          if (p>=1) return resolve();
          try {
            storm.paint(p,elapsed/1000);
            if (p>=.5 && !swapped) {
              swapped = true;
              Promise.resolve(change()).then(() => { reveal = performance.now(); },reject);
            }
            frame = requestAnimationFrame(tick);
          } catch (error) { reject(error); }
        }
        frame = requestAnimationFrame(tick);
      });
    } catch (error) {
      if (!swapped) change();
      else throw error;
    } finally {
      cancelAnimationFrame(frame);
      storm.canvas.remove();
      busy = false;
    }
  };
})();
