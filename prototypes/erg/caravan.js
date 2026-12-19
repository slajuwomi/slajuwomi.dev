import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const V = T.Vector3;
const up = new V(0, 1, 0);
const period = 64;
// Wrap by an exact number of grid cells. The ridge, ripples and dust all repeat
// at the same distance, so the camera can track indefinitely.
export function ridge(x, z) {
  const a = (x * 2 * Math.PI) / period;
  const trail =
    0.94 * Math.sin(a + 0.09 * z) +
    0.29 * Math.sin(2 * a - 0.16 * z) -
    0.013 * z * z;
  const phase =
    2 * a +
    0.34 * z +
    1.64 * Math.sin(a - 0.135 * z) +
    0.48 * Math.sin(3 * a + 0.14 * z);
  const dunes =
    2.35 * (1.14 - Math.sqrt(0.042 + 1.94 * (1 + Math.cos(phase)))) +
    0.72 * Math.sin(0.23 * z + a);
  return T.MathUtils.lerp(
    trail,
    dunes,
    T.MathUtils.smoothstep(Math.abs(z), 4.9, 20),
  );
}
function normal(x, z) {
  return new V(
    ridge(x - 0.1, z) - ridge(x + 0.1, z),
    0.2,
    ridge(x, z - 0.1) - ridge(x, z + 0.1),
  ).normalize();
}

let asset;
async function load() {
  const bytes = Uint8Array.from(
    atob(document.querySelector("#bellwether").textContent),
    (c) => c.charCodeAt(0),
  );
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer, "");
  gltf.scene.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  return gltf;
}

// Keep the Blender animation as a clean source pose. The visible copy can
// adapt to the sand without accumulating offsets when paused or orbiting.
function rig(gltf, scene) {
  const source = gltf.scene,
    model = source.clone();
  scene.add(model);
  const mixer = new T.AnimationMixer(source);
  mixer.clipAction(gltf.animations[0]).play();
  const animated = [];
  source.traverse((o) => {
    if (o.userData.name) animated.push([o, model.getObjectByName(o.name)]);
  });
  const legs = [];
  for (const side of ["Port", "Starboard"])
    for (const station of ["Bow", "Mid", "Aft"]) {
      const [hip, knee, foot] = ["Hip", "Knee", "Sole"].map(
        (j) =>
          animated.find(
            ([o]) => o.userData.name === side + " / " + station + " / " + j,
          )[1],
      );
      legs.push({ hip, knee, foot });
    }
  return (t, x, y) => {
    mixer.setTime(t);
    model.position.set(x, y, 0);
    for (const [from, to] of animated) {
      to.position.copy(from.position);
      to.quaternion.copy(from.quaternion);
    }
    for (const { hip, knee, foot } of legs) {
      const a = hip.position,
        b = knee.position,
        p = foot.position;
      const oldUpper = b.clone().sub(a).normalize();
      const oldLower = p.clone().addScaledVector(up, 0.55).sub(b).normalize();
      const n = normal(x + p.x, p.z);
      p.y += ridge(x + p.x, p.z) - y - 0.04;
      foot.quaternion.setFromUnitVectors(up, n);
      const ankle = p.clone().addScaledVector(n, 0.55);
      const axis = ankle.clone().sub(a);
      const distance = axis.length();
      axis.normalize();
      // Two rigid links, retaining the outward knee bend from the authored pose.
      const bend = oldUpper
        .clone()
        .addScaledVector(axis, -oldUpper.dot(axis))
        .normalize();
      const along = (2.29 ** 2 - 2.62 ** 2 + distance ** 2) / (2 * distance);
      b.copy(a)
        .addScaledVector(axis, along)
        .addScaledVector(bend, Math.sqrt(Math.max(0, 2.29 ** 2 - along ** 2)));
      hip.quaternion.premultiply(
        new T.Quaternion().setFromUnitVectors(
          oldUpper,
          b.clone().sub(a).normalize(),
        ),
      );
      knee.quaternion.premultiply(
        new T.Quaternion().setFromUnitVectors(
          oldLower,
          ankle.sub(b).normalize(),
        ),
      );
    }
  };
}

