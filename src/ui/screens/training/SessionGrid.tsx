import type { Day, Session } from '../../../data/types';
import { shortDate } from '../../../domain/dates';
import { formatLoad } from '../../../domain/load';
import { formatPrescription } from '../../../domain/prescription';
import { formatResult, gridColumns, resultFor } from '../../../domain/session';
import { blockStyle } from '../../blocks';

interface SessionGridProps {
  day: Day;
  sessions: Session[];
  minColumns: number;
  onOpen: (sessionId: number) => void;
}

/** Vista grilla como la planilla: ítems × Sesión 1…N (R3.4, R3.4.1). */
export function SessionGrid({ day, sessions, minColumns, onOpen }: SessionGridProps) {
  const columns = gridColumns(sessions, minColumns);
  return (
    <div className="grid-scroll">
      <table className="session-grid">
        <thead>
          <tr>
            <th scope="col" className="session-grid__sticky">
              Ejercicio
            </th>
            <th scope="col">Peso base</th>
            {columns.map(({ number, session }) => (
              <th key={number} scope="col">
                {session ? (
                  <button type="button" className="session-grid__head" onClick={() => onOpen(session.id!)}>
                    S{number}
                    <small>{session.finishedAt === undefined ? 'en curso' : shortDate(session.date)}</small>
                  </button>
                ) : (
                  <span className="session-grid__head">S{number}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {day.items.map((item) => (
            <tr key={item.uid}>
              <th scope="row" className={`session-grid__sticky block--${blockStyle(item.block).color}`} title={item.objective}>
                <span className="session-grid__name">{item.name}</span>
                <small>{formatPrescription(item.prescription).join(' · ')}</small>
              </th>
              <td className="session-grid__base">{formatLoad(item.baseLoad) || item.baseLoadText}</td>
              {columns.map(({ number, session }) => {
                if (!session) return <td key={number} className="cell" />;
                const result = resultFor(session, item);
                const text = formatResult(result);
                const plainOk = result.asPlanned && result.status === 'done' && !result.note;
                return (
                  <td key={number} className={`cell cell--${result.status}`} title={text}>
                    <button type="button" onClick={() => onOpen(session.id!)} aria-label={`S${number} ${item.name}: ${text || 'sin registrar'}`}>
                      {plainOk ? '✓' : text}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
