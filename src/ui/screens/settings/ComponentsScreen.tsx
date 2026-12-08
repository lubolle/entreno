import { useState } from 'react';
import { importDay } from '../../../domain/importDay';
import { BlockBadge, Button, Chip, ProgressBar, Sheet } from '../../components';
import { PlanItemList } from '../training/PlanItemList';

// Extracto del Apéndice A de 01-requisitos.md, para ver el sistema visual sin datos cargados.
const SAMPLE = importDay(
  [
    'Bloque\tEjercicio\tObjetivo\tPeso Base',
    'Potencia\tKB Clean + Push Press unilateral\t4x5 por lado, explosividad de empuje para el pop-up\tKB 16 kg',
    'Fuerza\tThruster con 2 KB (rack)\t4x8, sentadilla + press, gasto calórico alto\tKB 16 + 15 kg',
    "Metcon\tEMOM 12': min impar 10 swings, min par 6 burpees\tQuemar grasa, capacidad metabólica\tKB 16 kg",
    "Paddle\tBloque Paddle Trainer, 4x2' (1' desc)\tResistencia de remada\tResistencia media",
  ].join('\n'),
);

export function ComponentsScreen() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selected, setSelected] = useState(16);

  return (
    <div className="stack">
      <section className="card stack">
        <h2>Botones</h2>
        <div className="row wrap">
          <Button variant="primary" icon="check">OK</Button>
          <Button>Cambiar</Button>
          <Button variant="ghost">Saltear</Button>
          <Button variant="danger">Eliminar</Button>
          <Button size="sm" icon="plus">Serie</Button>
        </div>
        <Button variant="primary" block onClick={() => setSheetOpen(true)}>
          Abrir hoja
        </Button>
      </section>

      <section className="card stack">
        <h2>Chips</h2>
        <div className="row wrap">
          <Chip>4 × 5</Chip>
          <Chip tone="accent">por lado</Chip>
          <Chip tone="ok">hecho</Chip>
          <Chip tone="warn">parcial</Chip>
          <Chip tone="danger">revisar</Chip>
        </div>
        <div className="row wrap" role="group" aria-label="Pesas KB">
          {[12, 16, 20, 24].map((kg) => (
            <Chip key={kg} selected={selected === kg} onClick={() => setSelected(kg)}>
              {kg} kg
            </Chip>
          ))}
        </div>
      </section>

      <section className="card stack">
        <h2>Progreso</h2>
        <ProgressBar label="Adherencia del mes" value={9} max={12} caption="75 %" tone="ok" />
        <ProgressBar label="Proteína de hoy" value={3} max={4} caption="3 / 4" />
      </section>

      <section className="stack">
        <h2 className="section-title">Día de ejemplo</h2>
        {SAMPLE.ok && <PlanItemList items={SAMPLE.items} />}
        <div className="row wrap">
          <span className="muted">Compactos:</span>
          {['Potencia', 'Fuerza', 'Hombro', 'Core', 'Metcon', 'Paddle', 'Movilidad'].map((b) => (
            <BlockBadge key={b} name={b} compact />
          ))}
        </div>
      </section>

      <Sheet
        open={sheetOpen}
        title="Cambiar carga"
        onClose={() => setSheetOpen(false)}
        footer={
          <>
            <Button onClick={() => setSheetOpen(false)}>Cancelar</Button>
            <Button variant="primary" onClick={() => setSheetOpen(false)}>Guardar</Button>
          </>
        }
      >
        <p className="muted">Así se van a ver las hojas para cambiar carga, estado o nota.</p>
        <div className="row wrap">
          {[8, 12, 16, 20, 24].map((kg) => (
            <Chip key={kg} selected={selected === kg} onClick={() => setSelected(kg)}>
              {kg} kg
            </Chip>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
