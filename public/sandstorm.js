// A travelling noise field shapes both the leading wall and the thinning wake.
(() => {
  const gust = new Audio(new URL("storm.mp3", document.currentScript.src).href);
  gust.volume = 0.55;

  const { sin, abs, floor, max, min, exp } = Math;
  const clamp = (x) => max(0, min(1, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const random = new Float32Array(256 * 256);
  for (let i = 0; i < random.length; i++) random[i] = Math.random() - 0.5;
  function noise(x, y) {
    const u = floor(x),
      v = floor(y),
      a = u & 255,
      b = (u + 1) & 255,
      r = (v & 255) * 256,
      s = ((v + 1) & 255) * 256;
    let f = x - u,
      g = y - v;
    f *= f * (3 - 2 * f);
    g *= g * (3 - 2 * g);
    return mix(
      mix(random[r + a], random[r + b], f),
      mix(random[s + a], random[s + b], f),
      g,
    );
  }
  function cloud(x, y) {
    return (
      noise(x, y) +
      0.52 * noise(x * 2.2, y * 2.2) +
      0.26 * noise(x * 5, y * 5) +
      0.13 * noise(x * 12, y * 12)
    );
  }
  function sunwind(x, y, u, v, t, f, out) {
    // A low crosswind peels strands off the same rolling bank that shades the sun.
    const bank = cloud(u * 4 - t * 2, v * 5 + t * 0.6);
    const roll = cloud(u * 10 - t * 7 + bank * 2, v * 11 + bank);
    const lane = y - 0.22 * x + 0.09 * bank + 0.032 * sin(x * 8 - t * 7);
    const sweep = cloud(x * 4 - t * 8, lane * 15 - t * 2);
    const strands = noise(x * 12 - t * 19, lane * 74 + 3 * sweep);
    const shear = (0.18 * sweep + 0.046 * strands) * (1 - 0.55 * y);
    const d = f - u + 0.22 * bank + 0.095 * roll + shear;
    const rim = exp(-abs(d) * 12);
    const sun = exp(-5 * ((x - 0.62) ** 2 + (y - 0.68) ** 2));
    const light =
      0.46 +
      0.46 * bank +
      0.29 * roll +
      0.21 * sweep +
      0.08 * strands -
      0.16 * y;
    const transmission = clamp(0.55 + 0.45 * bank + 0.3 * sweep + 0.5 * rim);
    out(d, light + 0.26 * rim + 0.55 * sun * transmission, 0.12 + 0.07 * sun);
  }
  function renderer(canvas, width, height) {
    const ctx = canvas.getContext("2d");
    const ratio = min(devicePixelRatio, 1580 / max(width, height));
    const w = (canvas.width = Math.round(width * ratio)),
      h = (canvas.height = Math.round(height * ratio));
    const field = document.createElement("canvas");
    const scale = min(1, 540 / max(w, h));
    const fw = (field.width = Math.ceil(w * scale)),
      fh = (field.height = Math.ceil(h * scale));
    const fog = field.getContext("2d"),
      frame = fog.createImageData(fw, fh);
    const dust = document.createElement("canvas");
    dust.width = dust.height = 256;
    const dc = dust.getContext("2d"),
      tile = dc.createImageData(256, 256);
    random.forEach((r, i) =>
      tile.data.set(
        r > 0 ? [255, 239, 193, r * 96] : [65, 26, 10, -r * 96],
        4 * i,
      ),
    );
    dc.putImageData(tile, 0, 0);
    const texture = ctx.createPattern(dust, "repeat");
    const motes = Array.from({ length: Math.ceil((w * h) / 1150) }, () => ({
      x: Math.random(),
      y: Math.random(),
      speed: 0.3 + Math.random(),
      z: Math.random(),
    }));
    return (t) => {
      const palette = [58, 29, 17, 255, 224, 162];

      const entering = t < 0.5;
      const f = (entering ? t : t - 0.5) * 3.68 - 0.42;
      const cover = clamp(1 - abs(t - 0.5) * 22);
      const fade = clamp(min(t, 1 - t) * 22);
      let k = 0;
      function pixel(d, light, soft) {
        const a = clamp(0.5 + (entering ? d : -d) / soft);
        frame.data[k++] = mix(palette[0], palette[3], light);
        frame.data[k++] = mix(palette[1], palette[4], light);
        frame.data[k++] = mix(palette[2], palette[5], light);
        frame.data[k++] = 255 * fade * max(cover, a * a * (3 - 2 * a));
      }
      for (let j = 0; j < fh; j++) {
        const y = 1 - j / fh;
        for (let i = 0; i < fw; i++) {
          const x = 1 - i / fw;
          sunwind(x, y, (x + y) / 2, x - y, t, f, pixel);
        }
      }
      fog.putImageData(frame, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save();

      ctx.drawImage(field, 0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.globalAlpha = 0.85;
      ctx.translate(-(w * t * 0.8) % 256, -(h * t * 0.8) % 256);
      ctx.fillStyle = texture;
      ctx.fillRect(0, 0, w + 256, h + 256);
      ctx.restore();
      const count = motes.length;
      for (let i = 0; i < count; i++) {
        const g = motes[i],
          travel = t * g.speed;
        const x = (g.x + travel) % 1,
          y = (g.y + travel * 0.94 + 0.025 * sin(t * 8 + g.z * 41) + 1) % 1;
        const dist = f - (x + y) / 2;
        const falloff = clamp(1 - abs(dist) / 0.23);
        if (!falloff) continue;
        ctx.globalAlpha = fade * (0.2 + 0.8 * g.z) * falloff;
        ctx.fillStyle = g.z > 0.5 ? "#fff0b5" : "#7c3712";
        const size = 0.6 + g.z ** 3 * 2.7;
        const px = (1 - x) * w,
          py = (1 - y) * h;
        ctx.fillRect(px, py, size, size);
      }
      ctx.restore();
    };
  }
  function makeStorm(reverse) {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;z-index:2147483647;pointer-events:none";
    // Turn the entire field, including airborne grains and the trailing wake.
    if (reverse) canvas.style.transform = "rotate(180deg)";
    if (!canvas.getContext("2d")) return;
    const paint = renderer(canvas, innerWidth, innerHeight);
    document.body.append(canvas);
    return { canvas, paint };
  }

  let busy = false;
  window.sandstorm = async function transition(change, reverse = false) {
    if (busy) return change();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
    const storm = makeStorm(reverse);
    if (!storm) return change();
    busy = true;
    gust.currentTime = 0;
    gust.play().catch(() => {});
    let frame,
      swapped = false;
    const start = performance.now();
    try {
      await new Promise((resolve, reject) => {
        let reveal;
        function tick(now) {
          const elapsed = Math.max(0, now - start);
          const p =
            reveal === undefined
              ? Math.min(0.5, elapsed / 1450)
              : 0.5 + (now - reveal) / 1450;
          if (p >= 1) return resolve();
          try {
            storm.paint(p);
            if (p >= 0.5 && !swapped) {
              swapped = true;
              Promise.resolve(change()).then(() => {
                reveal = performance.now();
              }, reject);
            }
            frame = requestAnimationFrame(tick);
          } catch (error) {
            reject(error);
          }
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
