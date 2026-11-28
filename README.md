# Christmas Advent Calendar

A web advent calendar: 24 doors in a winter painting. Behind each door a Christmas
character delivers a procedural 3D flower, which you grow and bloom with your hands
(webcam + MediaPipe hand tracking). Every collected flower can be planted on a
snowy meadow, where they all grow again one by one.

## Folder structure

```
index.html              the calendar: doors, character scenes, flower stage, meadow
js/flower-engine.js     the flower engine: PARAMS, SPECIES (26 flowers), geometry, bloom
assets/backgrounds/     calendar painting + meadow picture
assets/characters/      Santa, snowman, gingerbread man and props (.webp)
```

## Run it locally

No build step. The webcam needs `http://localhost` or `https`, not a `file://` path:

```bash
python3 -m http.server 8642
```

Open **http://localhost:8642/**. Add `?today=2026-12-24` to unlock every door for testing.

## Change things

Everything personal is in the `CONFIG` block at the top of the script in `index.html`:

- `forWhom` — the line under the title
- `flowers` — which species appears on which day (keys of `SPECIES` in `js/flower-engine.js`)
- `messages` — a personal note for each day, shown under the flower

Character scenes are in the `SCENES` table in `index.html`; which day gets which scene
is `ROTATION` / `sceneFor()` (day 24 is the reindeer sleigh).

## How she plays it

- Click today's door (it glows). The view zooms in and a character brings the flower.
- **Left hand** — spread thumb and index finger to **grow** the flower.
- **Right hand** — spread them to make it **bloom**. No camera? "Let it grow by itself".
- **Flower Garden** — drag flowers from the basket onto the meadow; drag one back to remove it.

Opened doors and the meadow are saved in the visitor's browser (`localStorage`), so
everyone keeps their own progress.

## Publish on GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)`. The calendar is
then at `https://<user>.github.io/<repo>/`.
