# Study Dash

**Turn your study notes into a three-lane runner quiz.**

Upload a PDF or PowerPoint file, and Study Dash builds quiz questions from it. Then run down a school campus track, dodge buses and barricades, and answer questions to stay alive.

![Study Dash home screen](docs/screenshots/home-desktop.webp)

## Screenshots

| Run the track | Answer to stay alive |
| --- | --- |
| ![Runner on the three-lane track](docs/screenshots/run-track.webp) | ![Rescue question after a crash](docs/screenshots/run-quiz.webp) |

<img src="docs/screenshots/home-mobile.webp" width="280" alt="Study Dash home screen on a phone">

## Features

- **Quiz from your own notes.** Drop a `.pdf` or `.pptx` file (up to 20 MB). The game reads the text and builds up to 12 multiple-choice questions. PowerPoint speaker notes are included.
- **AI questions, with a local fallback.** With a Google Gemini API key, a server route asks Gemini for the questions. Without a key, the browser builds fill-in-the-blank questions from your file.
- **Three-lane 3D runner.** Switch lanes, jump road barriers, slide under hazard gantries, and dodge city buses and delivery trucks.
- **Timed questions.** Pick Easy (20 s), Medium (14 s), or Hard (9 s) per question. A wrong answer or an empty timer ends the run.
- **Crash rescue.** Hit an obstacle and a rescue question opens. Answer it correctly to get back on the track with a short shield.
- **Stars, combos, and milestones.** Collect gold stars for combo points. Distance milestones pop up with a cheer as you run.
- **Power-ups.** Grab floating tokens in the lanes. **Shield** smashes through obstacles for 6 seconds, **Magnet** pulls in nearby stars for 8 seconds, and **2× Points** doubles star points for 10 seconds. Each active boost shows on a timer badge in the run.
- **Sideline fans.** Friends stand on the grass beside the track with pompoms and signs. They turn to follow the runner, hop and wave as the runner passes, and cheer louder with confetti after combos, milestones, power-ups, and correct answers.
- **Score.** Your score is your star points plus 100 for each correct answer.
- **Star bank and shop.** Every star you collect goes into your star bank. Spend stars in the **Star shop** (the pink bag tile, or the star counter in the corner) on runner skins and on the Free run pass.
- **Runner skins.** Nine characters for the runner: Classic (free), Bumblebee, Pink Fox, Neon Robot, Pig Lord, Cosmonaut, Knight, Fawn Fairy, and Rabbit Wizard. Classic is the built-in runner. The other eight are rigged CC0 avatars from mint.gg that play their own run and jump motions. Owned skins can be swapped any time.
- **Custom skin.** The shop also has a builder for one custom skin. Pick one of eight jacket colors and one accessory (cap, ears, headphones, crown, or halo). The choice is saved in the profile and can be equipped like any other skin.
- **Free run.** Unlock it once with stars, then run with no quiz questions. A crash ends the run. Free runs keep their own best distance and stay off the quiz leaderboard.
- **Demo run.** No file ready? Use the included `demo-notes.pdf` sample ("Space Basics: A Study Guide").
- **Runs and records.** Your best score and top 8 runs stay in your browser on this device.
- **Three languages.** English, Spanish, and French, switchable in Settings.
- **Sound and music.** A looping theme track and sound effects, with separate Music and Sound effects switches.
- **Phone and desktop.** Keyboard controls on a computer. Swipe and tap on a touch screen.
- **Share button.** Opens your device share sheet, or copies the page link.
- **Adventure-game look.** The home menu and pop-ups use painted wood planks, stone tiles, and parchment cards.

## How to play

| Action | Keyboard | Touch |
| --- | --- | --- |
| Change lane | `←` `→` or `A` `D` | Swipe left or right |
| Jump | `↑` or `Space` | Swipe up |
| Slide | `↓` or `S` | Swipe down |
| Answer a question | `1`–`4` or `A`–`D` | Tap an answer |

1. Click **Play**, choose your PDF or PPTX, pick a timer, and click **Build my quiz**. Or click **Demo run** to load the sample notes.
2. Run down the track. Grab floating power-up tokens (Shield, Magnet, 2× Points) to boost the run. A quiz question opens while you run, or after a crash.
3. Pick the right answer before the timer runs out. A correct answer lets you keep running. A wrong answer ends the run.
4. At the end, check your distance, stars, score, and correct answers. Retry the run, or load a new file.
5. Spend your stars in the **Star shop**. Buy and equip runner skins, or unlock **Free run** for a run with no quiz questions. After you unlock it, the **Free run** plank and the shop both start a free run.

## Run it locally