function wakes(scene) {
  const geo = new T.PlaneGeometry(1, 1);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 v;varying float fade;
 void main(){v=uv*2.-1.;fade=instanceColor.r;
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;varying float fade;
 void main(){
 float r=length(v);
 float plume=1.-smoothstep(.02,1.,r);
 gl_FragColor=vec4(vec3(1.,.68,.37),plume*plume*fade);
 #include <colorspace_fragment>
 }`,
  });
  const cloud = new T.InstancedMesh(geo, material, 72);
  cloud.frustumCulled = false;
  cloud.count = 0;
  scene.add(cloud);
  // Stamp the contact positions from the GLB stride, fading older impressions.
  const prints = new T.InstancedMesh(
    new T.PlaneGeometry(1.52, 1.52),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      vertexShader: material.vertexShader,
      fragmentShader: `varying vec2 v;varying float fade;
    void main(){
      float r=length(v)+.025*cos(10.*atan(v.y,v.x));
      float edge=smoothstep(.68,.81,r);
      float depth=(1.-smoothstep(.8,1.,r))*(.23+.23*v.y);
      gl_FragColor=vec4(mix(vec3(.119,.042,.012),vec3(.95,.51,.2),edge),depth*fade);
      #include <colorspace_fragment>
    }`,
    }),
    48,
  );
  prints.frustumCulled = false;
  prints.count = 0;
  scene.add(prints);
  const m = new T.Matrix4(),
    color = new T.Color();
  return (time, x, camera) => {
    let i = 0,
      print = 0;
    for (const side of [-1, 1])
      for (const station of [-1, 0, 1]) {
        const z = side * (station === 0 ? 4.04 : 3.66);
        const phase = (time / 3 + (side * (-1) ** station === 1 ? 0 : 0.5)) % 1;
        for (let k = 0; k < 8; k++) {
          const age = k + phase;
          const px = x + station * 4.33 - 0.6 + 2.4 * age;
          m.makeRotationFromQuaternion(
            new T.Quaternion().setFromUnitVectors(
              new V(0, 0, 1),
              normal(px, z),
            ),
          );
          m.setPosition(px, ridge(px, z) + 0.017, z);
          prints.setMatrixAt(print, m);
          prints.setColorAt(print++, color.setScalar(1 - age / 8));
        }
        for (let k = 0; k < 12; k++) {
          const age = ((phase + 1 - k * 0.016) % 1) * 3;
          const dx =
            x +
            station * 4.33 -
            0.6 +
            0.8 * (age + k * 0.048) +
            age * (0.5 + 0.29 * Math.sin(k * 17));
          const dz = z + 0.63 * Math.cos(k * 31) * (0.45 + age);
          const size = 0.63 + age * 1.29;
          m.makeRotationFromQuaternion(camera.quaternion).scale(
            new V(size * 1.5, size, 1),
          );
          m.setPosition(
            dx,
            ridge(dx, dz) + 0.13 + age * (0.18 + 0.12 * Math.sin(k)),
            dz,
          );
          cloud.setMatrixAt(i, m);
          cloud.setColorAt(i++, color.setScalar(0.22 * (1 - age / 3) ** 2));
        }
      }
    prints.count = print;
    cloud.count = i;
    prints.instanceMatrix.needsUpdate = prints.instanceColor.needsUpdate = true;
    cloud.instanceMatrix.needsUpdate = cloud.instanceColor.needsUpdate = true;
  };
}
export function caravan(scene, renderer, redraw) {
  let update, walkerX;
  const wake = wakes(scene);
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room);
  room.dispose();
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.48;
  let disposed = false;
  asset ??= load();
  asset
    .then((gltf) => {
      if (disposed) return;
      update = rig(gltf, scene);
      redraw();
    })
    .catch((error) => {
      console.error(error);
      const warning = document.querySelector("#warning");
      warning.hidden = false;
      warning.textContent = "Could not load Bellwether.";
    });
  return {
    draw(t, sun) {
      const x = period / 2 - ((0.8 * t + period / 2) % period);
      walkerX = x;
      const y = ridge(x, 0);
      update?.(t, x, y);

      sun.position.set(x - 17, 13, -32);
      sun.target.position.set(x, 0, 0);
      return new V(x, y, 0);
    },
    updateDust(t, camera) {
      if (update) wake(t, walkerX, camera);
    },
    dispose() {
      disposed = true;
      env.dispose();
    },
  };
}
