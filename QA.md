# Vesper verification

## Basalt banks and moving shoreline

The live mesh contains 3,451,224 triangles. The full Three.js mesh and the native Metal export contain 9,926,874. The browser uses WebGL 2. The separate Mac renderer uses a native Metal 4 path tracer.

The updated motion check tests both edges of all 62 wave sheets in each mesh. Their outermost vertex rows stay at least 7.4 cm below the local surface. It also bounds the highest possible droplet at the end of its arc below the lowest possible tide. These checks cover the vertices and the spray reset. They do not test every point of contact or occlusion.

Five repeated 1000 × 664 Metal renders of the right bank at 16 samples per pixel produced identical files on the test Mac after separating the shader functions. The earlier random rectangular artifacts were absent in those renders.

## Prior landscape reviews

The previous mountain lighting comparison scored **9.4/10**. Composition earned 2.8/3, lighting 2.8/3, materials 2.9/3 and detail 0.9/1. The reviewer compared the three mountain feedback images, matched earlier and revised views, seven full-size stills and a 20-frame Metal contact sheet. Warmer basalt, lower haze, broken stream edges and ridged relief bring the two mountain layers closer in color. The horizontal streak across the low rocks is gone. The lake still has a broad pale reflection around 8 seconds. This is a subjective review of samples.

The preceding independent Dream Loop review gave **9.3/10** against the sculpture and volcanic landscape references. Composition scored 2.8/3, lighting 2.7/3, materials 2.9/3 and detail 0.9/1. The reviewer compared sampled images, including a 20-frame Metal orbit sheet, full-size browser views, macro images in both renderers and 16 additional browser views of the interaction between molten rock and waves. The first landscape pass scored 8.7/10 and the next 9.2/10. Rounded outflow geometry and a shared thermal field removed the conspicuous step at the base of the cascade. The close-up still runs bright and soft. The camera briefly aligns a waterfall with the crown around 4 seconds and the forehead ornament around 22 seconds. These are background alignments. The visual score does not measure playback or rule out every shimmer.

## Framing and contact tests

- The crown stays within the frame at all 720 film positions, with the largest projected extent reaching 0.923 of the distance from center to edge. The browser framing test covers all 720 positions at 390/844, 1.2, 1.5 and 16/9 aspect ratios, plus 360 manual orbit positions and close jewelry views. Orbit position and aim match through the wrap. The two 15-second wave cycles meet at the same phase.
- Both meshes passed the contact checks for 1,715 mounted pieces, 191 stones, six claws and six gold trails. Fourteen suspended pendants cleared the moving waves by at least 7.23 cm at all 720 sampled positions. Both edges of the mountain rings and the bases of the other outcrops in the 306 terrain meshes sit at least 1.01 m below the conservative trough bound. The nearest terrain vertex is over 22.7 m from the central axis.
- Three longitudinal edges at each of the three falls cross the animated water surface within 74 cm of the corresponding pool center in both meshes. These sampled edges cover the central landing zone, not the entire width of every channel.
- Rock overlap is intentional within each outcrop. The checks measure selected clearances and contacts, with visual inspection for exposed edges and gaps. Close inspection modes intentionally frame a small portion of the subject.

## Earlier polished crown and gold trails

An independent Dream Loop review scored the rendered composition **9.0/10** against the approved Vesper target. Composition earned 2.8/3, lighting 2.65/3, materials 2.7/3 and details 0.85/1. This is a subjective visual comparison of sampled frames, including front, side, rear, overhead and macro views. It does not measure motion or certify photorealism.

The first pass earned 8.7/10. After that review the brow gained curved end fittings, the temple bead row reached farther and the gold trails acquired rounder tips. In the new samples the front collar, ruby rims, chains and rails look continuous. At very high magnification, small beads and twisted trim still show a little faceting. The lava is brighter than the target and the gold trails are thicker.

The live page builds 2,368,718 triangles. The high detail option and Metal export use 6,917,756. In both versions the mesh contact graph joins 1,715 mounted parts. All 191 red stones touch metal. No pair of red stones crossed and none intersected the face mesh. The six center claw tips touch the ruby. All six gold trails meet both the lid trim and the cheek. A shared rigid transform preserves these relationships through the loop. The tests distinguish selected intentional contacts and cannot exclude every possible overlap.

