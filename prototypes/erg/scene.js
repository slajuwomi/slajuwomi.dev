import * as T from "three";
const canvas = document.querySelector("canvas");
const buttons = [...document.querySelectorAll("button")];
const pause = buttons.pop();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let paused = reduced.matches;
const gl = canvas.getContext("webgl2", { antialias: true });
if (!gl) {
  document.querySelector("#warning").hidden = false;
  throw Error("WebGL 2 required");
}
const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const camera = new T.PerspectiveCamera(46, 1, 0.15, 400);
const V = T.Vector3;
const { sin, cos, PI } = Math;
const modes = ["caravan", "slipface", "relay"];
let mode = Math.max(0, modes.indexOf(location.hash.slice(1)));
let scene,
  walker,
  sky,
  dust,
  compact,
  time = 0,
  yaw = 0;
const palettes = [
  ["#f2c697", "#ffdec0", "#cf8550", "#fff2c1"],
  ["#a87c68", "#ffdba8", "#e1a36b", "#fff5d7"],
  ["#101729", "#916476", "#687799", "#fff3d8"],
];
function height(x, z) {
  const phase =
    0.22 * x +
    0.31 * z +
    1.48 * sin(0.15 * x - 0.11 * z + mode) +
    0.37 * sin(0.29 * x + 0.13 * z);
  return (
    (mode === 1 ? 3.3 : 1.65) *
      (1.1 - Math.sqrt(0.055 + 1.9 * (1 + cos(phase)))) +
    0.65 * sin(0.24 * z + 0.08 * x)
  );
}
function terrain(color) {
  const plane = new T.PlaneGeometry(240, 200, 360, 300).rotateX(-PI / 2);
  const p = plane.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  plane.computeVertexNormals();
  const material = new T.MeshStandardMaterial({ color, roughness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 dune;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n dune=position;",
      );
    shader.fragmentShader =
      "varying vec3 dune;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 float wind=dune.z*24.+dune.x*5.+2.*sin(dune.x*1.5+dune.z*.6);
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 diffuseColor.rgb*=.97+.06*grain+.06*sin(wind)*(1.-smoothstep(.5,3.,fwidth(wind)));
 `,
      );
  };
  const mesh = new T.Mesh(plane, material);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  scene.add(mesh);
}
function atmosphere(top, horizon, disc) {
  sky = new T.Mesh(
    new T.SphereGeometry(300, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new T.Color(top) },
        haze: { value: new T.Color(horizon) },
        sun: { value: new T.Color(disc) },
        night: { value: mode === 2 },
        axis: { value: new V() },
      },
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform vec3 topColor,haze,sun,axis;uniform bool night;
 void main(){
 vec3 d=normalize(dir);
 float s=distance(d,normalize(axis));
 float r=night?.047:.094;
 vec3 c=mix(haze,topColor,smoothstep(-.035,night?.28:.44,d.y));
 c+=sun*exp(-s*8.)*(night?.09:.27);
 c=mix(c,sun,1.-smoothstep(r-.001,r+.001,s));
 if(night){
 vec2 uv=d.xy*450.;
 float star=fract(sin(dot(floor(uv),vec2(17.13,79.73)))*43758.);
 c+=step(.997,star)*smoothstep(.1,.38,d.y)*.4*(1.-smoothstep(.05,.45,length(fract(uv)-.5)));
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky);
}
function part(parent, geo, mat, x, y, z) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const metal = (color) =>
  new T.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.25 });
function machine() {
  const body = new T.Group();
  scene.add(body);
  const black = metal("#372c27"),
    brass = metal("#a2754a"),
    ivory = metal("#d8b894");
  const box = (w, h, d, m, x, y, z) =>
    part(body, new T.BoxGeometry(w, h, d), m, x, y, z);
  box(4.3, 0.55, 2.1, black, 0, 0, 0);
  box(3.3, 0.65, 1.85, brass, -0.25, 0.54, 0);
  part(
    body,
    new T.SphereGeometry(1.05, 24, 12, 0, PI * 2, 0, PI / 2),
    ivory,
    -0.67,
    0.84,
    0,
  );
  box(1.65, 0.2, 1.92, black, -0.98, 0.62, 0);
  for (let i = 0; i < 6; i++)
    box(0.11, 0.87, 2, black, 0.44 + i * 0.24, 0.68, 0);
  box(0.045, 2.4, 0.045, black, 0.55, 1.95, 0);
  box(0.04, 1.4, 0.04, black, 1.1, 1.5, 0);
  const legs = [];
  for (const sign of [-1, 1])
    for (let i = -1; i <= 1; i++) {
      const rod = (r, m) =>
        part(scene, new T.CylinderGeometry(r, r * 0.72, 1, 8), m, 0, 0, 0);
      legs.push({
        i,
        sign,
        upper: rod(0.17, brass),
        lower: rod(0.115, black),
        joint: part(scene, new T.SphereGeometry(0.21, 10, 8), black, 0, 0, 0),
        foot: part(scene, new T.BoxGeometry(0.56, 0.18, 0.35), black, 0, 0, 0),
      });
    }
  const up = new V(0, 1, 0);
  function segment(mesh, a, b) {
    const v = b.clone().sub(a);
    mesh.position.lerpVectors(a, b, 0.5);
    mesh.scale.y = v.length();
    mesh.quaternion.setFromUnitVectors(up, v.normalize());
  }
  return (t, center) => {
    const x = center + 4 * cos(t * 0.23 + PI / 2),
      z = 0;
    body.position.set(x, height(x, z) + 3.25 + 0.06 * sin(t * 5), z);
    for (const { sign, i, upper, lower, joint, foot } of legs) {
      const phase = t * 2.7 + (sign < 0 ? PI : 0) + i * PI;
      const hip = body.position.clone().add(new V(i * 1.55, 0, sign * 0.87));
      const a = x + i * 2.1 - 0.34 * sin(phase) * cos(t * 0.23),
        b = sign * 1.75;
      foot.position.set(
        a,
        height(a, b) + 0.09 + 0.48 * Math.max(0, cos(phase)),
        b,
      );
      const knee = joint.position.lerpVectors(hip, foot.position, 0.45);
      knee.x += i * 0.48 - 0.38;
      knee.y += 0.65;
      knee.z += sign * 0.68;
      segment(upper, hip, knee);
      segment(lower, knee, foot.position);
    }
  };
}
function relay() {
  const iron = metal("#242433"),
    silver = metal("#918d99");
  const lit = new T.MeshBasicMaterial({ color: 0xff915e });
  for (const [x, z, size] of [
    [0, 0, 1],
    [-13, -12, 0.62],
    [17, -22, 0.82],
    [-30, -38, 0.8],
    [27, -7, 0.34],
  ]) {
    const mast = new T.Group();
    scene.add(mast);
    mast.position.set(x, height(x, z) - 1, z);
    mast.scale.setScalar(size);
    part(mast, new T.CylinderGeometry(0.32, 1.32, 8, 6), iron, 0, 4, 0);
    const head = new T.Group();
    mast.add(head);
    head.position.y = 8;
    head.rotation.set(0.33, -0.52 + x * 0.07, 0.2);
    part(head, new T.TorusGeometry(3.45, 0.18, 10, 72), silver, 0, 0, 0);
    part(head, new T.TorusGeometry(3.13, 0.035, 6, 72), lit, 0, 0, 0);
    for (let i = 0; i < 3; i++) {
      const angle = (i * PI * 2) / 3;
      const spoke = part(
        head,
        new T.BoxGeometry(0.11, 3.45, 0.15),
        iron,
        -sin(angle) * 1.72,
        cos(angle) * 1.72,
        0,
      );
      spoke.rotation.z = angle;
    }
    part(head, new T.SphereGeometry(0.36, 16, 8), lit, 0, 0, 0);
  }
}
function sand() {
  const geo = new T.BufferGeometry(),
    points = [];
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 80 - 40,
      z = Math.random() * 64 - 30;
    points.push(x, Math.random() ** 3 * 1.7 + 0.14, z);
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  dust = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        clock: { value: 0 },
        tint: { value: new T.Color(mode === 2 ? "#edd1ca" : "#fff4d5") },
      },
      vertexShader: `uniform float clock;varying float fade;
 void main(){
 vec3 p=position;
 p.x=mod(p.x+clock*(1.5+p.y)+40.,80.)-40.;
 float phase=.22*p.x+.31*p.z+1.48*sin(.15*p.x-.11*p.z+${mode}.0)+.37*sin(.29*p.x+.13*p.z);
 p.y+=${mode === 1 ? 3.3 : 1.65}*(1.1-sqrt(.055+1.9*(1.+cos(phase))))+.65*sin(.24*p.z+.08*p.x);
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;gl_PointSize=clamp(48./max(1.,-mv.z),1.,4.);
 fade=.38*smoothstep(0.,5.,-mv.z)*(1.-smoothstep(15.,42.,-mv.z));
 }`,
      fragmentShader: `uniform vec3 tint;varying float fade;
 void main(){gl_FragColor=vec4(tint,fade*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));
 #include <colorspace_fragment>
 }`,
    }),
  );
  dust.frustumCulled = false;
  scene.add(dust);
}
function draw() {
  const center = compact ? 0 : Math.min(12, camera.aspect * 5.8);
  const axis = sky.material.uniforms.axis.value;
  const drift = yaw + 0.055 * sin(time * 0.23);
  let target, radius, y;
  if (mode === 0) {
    target = new V(0, compact ? 2 : 4.8, 0);
    radius = compact ? 21 : 25;
    y = 5.2;
    axis.set(compact ? -0.24 : 0.29, compact ? 0.145 : 0.21, -1);
    walker(time, center);
  } else if (mode === 1) {
    const z = 11 * sin(time * 0.12);
    target = new V(3, -1, z);
    radius = 15;
    y = 10 + 1.8 * sin(time * 0.14);
    axis.set(0.2, 0.2, -1);
  } else {
    target = new V(0, compact ? 5 : 9, 0);
    radius = compact ? 32 : 40;
    y = 4;
    axis.set(compact ? -0.235 : -0.32, 0.21, -1);
  }
  const angle = drift + (mode === 1 ? -0.54 + 0.16 * sin(time * 0.15) : 0);
  camera.position.set(
    target.x + radius * sin(angle),
    y,
    target.z + radius * cos(angle),
  );
  camera.lookAt(target);
  sky.position.copy(camera.position);
  dust.material.uniforms.clock.value = time;
  renderer.render(scene, camera);
}
function resize() {
  compact = matchMedia("(max-width:900px),(max-height:620px)").matches;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, 1.6, Math.sqrt(1900000 / (w * h))),
  );
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  draw();
}
function select(i) {
  if (scene) {
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
      o.shadow?.dispose();
    });
  }
  mode = i;
  time = yaw = 0;
  document.body.dataset.view = i;
  buttons.forEach((b, k) => b.setAttribute("aria-pressed", k === i));
  scene = new T.Scene();
  const [top, haze, color, disc] = palettes[i];
  scene.fog = new T.FogExp2(haze, [0.022, 0.016, 0.012][i]);
  atmosphere(top, haze, disc);
  terrain(color);
  const sun = new T.DirectionalLight(
    i === 2 ? 0xd7e8ff : 0xffe0b5,
    i === 2 ? 2.1 : 3.9,
  );
  sun.position.set(i === 1 ? 30 : 32, i === 1 ? 10 : 16, i === 1 ? 25 : -19);
  sun.castShadow = true;
  sun.shadow.autoUpdate = i === 0;
  sun.shadow.needsUpdate = true;
  Object.assign(sun.shadow.camera, {
    left: -34,
    right: 34,
    bottom: -34,
    top: 34,
    near: 0.5,
    far: 100,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.055;
  sun.shadow.bias = -0.0003;
  scene.add(
    sun,
    new T.HemisphereLight(
      i === 2 ? 0x8298de : 0xffe3d3,
      i === 2 ? 0x392d4e : 0xae6456,
      i === 2 ? 0.75 : i === 1 ? 0.47 : 1.02,
    ),
  );
  if (i === 0) walker = machine();
  if (i === 2) relay();
  sand();
  resize();
}
let last = 0,
  frame;
function tick(now) {
  if (paused || document.hidden) return;
  frame = requestAnimationFrame(tick);
  if (now - last < 32) return;
  if (last) time += Math.min(0.08, (now - last) / 1000);
  last = now;
  draw();
}
function resume() {
  cancelAnimationFrame(frame);
  last = 0;
  pause.textContent = paused ? "Play" : "Pause";
  tick(0);
}
buttons.forEach(
  (b, i) =>
    (b.onclick = () => {
      location.hash = modes[i];
      select(i);
    }),
);
window.onhashchange = () => {
  const i = modes.indexOf(location.hash.slice(1));
  if (i >= 0 && i !== mode) select(i);
};
pause.onclick = () => {
  paused = !paused;
  resume();
};
reduced.onchange = () => {
  paused = reduced.matches;
  resume();
};
document.addEventListener("visibilitychange", resume);
let start;
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  start = e.clientX;
};
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  yaw += (start - e.clientX) * 0.005;
  start = e.clientX;
  draw();
};
canvas.onkeydown = (e) => {
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    yaw += e.key === "ArrowRight" ? 0.1 : -0.1;
    draw();
  }
};
select(mode);
resume();
new ResizeObserver(resize).observe(canvas);
