// A travelling noise field shapes both the leading wall and the thinning wake.
(() => {
  function makeStorm() {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483647;pointer-events:none';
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
    document.body.append(canvas);
    const clamp = x => Math.max(0, Math.min(1,x));
    return {
      canvas,
      paint(progress, time) {
        const travel = 1-Math.exp(-time*.6);
        const shift = Math.floor(fw*travel*.92)%fw + stride*(Math.floor(fh*travel*.82)%fh);
        const drift = Math.floor(fw*travel*.5)%fw + stride*(Math.floor(fh*travel*.4)%fh);
        const front = progress*2.6-.3;
        let i = 0;
        for (let y=0; y<fh; y++) {
          for (let x=0; x<fw; x++) {
            const k = y*stride+x;
            const cloud = clouds[k+shift], haze = clouds[k+drift];
            const depth = front - 1 + .5*(x/fw+y/fh) + .17*cloud + .08*haze;
            const edge = Math.min(depth,1.6-depth);
            const alpha = progress === .5 ? 1 : clamp(.5 + edge*5);
            const light = 33*cloud + 28*haze + 30*Math.exp(-Math.abs(edge)*12) - 18*y/fh;
            frame.data[i++] = 205+light;
            frame.data[i++] = 142+light;
            frame.data[i++] = 84+light*.86;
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
      }
    };
  }

  let busy = false;
  window.sandstorm = async function transition(change) {
    if (busy) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
    const storm = makeStorm();
    if (!storm) return change();
    busy = true;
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
