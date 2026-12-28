import { useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ConditionPicker } from './components/ConditionPicker';
import { RuleCard } from './components/RuleCard';
import { CONDITIONS, type ConditionId, type Ruleset } from './data/conditions';
import { badgeUrl } from './env';
import { clearAll, setCondition, setPinned, stepLevel, tokenName, type Active, type TokenState } from './obr/badgeManager';
import { shareRule } from './obr/broadcast';
import { useRights, useRun, useRuleset, useTokens } from './useRoom';

export function App({ menu }: { menu: boolean }) {
  const tokens = useTokens();
  const { edit, isGM, loaded } = useRights();
  const [ruleset, setRuleset] = useRuleset();
  const run = useRun();
  const ids = tokens.map((t) => t.token.id);

  const stateOf = (id: ConditionId) => {
    const n = tokens.filter((t) => t.active.some((a) => a.id === id)).length;
    return n === 0 ? false : n === tokens.length ? true : 'mixed' as const;
  };
  const picker = <ConditionPicker stateOf={stateOf} disabled={!edit} onPick={(id) => run(() => setCondition(ids, id, stateOf(id) !== true))} />;
  const card = ({ id, level }: Active, on?: TokenState) => {
    const target = on ? [on.token.id] : [];
    const pinned = on?.pinned.includes(id);
    return (
      <RuleCard key={id} id={id} level={level} ruleset={ruleset} onShare={() => run(() => shareRule(id, ruleset, level))}
        onRemove={on && edit ? () => run(() => setCondition(target, id, false)) : undefined}
        onStep={on && edit && id === 'exhaustion' ? (by) => run(() => stepLevel(target, by)) : undefined}
        pinned={pinned} onPin={on && isGM ? () => run(() => setPinned(target, id, !pinned, ruleset)) : undefined} />
    );
  };

  return (
    <main className="space-y-2.5 p-2.5">
      <div className="flex items-center gap-2">
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold">{tokens.length === 0 ? 'Conditions' : tokens.length === 1 ? tokenName(tokens[0].token) : `${tokens.length} tokens`}</h1>
        <RulesetSwitch value={ruleset} onChange={setRuleset} />
      </div>
      {tokens.length > 0 && loaded && !edit && <p className="text-ash">To change badges, ask the GM to let players create, update and delete attachments.</p>}
      {tokens.length > 0 && edit && (menu ? picker : <Fold title="Add or remove conditions">{picker}</Fold>)}
      {tokens.map((t) => (
        <section key={t.token.id} aria-label={tokenName(t.token)} className="space-y-2">
          {tokens.length > 1 && t.active.length > 0 && <h2 className="truncate font-semibold">{tokenName(t.token)}</h2>}
          {t.active.map((a) => card(a, t))}
        </section>
      ))}
      {tokens.length > 0 && tokens.every((t) => !t.active.length) && !menu && <p className="text-ash">No conditions. Right-click a token to add some.</p>}
      {edit && tokens.some((t) => t.active.length > 1) && <button className="act" onClick={() => run(() => clearAll(ids))}>Remove all conditions</button>}
      {tokens.length === 0 && <Lookup card={(id) => card({ id })} />}
      {!menu && (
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
