import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

export interface ChartPoint {
  /** Etiqueta corta del eje X y del tooltip ("12 nov"). */
  label: string;
  value: number;
  /** Texto secundario del tooltip ("Día 1 · S2 · solo una kb"). */
  detail?: string;
  /** Agrupa puntos consecutivos (p. ej. el mes) para marcar el cambio en el eje X. */
  group?: string;
  groupLabel?: string;
}

interface LineChartProps {
  points: ChartPoint[];
  unit: string;
  ariaLabel: string;
  height?: number;
  formatValue?: (value: number) => string;
}

export const PAD = { top: 16, right: 44, bottom: 28, left: 36 };
const STEPS = [0.5, 1, 2, 2.5, 4, 5, 10, 20, 25, 50, 100];

/** Eje Y con valores redondos que contienen min y max (4 marcas aprox.). */
export function niceScale(min: number, max: number): { lo: number; hi: number; ticks: number[] } {
  const span = max - min || Math.max(1, Math.abs(max) * 0.1);
  const step = STEPS.find((s) => span / s <= 4) ?? STEPS.at(-1)!;
  let lo = Math.floor(min / step) * step;
  let hi = Math.ceil(max / step) * step;
  if (lo === hi) {
    lo -= step;
    hi += step;
  }
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toFixed(2)));
  return { lo, hi, ticks };
}

/**
 * Gráfico de una sola serie en el tiempo (sin leyenda: el título nombra la serie). Línea de 2px, puntos de 8px con
 * anillo del color de fondo, grilla sutil, valor final rotulado y línea vertical + tooltip al tocar o con las flechas.
 */
export function LineChart({ points, unit, ariaLabel, height = 200, formatValue = String }: LineChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [active, setActive] = useState<number>();

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(200, entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (!points.length) return null;

  const values = points.map((p) => p.value);
  const { lo, hi, ticks } = niceScale(Math.min(...values), Math.max(...values));
  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * plotH;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const groupStarts = points.map((p, i) => (i === 0 || p.group !== points[i - 1].group ? i : -1)).filter((i) => i >= 0);
  const last = points.length - 1;
  const fmt = (v: number) => `${formatValue(v)} ${unit}`;

  function nearest(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * width;
    const index = points.length === 1 ? 0 : Math.round(((px - PAD.left) / plotW) * (points.length - 1));
    setActive(Math.min(last, Math.max(0, index)));
  }

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const delta = e.key === 'ArrowLeft' ? -1 : 1;
    setActive((i) => Math.min(last, Math.max(0, (i ?? (delta > 0 ? -1 : points.length)) + delta)));
  }

  const tip = active !== undefined ? points[active] : undefined;
  const tipLeft = active !== undefined ? Math.min(Math.max(x(active), 70), width - 70) : 0;

  return (
    <div ref={wrapRef} className="line-chart">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={ariaLabel}
        tabIndex={0}
        onPointerMove={nearest}
        onPointerDown={nearest}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(undefined)}
        onKeyDown={onKey}
        onBlur={() => setActive(undefined)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line className="line-chart__grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="line-chart__axis" x={PAD.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle">
              {formatValue(t)}
            </text>
          </g>
        ))}
        {groupStarts.map((i) => (
          <g key={`g${i}`}>
            {i > 0 && <line className="line-chart__grid" x1={x(i) - plotW / (2 * Math.max(1, last))} x2={x(i) - plotW / (2 * Math.max(1, last))} y1={PAD.top} y2={PAD.top + plotH} />}
            <text className="line-chart__axis" x={x(i)} y={height - 8} textAnchor={i === 0 && points.length > 1 ? 'start' : 'middle'}>
              {points[i].groupLabel ?? points[i].label}
            </text>
          </g>
        ))}
        {active !== undefined && <line className="line-chart__crosshair" x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plotH} />}
        <path className="line-chart__line" d={path} />
        {points.map((p, i) => (
          <circle key={i} className="line-chart__dot" cx={x(i)} cy={y(p.value)} r={i === active ? 6 : 4} />
        ))}
        <text className="line-chart__end" x={x(last) + 8} y={y(points[last].value)} dominantBaseline="middle">
          {fmt(points[last].value)}
        </text>
      </svg>
      {tip && (
        <div className="line-chart__tip" style={{ left: tipLeft }} role="status">
          <strong>{fmt(tip.value)}</strong>
          <span>{tip.label}</span>
          {tip.detail && <span>{tip.detail}</span>}
        </div>
      )}
    </div>
  );
}

/** Mini tendencia decorativa para listas (el valor exacto está en el texto al lado). */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const w = 64;
  const h = 24;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const d = values
    .map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 3 - ((v - min) / span) * (h - 6)).toFixed(1)}`)
    .join('');
  return (
    <svg className="sparkline" width={w} height={h} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
