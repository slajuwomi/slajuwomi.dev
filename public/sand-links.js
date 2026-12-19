(() => {
  function wordOutline(pixels, width, height, padding) {
    const top = [],
      bottom = [];
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < height; y++) {
        if (pixels[4 * (y * width + x) + 3] < 70) continue;
        top[x] ??= y;
        bottom[x] = y + 1;
      }
    }
    if (!top.length) return [];
    const upper = [],
      lower = [];
    for (
      let x = top.findIndex(Number.isFinite) - padding;
      x < top.length + padding;
      x++
    ) {
      let high = Infinity,
        low = -Infinity;
      for (let d = -padding; d <= padding; d++) {
        if (top[x + d] === undefined) continue;
        const reach = Math.sqrt(padding ** 2 - d ** 2);
        high = Math.min(high, top[x + d] - reach);
        low = Math.max(low, bottom[x + d] + reach);
      }
      if (high === Infinity) continue;
      upper.push({ x: x + 0.5, y: high });
      lower.push({ x: x + 0.5, y: low });
    }
    // Subdivide the vertical ends and word spaces before softening corners.
    const loop = upper.concat(lower.reverse());
    let path = [];
    for (const [i, a] of loop.entries()) {
      const b = loop[(i + 1) % loop.length];
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
      for (let j = 0; j < steps; j++) {
        path.push({
          x: a.x + ((b.x - a.x) * j) / steps,
          y: a.y + ((b.y - a.y) * j) / steps,
        });
      }
    }
    const n = path.length;
    for (let pass = 0; pass < 5; pass++) {
      path = path.map(({ x, y }, i) => {
        const a = path[(i + n - 1) % n],
          b = path[(i + 1) % n];
        return { x: (a.x + 2 * x + b.x) / 4, y: (a.y + 2 * y + b.y) / 4 };
      });
    }
    // Equal distances keep the grains moving at the same speed through bends.
    const samples = [];
    let offset = 0;
    for (const [i, a] of path.entries()) {
      const b = path[(i + 1) % n];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      while (offset < length) {
        samples.push({
          x: a.x + ((b.x - a.x) * offset) / length - width / 2,
          y: a.y + ((b.y - a.y) * offset) / length - height / 2,
        });
        offset += 0.5;
      }
      offset -= length;
    }
    return samples;
  }

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const bound = new WeakSet();
  function attach(link) {
    if (bound.has(link)) return;
    bound.add(link);
    let active = false,
      running = false;
    function start() {
      active = true;
      if (running) return;
      running = true;
      link.querySelector("canvas")?.remove();
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      const w = link.offsetWidth,
        h = link.offsetHeight;
      const scale = Math.min(devicePixelRatio, 2);
      canvas.width = (w + 80) * scale;
      canvas.height = (h + 64) * scale;
      canvas.style.cssText =
        "left:-40px;top:-32px;width:" +
        (w + 80) +
        "px;height:" +
        (h + 64) +
        "px";
      ctx.scale(scale, scale);
      ctx.translate(w / 2 + 40, h / 2 + 32);
      ctx.globalCompositeOperation = "lighter";
      link.append(canvas);

      // Sample the rendered letter edges once, in CSS pixels, for emission sites.
      const mask = document.createElement("canvas");
      mask.width = w + 4;
      mask.height = h + 4;
      const ink = mask.getContext("2d");
      const style = getComputedStyle(link);
      ink.font =
        style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
      ink.letterSpacing = style.letterSpacing;
      const metrics = ink.measureText(link.textContent);
      ink.fillText(
        link.textContent,
        2,
        2 +
          (h + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) /
            2,
      );
      const pixels = ink.getImageData(0, 0, w + 4, h + 4).data;
      const path = wordOutline(
        pixels,
        mask.width,
        mask.height,
        Math.max(3, Math.round(parseFloat(style.fontSize) * 0.21)),
      );
      if (!path.length) {
        canvas.remove();
        running = false;
        return;
      }

      // Reuse a soft amber halo with a pinprick of hot ivory at its centre.
      const sprite = document.createElement("canvas");
      sprite.width = sprite.height = 32;
      const light = sprite.getContext("2d");
      const glow = light.createRadialGradient(16, 16, 0, 16, 16, 16);
      glow.addColorStop(0, "#ffedbb");
      glow.addColorStop(0.12, "#ffda91");
      glow.addColorStop(0.21, "#ed962ed9");
      glow.addColorStop(0.52, "#ed87005b");
      glow.addColorStop(1, "#ff8a0000");
      light.fillStyle = glow;
      light.fillRect(0, 0, 32, 32);
      // The clockwise path's outward normals let loose sand lift away from the ink.
      const n = path.length;
      path.forEach((point, i) => {
        const a = path[(i + n - 4) % n],
          b = path[(i + 4) % n];
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        point.nx = (b.y - a.y) / length;
        point.ny = (a.x - b.x) / length;
      });
      // Seed once so the irregular spacing moves with the wind without flickering.
      const grains = Array.from({ length: Math.round(n * 2.1) }, () => ({
        position: Math.random() * n,
        speed: 22 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
        spread: (Math.random() + Math.random() - 1) * 4.3,
        lift: Math.random() ** 4 * 9,
        size: 2.1 + Math.random() ** 2 * 3.1,
        brightness: 0.34 + Math.random() * 0.51,
      }));
      // Keep a fine layer moving at one speed so random gusts cannot leave gaps.
      const baseCount = Math.ceil(n / 3);
      for (let i = 0; i < baseCount; i++) {
        Object.assign(grains[i], {
          position: ((i + Math.random() * 0.35) * n) / baseCount,
          speed: 32,
          spread: Math.random() * 2 - 1,
          lift: 0,
          size: 3.6 + Math.random(),
          brightness: 0.85,
        });
      }
      let last = performance.now(),
        strength = reduced.matches ? 1 : 0.68;
      function draw(now) {
        const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
        last = now;
        strength = Math.max(
          0,
          Math.min(1, strength + dt * (active ? 4 : -2.6)),
        );
        ctx.clearRect(-w / 2 - 40, -h / 2 - 32, w + 80, h + 64);
        if (!link.isConnected || (!active && (!strength || reduced.matches))) {
          canvas.remove();
          running = false;
          return;
        }
        const t = now / 1250;
        for (const g of grains) {
          g.position = (g.position + dt * g.speed) % n;
          const i = Math.floor(g.position),
            f = g.position - i;
          const a = path[i],
            b = path[(i + 1) % n];
          // Vary density and width in travelling patches along the closed loop.
          const angle = (2 * Math.PI * g.position) / n;
          const gust =
            0.5 +
            0.3 * Math.sin(3 * angle - t * 3) +
            0.2 * Math.sin(7 * angle - t * 5);
          const eddy = Math.sin(t * 3 + g.phase);
          const distance = Math.max(
            -1.8,
            g.spread * (0.75 + gust) +
              g.lift * (0.7 + 0.3 * eddy) +
              0.8 * eddy +
              1.35 +
              (1 - strength) * 6,
          );
          const x =
            a.x + (b.x - a.x) * f + (a.nx + (b.nx - a.nx) * f) * distance;
          const y =
            a.y + (b.y - a.y) * f + (a.ny + (b.ny - a.ny) * f) * distance;
          ctx.globalAlpha = strength * g.brightness * (0.62 + 0.38 * gust);
          ctx.drawImage(sprite, x - g.size / 2, y - g.size / 2, g.size, g.size);
        }
        if (reduced.matches) {
          running = false;
          return;
        }
        requestAnimationFrame(draw);
      }
      draw(last);
    }
    function syncState() {
      active = link.matches(":hover, :focus-visible");
      if (active) start();
      else if (!running) link.querySelector("canvas")?.remove();
    }
    link.addEventListener("pointerenter", start);
    link.addEventListener("focus", start);
    link.addEventListener("pointerleave", syncState);
    link.addEventListener("blur", syncState);
    start();
  }
  function onLink(event) {
    if (event.pointerType === "touch") return;
    const link = event.target.closest?.("a[href]");
    if (link) attach(link);
  }
  document.addEventListener("pointerover", onLink);
  document.addEventListener("focusin", onLink);
})();
