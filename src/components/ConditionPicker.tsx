import { useState } from 'react';
import { CONDITIONS, type ConditionId } from '../data/conditions';
import { badgeUrl } from '../env';

type On = boolean | 'mixed';
interface Props { stateOf: (id: ConditionId) => On; onPick: (id: ConditionId) => void; disabled?: boolean }

export function ConditionPicker({ stateOf, onPick, disabled }: Props) {
  const [near, setNear] = useState<string | null>(null);
  return (
    <div onMouseLeave={() => setNear(null)}>
      <div className="grid grid-cols-5 gap-1">
        {CONDITIONS.map((c) => {
          const on = stateOf(c.id);
          return (
            <button key={c.id} aria-label={c.name} aria-pressed={on} disabled={disabled} onClick={() => onPick(c.id)} onMouseEnter={() => setNear(c.name)} onFocus={() => setNear(c.name)}
              className={`flex aspect-square max-h-14 w-full items-center justify-center rounded-md border-2 ${on === true ? 'border-amber bg-panel' : on === 'mixed' ? 'border-dashed border-amber' : 'border-transparent hover:not-disabled:bg-panel'}`}>
              <img src={badgeUrl(c)} alt="" className={`size-9 max-w-full ${on ? '' : 'opacity-80'}`} />
            </button>
          );
        })}
      </div>
      <p className="mt-1 h-5 text-center text-xs font-medium text-ash" aria-hidden>{near ?? 'Click to add or remove'}</p>
    </div>
  );
}
