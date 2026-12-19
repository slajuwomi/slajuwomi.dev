import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
const scene = new T.Scene();
scene.background = new T.Color(0xf4e4cf);
scene.fog = new T.Fog(0xf4e4cf, 39, 90);
const pmrem = new T.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment()).texture;
scene.environmentIntensity = 0.55;
pmrem.dispose();
const camera = new T.PerspectiveCamera(32, 1, 0.1, 200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 4.9, 0);
controls.maxPolarAngle = Math.PI * 0.492;
controls.minDistance = 9;
controls.maxDistance = 53;
const sun = new T.DirectionalLight(0xffe0b7, 3.6);
sun.position.set(-12, 14, -5);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
Object.assign(sun.shadow.camera, {
  left: -12,
  right: 12,
  bottom: -12,
  top: 12,
  near: 0.5,
  far: 45,
});
sun.shadow.normalBias = 0.018;
scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffcc93, 1.14));
const floor = new T.Mesh(
  new T.PlaneGeometry(210, 210),
  new T.MeshStandardMaterial({ color: 0xcba47e }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const button = document.querySelector("#play");
const focusButton = document.querySelector("#focus");
let closeup = location.hash === "#optics";
focusButton.onclick = () => {
  closeup = !closeup;
  resize();
};
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let mixer,
  last = 0;
function draw() {
  renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame);
  if (paused || !mixer || document.hidden || now - last < 32) return;
  mixer.update(Math.min(0.075, (now - last) / 1000));
  last = now;
  draw();
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  focusButton.textContent = closeup ? "Full walker" : "Telescope";
  controls.target.set(0, closeup ? 7.85 : 4.9, 0);
  if (closeup) camera.position.set(-5, 3, 9);
  else camera.position.set(-14, 5.1, 25);
  camera.position
    .multiplyScalar(Math.max(1, (closeup ? 0.78 : 0.99) / camera.aspect))
    .add(controls.target);
  controls.maxDistance = Math.max(
    53,
    camera.position.distanceTo(controls.target),
  );
  camera.updateProjectionMatrix();
  scene.fog.near = Math.max(39, camera.position.length() + 10);
  scene.fog.far = scene.fog.near + 51;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setSize(innerWidth, innerHeight);
  controls.update();
  draw();
}
controls.addEventListener("change", draw);
window.onresize = resize;
resize();
function label() {
  button.textContent = paused ? "Play" : "Pause";
}
button.onclick = () => {
  paused = !paused;
  label();
};
label();
const bytes = Uint8Array.from(
  atob(document.querySelector("#model").textContent),
  (c) => c.charCodeAt(0),
);
new GLTFLoader().parse(
  bytes.buffer,
  "",
  (gltf) => {
    gltf.scene.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    scene.add(gltf.scene);
    mixer = new T.AnimationMixer(gltf.scene);
    mixer.clipAction(gltf.animations[0]).play();
    draw();
    requestAnimationFrame(frame);
  },
  (error) => {
    button.textContent = error.message;
  },
);
