import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { toISODate } from '../../../domain/dates';
import { formatKg } from '../../../domain/load';
import { useSettings } from '../../hooks';
import { CheckinSheet } from '../checkin/CheckinSheet';
import { WeightSheet } from './WeightSheet';

/** Accesos de hoy en el inicio: peso (R9.4) y check-in (R12.2). */
export function TodayChips() {
  const today = toISODate();
  const weight = useLiveQuery(() => db.bodyWeights.get(today), [today]);
  const checkin = useLiveQuery(() => db.checkins.get(today), [today]);
  const { proteinTarget } = useSettings();
  const [open, setOpen] = useState<'weight' | 'checkin'>();

  const parts = [
    checkin?.sleep !== undefined && `😴 ${checkin.sleep}`,
    checkin?.energy !== undefined && `⚡ ${checkin.energy}`,
    checkin?.proteinPortions !== undefined && `🥩 ${checkin.proteinPortions}/${proteinTarget}`,
  ].filter(Boolean);

  return (
    <div className="today" aria-label="Hoy">
      <button type="button" className="chip chip--button today__chip" onClick={() => setOpen('weight')}>
        ⚖ {weight ? `${formatKg(weight.kg)} kg` : 'Peso de hoy'}
      </button>
      <button type="button" className="chip chip--button today__chip" onClick={() => setOpen('checkin')}>
        {parts.length ? parts.join(' · ') : '☀ Check-in'}
      </button>
      {open === 'weight' && <WeightSheet onClose={() => setOpen(undefined)} />}
      {open === 'checkin' && <CheckinSheet onClose={() => setOpen(undefined)} />}
    </div>
  );
}
