# Jarvis Translate

A live two-way translator that runs in the browser. No build step, no API key.

## What it does

- **Conversation**: two mic buttons, one per language. Tap one and talk. The translation appears while you speak, each finished sentence is read aloud, and the mic stays open until you tap it again. "Take turns automatically" hands the mic to the other person after each translation.
- **Text**: type or paste up to 2,000 characters and get a translation as you type.
- **History**: every translation is kept on the device. Save the ones you want to keep as a phrasebook.
- 28 languages, including English, Mandarin, Cantonese, Malay and Tamil.
- Installable to a phone's home screen (PWA).

## How it works

| Job | What does it |
| --- | --- |
| Listening | The browser's Web Speech API (Chrome, Edge, Safari. Not Firefox.) |
| Translating | Chrome's on-device Translator when the language pack is already installed, otherwise the free [MyMemory](https://mymemory.translated.net/doc/spec.php) API |
| Speaking | The browser's built-in voices |

Things to know:

- MyMemory's free tier has a daily limit per IP address. The app shows a message when it's reached.
- Text you translate is sent to MyMemory, and Chrome sends mic audio to Google for recognition. Don't use it for anything confidential.
- History is stored in the browser's local storage only.

## Run it

The mic only works on `https://` or `localhost`.

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

To put it online, host the folder as a static site (GitHub Pages, Vercel, Netlify). There is nothing to build.

---

# Stage Planner

New to it? Press **Set up my group**. It asks three questions (what kind of group, how many people on each instrument, which stage) and lays out the plan for you. The app opens in a simple view; **Advanced tools** at the bottom right brings back the drawing tools, layers, snapping and the command line.

A second app in this repo, in [`stage-planner/`](stage-planner/). It's a 2D drafting tool, in the spirit of AutoCAD, for laying out bands, orchestras, choirs, Chinese orchestras and other ensembles on stage, to scale in metres.

## What it does

- **Stage templates**: 15 Singapore stages with dimensions copied from each venue's own technical specs (Esplanade Concert Hall, Victoria Concert Hall, Singapore Conference Hall, SOTA Concert Hall, SCCC Auditorium, UCC and more), plus your own stages: choose "Add a stage from its tech specs" in the Stage list, enter the widths, depth, shape and notes from the venue's rider, and it's saved under My stages in the browser and inside any plan that uses it. Each template shows its source and what the outline does and doesn't capture.
- **Rows of chairs**: arcs or straight rows around the podium. Change the number of chairs, radius, spacing, stands (one each or one per pair) and labels. Chairs colour themselves by section from the label.
- **Ensemble layouts**: starting layouts for symphony orchestra, string orchestra, concert band, Chinese orchestra, choir, big band and chamber groups, built from your player numbers.
- **Equipment library**: pianos, harp, timpani, mallets, drum kit, Chinese orchestra instruments, risers, amps, monitors and so on, at typical sizes you can edit.
- **CAD tools**: line, polyline, rectangle, circle, arc, text, dimension, measure, grid snap, object snap, ortho, layers with lock and hide, undo and redo, mirror across the centre line, and a command line that takes typed coordinates (`L`, `3,2`, `@1,0.5`, `@2<45`).
- **Checks and output**: anything outside the stage outline is ringed, an equipment list counts chairs, stands and players for the crew, and the plan exports as PNG, SVG, PDF (print) or a `.json` plan file.

## Run it

```sh
cd stage-planner
python3 -m http.server 8000
# open http://localhost:8000
```

No build step. Plans autosave in the browser's local storage.

## Editing the data

- `venues.js` holds the stage templates. Every figure is from the document linked in `src`. Venues revise their specs, so check them before relying on a plan.
- `library.js` holds equipment sizes, section colours and the ensemble layouts.
