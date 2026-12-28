# Status Badges

An [Owlbear Rodeo](https://www.owlbear.app) extension. Right-click a token to add D&D 5e condition badges, and read what each one does under the 2024 or 2014 rules.

## Install

In your [Owlbear profile](https://www.owlbear.app/profile), choose **Add Extension** and paste:

```
https://e1984.github.io/status-badges/manifest.json
```

Then turn it on for your room. Players don't install anything. To let them change badges, allow them to create, update and delete attachments in Player Permissions.

## Development

- `npm run dev`, `npm run build`, `npm test`, `npm run test:e2e` (needs a build and Playwright)
- Art goes in `art/`, named after the condition (`blinded.svg` or `.png`). The build draws the disc, ring and Exhaustion levels, and uses a [Lucide](https://lucide.dev) icon (ISC license) for anything missing. See [ART-BRIEF.md](ART-BRIEF.md).
- `src/data/conditions.ts` holds all the rules text, so nothing is downloaded during play.

Rules text is adapted from the System Reference Documents 5.1 and 5.2 by Wizards of the Coast LLC, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Not made or endorsed by Owlbear Rodeo.
