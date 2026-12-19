# Bellwether

Open Bellwether.blend in Blender 5.3. Press Space to play. The walking gear uses linked meshes and keyed rigid transforms. Edit the script to change stride length or leg proportions. The aft vents, underbody and far side are inferred from the [concept](../references/01-bellwether.webp).

The GLB contains a 36-second loop sampled at 12 fps with interpolated transforms. The legs repeat every three seconds. The observatory turns between three targets, adjusts its elevation and dwells between moves. The radio dish tracks independently. Move the root along negative X at 0.8 metres per second for flat-ground travel. Foot positions assume a level surface. The stage, lights and camera are Blender-only. The GLB keeps the enamel color texture and omits the fine procedural bump.

From this directory, run `bun preview.ts` to build the standalone viewer in `dist/index.html`. It uses the parent site's dependencies. Drag to orbit, scroll to zoom, and use Pause to hold a pose. Telescope switches to the optical assembly. Open with #optics to start there.

To regenerate the blend, GLB and four PNGs, run `blender -b --python-exit-code 1 -P build.py`. Save manual changes under another name first because this replaces the generated files.
