# Bento — brief

A small web app that turns a handful of pictures and videos into one designed bento grid, ready to post or drop on a slide, as a still picture or a short video.

## Who it is for

Designers, makers and small businesses who want to show several pieces of their work in one post or slide that looks designed, not dumped.

## What it does

1. I drop my pictures and videos.
2. It lays them out as a bento grid by itself, or I pick one of five layouts.
3. I shuffle until I like it, then fine-tune: resize a box, swap boxes, take a box out.
4. I add a title and a number.
5. I download it at the right size for a post or a slide: a sharp PNG, or a short video with motion.

## What is in it

- **Media in.** Drop as many pictures and videos as I like, or load a sample set drawn in the browser.
- **Choose what's used.** Everything I add sits in my library; I choose which ones are in the grid (upload 10, use 5).
- **A layout made to fit.** Tall pictures get tall boxes, wide pictures get wide boxes.
- **Five layouts.** A panel on the left: Made to fit, Hero, Columns, Rows, Even. Click one to apply it.
- **Shuffle.** One button moves the boxes to new places in the current layout with a smooth glide, never a jump.
- **Swap.** Drag one box onto another to swap them.
- **Edit a box.** Click a box to select it. Drag its edges to resize it (they snap to the grid and the neighbours shrink or grow to fill), use width and height buttons, or remove it from the grid.
- **Title box.** One box with a title, in the same grid.
- **Number box.** One box with a big number and a short label (like "12 screens"), in the same grid.
- **Four sizes.** 1:1, 4:5, 9:16 and 16:9.
- **Style.** Gap, corner roundness, and a background: a colour, a gradient, or grain.
- **Motion.** Build in (boxes settle in one by one), slow zoom on pictures, a shuffle loop through layouts, and videos playing in their boxes. Each can be on or off; the clip length is picked from a few options.
- **Opening motion.** When the page opens, the boxes settle in one by one. When the device is set to reduce motion, they simply appear.
- **Download.** A sharp PNG at twice the size, or a video (MP4 where the browser can make it, otherwise WebM) at the standard size.
- **Saved.** My work is saved in the browser, so a refresh never loses it.

## What is left out

- Sign-in
- A database (on a server)
- Templates beyond the five layouts
- Sound in the exported video

## Decisions so far

- **Web address:** `https://makebento.vercel.app` (used for the share preview tags). Code: `github.com/samirinyemi/Bento-Grid` (public); every push to `main` deploys to Vercel project `bento-grid`.
- **Title and number boxes:** both on by default, and each can be switched off; the grid refills the space. The number starts as the count of media in the grid until a number is typed.
- **The look:** the option A layout (layouts on the left, your picture in the middle, settings on the right in tabs: Pictures, Words, Style, Motion; the four sizes and Download in the top bar), styled with the **My Brand** glass system. Tokens are in `design-tokens.css`, loaded once before `styles.css`; `DESIGN.md` says how Bento uses them. Light by default, dark with the device. Laid on the 12-column grid: at most 1200px wide, centred; layouts become a strip below 1024px; everything stacks below 768px.
- **Resizing:** drag a selected box's edges; edges snap to a fine grid (thirds of a cell), and the whole shared line moves so there are never holes.
- **Video size:** videos export at the standard size (1080 × 1350 for 4:5), not twice the size, so recording stays smooth.

## When it works

On my phone, I drop five pictures, shuffle twice, add a title, and download a sharp 4:5 picture I would post today. On my laptop, I drop ten pictures and a video, use six of them, pick the Hero layout, make the hero box a bit bigger, turn on build in and slow zoom, and download an 8-second video.

---

## Build rules

Every change to this app follows these rules.

1. **Plain web only.** Plain HTML, CSS and JavaScript in this folder. No framework, no build step, nothing to install. It must deploy to Vercel as static files.
2. **Downloads are drawn on a canvas.** The PNG and the video are drawn with the Canvas API from the same layout numbers the screen uses, so the download matches the screen. Video is recorded from that canvas in the browser (MediaRecorder).
3. **Media never leaves the browser.** No uploads, no server, no analytics that see pictures or videos. Work is kept in the browser's own storage (IndexedDB for media, localStorage for settings).
4. **Lucide icons** for every icon.
5. **No scroll bars anywhere.** Hide every scroll bar; scrolling still works.
6. **Share preview.** The page has a title, a short description and a preview picture for when the link is shared.
7. **Use the My Brand design system.** Every colour, font, size, space, corner, shadow and timing comes from `design-tokens.css` by name; never write a hex colour, a px font size or a shadow by hand. Follow `DESIGN.md`. Anything tappable is at least 44px. Use the `frontend-design` and `fable-micro-interactions` skills for any visual or interaction work.
8. **Respect reduced motion.** Anything that moves in the app has a still version for devices set to reduce motion. (Motion the user chooses for their exported video is theirs.)
9. **Never add** sign-in or a server database.
