# Vesper

[Play the film](https://samaraalbadri.github.io/vesper/) · [Explore the 3D sculpture](https://samaraalbadri.github.io/vesper/#model) · [See the triangles](https://samaraalbadri.github.io/vesper/#triangles)

The sculpture, waves, fire, sky, and materials are generated in code. The full scene has **5,395,112 triangles**. The soundtrack uses four field recordings.

GitHub Pages opens on a 16-second film rendered on a Mac. Tap the film for sound. Use **M** for a live Three.js model or **T** to see the individual triangle edges on the cheek. Drag to orbit and scroll or pinch to zoom. **Esc** returns to the film. The icon controls reappear on pointer movement or touch. Phones use the lighter mesh for inspection. The inspection modes use simple lighting to make the geometry easy to see.

## Source

- [Public HTML viewer](index.html) and [interactive Three.js model](inspect.mjs)
- [Sculpture geometry](sculpt.mjs) and [mesh export](bake.mjs)
- [Metal 4 renderer](native/main.mm) and [GPU shader code](native/trace.metal)
- [Local HTML viewer](viewer.html), [local server](server.mjs) and [movie export](movie.mjs)
- [Web Audio playback](sound.mjs), [field recording mix](audio/mix.py) and [credits](CREDITS.md)

To run just the public site locally, serve the repository with `python3 -m http.server 8000 --bind 127.0.0.1` and open [the page](http://127.0.0.1:8000/). To regenerate the geometry and run the animated Metal path tracer, follow the Mac instructions below. The native renderer never loads the film as an input.

## Local Metal viewer

Open [the live viewer](http://127.0.0.1:4178/) after starting the server.

| Control | Action |
| --- | --- |
| Click, tap or A | Enable audio. A also toggles mute. |
| T | Examine the actual triangles on the cheek. |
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

The build writes generated geometry and the native renderer to .cache. Run `npm run render` for a 3840 × 2560 still. Run `make all && node movie.mjs` for a fresh film with FFmpeg and libx264 installed. These commands replace their respective exports under renders. Rendering while playing the live scene can reduce playback speed.

The three stereo loops are included. To remix them from the takes, use Python with NumPy, SciPy and FFmpeg and run `python3 audio/mix.py`. The mixer follows wave arrivals at three points near the jaw and the power cycles of two flame vents. W brings the close water layer forward.

## How it works

- [sculpt.mjs](sculpt.mjs) builds the sculpture, hardware and environment with Three.js. [bake.mjs](bake.mjs) serializes the indexed meshes and camera bounds. Interactive geometry has about 1.3 million triangles and the detailed scene has about 5.4 million.
- [viewer.html](viewer.html) uses Three.js for the camera, controls and mesh inspection. [server.mjs](server.mjs) sends camera and time parameters to the [native Metal 4 renderer](native/main.mm) on this Mac and returns pixel buffers over loopback. Serving the HTML alone skips the renderer.
- [trace.metal](native/trace.metal) animates geometry, evaluates procedural materials and fire, traces light and resolves the image. Interactive playback uses a shorter light path with approximate diffuse illumination. Refined frames and offline exports use multi-bounce tracing.
- The waterline shader evaluates current wave height and 18 historical samples at 0.2-second intervals. It follows each stone point through the head's motion. A rough, dark stain lingers after the smoother, reflective film starts receding. The contact history repeats on the loop and works when seeking. This is an approximation of wetting and drainage, without a fluid solver.

[Reference notes](CREDITS.md) · [Verification results](QA.md)
