# Bento — design system

Drawn from five references: the Ulty wallet dashboard, the soil-sensor phone app, the "Customize section" picker, the word-settings panel, and the Wise statistics dashboard. They share one idea: **a near-black workspace made of rounded tiles, with one electric lime that marks what matters.** Bento is itself a grid of tiles, so the app and the thing it makes speak the same language.

This file covers the app around your picture. It does not limit what your exported picture looks like; that is set by your own gap, corner and background choices.

---

## 1. Principles

1. **Dark room, bright work.** The app is near-black so your pictures are the brightest thing on screen. Colour in the chrome is rare and always means something.
2. **Lime means "act here".** One accent, used for the main action on screen and for the selected state. Never as decoration, never on more than one primary button at a time.
3. **Everything is a tile.** Panels, buttons, option pickers and settings rows are rounded tiles on a darker ground, like the bento grid itself. Tiles nest: a darker track holds lighter tiles.
4. **Numbers are display type.** Sizes, gap, corner values and the picture count are set large and light, the way the references set balances and percentages.
5. **Calm until touched.** No motion on its own except the opening settle. Everything else moves because you did something.

---

## 2. Colour

### Ground and surfaces (dark, from darkest to lightest)

| Token | Hex | Use |
|---|---|---|
| `--ink-0` | `#0A0A0A` | Page ground behind everything |
| `--ink-1` | `#141414` | Main panels (settings panel, top bar) |
| `--ink-2` | `#1C1C1C` | Tiles inside panels (cards, option tiles) |
| `--ink-3` | `#262626` | Controls: tracks, inputs, segmented control ground |
| `--ink-4` | `#323232` | Hover on controls, selected segment, hairlines |
| `--ink-5` | `#444444` | Strong borders, slider fill |

### Text

| Token | Hex | Use |
|---|---|---|
| `--text-1` | `#F4F4F2` | Main text, big numbers |
| `--text-2` | `#A6A6A3` | Supporting text, unselected options |
| `--text-3` | `#6E6E6B` | Hints, placeholders, units |

### Accent and light tones

| Token | Hex | Use |
|---|---|---|
| `--lime` | `#E4FF3A` | Main action fill, selected outline, active indicator |
| `--lime-press` | `#CDE82A` | Main action pressed |
| `--on-lime` | `#151A00` | Text and icons on lime |
| `--lime-wash` | `rgba(228,255,58,0.14)` | Small chips (like "▲ 12.39%"), selected tile wash |
| `--lemon` | `#F3E97C` | Soft yellow tile (Wise), secondary highlight, used sparingly |
| `--chalk` | `#E9E9E6` | Light tile and light pill button (Wise "Bounce rate", the "Confirm" pill) |
| `--on-chalk` | `#141414` | Text on chalk |
| `--amber` | `#F2A23C` | End of the lime glow gradient only |

### Signature gradient: the lime glow

From the Ulty hero. Used once per screen at most, behind the one thing that deserves it.

```
radial-gradient(120% 140% at 0% 0%, #F6FFC2 0%, #E4FF3A 45%, #D9F02C 70%, #F2A23C 115%)
```

### States

| State | Treatment |
|---|---|
| Error | Text `#FF8A7A` on `rgba(255,120,100,0.12)`; never red fills |
| Success | Lime tick drawn in place on the control that did it |
| Focus | 2px `--lime` ring, 2px offset, on every focusable thing |

### Contrast rules

- Body text is `--text-1` or `--text-2` on `--ink-1/2/3` (all pass 4.5:1).
- `--text-3` is for hints only, never for anything you must read to use the app.
- Text on lime is always `--on-lime`. Text on chalk is always `--on-chalk`.

---

## 3. Type

| Role | Face | Notes |
|---|---|---|
| Interface and display | **Outfit** (Google Fonts) | Geometric, with light, wide numerals like the Ulty balance. Weights 300, 400, 500 only. |
| Values | **Geist Mono** (Google Fonts) | Only for live numeric readouts next to sliders and in value chips (the "0.120" in the word-settings reference). |