At 384 sample times in each mesh, 14 pendants cleared the animated waves by at least 7.2 cm. The lowest point of each of 414 large basalt columns remained at least 1.13 m below the conservative trough bound. Framing checks include four aspect ratios, 360 orbit poses, 288 wide frames from the film and the jewelry camera at the closest zoom. The dedicated detail views and the two close shots in the film deliberately fill the frame with a portion of the sculpture.

Run the checks from the repository root after npm ci.

```sh
make all
node contacts.mjs --live
node contacts.mjs
node motion-check.mjs
node framing-check.mjs
```

## Earlier shoreline release

Two independent Dream Loop reviewers scored the refined release **8.6 and 8.3 out of 10**. The conservative score is **8.3**. Both saw a solid shoreline with the water rising around the rocks. The nearest boulder retains one angular edge at low water and thin gold edges can show stair-stepping. Reviewers saw the crown, bead strings and ruby prongs connected in the sampled views. Their visual review used stills, including the front, sides, rear, overhead, close-ups, phone framing and several points in the animation.

The earlier wedge-like outcrops were replaced by 414 closed basalt columns. Both mesh resolutions put the lowest point of every column at least 1.13 metres below a conservative wave trough. On the WebGL page, R frames a section of shoreline to inspect its pores, fractures and damp patches. High-frequency surface relief fades with distance.

## Earlier waterline version

Two independent Dream Loop reviewers scored the earlier wetness pass **8.4 and 8.1 out of 10**. The lower score, **8.1**, is recorded for that build. Reviewers evaluated the rendered scene against the approved Vesper composition. The Pinterest artwork was inspiration only.

Both saw the dark, reflective strip on exposed stone. In wide views the orange reflection is stronger than the wet trail and can suggest a slight gap over a dark trough. Neither reviewer observed an actual opening. Fine gold edges can show aliasing or speckle in live close-ups, and the hottest fire loses some detail.

Visual review used sampled frames at front, side, rear, overhead and close-up views, including the waterline and jewelry. Continuous playback and full-film measurements were automated. Reviewers did not visually inspect every frame.

## Historical loop checks

Run these after installing dependencies and building the scene.

```sh
make all
node contacts.mjs --live
node contacts.mjs
node motion-check.mjs
```

- Both mesh resolutions returned one connected group for 1,676 sculpt and hardware meshes. Earlier detached studs and low hanging drops were corrected. Connectivity checks show contact, without proving every overlap is intended.
- Both resolutions were tested at 384 animation times. Minimum measured pendant clearance over the moving sea was 9.7 cm in interactive geometry and 9.3 cm at full detail. The visible sculpture stayed within the guided camera's frame. The W view deliberately crops to the chin.
- Automated uninterrupted viewer test measured 805 frames over roughly 20 seconds, including one loop boundary, at 40.2 fps with zero failed frames. Frame rate depends on viewport and GPU load.
- Export checked at 1620 × 1080, 24 fps, 16 seconds, 384 frames. No adjacent duplicates. The mean absolute pixel luminance difference was 4.85 at the median and 7.10 at the loop boundary on a 0–255 scale. The largest change in frame-average luminance was 1.18.

## Sound and geometry inspection update

The local 1200 × 800 Chrome test with audio ran for 16.9 seconds after startup. It crossed the 16-second wrap at 27.4 frame responses per second with a 68 ms maximum interval. The three 48 kHz layers started at the same Web Audio time and offset. The test checked their lifetimes on pause, mute, resume and return from mesh inspection. No console errors occurred. Timing depends on system load.

The local film gained a 16-second stereo AAC track at −21.3 LUFS integrated with a −2.2 dB true peak. A SHA-256 comparison verified that the original H.264 stream was unchanged when adding audio. The public page now generates every frame with WebGL and loads no movie. The earlier visual scores cover the sculpture render only.

## Earlier crown and outcrops

Both resolutions have 1,693 mounted meshes in one contact group. All 14 hanging drops cleared the waves at each of the 384 sample times. Minimum clearance was 9.3 cm on the full mesh. Conservative projection checks covered 384 times on each of four browser aspect ratios, 360 additional orbit positions across five elevations, and all 288 wide frames in the 20-second cut. The two intentional detail shots comprise the remaining 192 frames. Manual zoom and detail views allow deliberate cropping.
