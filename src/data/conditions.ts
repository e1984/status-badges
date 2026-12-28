import rings from './rings.json';

export type Ruleset = '2024' | '2014';
export type ConditionId = keyof typeof rings;
export interface ConditionDef {
  id: ConditionId;
  name: string;
  /** Badge ring */
  color: string;
  summary: Record<Ruleset, string[]>;
  /** What the 2024 rules changed in play, if anything */
  change?: string;
  /** Conditions this one brings along */
  includes?: ConditionId[];
}

export const MAX_LEVEL = 6;

/** Shortened from the System Reference Documents 5.2 (2024) and 5.1 (2014). */
const RULES: Record<ConditionId, Omit<ConditionDef, 'id' | 'color'>> = {
  blinded: {
    name: 'Blinded',
    summary: {
      '2024': ["Can't see. Automatically fails ability checks that need sight.", 'Attacks against it have Advantage. Its own attacks have Disadvantage.'],
      '2014': ["Can't see. Automatically fails ability checks that need sight.", 'Attacks against it have advantage. Its own attacks have disadvantage.'],
    },
  },
  charmed: {
    name: 'Charmed',
    summary: {
      '2024': ["Can't attack the charmer or target them with damaging abilities or magic.", 'The charmer has Advantage on ability checks to interact with it socially.'],
      '2014': ["Can't attack the charmer or target them with harmful abilities or magic.", 'The charmer has advantage on ability checks to interact with it socially.'],
    },
  },
  deafened: {
    name: 'Deafened',
    summary: {
      '2024': ["Can't hear. Automatically fails ability checks that need hearing."],
      '2014': ["Can't hear. Automatically fails ability checks that need hearing."],
    },
  },
  exhaustion: {
    name: 'Exhaustion',
    summary: {
      '2024': ['D20 Tests: subtract 2 × its level.', 'Speed: subtract 5 feet × its level.', 'Dies at level 6.', 'A Long Rest removes 1 level.'],
      '2014': ['Level 1: disadvantage on ability checks.', 'Level 2: speed halved.', 'Level 3: disadvantage on attacks and saving throws.', 'Level 4: hit point maximum halved.', 'Level 5: speed 0.', 'Level 6: death.', 'Levels add up. A long rest with food and drink removes 1 level.'],
    },
    change: 'One growing penalty replaces the six separate effects.',
  },
  frightened: {
    name: 'Frightened',
    summary: {
      '2024': ['Disadvantage on ability checks and attacks while it can see the source of its fear.', "Can't willingly move closer to the source."],
      '2014': ['Disadvantage on ability checks and attacks while it can see the source of its fear.', "Can't willingly move closer to the source."],
    },
  },
  grappled: {
    name: 'Grappled',
    summary: {
      '2024': ["Speed is 0 and can't increase.", 'Disadvantage on attacks against anyone but the grappler.', 'The grappler can drag or carry it. Each foot costs 1 extra foot, unless it is Tiny or at least two sizes smaller.'],
      '2014': ["Speed is 0 and can't increase.", 'Ends if the grappler is incapacitated.', "Ends if something moves it out of the grappler's reach."],
    },
    change: 'It now has Disadvantage on attacks against anyone but the grappler.',
  },
  incapacitated: {
    name: 'Incapacitated',
    summary: {
      '2024': ["Can't take actions, Bonus Actions or Reactions.", 'Loses Concentration.', "Can't speak.", 'Disadvantage on Initiative if it is Incapacitated when it rolls.'],
      '2014': ["Can't take actions or reactions."],
    },
    change: "It now can't speak, and has Disadvantage on Initiative.",
  },
  invisible: {
    name: 'Invisible',
    summary: {
      '2024': ['Advantage on Initiative if it is Invisible when it rolls.', "Unaffected by anything that must see its target, unless the source can see it. Its gear is hidden too.", 'Attacks against it have Disadvantage. Its own attacks have Advantage. Neither applies against a creature that can see it.'],
      '2014': ["Can't be seen without magic or a special sense. Counts as heavily obscured for hiding.", 'Noise and tracks can still give it away.', 'Attacks against it have disadvantage. Its own attacks have advantage.'],
    },
    change: 'It now has Advantage on Initiative, and loses its attack benefits against anyone who can see it.',
  },
  paralyzed: {
    name: 'Paralyzed',
    includes: ['incapacitated'],
    summary: {
      '2024': ["Speed is 0 and can't increase.", 'Automatically fails Strength and Dexterity saves.', 'Attacks against it have Advantage.', 'Any hit from within 5 feet is a Critical Hit.'],
      '2014': ["Can't move or speak.", 'Automatically fails Strength and Dexterity saves.', 'Attacks against it have advantage.', 'Any hit from within 5 feet is a critical hit.'],
    },
  },
  petrified: {
    name: 'Petrified',
    includes: ['incapacitated'],
    summary: {
      '2024': ['Turned to stone or similar, with its nonmagical gear. Weighs ten times as much and stops aging.', "Speed is 0 and can't increase.", 'Attacks against it have Advantage.', 'Automatically fails Strength and Dexterity saves.', 'Resistance to all damage.', 'Immune to the Poisoned condition.'],
      '2014': ['Turned to stone or similar, with its nonmagical gear. Weighs ten times as much and stops aging.', "Can't move or speak. Unaware of its surroundings.", 'Attacks against it have advantage.', 'Automatically fails Strength and Dexterity saves.', 'Resistance to all damage.', 'Immune to poison and disease. Any already in its system is paused.'],
    },
    change: 'Its immunity now covers only the Poisoned condition, not all poison and disease.',
  },
  poisoned: {
    name: 'Poisoned',
    summary: {
      '2024': ['Disadvantage on attacks and ability checks.'],
      '2014': ['Disadvantage on attacks and ability checks.'],
    },
  },
  prone: {
    name: 'Prone',
    summary: {
      '2024': ["Can only crawl, or spend half its Speed to stand up. Can't stand if its Speed is 0.", 'Disadvantage on its attacks.', 'Attacks against it have Advantage from within 5 feet, and Disadvantage from farther away.'],
      '2014': ['Can only crawl until it stands up.', 'Disadvantage on its attacks.', 'Attacks against it have advantage from within 5 feet, and disadvantage from farther away.'],
    },
  },
  restrained: {
    name: 'Restrained',
    summary: {
      '2024': ["Speed is 0 and can't increase.", 'Attacks against it have Advantage. Its own attacks have Disadvantage.', 'Disadvantage on Dexterity saves.'],
      '2014': ["Speed is 0 and can't increase.", 'Attacks against it have advantage. Its own attacks have disadvantage.', 'Disadvantage on Dexterity saves.'],
    },
  },
  stunned: {
    name: 'Stunned',
    includes: ['incapacitated'],
    summary: {
      '2024': ['Automatically fails Strength and Dexterity saves.', 'Attacks against it have Advantage.'],
      '2014': ["Can't move. Can speak only falteringly.", 'Automatically fails Strength and Dexterity saves.', 'Attacks against it have advantage.'],
    },
    change: 'The condition no longer stops it from moving.',
  },
  unconscious: {
    name: 'Unconscious',
    includes: ['incapacitated', 'prone'],
    summary: {
      '2024': ["Drops what it's holding. Stays Prone when this ends.", "Speed is 0 and can't increase.", 'Attacks against it have Advantage.', 'Automatically fails Strength and Dexterity saves.', 'Any hit from within 5 feet is a Critical Hit.', 'Unaware of its surroundings.'],
      '2014': ["Drops what it's holding and falls prone.", "Can't move or speak. Unaware of its surroundings.", 'Attacks against it have advantage.', 'Automatically fails Strength and Dexterity saves.', 'Any hit from within 5 feet is a critical hit.'],
    },
  },
};