**Requirements:** [Node.js](https://nodejs.org/) 20.19+ or 22.12+, and npm.

```bash
# 1. Install packages
npm install

# 2. (Optional) Add a Gemini key for AI-written questions
#    Copy .env.example to .env, then paste your key after GEMINI_API_KEY=
#    Get a free key at https://aistudio.google.com/apikey

# 3. Start the dev server
npm run dev
```

Open <http://127.0.0.1:5173> in your browser.

### Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | Google AI Studio key for Gemini questions. Without it, the game uses local fill-in-the-blank questions. |
| `GEMINI_MODEL` | No | Gemini model name. Default: `gemini-flash-lite-latest`. |

Keep your key in `.env`. Do not upload `.env` to GitHub. Only `.env.example` belongs in the repository.

### Production build

```bash
npm run build     # type-check and build into dist/
npm run preview   # serve the built app on a local Node server
```

### Hosting note

- **AI questions need the Node server.** The route `POST /api/questions` lives in `vite.config.ts` as a Vite middleware. It runs with `npm run dev` and `npm run preview`. On a static host, the game still works, but the questions come from the local fallback. To use AI on a static host, move that route to a serverless function.
- **Serve the site from the domain root.** The build uses Vite's default `base: '/'`. A host at the root of a domain (Netlify, Vercel, Cloudflare Pages) works as is. For a GitHub Pages project path such as `https://name.github.io/study-dash/`, set `base` in `vite.config.ts` first, or the assets will not load.

## Tech stack

- [Vite](https://vite.dev/) 8 + [TypeScript](https://www.typescriptlang.org/) — app bundling, dev server, and type checks
- [Three.js](https://threejs.org/) — 3D runner, obstacles, and campus scenery
- [unpdf](https://github.com/unjs/unpdf) — PDF text extraction in the browser
- [JSZip](https://stuk.github.io/jszip/) — PowerPoint slide reading
- [Google Gemini API](https://ai.google.dev/) — optional quiz question writing
- Web Audio API for sound effects, and an HTML audio element for the theme music
- `localStorage` — settings, best score, leaderboard, star bank, and owned skins (no account, no database)

## Project structure

```text
index.html                 Home menu, five pop-ups, HUD, and game layers
src/
  main.ts                  App flow: menus, upload, run scoring, records, sharing
  i18n.ts                  English, Spanish, and French text
  style.css                Base styles, in-run HUD, quiz card, game-over card
  home.css                 Storybook theme for the home menu and pop-ups
  types.ts                 Shared TypeScript types
  quiz/
    extract.ts             Read text from PDF and PPTX files
    generate.ts            Gemini request and local question generator
  game/
    RunnerGame.ts          Three.js three-lane runner, physics, obstacles, and power-ups
    powerups.ts            Power-up token art, effects, and timings
    spectators.ts          Sideline crowd that cheers for the runner
    skins.ts               Runner skins: colors, accessories, custom skin builder, and shop portraits
    avatars.ts             Loader and animation player for the CC0 runner avatars
    buildings.ts           Buildings along the track
    polyhaven.ts           Loader for the CC0 3D assets
  ui/
    QuizOverlay.ts         Question card, timer, and answer feedback
    dom.ts                 Small DOM helpers
  audio/
    AudioEngine.ts         Music and sound effect playback
public/
  audio/                   Theme music, sound effects, sound manifest
  demo-notes.pdf           Demo file for "Demo run"
  fonts/                   Luckiest Guy and Nunito font files
  images/                  Cove backgrounds and plank button art
  models/cc0/              Bus, delivery truck, road barrier (CC0)
  models/avatars/          Runner avatar GLB files and PNG portraits (CC0)
  polyhaven/               Poly Haven models, textures, and sky (CC0)
  mascot.webp              Game mascot
  plank-button.svg         Shared wood plank button art
docs/screenshots/          Images used in this README
audio-src/study-dash.json  Sound effect recipes (local render_*/ output is ignored)
vite.config.ts             Vite config and the Gemini /api/questions route
```

## Credits

- **Poly Haven** — school chair, bookshelf, wet floor sign, bench, gym floor texture, and sky HDR, all CC0. See [`public/polyhaven/CREDITS.md`](public/polyhaven/CREDITS.md).
- **Grab3D** — city bus, delivery truck, and road barrier models, all CC0. See [`public/models/cc0/CREDITS.md`](public/models/cc0/CREDITS.md).
- **mint.gg** — runner avatars from the 100 CC0 avatars page (100Avatars by Polygonal Mind; motions by Mesh2Motion), all CC0. See [`public/models/avatars/CREDITS.md`](public/models/avatars/CREDITS.md).
- **Fonts** — Luckiest Guy and Nunito from Google Fonts.
- **Music and sound effects** — made for this project. Sound effect recipes are in [`audio-src/study-dash.json`](audio-src/study-dash.json); the rendered files are in `public/audio/`.
- **Demo notes** — `public/demo-notes.pdf`, written for this project.
