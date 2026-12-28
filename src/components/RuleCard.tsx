import { useState } from 'react';
import { ArrowLeftRight, Megaphone, Minus, Pin, Plus, X } from 'lucide-react';
import { condition, includedIn, MAX_LEVEL, rulesFor, titleOf, type ConditionId, type Ruleset } from '../data/conditions';
import { badgeUrl } from '../env';

interface Props {
  id: ConditionId;
  level?: number;
  ruleset: Ruleset;
  onShare: () => void;
  onRemove?: () => void;
  onLevel?: (level: number) => void;
  pinned?: boolean;
  onPin?: () => void;
}

function Rules({ id, level, ruleset }: Pick<Props, 'id' | 'level' | 'ruleset'>) {
  return (
    <>
      <ul className="list-disc space-y-1 pl-4 marker:text-ash">
        {rulesFor(id, ruleset, level).map((r) => <li key={r}>{r}</li>)}
      </ul>
      {includedIn(id).map((c) => (
        <div key={c.id} className="mt-1.5">
          <p className="font-medium">Also {c.name}:</p>
          <ul className="list-disc space-y-0.5 pl-4 text-ash">{c.summary[ruleset].map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
      ))}
    </>
  );
}

export function RuleCard({ id, level, ruleset, onShare, onRemove, onLevel, pinned, onPin }: Props) {
  const [compare, setCompare] = useState(false);
  const def = condition(id);
  const other: Ruleset = ruleset === '2024' ? '2014' : '2024';
  const title = titleOf(id, level);
  return (
    <article aria-label={title} className="rounded-lg bg-panel p-2.5">
      <header className="mb-1.5 flex items-center gap-2">
        <img src={badgeUrl({ id, level })} alt="" className="size-8" />
        <h2 className="min-w-0 flex-1 text-[15px] font-semibold">{title}</h2>
        {onLevel && level && (
          <span className="flex items-center">
            <button className="act" aria-label="Lower Exhaustion level" onClick={() => onLevel(level - 1)}><Minus size={15} /></button>
            <button className="act" aria-label="Raise Exhaustion level" disabled={level >= MAX_LEVEL} onClick={() => onLevel(level + 1)}><Plus size={15} /></button>
          </span>
        )}
        {onRemove && <button className="act" aria-label={`Remove ${def.name}`} onClick={onRemove}><X size={15} /></button>}
      </header>
      <Rules id={id} level={level} ruleset={ruleset} />
      {compare && (
        <section aria-label={`${other} rules`} className="mt-2 border-t border-line pt-2">
          <p className="mb-1 font-semibold">{other} rules</p>
          <p className="mb-1.5 text-ash">{def.change ? `Changed in 2024: ${def.change}` : 'Works the same way in both.'}</p>
          <Rules id={id} level={level} ruleset={other} />
        </section>
      )}
      <footer className="-mb-1 -ml-2 mt-1.5 flex flex-wrap items-center">
        <button className="act" aria-pressed={compare} aria-label={`Compare ${def.name} with ${other}`} onClick={() => setCompare(!compare)}>
          <ArrowLeftRight size={13} />{other}{def.change && <span className="text-amber">changed</span>}
        </button>
        <button className="act" aria-label={`Share ${def.name} with the room`} onClick={onShare}><Megaphone size={13} />Share</button>
        {onPin && <button className="act" aria-pressed={!!pinned} aria-label={`Pin ${def.name} rule on the map`} onClick={onPin}><Pin size={13} />{pinned ? 'Pinned' : 'Pin'}</button>}
      </footer>
    </article>
  );
}
