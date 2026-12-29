# Cherry Orchard

**[Explore online](https://cherry-orchard.chestnykh.net/)** · [Anastasiia Chestnykh](https://chestnykh.net/) · [Русская версия](README.ru.md)

An interactive 3D turn-of-the-century Russian country estate inspired by Anton Chekhov’s *The Cherry Orchard*: a carved wooden veranda set for tea with a singing Tula samovar, a windswept meadow and blossoming orchard, and five sunlit rooms you can walk through freely. Built on Three.js r170 with native ES modules, no build step, and a fully synthesized Web Audio soundscape.

White cherry blossom and ripe summer cherries share the same table deliberately — this is a garden of memory, not a calendar.

![Veranda and blossoming cherry orchard in golden-hour light](docs/previews/showcase-veranda.webp)

| Dining Room | Entryway (Seni) | The Nursery |
| :---: | :---: | :---: |
| ![Dining room](docs/previews/showcase-dining.webp) | ![Entryway](docs/previews/showcase-seni.webp) | ![Nursery](docs/previews/showcase-nursery.webp) |

## Features

- **Eleven viewpoints & free walking:** veranda, tea table, samovar close-up, orchard path, lying in the meadow grass gazing up through cherry boughs, garden bench, dining threshold, dining room (with open kitchen vista), entryway (*seni*) with side porch, nursery, and father’s study.
- **Five atmospheres:** Early Dawn, Golden Hour, June Noon, Before the Storm, and Blue Twilight — each with its own sky, sun angle, fog, wind, indoor bounce light, lamps, and synthesized birdsong, crickets, or distant thunder.
- **Tactile interactions:**
  - **Samovar tea ceremony:** fan the glowing embers, listen to the brass body sing as the water rises to a boil, pour tea concentrate from the porcelain teapot, open the brass tap to fill the cup (with cavity-resonance water physics), and drink.
  - **Orchard:** shake a blossoming cherry bough to send a flurry of petals drifting in the breeze.
  - **Dining room:** open the Dutch tiled stove door and toss birch logs onto the embers (4-log cycling fire).
  - **Nursery:** rock the dapple-grey rocking horse — or mount it and rock in first person with the arrow keys or the on-screen bead; wind and aim-launch the wooden spinning top; pump the singing tin *yula*.
  - **Study:** chime the grandfather clock, toggle oil lamps across all rooms, and open windows to let the breeze in.
- **Procedural Web Audio:** stereo wind fields coupled to grass sway, birdsong, cuckoo, nightingale, samovar singing/boiling/pouring, footsteps with creaking floorboards, grandfather clock ticks behind closed walls, stove crackle, and Chekhov’s distant snapping string.
- **Nine languages:** English · Русский · Español · Deutsch · Français · Português · 日本語 · 中文 · Ελληνικά (auto-detected or selectable via the bottom bar / `?lang=en`).

## Controls

| Action | Input |
| --- | --- |
| Look around | Drag with mouse or touch, or `Shift` + Arrows |
| Walk through the house and garden | `WASD` or arrow keys. On a phone, tap **Walk** and drag the bead at the lower left. Pull farther to walk faster. Swipe the scene with another finger to look around and steer. Release to slow to a stop |
| Interact with an object | Tap or click it directly. Pull back and release the spinning top to launch it |
| Ride the rocking horse | Tap the horse, then Mount & rock. Drag the bead up and down to rock, left and right to turn. Swipe the scene with a second finger to look around. On a keyboard, use the corresponding arrow keys. Tap Dismount or press `Esc` to get off |
| Zoom | Mouse wheel or pinch |
| Jump to a place | Keys `1`–`9` or the bottom bar |
| Toggle sound | `M` or speaker button |
| Hide / restore interface | `H` or the eye icon and Show controls button |

URL parameters set the initial frame, e.g. `?zone=nursery&mood=morning&lang=en` (also `temp`, `cup`, `wind`, `lamp`, `ui=0`, `q=high|low`).

## Local Run

```sh
python3 tools/serve.py          # http://localhost:5260/
```

Requires a modern browser with WebGL 2.

## Project Structure

```text
index.html          entry point, Chekhov ink-watercolor preloader
src/main.js         scene assembly and adaptive render loop
src/core/           9-locale i18n, adaptive quality, GPU resource release
src/world/          manor exterior, veranda, tea table, samovar, orchard, meadow, sky
src/rooms/          floor plan, room shell, dining/kitchen, seni, nursery, rocking horse, study
src/atmosphere/     five moods, wind field, lighting, shadows, reflections
src/render/         custom PBR materials, post-processing (DOF, sun shafts, bloom, color)
src/zones/          camera rig, free walking, doorway routing, interactive items
src/audio/          procedural Web Audio synthesizer
src/narrative/      window.estateDirector choreography API
src/ui/             editorial navigation bar, glyphs, samovar & rocking horse cards
assets/             WebP PBR textures, botanical sprites, rocking horse GLB
vendor/three/       bundled Three.js r170 (MIT)
```

## Verification

```sh
node tools/check-garden.mjs
```

Runs headless Chromium across all 11 zones, 5 moods, mirror reflections, samovar pouring, window wind controls, and verifies a clean WebGL console.

## License & Attribution

Copyright © 2026 [Anastasiia Chestnykh](https://chestnykh.net/). This is a **source-available, noncommercial** project:

- **Original source code** is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).
- **Original 3D models, textures, and visual media** in `assets/` and `docs/` are licensed under [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)](LICENSE-ASSETS).

Commercial use requires separate permission from the rights holder.

### Third-Party & Archival Attributions

- **Three.js r170** (`vendor/three/`): MIT License ([vendor/three/LICENSE](vendor/three/LICENSE)).
- **1846–1847 Moscow Kremlin lithograph** (`assets/seni-engraving.webp`): based on *View of the Moscow Kremlin from the Moskva River* by Louis Bichebois (Public Domain, Wikimedia Commons, `File:Kreml_19vek.jpg`).
- **19th-century botanical plates** (`assets/seni-wall-cherry.webp`, `assets/seni-wall-raspberry.webp`): based on *Köhler’s Medizinal-Pflanzen* (1887), Plates 36 & 43 (Public Domain, Biodiversity Heritage Library / Wikimedia Commons).
- **1902 Anton Chekhov portrait & autograph** (`assets/loader-chekhov.webp`): incorporates the 1902 Moscow portrait photograph by F. Opitz and Chekhov’s autograph from the A. F. Marks *Niva* supplement (Public Domain, Wikimedia Commons), combined with original botanical ink-and-watercolor artwork.
- Interior color harmonies draw on Mikhail Matyushin’s *Handbook of Color* (1932) via [Zorved Lab](https://github.com/CorazonCruzo/zorved-lab).
