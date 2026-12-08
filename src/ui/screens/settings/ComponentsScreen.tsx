import { useState } from 'react';
import { blockStyle } from '../../blocks';
import { BlockBadge, Button, Chip, ProgressBar, Sheet } from '../../components';

// Ítems del Apéndice A de 01-requisitos.md, para validar el sistema visual antes de tener datos reales.
const SAMPLE = [
  { block: 'Potencia', name: 'KB Clean + Push Press unilateral', chips: ['4 × 5', 'por lado'], load: 'KB 16 kg', objective: 'Explosividad de empuje para el pop-up' },
  { block: 'Fuerza', name: 'Thruster con 2 KB (rack)', chips: ['4 × 8'], load: 'KB 16 + 15 kg', objective: 'Sentadilla + press, gasto calórico alto' },
  { block: 'Fuerza', name: 'Flexión en anillas al fallo', chips: ['4 × 6', 'al fallo'], load: 'Peso corporal', objective: 'Potencia de pop-up' },
  { block: 'Hombro', name: 'Face pull con banda + rotación externa', chips: ['3 × 15'], load: 'Banda 10 kg', objective: 'Salud de manguito para remar' },
  { block: 'Core', name: 'Turkish Get-Up', chips: ['3 × 2', 'por lado'], load: 'KB 16 kg', objective: 'Estabilidad de hombro y tronco' },
  { block: 'Metcon', name: "EMOM 12': min impar 10 swings, min par 6 burpees", chips: ["EMOM 12'"], load: 'KB 16 kg', objective: 'Quemar grasa, capacidad metabólica' },
  { block: 'Paddle', name: 'Bloque Paddle Trainer', chips: ["4 × 2'", "desc. 1'"], load: 'Resistencia media', objective: 'Resistencia de remada' },
];

function groupByBlock<T extends { block: string }>(items: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(item.block, [...(groups.get(item.block) ?? []), item]);
  return [...groups];
}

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
        {groupByBlock(SAMPLE).map(([block, items]) => (
          <div key={block} className={`block-group block--${blockStyle(block).color} stack-sm`}>
            <BlockBadge name={block} />
            {items.map((item) => (
              <article key={item.name} className="card item-card">
                <h3>{item.name}</h3>
                <div className="row wrap">
                  {item.chips.map((c) => (
                    <Chip key={c}>{c}</Chip>
                  ))}
                  <span className="muted">{item.load}</span>
                </div>
                <p className="muted">{item.objective}</p>
              </article>
            ))}
          </div>
        ))}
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
