# Vesper

[Live scene](https://samaraalbadri.github.io/vesper/) · [Read the HTML and shaders](index.html) · [Inspect the crown](https://samaraalbadri.github.io/vesper/#jewel) · [Inspect the lava fall](https://samaraalbadri.github.io/vesper/#rocks) · [See the triangles](https://samaraalbadri.github.io/vesper/#triangles) · [Full mesh](https://samaraalbadri.github.io/vesper/?full)

Every frame on the public page is drawn live with Three.js and WebGL 2. The sculpture, waves, fire, sky, materials and camera motion are generated in the HTML. No video, images or external models are needed. The only imports are local copies of Three.js and its OrbitControls and SimplexNoise modules. Sound uses field recordings.

A continuous 30-second camera move circles the sculpture. Scroll or swipe vertically in the full view to move along the same path. The foreground waves move faster across the frame than the distant peaks. Once scrolling settles, the camera holds for 1.6 seconds and eases back into motion. Drag to explore freely. Scroll again to rejoin the orbit, or press **Esc** to restart it.

Click or tap for sound. Use **A** to mute, **J** for the crown, **W** for the waterline, **R** for the shoreline, **M** for the clay model, **T** to see the triangles and **Space** to pause. Scroll or pinch to zoom in the detail views.

Open the browser’s developer tools and inspect Network as you reload. You can also check the triangle count in the canvas element’s data-triangles attribute. The interactive mesh uses 3,451,224 triangles. The optional full build uses 9,926,874 and requires more GPU memory.

The [face functions](sculpt.mjs#L12-L98) define cross sections of the skull, then displace one continuous surface to form the brows, eyelids, nose, lips and chin. The head surface alone uses 279,328 indexed triangles in the default scene and 1,153,280 at full resolution. Those counts exclude the crown and ornaments.

## Source

- [Public HTML including scene geometry, shaders and playback](index.html)
- [Sculpture geometry](sculpt.mjs) and [mesh export](bake.mjs)
- [Metal 4 renderer](native/main.mm) and [GPU shader code](native/trace.metal)
- [Shared orbit and scrolling](orbit.mjs) and [30-second Metal export](tour.mjs)
- [Local HTML viewer](viewer.html), [local server](server.mjs) with the earlier [16-second loop](movie.mjs) and [20-second demo renderer](demo.mjs)
- [Web Audio playback](sound.mjs), [field recording mix](audio/mix.py) and [credits](CREDITS.md)

To run just the public site locally, serve the repository with `python3 -m http.server 8000 --bind 127.0.0.1` and open [the page](http://127.0.0.1:8000/). To regenerate the geometry and run the animated Metal path tracer, follow the Mac instructions below. The Mac renderer traces multiple bounces of light with Metal 4. The WebGL version approximates reflected light and uses object-space depth maps for shadows.

## Local Metal viewer

Open [the live viewer](http://127.0.0.1:4178/) after starting the server.

| Control | Action |
| --- | --- |
| Click, tap or A | Enable audio. A also toggles mute. |
| T | Examine the actual triangles on the cheek. |
| J | Follow the forehead setting and rotate around the mounted ruby. |
| W | Toggle the waterline close-up. Watch the stone as a wave recedes. |
| Space or double-click | Pause and let the path tracer refine the frame, or resume motion. |
| R | Inspect the near cascade where it meets the lake. |
| Scroll or swipe | Move around the basin in the full view. Zoom in detail views. |
| Drag | Orbit freely. |
| Esc | Resume the guided shot. |
| M | Inspect the rest pose in Three.js WebGL. |
| S | Save a 128-sample PNG from the current Metal camera. |

## Running locally

Use a Mac with macOS 26+, a GPU supporting Metal 4 and ray tracing, the macOS 26 SDK and Clang toolchain, and modern Node.js with npm. Run in this directory.

```sh
npm ci
npm start
```

The build writes generated geometry and the native renderer to .cache. Run `npm run render` for a 3840 × 2560 still. Run `make all && node tour.mjs` for the 30-second orbit. It writes 720 frames at 1620 × 1080 and 24 fps with stereo AAC to `renders/Vesper-30s.mp4`. The earlier camera paths remain available through `node movie.mjs` and `node demo.mjs`. All three use the current geometry and require FFmpeg and libx264. These commands replace their respective exports under renders. Rendering while playing the live scene can reduce playback speed.

The three stereo loops are included. To remix them from the takes, use Python with NumPy, SciPy and FFmpeg and run `python3 audio/mix.py`. The mixer follows wave arrivals at three points near the jaw and the power cycles of two flame vents. W and R bring the close water layer forward. For the 30-second orbit, the 16-second recordings play twice at 16/15 speed to stay in sync with the wave cycle.

## How it works

- [sculpt.mjs](sculpt.mjs) builds the sculpture, hardware and environment with Three.js. [bake.mjs](bake.mjs) serializes the indexed meshes and camera bounds. Interactive geometry has about 3.45 million triangles and the detailed scene has about 9.93 million.
- [viewer.html](viewer.html) uses Three.js for the camera, controls and mesh inspection. [server.mjs](server.mjs) sends camera and time parameters to the [native Metal 4 renderer](native/main.mm) on this Mac and returns pixel buffers over loopback. Serving the HTML alone skips the renderer.
- [trace.metal](native/trace.metal) animates geometry, evaluates procedural materials and fire, traces light and resolves the image. Interactive playback uses a shorter light path with approximate diffuse illumination. Refined frames and offline exports use multi-bounce tracing.
- The rubies use polished domes. Both renderers approximate optical absorption along a refracted chord and use the internal reflection direction to shape the return. The center stone uses its actual ellipsoid dimensions. Smaller settings use a spherical approximation. The gold trails follow the individual triangles of the eroded cheek. The raised collar and pear share one surface.
- The public renderer filters moving highlights using the preceding frame and the head transform. It rejects inconsistent depths. Pausing and the full mesh view request multisampling where available. The crown camera tracks the rise and rotation of the sculpture.
- Two wrapped mountain ranges surround the lake. Eight hot summits feed branching, animated fissures. The three near falls use displaced cliff geometry with a flared base. The bank and lake sample one thermal field across the moving waterline. In close-up, light scattered across the join softens the transition. Low sheets climb rounded basalt ledges as each wave arrives. Small groups of droplets leave the crest on ballistic arcs. These effects approximate molten flow without simulating fluid dynamics.
- The rear engraving uses procedural relief, roughness and gold coloration. A view-dependent reflection travels across the jewelry. The narrow lines on the rear are filtered in the browser using their projected size.
- The waterline shader evaluates current wave height and 18 historical samples at 0.2-second intervals. It follows each stone point through the head's motion. A rough, dark stain lingers after the smoother, reflective film starts receding. The rock surfaces track the same history at fixed positions. The contact history repeats on the loop and works when seeking. This is an approximation of wetting and drainage, without a fluid solver.

[Reference notes](CREDITS.md) · [Verification results](QA.md)
