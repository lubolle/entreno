import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState, type ChangeEvent } from 'react';
import { backupFileName, backupStatus, exportBackup, importBackup, parseBackup, type ParsedBackup } from '../../../data/backup';
import { shortDate } from '../../../domain/dates';
import { Button, Icon, Sheet } from '../../components';
import { downloadFile } from '../../download';

async function exportNow() {
  downloadFile(backupFileName(), JSON.stringify(await exportBackup()), 'application/json');
}

/** Aviso en el inicio si corresponde hacer un respaldo (R10.4). */
export function BackupReminder() {
  const status = useLiveQuery(() => backupStatus());
  if (!status?.due) return null;
  return (
    <div className="notice notice--warn backup-reminder" role="status">
      <span>
        {status.daysSince === undefined
          ? 'Todavía no hiciste un respaldo. Tus datos solo están en este celular.'
          : `Hace ${status.daysSince} días que no hacés un respaldo.`}
      </span>
      <Button size="sm" icon="download" onClick={exportNow}>
        Exportar
      </Button>
    </div>
  );
}

const COUNT_LABELS: [keyof Extract<ParsedBackup, { ok: true }>['counts'], string][] = [
  ['days', 'días de rutina'],
  ['sessions', 'sesiones'],
  ['bodyWeights', 'registros de peso'],
  ['checkins', 'check-ins'],
  ['mealEntries', 'comidas'],
];

/** Exportar e importar el respaldo completo (R10.3). */
export function BackupRows() {
  const status = useLiveQuery(() => backupStatus());
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedBackup>();
  const [done, setDone] = useState(false);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) setParsed(parseBackup(await file.text()));
  }

  async function confirmImport() {
    if (!parsed?.ok) return;
    await importBackup(parsed.backup);
    setDone(true);
  }

  const close = () => {
    setParsed(undefined);
    setDone(false);
  };

  return (
    <>
      <li>
        <button type="button" className="list__row" onClick={exportNow}>
          <span>
            <strong>Exportar respaldo</strong>
            <small>
              {status?.lastBackupAt
                ? `Último: ${shortDate(status.lastBackupAt.slice(0, 10))} (hace ${status.daysSince} días)`
                : 'Nunca. Guardalo en Drive, iCloud o mandátelo por mail.'}
            </small>
          </span>
          <Icon name="download" />
        </button>
      </li>
      <li>
        <button type="button" className="list__row" onClick={() => fileRef.current?.click()}>
          <span>
            <strong>Importar respaldo</strong>
            <small>Reemplaza todos los datos de este dispositivo</small>
          </span>
          <Icon name="upload" />
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden aria-label="Archivo de respaldo" onChange={onFile} />
      </li>

      <Sheet
        open={parsed !== undefined}
        title={done ? 'Respaldo importado' : 'Importar respaldo'}
        onClose={close}
        footer={
          done || !parsed?.ok ? (
            <Button variant="primary" onClick={close}>
              Listo
            </Button>
          ) : (
            <>
              <Button onClick={close}>Cancelar</Button>
              <Button variant="danger" onClick={confirmImport}>
                Reemplazar mis datos
              </Button>
            </>
          )
        }
      >
        {parsed && !parsed.ok && <p className="notice notice--error">{parsed.error}</p>}
        {parsed?.ok && !done && (
          <>
            <p>
              Respaldo del {shortDate(parsed.backup.exportedAt.slice(0, 10))}:{' '}
              {COUNT_LABELS.map(([key, label]) => `${parsed.counts[key]} ${label}`).join(', ')}.
            </p>
            <p className="notice notice--warn">Se borran todos los datos actuales de este dispositivo y se reemplazan por los del respaldo.</p>
          </>
        )}
        {done && <p>Listo: tus datos se restauraron.</p>}
      </Sheet>
    </>
  );
}
