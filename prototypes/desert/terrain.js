const [land, air] = document.querySelectorAll("canvas");
const ctx = land.getContext("2d"),
  fx = air.getContext("2d");
const buttons = [...document.querySelectorAll("button")];
const motion = buttons.pop();
const { sin, cos, PI } = Math;
const palettes = [
  ["#f6eada", "#ffc886", [255, 192, 116], [97, 44, 35]],
  ["#ecd1ad", "#efac67", [255, 196, 117], [88, 48, 39]],
  ["#101b32", "#dc8978", [111, 127, 164], [7, 16, 37]],
];
let mode = Math.max(
  0,
  ["wind", "walk", "night"].indexOf(location.hash.slice(1)),
);
let W,
  H,
  ridge,
  frame,
  time = 0,
  last = 0,
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
function elevation(x, z) {
  const phase =
    x * 0.42 + z * 0.87 + mode * 2 + 1.55 * sin(0.36 * z - 0.24 * x);
  return (
    0.85 * sin(phase) +
    0.24 * sin(2 * phase + 0.8) +
    0.38 * cos(z * 0.56 - x * 0.42)
  );
}
// Project successive depth slices from front to back. Cache the lit landscape.
function paint() {
  document.body.className = ["wind", "walk", "night"][mode];
  buttons.forEach((b, i) => b.setAttribute("aria-pressed", i === mode));
  const scale = Math.min(
    2,
    devicePixelRatio,
    1600 / land.clientWidth,
    1200 / land.clientHeight,
  );
  W = land.width = air.width = Math.round(land.clientWidth * scale);
  H = land.height = air.height = Math.round(land.clientHeight * scale);
  const [sky, haze, light, shade] = palettes[mode];
  let gradient = ctx.createLinearGradient(0, 0, 0, H * 0.58);
  gradient.addColorStop(0, sky);
  gradient.addColorStop(1, haze);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);
  const sun = mode === 1 ? 0.52 : 0.76;
  ctx.fillStyle = "#fff3ce";
  ctx.beginPath();
  ctx.arc(
    W * sun,
    H * 0.28,
    Math.min(W, H) * (mode === 2 ? 0.045 : 0.105),
    0,
    PI * 2,
  );
  ctx.fill();
  const pixels = ctx.getImageData(0, 0, W, H),
    data = pixels.data;
  ridge = new Int32Array(W);
  for (let u = 0; u < W; u++) {
    let bottom = H;
    for (let k = 500; k >= 0; k--) {
      const depth = 0.023 + k * 0.0009,
        z = 1 / depth,
        x = (((u - W / 2) * z) / Math.max(W, H)) * 1.7;
      const h = elevation(x, z),
        y = Math.floor(H * (0.29 + (2.9 - h) * depth));
      if (y >= bottom) continue;
      ridge[u] = y;
      const slope = (elevation(x + 0.02, z) - h) * 50;
      const lum = 0.5 + 0.48 * Math.tanh(4 * (slope + 0.13));
      const mist = 0.88 * Math.exp(-12 * (depth - 0.023));
      const red = shade[0] + (light[0] - shade[0]) * lum,
        green = shade[1] + (light[1] - shade[1]) * lum,
        blue = shade[2] + (light[2] - shade[2]) * lum;
      const ref = Math.floor(H * 0.4) * W * 4;
      const rr = red * (1 - mist) + data[ref] * mist,
        gg = green * (1 - mist) + data[ref + 1] * mist,
        bb = blue * (1 - mist) + data[ref + 2] * mist;
      for (let row = y; row < bottom; row++) {
        const p = (row * W + u) * 4,
          grain = Math.random() * 9 - 4.5;
        data[p] = rr + grain;
        data[p + 1] = gg + grain;
        data[p + 2] = bb + grain;
      }
      bottom = y;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  animate(0);
}
function walker() {
  const x = W * (1.1 - ((time * 0.019) % 1.2)),
    size = Math.min(W, H) / 540;
  const ground = (u) => ridge[Math.max(0, Math.min(W - 1, Math.floor(u)))];
  const y = ground(x) - 26 * size + sin(time * 6) * size;
  fx.save();
  fx.translate(x, y);
  fx.scale(size, size);
  fx.fillStyle = fx.strokeStyle = "#483431";
  fx.fillRect(-23, -7, 46, 10);
  fx.fillRect(-15, -15, 24, 9);
  fx.fillRect(5, -31, 1, 18);
  fx.fillStyle = "#ffe7a8";
  fx.fillRect(-14, -12, 8, 2);
  for (let i = 0; i < 4; i++) {
    const phase = time * 3 + (i * PI) / 2,
      hip = i * 11 - 16,
      foot = hip * 1.7 + sin(phase) * 6;
    fx.beginPath();
    fx.moveTo(hip, 0);
    fx.lineTo(hip * 1.6 - 4, 10 + sin(phase) * 3);
    fx.lineTo(
      foot,
      (ground(x + foot * size) - y) / size - 5 * Math.max(0, cos(phase)),
    );
    fx.lineWidth = 2.5;
    fx.stroke();
  }
  fx.restore();
}
function animate(now) {
  cancelAnimationFrame(frame);
  if (!paused && !document.hidden) frame = requestAnimationFrame(animate);
  if (now && now - last < 40) return;
  if (now && last) time += Math.min(0.1, (now - last) / 1000);
  last = now;
  fx.clearRect(0, 0, W, H);
  if (mode === 1) walker();
  fx.fillStyle = "#fff1ce";
  for (let i = 1; i <= 560; i++) {
    const depth = (i * 0.618034) % 1;
    const x = ((i * 0.347 + time * (0.03 + 0.09 * depth)) % 1) * W;
    const y = H * (0.36 + 0.64 * depth + 0.013 * sin(i + time * 1.2));
    fx.globalAlpha = 0.08 + 0.22 * (0.5 + 0.5 * sin(i + time));
    fx.fillRect(x, y, 1 + depth * W * 0.009, 1 + depth);
  }
  fx.globalAlpha = 1;
  motion.textContent = paused ? "Play" : "Pause";
}
buttons.forEach(
  (b, i) =>
    (b.onclick = () => {
      mode = i;
      time = i === 1 ? 24 : 0;
      paint();
    }),
);
motion.onclick = () => {
  paused = !paused;
  animate(0);
};
document.addEventListener("visibilitychange", () => animate(0));
let timer;
window.onresize = () => {
  clearTimeout(timer);
  timer = setTimeout(paint, 140);
};
if (mode === 1) time = 24;
paint();
