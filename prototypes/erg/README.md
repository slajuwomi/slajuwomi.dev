# Desert in 3D

Run `bun build.ts` in this folder after installing the website dependencies.
Open `dist/index.html` directly in a WebGL 2 browser. The build bundles Three.js
and the Syncopate font from the earlier desert study, so it works offline.

Switch scenes with the bottom controls or open with the fragment
`#caravan`, `#slipface`, or `#relay`. Drag the landscape horizontally or focus
it and press the left and right arrow keys to orbit. Pause stops automatic motion.
Reduced motion starts paused.

The renderer targets about 30 fps, limits pixel count, and reuses static
shadow maps outside Caravan. The three studies share a procedural terrain
function. The sun and moon are drawn in a sky shader, the sand is a particle
system, and the walker and relays are meshes.
