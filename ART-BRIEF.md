# Status Badges: art brief

The addon already works, using free stand-in icons (see `badge-preview.png`). This is the art that would replace them.

## What to make

**16 simple silhouettes:** 15 conditions and 1 extension icon.

**Draw only the symbol.** Leave out the dark circle, colored ring, drop shadow and level numbers. The addon adds those itself, so every badge matches exactly and ring colors can change without new art.

## File rules

| | |
| :--- | :--- |
| Format | SVG is best. PNG also works, at 1024 × 1024 px |
| Color | One solid color, any color. The addon turns it off-white |
| Background | Transparent |
| Shape | Roughly as wide as it is tall. Long, thin shapes end up tiny |
| Margins | Don't matter. The addon trims and centers each symbol |
| Text in SVGs | Convert it to outlines |

## Style

- **Solid, chunky shapes.** Filled silhouettes, not line drawings.
- **Made for 24 pixels.** Shrink it to 24 × 24 px. If you can't name it in a second, simplify it.
- **Thick details only.** On a 1024 px canvas, keep every line and gap at least 80 px wide.
- **One color means gaps do the work.** Show eyes, cracks and overlaps by cutting holes in the shape. Shading and gray tones disappear.
- **One family.** Same corner roundness and visual weight across all 16.

## The 15 conditions

The ring color is for reference. Don't draw it.

| File name | Symbol | Make sure it reads as | Ring |
| :--- | :--- | :--- | :--- |
| `blinded` | Closed eye with a diagonal slash | Can't see. Keep it unlike `unconscious` | Violet `#8E7DBE` |
| `charmed` | Heart with one large sparkle | Under a spell, not "health" | Violet `#8E7DBE` |
| `deafened` | Ear with a diagonal slash | Same slash as `blinded` | Violet `#8E7DBE` |
| `frightened` | Wide, startled eye or a screaming face | Fear, not "warning" | Violet `#8E7DBE` |
| `grappled` | Hand gripping a wrist | Being held by someone | Amber `#E09F3E` |
| `prone` | Figure lying flat on a ground line | Knocked down. Make the body thick, as this shape is wide | Amber `#E09F3E` |
| `restrained` | Two or three heavy chain links | Tied up. Keep it unlike `paralyzed` | Amber `#E09F3E` |
| `paralyzed` | Locked padlock | Completely unable to move | Rust `#D1495B` |
| `petrified` | Stone bust with one bold crack | Turned to stone | Rust `#D1495B` |
| `stunned` | Head with two or three stars circling it | Dazed | Rust `#D1495B` |
| `exhaustion` | Drooping hourglass or low battery | Worn out. **Keep the bottom-right corner simple:** the level number (1 to 6) covers it | Red `#E5383B` |
| `incapacitated` | Lightning bolt with a diagonal slash | Can't act. Same slash as `blinded` | Red `#E5383B` |
| `unconscious` | Two or three large Zs, with a closed eye if it fits | Out cold | Red `#E5383B` |
| `poisoned` | Skull with one droplet | Poison, not "dead" | Green `#52B788` |
| `invisible` | Figure with a dashed outline | Unseen. Use 6 to 8 thick dashes | Ice blue `#64B5F6` |

## The extension icon

| File name | Symbol | Notes |
| :--- | :--- | :--- |
| `extension` | A round token with a small badge at its top right | Shown at about 24 px in Owlbear's toolbar, in one color |

## Optional: store picture

`thumbnail.png`, 1280 × 720 px, full color. It's only needed to list the addon in Owlbear's extension store. If you'd rather not make one, it can be built from a screenshot.

## Sending it back

Put everything in **one zip**, named exactly as above, such as `blinded.svg` or `blinded.png`. Partial sets are fine: anything missing keeps its stand-in. For more than one version of a symbol, add a letter, such as `blinded-b.svg`, and say which one you prefer.

## Changed from the original brief

- **Symbols only,** not finished badges with circle and ring.
- **PNG is accepted** as well as SVG.
- **The red is brighter:** `#E5383B` instead of `#C1121F`, which was hard to see against the dark circle.
- **Each condition has one ring color.** The original gave two choices for some groups.
