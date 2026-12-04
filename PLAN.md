# Bento — build plan

## Files

```
index.html             page, share tags, Lucide icons
styles.css             look of the app (not of the exported picture)
js/app.js              wires everything together
js/layout.js           makes the five layouts and edits them (resize, remove, insert); pure maths, no DOM
js/render.js           draws background, text boxes, pictures and video frames; used by the screen and the downloads
js/motion.js           plans the video motion (build in, slow zoom, shuffle loop) for preview and recording
js/store.js            saves pictures (IndexedDB) and settings (localStorage)
js/samples.js          draws the sample set in the browser
og.png                 share preview picture, 1200 × 630
favicon.svg
apple-touch-icon.png   home-screen icon, 180 × 180
.vercelignore          keeps the brief and design notes off the live site
```

## How the layout works

- The picture is a grid of small square-ish cells sized to the chosen format (e.g. 4:5 gets more rows than columns).
- The grid is split again and again into two parts, always on a cell line, until there is one box per picture. This always fills the frame with no holes, and every edge lines up, which is what makes it read as a bento.
- Each picture knows its own shape. The app tries a few hundred splits and keeps the ones where tall pictures land in tall boxes and wide pictures in wide boxes, with no box much tinier than the rest.
- The title box prefers a wide box; the number box prefers a square one.
- **Shuffle** picks another of the best layouts. Boxes glide from where they are to where they go.
- **Drag** one box onto another and they trade places, with the same glide.

## Layouts and editing

- Five layouts: Made to fit, Hero (the first picture in the grid gets about 60% of the frame), Columns, Rows, Even. Shuffle stays within the chosen layout.
- Every layout is refined ×3 after it's made, so edges can move in thirds of a cell.
- Resizing moves a whole grid line between T-junctions, so the boxes on both sides shrink or grow together and the grid never gets holes. No box gets smaller than 60 px.
- Removing a box lets the neighbours on one side fill its space. Adding one splits the biggest box that can take it, so earlier edits survive.
- The library keeps everything you add; each picture or video is either in the grid or not.

## Video

- The motion is drawn on a canvas frame by frame and recorded with MediaRecorder: MP4 where the browser supports it (Safari, recent Chrome), otherwise WebM. No sound.
- Videos export at the standard size (1080 × 1350 for 4:5). Recording runs in real time, so an 8 s clip takes 8 s.

## One set of numbers, two drawings

- The layout is worked out in the real size of the post (1080 × 1350 for 4:5). The screen shows that same layout, scaled to fit.
- The download draws the same layout on a canvas at twice that size (2160 × 2700), with the same gap, corners, background and text. Text is wrapped by one shared function so the lines break in the same places on screen and in the file.

## Sizes

| Format | Screen layout | Download |
|---|---|---|
| 1:1 | 1080 × 1080 | 2160 × 2160 |
| 4:5 | 1080 × 1350 | 2160 × 2700 |
| 9:16 | 1080 × 1920 | 2160 × 3840 |
| 16:9 | 1920 × 1080 | 3840 × 2160 |

## Saving

- Pictures are shrunk to a sensible size on the way in and kept in IndexedDB, the browser's own file store. Nothing is sent anywhere.
- Layout, text and style settings go in localStorage on every change. A refresh brings back the exact layout.

## Motion

- Page open: boxes settle in one by one. With reduce motion on, they simply appear.
- Shuffle and swap: a soft glide. With reduce motion on, they move without travel.
- Controls: instant press feedback, a lift and shadow when a box is picked up, a tick drawn in place on the Download button when the file is ready.

## Phone

- The app fills the screen without the page scrolling. The picture sits on top, Shuffle under it, and the settings live in a panel below with three tabs: Pictures, Words, Style.
- On a phone, press and hold a box for a moment to pick it up, then drop it on another.

## Look

Open. To be explored in design before anything is built.
