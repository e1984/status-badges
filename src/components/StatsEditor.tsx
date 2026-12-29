import { useEffect, useRef, useState } from 'react';
import type { TokenState } from '../obr/badgeManager';
import { allowed, type Job } from '../obr/jobs';
import { parse, readLocks, readStats, type Lock, type Stat } from '../obr/stats';

interface Props { tokens: TokenState[]; isGM: boolean; onJob: (job: Job) => void }

const LOCKS: [Lock, string][] = [['stats', 'Players can edit max HP and AC'], ['conditions', 'Players can edit conditions'], ['numbers', 'Players can see HP and AC']];

/** Health and armor for everything selected. With several tokens, a change applies to each of them. */
export function StatsEditor({ tokens, isGM, onJob }: Props) {
  const [amount, setAmount] = useState('');
  const items = tokens.map((t) => t.token);
  const all = items.map(readStats);
  const locks = items.map(readLocks);
  const secret = !isGM && locks.every((l) => l.numbers);
  // A hidden creature can't say whether it has hit points
  const tracked = secret || all.some((s) => s.max || s.hp);
  const n = tracked && /^\d{1,4}$/.test(amount) ? Number(amount) : 0;

  const field = (stat: Stat, label: string, look: string) => {
    const values = new Set(all.map((s) => s[stat]));
    const open = isGM || items.some((i) => allowed(i, { do: 'set', stat, to: '1' }));
    const known = isGM || !locks.some((l) => l.numbers);
    return <Field key={`${stat} ${items.map((i) => i.id).join()}`} label={label} look={look} value={known && values.size === 1 ? String([...values][0]) : ''} disabled={!open} onSave={(to) => onJob({ do: 'set', stat, to })} />;
  };

  return (
    <section aria-label="Stats" className="space-y-2">
      {secret ? <p className="text-ash">The GM is hiding these numbers. Damage and healing still count.</p> : (
        <div className="grid grid-cols-4 gap-1.5">
          {field('hp', 'HP', 'bg-hp')}
          {field('max', 'Max HP', 'bg-hp/50')}
          {field('temp', 'Temp HP', 'bg-temp')}
          {field('ac', 'AC', 'bg-ac')}
        </div>
      )}
      <form className="flex gap-1.5" onSubmit={(e) => {
        e.preventDefault();
        if (!n) return;
        const by = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        onJob({ do: by?.value === 'heal' ? 'heal' : 'damage', by: n });
        setAmount('');
      }}>
        <input aria-label="Amount of damage or healing" placeholder="Amount" inputMode="numeric" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 4))}
          className="h-8 w-full min-w-0 flex-1 rounded-md border border-line bg-panel px-2 text-center font-semibold placeholder:font-normal placeholder:text-ash" />
        <button value="damage" disabled={!n} className="h-8 rounded-md bg-hp px-2.5 font-medium">Damage</button>
        <button value="heal" disabled={!n} className="h-8 rounded-md bg-temp px-2.5 font-medium">Heal</button>
      </form>
      {isGM && (
        <div className="border-t border-line pt-1.5">
          {LOCKS.map(([lock, label]) => {
            const shut = locks.filter((l) => l[lock]).length;
            return <Check key={lock} label={label} on={shut === 0} mixed={shut > 0 && shut < locks.length} onChange={() => onJob({ do: 'lock', lock, on: shut === 0 })} />;
          })}
        </div>
      )}
    </section>
  );
}

function Field({ label, look, value, disabled, onSave }: { label: string; look: string; value: string; disabled: boolean; onSave: (text: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);
  // The number on the token is the truth once it changes
  useEffect(() => setDraft(null), [value]);
  const save = () => {
    const text = draft;
    setDraft(null);
    if (cancelled.current || text === null || text.trim() === value) return void (cancelled.current = false);
    if (text.trim() === '' ? value !== '' && label !== 'HP' : parse(text)) onSave(text.trim());
  };
  return (
    <label className="block text-center">
      <input value={draft ?? value} placeholder="–" disabled={disabled} autoComplete="off" title="Type a number, or +5 or -7 to change it"
        onChange={(e) => setDraft(e.target.value.replace(/[^\d+-]/g, '').slice(0, 5))} onFocus={(e) => e.target.select()} onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Escape') cancelled.current = true;
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
        }}
        className={`h-9 w-full rounded-md text-center text-base font-semibold placeholder:text-chalk/70 disabled:cursor-not-allowed disabled:opacity-60 ${look}`} />
      <span className="text-[11px] text-ash">{label}</span>
    </label>
  );
}

function Check({ label, on, mixed, onChange }: { label: string; on: boolean; mixed: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-panel">
      <input type="checkbox" className="size-4 accent-amber" checked={on} ref={(el) => { if (el) el.indeterminate = mixed; }} onChange={onChange} />
      {label}
    </label>
  );
}