export const CONDITIONS: ConditionDef[] = (Object.keys(RULES) as ConditionId[]).map((id) => ({ id, color: rings[id], ...RULES[id] }));
const byId = new Map(CONDITIONS.map((c) => [c.id as string, c]));
export const isCondition = (id: unknown): id is ConditionId => typeof id === 'string' && byId.has(id);
export const condition = (id: ConditionId) => byId.get(id)!;

export const clampLevel = (n: unknown) => Math.min(MAX_LEVEL, Math.max(1, Math.round(Number(n)) || 1));

/** Name with its level, as shown in lists and messages */
export const titleOf = (id: ConditionId, level?: number) => (id === 'exhaustion' && level ? `Exhaustion ${level}` : condition(id).name);

/** The rules that apply right now: Exhaustion works out its numbers for the level it's at. */
export function rulesFor(id: ConditionId, ruleset: Ruleset, level?: number): string[] {
  const lines = condition(id).summary[ruleset];
  if (id !== 'exhaustion' || !level) return lines;
  if (level >= MAX_LEVEL) return ['Dead: level 6 kills it.'];
  if (ruleset === '2024') return [`Subtract ${2 * level} from its D20 Tests.`, `Speed drops by ${5 * level} feet.`, 'Dies at level 6. A Long Rest removes 1 level.'];
  // Speed 0 replaces halved speed
  return lines.filter((_, i) => i < level && !(i === 1 && level >= 5)).map((l) => l.replace(/^Level \d: (.)/, (_m, c: string) => c.toUpperCase())).concat('A long rest with food and drink removes 1 level.');
}
export const includedIn = (id: ConditionId) => (condition(id).includes ?? []).map(condition);

/** One line for a toast or a map label */
export const oneLine = (id: ConditionId, ruleset: Ruleset, level?: number) =>
  [`${titleOf(id, level)} (${ruleset}):`, ...includedIn(id).map((c) => `Also ${c.name}.`), ...rulesFor(id, ruleset, level)].join(' ');
