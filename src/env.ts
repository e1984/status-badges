import type { ConditionId } from './data/conditions';

export const ID = 'io.github.e1984.status-badges';
/** Full addresses, because Owlbear loads these from its own page */
export const siteUrl = (path: string) => new URL(import.meta.env.BASE_URL + path, location.origin).href;
/** The address changes with the artwork, so no browser keeps showing an old picture */
export const badgeUrl = ({ id, level }: { id: ConditionId; level?: number }) => siteUrl(`badges/${id}${id === 'exhaustion' && level ? `-${level}` : ''}.webp?v=${__ART__}`);
