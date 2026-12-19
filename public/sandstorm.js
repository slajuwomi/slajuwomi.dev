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
    // Each rolling pocket has its own lifetime, spin and crosswind. Stagger
    // them along the route so the wake keeps moving after the front passes.
    const span = Math.max(fw,fh);
    const rolls = Array.from({length: 24}, (_,i) => {
      const peak = (i+Math.random())/24;
      const lane = (Math.random()-.5)*1.15;
      return {
        peak, lane, lifetime: .16+Math.random()*.23,
        radius: span*(.09+Math.random()*.2),
        spin: (Math.random()<.5 ? -1 : 1)*(2+Math.random()*3),
        velocity: .42+Math.random()*.93,
      };
    });
    const dx = new Float32Array(fw*fh), dy = new Float32Array(fw*fh);
    function stir(progress) {
      dx.fill(0);
      dy.fill(0);
      for (const roll of rolls) {
        const age = (progress-roll.peak)/roll.lifetime;
        if (Math.abs(age)>=1) continue;
        const pulse = 1-age*age;
        const center = .5+(.5-roll.peak)*.8+(roll.peak-progress)*1.45*roll.velocity;
        const cx = (center+roll.lane)*fw, cy = (center-roll.lane)*fh;
        const r = roll.radius*(1+.32*age);
        const turn = roll.spin*pulse*(1+age*.5);
        for (let y=Math.max(0,Math.floor(cy-r)); y<Math.min(fh,cy+r); y++) {
          for (let x=Math.max(0,Math.floor(cx-r)); x<Math.min(fw,cx+r); x++) {
            const u = x-cx, v = y-cy;
            const weight = 1-(u*u+v*v)/(r*r);
            if (weight<=0) continue;
            const angle = turn*weight*weight;
            const sin = Math.sin(angle), cos = Math.cos(angle)-1;
            dx[y*fw+x] += u*cos-v*sin;
            dy[y*fw+x] += v*cos+u*sin;
          }
        }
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
        stir(progress);
        const surge = Math.sin(time*7+phase);
        const turbulence = Math.sin(progress*Math.PI);
        const density = clamp(Math.min(progress,1-progress)*16);
        const cover = clamp(1-Math.abs(progress-.5)*15);
        const front = progress*3.2-.3 + .05*surge*turbulence;
        const crosswind = Math.sin(time*5+phase)*.18;
        let i = 0;
        for (let y=0; y<fh; y++) {
          for (let x=0; x<fw; x++) {
            const k = y*fw+x;
            const u = (x+dx[k])/span, v = (y+dy[k])/span;
            // Fast streamers cut through slower, darker billows. Sample
            // continuously so the field doesn't crawl in whole-pixel steps.
            const along = u+v, across = u-v;
            const haze = sample(3*along+time*2.1, 4*across+crosswind);
            const roll = sample(6*along+time*5+haze, 8*across-time*1.4+haze);
            const fold = across+.16*haze+.055*roll;
            const cloud = sample(9*along+time*9+roll, 18*fold+time*2.2);
            const streak = sample(14*along+time*18, 54*fold+cloud+time*2);
            const grit = sample(46*along+time*43, 113*fold+streak);
            const wall = .36*haze+.21*roll+.095*cloud+.042*streak;
            const depth = front-1+.5*(x/fw+y/fh)+wall;
            const edge = Math.min(depth,1.6-depth);
            const alpha = density*Math.max(cover,clamp(.5+edge*5));
            const billow = 66*haze+48*roll+36*cloud+25*streak+14*grit;
            const light = billow+38*Math.exp(-Math.abs(edge)*14)-22*y/fh;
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
          const k = Math.floor(y*fh)*fw+Math.floor(x*fw);
          const depth = front-1+.5*(x+y);
          const edge = Math.min(depth,1.6-depth);
          if (edge < -.21) continue;
          ctx.globalAlpha = density*clamp((edge+.21)*7)*(.28+.2*swirl);
          ctx.fillStyle = g.phase < 3 ? '#ffe7ad' : '#55260c';
          const px = x*w-dx[k]*.85, py = y*h-dy[k]*.85;
          ctx.fillRect(px,py,g.size*1.6,g.size);
          if (g.size>1.2) {
            // Short, broken trails pick out the fastest grains.
            for (let j=1; j<=5; j++) {
              ctx.globalAlpha *= .72;
              ctx.fillRect(px+j*g.speed*2,py+j*(g.speed+swirl*.6),g.size,g.size*.7);
            }
          }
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
