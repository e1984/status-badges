import { useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ConditionPicker } from './components/ConditionPicker';
import { RuleCard } from './components/RuleCard';
import { StatsEditor } from './components/StatsEditor';
import { CONDITIONS, type ConditionId, type Ruleset } from './data/conditions';
import { badgeUrl } from './env';
import { setPinned, tokenName, type Active, type TokenState } from './obr/badgeManager';
import { shareRule } from './obr/broadcast';
import { allowed, perform, type Job } from './obr/jobs';
import { useIsGM, useRun, useRuleset, useStatBubbles, useTokens } from './useRoom';

export function App({ view }: { view: 'panel' | 'menu' | 'stats' }) {
  const tokens = useTokens();
  const isGM = useIsGM();
  const doubled = useStatBubbles() && isGM;
  const [ruleset, setRuleset] = useRuleset();
  const run = useRun();
  const ids = tokens.map((t) => t.token.id);
  const job = (j: Job, on = ids) => run(() => perform(on, j));
  const mayEdit = (t: TokenState) => isGM || allowed(t.token, { do: 'clear' });
  const edit = tokens.some(mayEdit);

  const stateOf = (id: ConditionId) => {
    const n = tokens.filter((t) => t.active.some((a) => a.id === id)).length;
    return n === 0 ? false : n === tokens.length ? true : 'mixed' as const;
  };
  const picker = <ConditionPicker stateOf={stateOf} onPick={(id) => job({ do: 'condition', id, on: stateOf(id) !== true })} />;
  const card = ({ id, level }: Active, on?: TokenState) => {
    const target = on ? [on.token.id] : [];
    const pinned = on?.pinned.includes(id);
    return (
      <RuleCard key={id} id={id} level={level} ruleset={ruleset} onShare={() => run(() => shareRule(id, ruleset, level))}
        onRemove={on && mayEdit(on) ? () => job({ do: 'condition', id, on: false }, target) : undefined}
        onStep={on && mayEdit(on) && id === 'exhaustion' ? (by) => job({ do: 'level', by }, target) : undefined}
        pinned={pinned} onPin={on && isGM ? () => run(() => setPinned(target, id, !pinned, ruleset)) : undefined} />
    );
  };
  const title = tokens.length === 0 ? 'Conditions' : tokens.length === 1 ? tokenName(tokens[0].token) : `${tokens.length} tokens`;
  const stats = tokens.length > 0 && <StatsEditor tokens={tokens} isGM={isGM} onJob={job} />;

  if (view === 'stats') {
    return (
      <main className="space-y-2 p-2.5">
        <h1 className="truncate text-sm font-semibold">{title}</h1>
        {stats}
      </main>
    );
  }
  return (
    <main className="space-y-2.5 p-2.5">
      <div className="flex items-center gap-2">
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</h1>
        <RulesetSwitch value={ruleset} onChange={setRuleset} />
      </div>
      {view === 'panel' && doubled && <p className="rounded-lg border border-amber p-2">Stat Bubbles is still on in this room, so its health bars are showing. Turn it off and refresh the page to switch to these. Your numbers carry over.</p>}
      {view === 'panel' && stats}
      {tokens.length > 0 && !edit && <p className="text-ash">The GM has locked conditions here.</p>}
      {edit && (view === 'menu' ? picker : <Fold title="Add or remove conditions">{picker}</Fold>)}
      {tokens.map((t) => (
        <section key={t.token.id} aria-label={tokenName(t.token)} className="space-y-2">
          {tokens.length > 1 && t.active.length > 0 && <h2 className="truncate font-semibold">{tokenName(t.token)}</h2>}
          {t.active.map((a) => card(a, t))}
        </section>
      ))}
      {edit && tokens.some((t) => t.active.length > 1) && <button className="act" onClick={() => job({ do: 'clear' })}>Remove all conditions</button>}
      {tokens.length === 0 && <Lookup card={(id) => card({ id })} />}
      {view === 'panel' && (
        <footer className="border-t border-line pt-2 text-xs text-ash">
          Rules adapted from the System Reference Documents 5.1 and 5.2 by Wizards of the Coast LLC, <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>.
        </footer>
      )}
    </main>
  );
}

function RulesetSwitch({ value, onChange }: { value: Ruleset; onChange: (r: Ruleset) => void }) {
  return (
    <div role="group" aria-label="Rules" className="flex rounded-md bg-panel p-0.5">
      {(['2024', '2014'] as const).map((r) => (
        <button key={r} aria-pressed={value === r} onClick={() => onChange(r)} className="rounded px-2 py-0.5 text-xs font-medium text-ash aria-pressed:bg-chalk aria-pressed:text-slate">{r}</button>
      ))}
    </div>
  );
}

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-lg border border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between px-2.5 py-1.5 font-medium">{title}<ChevronDown size={15} className="group-open:rotate-180" /></summary>
      <div className="px-2 pb-1">{children}</div>
    </details>
  );
}

/** With no token selected, the panel is a rules reference */
function Lookup({ card }: { card: (id: ConditionId) => React.ReactNode }) {
  const [open, setOpen] = useState<ConditionId | null>(null);
  const shown = useRef<HTMLDivElement>(null);
  return (
    <>
      <p className="text-ash">Select a token to see its conditions, or look one up.</p>
      <div className="grid grid-cols-2 gap-1">
        {CONDITIONS.map((c) => (
          <button key={c.id} aria-pressed={open === c.id} onClick={() => { setOpen(open === c.id ? null : c.id); requestAnimationFrame(() => shown.current?.scrollIntoView({ block: 'nearest' })); }}
            className="flex items-center gap-2 rounded-md px-1.5 py-1 text-left font-medium hover:bg-panel aria-pressed:bg-panel">
            <img src={badgeUrl(c)} alt="" className="size-6" />{c.name}
          </button>
        ))}
      </div>
      <div ref={shown}>{open && card(open)}</div>
    </>
  );
}
