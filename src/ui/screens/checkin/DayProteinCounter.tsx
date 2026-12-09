import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { saveCheckin } from '../../../data/repo/body';
import { useSettings } from '../../hooks';
import { ProteinCounter } from './ProteinCounter';

/** Contador de proteína de un día: el mismo registro que el check-in (R12.2). */
export function DayProteinCounter({ date }: { date: string }) {
  const checkin = useLiveQuery(async () => (await db.checkins.get(date)) ?? null, [date]);
  const { proteinTarget } = useSettings();
  if (checkin === undefined) return null;
  return <Counter key={date} date={date} initial={checkin?.proteinPortions} target={proteinTarget} />;
}

function Counter({ date, initial, target }: { date: string; initial?: number; target: number }) {
  // Estado local inmediato para que toques rápidos no se pisen esperando a la base.
  const [value, setValue] = useState(initial);
  return (
    <ProteinCounter
      value={value}
      target={target}
      onChange={(proteinPortions) => {
        setValue(proteinPortions);
        void saveCheckin(date, { proteinPortions });
      }}
    />
  );
}
