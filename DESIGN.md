# Bento — design system

Bento's interface follows **My Brand**, a glass system: luminous, sleek, immersive. The tokens live in `design-tokens.css`, which loads once, before any other styles. `styles.css` uses them by name and never writes a hex colour, a px font size or a shadow by hand.

This covers the app around your picture. What goes *in* the exported picture (background colours, gradients, grain, box colours) is the user's own choice and is not limited by these tokens.

The old dark-and-lime direction (option A's first look) is retired. The option A **layout** stays: layouts on the left, picture in the middle, settings on the right.

---

## 1. Rules

1. Tokens by name only: `var(--color-primary)`, `var(--space-md)`, `var(--radius-md)`. If a value is missing, use the nearest token, or derive it from tokens in the one `:root` block at the top of `styles.css` (`--tap`, `--line`, `--ring`, `--icon-*`, `--glass*`, `--raised`, `--lift`, `--press`).
2. Fixed colour pairs: text on `--color-primary` is `--color-primary-foreground`; on `--color-accent` it's `--color-accent-foreground`; on `--color-muted` it's `--color-muted-foreground`. Body text is `--color-text-primary`, supporting text `--color-text-secondary`.
3. Gradients only ever as backgrounds.
4. Light is the default; dark follows the device, or `data-theme="dark"` on `<html>`. Every screen works in both.
5. Every interactive thing has default, hover, focus (a `--color-primary` ring), disabled and loading states, and is at least 44px (`--tap`) both ways.
6. Status colours always come with words.

## 2. Glass

Panels (Layouts, the picture panel, Settings) use `--color-surface` at 60% (`--glass`) with `backdrop-filter: blur(16px)` (`--glass-blur`), a `--line` `--color-border-subtle` edge, `--radius-lg` corners and `--shadow-md`. Popovers (the download menu, the box toolbar) use the stronger `--glass-strong` with `--shadow-lg`. Anything with words that can sit over the picture (the empty state, toasts) is a solid panel instead.

The page behind is `--color-background` with two soft glows (accent and `--color-primary-300`), so the glass has something to catch.

## 3. Type

| Role | Token |
|---|---|
| Headings, brand, row and panel titles | `--font-display` (Sora), 600 |
| Everything else | `--font-body` (Plus Jakarta Sans) |
| Numbers and readouts (sizes, slider values, the download size, video lengths) | `--font-mono` (JetBrains Mono) |

Sizes are `--text-h1` … `--text-small` with their matching `--leading-*`. The words *in* the exported picture (title and number boxes) are drawn in Sora too.

## 4. Colour roles in Bento

| Role | Tokens |
|---|---|
| The one main action (Download) | `--color-primary` / `--color-primary-foreground` |
| The main action in an area (Shuffle, Add, Download video), and "selected" (the selected box, the selected layout, swatch rings, switches on, library checks) | `--color-accent` / `--color-accent-foreground` |
| Quiet buttons, tracks, chips | `--color-muted` / `--color-muted-foreground` |
| Selected chip (background type, video length) | `--color-primary` / `--color-primary-foreground` |
| Selected segment (sizes, tabs) | `--raised` pill on a `--color-muted` track |
| Errors, the remove action on hover | `--color-error` on `--error-wash` |

## 5. Shape and space

- Corners: `--radius-lg` panels and the empty state; `--radius-md` cards, inputs and thumbnails; `--radius-sm` small things; `--radius-full` buttons, segments, chips, switches and toolbars.
- Space: small steps (`--space-xs`, `--space-sm`, `--space-md`) inside components, larger ones between areas.
- Shadows: `--shadow-sm` on cards and controls at rest, `--shadow-md` on panels and hovered cards, `--shadow-lg` on popovers, toasts and a box being dragged.

## 6. Layout grid

The app sits on the 12-column grid: at most `--grid-max-width` wide, centred, with `--grid-margin` at the sides and `--grid-gutter` between areas.

| Width | Columns | Layout |
|---|---|---|
| 1024px and up | 12 | Layouts 2, picture 6, settings 4 |
| 768–1023px | 8 | Layouts as a strip across all 8; picture 4, settings 4 |
| Below 768px | 4, then 1 | Everything stacked: layouts strip, picture, settings; `--grid-margin-sm` sides |

## 7. Icons

Lucide, outline, stroke 1.5, at 16px (`--icon-sm`), 20px (`--icon-md`) and 24px (`--icon-lg`).

## 8. Motion: calm

No overshoot anywhere. Durations `--duration-instant` … `--duration-slower`; easings `--ease-standard`, `--ease-enter`, `--ease-exit`, `--ease-spring` (no bounce).

| Moment | Spec |
|---|---|
| Page open | Panels rise in (`rise-in`), 75ms apart; layout cards and library thumbnails cascade |
| Boxes on open | Each box rises in, 75ms apart |
| Hover on buttons and cards | Lift 2px (`--lift`) with `--shadow-sm` → `--shadow-md` |
| Press | `--press` (scale 0.97) in `--duration-instant` |
| Shuffle, swap, layout change | Boxes glide in `--duration-slow`, `--ease-standard` |
| Edge resize | Each snap in `--duration-fast` |
| Segments and switches | `--duration-base` / `--duration-fast` with `--ease-spring` |
| Menus and toolbar | `scale-in` |
| Toasts | Rise in with `--ease-enter`, leave with `--ease-exit` |
| Download | Label → spinner (after 300ms) → tick drawn in place → label |

Reduce motion: `design-tokens.css` turns off every animation and transition, and things show at once in their final state.

**Motion in the exported video** is the user's choice and is not app chrome: build in, slow zoom, shuffle loop and videos playing, as set in the Motion tab.

## 9. Voice

Luminous, sleek, immersive: plain words, short sentences. Buttons say what they do. Errors say what happened and how to fix it.
