# Status Badges

An [Owlbear Rodeo](https://www.owlbear.app) extension. Right-click a token to track its hit points and AC, add D&D 5e condition badges, and read what each one does under the 2024 or 2014 rules.

## Install

In your [Owlbear profile](https://www.owlbear.app/profile), choose **Add Extension** and paste:

```
https://e1984.github.io/status-badges/manifest.json
```

Then turn it on for your room. Players don't install anything, and need no extra permissions while a GM is in the room.

## Hit points and AC

**Edit Stats** sets HP, max HP, temporary HP and AC. Type a number, or `+5` or `-7` to change it. **Damage** and **Heal** work on everything selected: damage uses up temporary HP first, and healing stops at the maximum.

Anyone can change HP and temporary HP. Players can also change max HP, AC and conditions until the GM unticks that for a token. The GM can hide a token's numbers too: the map shows them to the GM alone, with an amber edge, while players' damage and healing still count.

Stats already on tokens from [Stat Bubbles for D&D](https://github.com/SeamusFinlayson/Bubbles-for-Owlbear-Rodeo) carry over. Turn that extension off for the room, or both will offer an **Edit Stats** menu. While it's on, its own bars show in place of these.

While a GM is in the room, their browser makes every change, so two people's changes can't overwrite each other. Without one, players need Owlbear's permission to update characters or attachments.

## Development

- `npm run dev`, `npm run build`, `npm test`, `npm run test:e2e` (needs a build and Playwright)
- Art goes in `art/`, named after the condition (`blinded.svg` or `.png`). The build draws the disc, ring and Exhaustion levels, and uses a [Lucide](https://lucide.dev) icon (ISC license) for anything missing. See [ART-BRIEF.md](ART-BRIEF.md).
- `src/data/conditions.ts` holds all the rules text, so nothing is downloaded during play.

Rules text is adapted from the System Reference Documents 5.1 and 5.2 by Wizards of the Coast LLC, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Not made or endorsed by Owlbear Rodeo.
