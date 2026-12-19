# Desert in 3D

Run `bun build.ts` in this folder after installing the website dependencies.
Open `dist/index.html` directly in a WebGL 2 browser. The build bundles Three.js,
the [animated Bellwether model](bellwether/README.md) and the Syncopate font from the earlier desert study, so it works offline.

Switch scenes with the bottom controls or open with the fragment
`#caravan`, `#slipface`, or `#relay`. Drag the landscape horizontally or focus
it and press the left and right arrow keys to orbit. Pause stops automatic motion.
Reduced motion starts paused. In Caravan, Scene only hides the page and centers
the walker. Show site or Escape restores the page.

Caravan follows Bellwether at 0.8 metres per second along a repeating ridge.
The Blender animation supplies the foot placement and swing height. A two-link
solver adjusts the knees and feet for the sand surface. Dust and fading prints
use the same stride timing. The gallery and live Next.js homepage are separate.

The renderer targets about 30 fps, limits pixel count, and reuses static
shadow maps outside Caravan. Caravan uses a separate periodic terrain function. The sun and moon are drawn in a sky shader, the sand is a particle
system, and the walker and relays are meshes.
