import type { DraftItem } from '../../../domain/importDay';
import { formatLoad } from '../../../domain/load';
import { groupByBlock } from '../../../domain/plan';
import { formatPrescription } from '../../../domain/prescription';
import { blockStyle } from '../../blocks';
import { BlockBadge, Chip, Icon } from '../../components';

type Item = DraftItem & { uid?: string };

/** Carga interpretada ("KB 16 + 15 kg") o, si no se pudo interpretar, el texto original. */
function loadLabel(item: Item): string {
  const { baseLoad } = item;
  return baseLoad.kind === 'kg' || baseLoad.kind === 'bodyweight' ? formatLoad(baseLoad) : item.baseLoadText;
}

export function PlanItemCard({ item }: { item: Item }) {
  const chips = formatPrescription(item.prescription);
  const load = loadLabel(item);
  return (
    <article className="card item-card">
      <h3>{item.name}</h3>
      {(chips.length > 0 || load) && (
        <div className="row wrap">
          {chips.map((c) => (
            <Chip key={c}>{c}</Chip>
          ))}
          {load && (
            <span className="item-load">
              <Icon name="weight" size={15} />
              {load}
            </span>
          )}
        </div>
      )}
      {item.objective && <p className="muted">{item.objective}</p>}
    </article>
  );
}

/** Ítems agrupados por bloque, con el color e ícono de cada uno (R3.2, R3.3). */
export function PlanItemList({ items }: { items: Item[] }) {
  return (
    <div className="stack">
      {groupByBlock(items).map((group, i) => (
        <section key={`${group.block}-${i}`} className={`block-group block--${blockStyle(group.block).color} stack-sm`}>
          <BlockBadge name={group.block} />
          {group.items.map((item, j) => (
            <PlanItemCard key={item.uid ?? j} item={item} />
          ))}
        </section>
      ))}
    </div>
  );
}
