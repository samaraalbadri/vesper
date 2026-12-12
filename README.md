# Vesper

[Live scene](https://samaraalbadri.github.io/vesper/) · [Read the HTML and shaders](index.html) · [Inspect the crown](https://samaraalbadri.github.io/vesper/#jewel) · [See the triangles](https://samaraalbadri.github.io/vesper/#triangles) · [Full mesh](https://samaraalbadri.github.io/vesper/?full)

Every frame on the public page is drawn live with Three.js and WebGL 2. The sculpture, waves, fire, sky, materials and camera motion are generated in the HTML. No video, images or external models are needed. The only imports are local copies of Three.js and its OrbitControls and SimplexNoise modules. Sound uses field recordings.

Drag to orbit, scroll or pinch to zoom, click for audio, **A** to mute, **J** for the crown, **W** for the waterline, **R** for the shoreline, **M** for the clay model, **T** to see the triangles and **Esc** for the guided shot. Space pauses playback.

Open the browser’s developer tools and inspect Network as you reload. You can also check the triangle count in the canvas element’s data-triangles attribute. The interactive mesh uses 2,368,718 triangles. The optional full build uses 6,917,756 and requires more GPU memory.

## Source

- [Public HTML including scene geometry, shaders and playback](index.html)
- [Sculpture geometry](sculpt.mjs) and [mesh export](bake.mjs)
- [Metal 4 renderer](native/main.mm) and [GPU shader code](native/trace.metal)
- [Local HTML viewer](viewer.html), [local server](server.mjs) and [16-second loop](movie.mjs) and [20-second demo renderer](demo.mjs)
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
| Drag and scroll | Orbit and zoom. |
| Esc | Resume the guided shot. |
| M | Inspect the rest pose in Three.js WebGL. |
| S | Save a 128-sample PNG from the current Metal camera. |

## Running locally

Use a Mac with macOS 26+, a GPU supporting Metal 4 and ray tracing, the macOS 26 SDK and Clang toolchain, and modern Node.js with npm. Run in this directory.

```sh
npm ci
npm start
```

The build writes generated geometry and the native renderer to .cache. Run `npm run render` for a 3840 × 2560 still. Run `make all && node movie.mjs` for the original loop or `make all && node demo.mjs` for the 20-second cut. Both require FFmpeg and libx264. These commands replace their respective exports under renders. Rendering while playing the live scene can reduce playback speed.

The three stereo loops are included. To remix them from the takes, use Python with NumPy, SciPy and FFmpeg and run `python3 audio/mix.py`. The mixer follows wave arrivals at three points near the jaw and the power cycles of two flame vents. W brings the close water layer forward.

## How it works

- [sculpt.mjs](sculpt.mjs) builds the sculpture, hardware and environment with Three.js. [bake.mjs](bake.mjs) serializes the indexed meshes and camera bounds. Interactive geometry has about 2.37 million triangles and the detailed scene has about 6.92 million.
- [viewer.html](viewer.html) uses Three.js for the camera, controls and mesh inspection. [server.mjs](server.mjs) sends camera and time parameters to the [native Metal 4 renderer](native/main.mm) on this Mac and returns pixel buffers over loopback. Serving the HTML alone skips the renderer.
- [trace.metal](native/trace.metal) animates geometry, evaluates procedural materials and fire, traces light and resolves the image. Interactive playback uses a shorter light path with approximate diffuse illumination. Refined frames and offline exports use multi-bounce tracing.
- The rubies use polished domes. Both renderers approximate optical absorption along a refracted chord and use the internal reflection direction to shape the return. The center stone uses its actual ellipsoid dimensions. Smaller settings use a spherical approximation. The gold trails follow the individual triangles of the eroded cheek. The raised collar and pear share one surface.
- The public renderer filters moving highlights using the preceding frame and the head transform. It rejects inconsistent depths. Pausing and the full mesh view request multisampling where available. The crown camera tracks the rise and rotation of the sculpture.
- The waterline shader evaluates current wave height and 18 historical samples at 0.2-second intervals. It follows each stone point through the head's motion. A rough, dark stain lingers after the smoother, reflective film starts receding. The rock surfaces track the same history at fixed positions. The contact history repeats on the loop and works when seeking. This is an approximation of wetting and drainage, without a fluid solver.

[Reference notes](CREDITS.md) · [Verification results](QA.md)