### Scale

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `display-xl` | 88 / 0.95 | 300 | One hero number per screen (export size, picture count) |
| `display` | 56 / 1.0 | 300 | Big stat in a tile |
| `title` | 24 / 1.2 | 400 | Panel and tile titles |
| `body` | 16 / 1.45 | 400 | Labels in rows, option names |
| `small` | 13 / 1.35 | 400 | Sub-labels ("3 expanded columns", "4/24") |
| `value` | 13 / 1 | 400, Geist Mono | Slider readouts, chip values |

- Numerals in `display` styles use tabular figures and tight tracking (`-0.02em`).
- Decimals and units after a big number drop to `--text-3` at 60% of the size, like "25.632**.00**" in Ulty.
- Sentence case everywhere. No all-caps labels.

---

## 4. Shape and space

### Radius (nested: inner = outer − padding)

| Token | Value | Use |
|---|---|---|
| `--r-shell` | 32px | App frame, large hero tile |
| `--r-tile` | 22px | Cards, panels, option tiles |
| `--r-control` | 14px | Inputs, slider tracks, segmented control, square buttons |
| `--r-chip` | 10px | Small chips, font chips |
| `--r-pill` | 999px | Pill buttons, toggles, round icon buttons |

### Spacing

4px base: `4, 8, 12, 16, 20, 24, 32, 40, 56`.
- Gap between tiles in the app: **8px** (tight, like the references' 6–10px gutters).
- Padding inside a tile: **20px** (16px on phones).
- Settings rows: 20px vertical padding, 1px `--ink-3` divider between rows.

### Elevation

No drop shadows on resting tiles; depth comes from the surface steps (`ink-1 → ink-2 → ink-3`).
One shadow exists, for a lifted tile while dragging: `0 18px 40px rgba(0,0,0,0.55)`.

---

## 5. Components

### Buttons

| Kind | Look | Use |
|---|---|---|
| **Primary** | `--lime` fill, `--on-lime` text, `--r-pill`, 48px tall | One per screen: Download |
| **Light pill** | `--chalk` fill, `--on-chalk` text, `--r-pill` | A floating confirm, like the "Confirm" pill |
| **Tile button** | `--ink-2` square tile, icon above label in `--text-2` | Grouped actions (Send / Receive / Swap / More in Ulty) |
| **Square accent** | 40px `--lime` square, `--r-chip`, plus icon | Add pictures, inside a tile corner |
| **Round icon** | 44px circle, `--ink-3`, icon in `--text-1` | Toolbars and phone dock |
| **Ghost** | No fill, `--text-2`, hover `--ink-3` | Low-priority actions (Clear all) |

### Segmented control

A `--ink-3` track with `--r-control`. The selected segment is an `--ink-4` tile with `--text-1` text and an icon; unselected segments are `--text-2` with no fill. From "Components / AI prompt".

### Option tile grid

Tiles in a 2 or 3 column grid on `--ink-2`, each with a small preview, a name in `body` and a sub-label in `small`. Selected: 1.5px `--lime` outline and `--lime-wash` fill. From the "Services 001–004" picker. Used for the four sizes and the background types.

### Chip grid

Small `--ink-3` chips with `--r-chip`; selected chip turns `--chalk` with `--on-chalk` text. From the font chips. Used for colour and gradient presets.

### Settings row

Label on the left (`body`, `--text-1`), sub-label under it (`small`, `--text-3`, e.g. "4/24" or "off"), control on the right. Rows divided by 1px `--ink-3`.

### Slider

A tall track: 44px high, `--ink-3`, `--r-control`. The filled part is `--ink-5`. The thumb is a 22×32 `--chalk` pill. The value sits above the track on the right in a small `--ink-3` chip set in `value`. From the word-settings panel.

### Toggle

52×30 `--ink-4` track, 24px `--chalk` knob. On: track turns `--lime`, knob `--on-lime`.

### Text field

48px, `--ink-2` fill, 1px `--ink-4` border, `--r-control`. Placeholder in `--text-3` shows a real example ("Brand refresh, 2026").

### Stat chip

`--lime-wash` fill, lime ▲ and value in `small`, `--r-pill`. For small live facts (e.g. "2× sharp").

### Stat tile

A tile with a title top-left in `title`, an optional square accent top-right, and a big `display` number bottom-left with a small unit after it. From Ulty's "Saving" and the soil app's "100 Total tests". Used to show the picture count and export size.

### Layout card

In the left Layouts panel: an `--ink-2` tile, `--r-control`, holding a small live preview of that layout (boxes drawn in `--ink-4`, pictures as their own thumbnails) and its name in `small`. Selected: 1.5px `--lime` outline and `--lime-wash` fill. On narrow screens the cards sit in a horizontal strip.

### Selected box

A selected box in the grid gets a 3px `--lime` ring and pill handles centred on each edge that can move: 6×28 (or 28×6) `--chalk` pills with a 1px `--ink-0` outline, hit area 32px. While dragging an edge, the boxes move with a 140ms glide per snap.

### Box toolbar

Floats above the selected box (below if there's no room): an `--ink-2` pill bar, 44px tall, with icon buttons in `--text-1` (width −/+, height −/+, swap, remove) separated by 1px `--ink-4` dividers. Remove is the last item. It glides with the box.

### Split button and menu

Download is a split button: the main part does the chosen download, a 40px chevron part opens a menu. The menu is an `--ink-2` panel, `--r-tile`, `0 18px 40px rgba(0,0,0,0.55)`, with rows of icon + label + small `--text-3` detail (e.g. "2160 × 2700"); the chosen row has a lime check.

### Library thumbnail

In the Pictures tab, each picture or video is a square tile. In the grid: full strength with a lime check badge top-left. Not in the grid: 45% opacity, no badge. Tapping toggles it. Videos show a small play badge and their length in `value` type. Delete is the round × top-right.

---

## 6. Icons

**Lucide**, 1.75px stroke, 20px in rows and buttons, 24px in tile buttons. Icons sit in `--text-2` and turn `--text-1` on hover; on lime they are `--on-lime`.

---

## 7. Motion

| Moment | Spec |
|---|---|
| Press (any button) | `scale(0.97)` in 90ms, ease-out; spring back on release |
| Hover | Surface steps up one ink level in 120ms |
| Segmented / option select | Selected tile slides to the new spot in 220ms, `cubic-bezier(.3,1.4,.5,1)` (slight overshoot) |
| Toggle | Knob slides 200ms with slight overshoot; track colour crossfades in sync |
| Shuffle and swap | Tiles glide to new places in 560ms, `cubic-bezier(.2,.9,.25,1)`; never jump |
| Drag | Tile lifts: `scale(1.03)` and the drag shadow in 140ms; target tile shows a lime outline; drop settles with a soft spring |
| Page open | Tiles settle one by one: 60ms apart, each rises 16px and fades in over 420ms |
| Download | Label → spinner (only after 300ms) → lime tick drawn in place for 1.2s → back to label |
| Video download | Label → "Recording 0–100%" with the motion playing on the stage while it records → tick → label |
| Edge resize | Each snap glides in 140ms; release saves |

**Motion in the exported video** (chosen by the user, not app chrome):

| Motion | Spec |
|---|---|
| Build in | Boxes in reading order, 80ms apart (faster with many boxes), each rises 28px, scales 0.96→1 and fades in over 500ms, ease-out |
| Slow zoom | Each picture drifts 1.00→1.08 (or back) across the whole clip, with a slight pan; alternating directions |
| Shuffle loop | Holds, then glides through two other layouts and back to the first over 800ms each, ease-in-out, so the clip loops cleanly |
| Videos play | Video boxes play from the start, muted |

**Reduce motion:** no travel, no scale, no stagger. Things appear and change in place, with at most a 120ms fade.

---

## 8. Voice

Plain, short, sentence case, verb first. "Add pictures", "Shuffle", "Download PNG". Empty state: "Drop your pictures here" with "Add pictures" and "Try the sample set". Errors say what happened and what to do: "That file isn't a picture. Try a JPG, PNG or WebP."
