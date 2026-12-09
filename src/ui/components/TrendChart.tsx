import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { daysBetween, shortDate } from '../../domain/dates';
import { niceScale, PAD } from './LineChart';

export interface DatedValue {
  date: string;
  value: number;
}

interface TrendChartProps {
  /** Registros diarios (puntos). */
  raw: DatedValue[];
  /** Tendencia (línea): promedio móvil o semanal. */
  trend: DatedValue[];
  rawLabel: string;
  trendLabel: string;
  unit: string;
  ariaLabel: string;
  formatValue?: (value: number) => string;
  /** Rango fijo del eje Y (p. ej. 1–5). */
  domain?: [number, number];
  /** Línea de referencia (p. ej. objetivo de proteína). */
  target?: { value: number; label: string };
  height?: number;
}

/**
 * Registros como puntos y tendencia como línea, sobre un eje de fechas reales (los días sin dato quedan como huecos).
 * Dos series → leyenda arriba; línea vertical + tooltip al tocar o con las flechas.
 */
export function TrendChart({
  raw,
  trend,
  rawLabel,
  trendLabel,
  unit,
  ariaLabel,
  formatValue = String,
  domain,
  target,
  height = 190,
}: TrendChartProps) {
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

  if (!raw.length) return null;

  const dates = [...raw, ...trend].map((p) => p.date).sort();
  const first = dates[0];
  const span = Math.max(1, daysBetween(first, dates.at(-1)!));
  const values = [...raw, ...trend].map((p) => p.value).concat(target ? [target.value] : []);
  const scale = domain
    ? { lo: domain[0], hi: domain[1], ticks: Array.from({ length: domain[1] - domain[0] + 1 }, (_, i) => domain[0] + i) }
    : niceScale(Math.min(...values), Math.max(...values));
  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const x = (date: string) => PAD.left + (dates.length === 1 ? plotW / 2 : (daysBetween(first, date) / span) * plotW);
  const y = (v: number) => PAD.top + (1 - (v - scale.lo) / (scale.hi - scale.lo)) * plotH;
  const path = trend.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const fmt = (v: number) => `${formatValue(v)}${unit ? ` ${unit}` : ''}`;
  const lastTrend = trend.at(-1);
  const trendAt = (date: string) => trend.filter((p) => p.date <= date).at(-1);

  function nearest(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * width;
    let best = 0;
    raw.forEach((p, i) => {
      if (Math.abs(x(p.date) - px) < Math.abs(x(raw[best].date) - px)) best = i;
    });
    setActive(best);
  }

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const delta = e.key === 'ArrowLeft' ? -1 : 1;
    setActive((i) => Math.min(raw.length - 1, Math.max(0, (i ?? (delta > 0 ? -1 : raw.length)) + delta)));
  }

  const tip = active !== undefined ? raw[active] : undefined;
  const tipTrend = tip && trendAt(tip.date);

  return (
    <div ref={wrapRef} className="line-chart">
      <div className="chart-legend">
        <span>
          <svg width="14" height="10" aria-hidden="true">
            <circle className="trend-chart__dot" cx="7" cy="5" r="4" />
          </svg>
          {rawLabel}
        </span>
        <span>
          <svg width="18" height="10" aria-hidden="true">
            <line className="line-chart__line" x1="1" x2="17" y1="5" y2="5" />
          </svg>
          {trendLabel}
        </span>
      </div>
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
        {scale.ticks.map((t) => (
          <g key={t}>
            <line className="line-chart__grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="line-chart__axis" x={PAD.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle">
              {formatValue(t)}
            </text>
          </g>
        ))}
        {target && (
          <g>
            <line className="trend-chart__target" x1={PAD.left} x2={width - PAD.right} y1={y(target.value)} y2={y(target.value)} />
            <text className="line-chart__axis" x={width - PAD.right + 4} y={y(target.value)} dominantBaseline="middle">
              {target.label}
            </text>
          </g>
        )}
        <text className="line-chart__axis" x={PAD.left} y={height - 8} textAnchor="start">
          {shortDate(first)}
        </text>
        {dates.length > 1 && (
          <text className="line-chart__axis" x={width - PAD.right} y={height - 8} textAnchor="end">
            {shortDate(dates.at(-1)!)}
          </text>
        )}
        {tip && <line className="line-chart__crosshair" x1={x(tip.date)} x2={x(tip.date)} y1={PAD.top} y2={PAD.top + plotH} />}
        {raw.map((p, i) => (
          <circle key={p.date} className="trend-chart__dot" cx={x(p.date)} cy={y(p.value)} r={i === active ? 6 : 4} />
        ))}
        {trend.length > 1 && <path className="line-chart__line" d={path} />}
        {lastTrend && (
          <>
            <circle className="line-chart__dot" cx={x(lastTrend.date)} cy={y(lastTrend.value)} r={4} />
            {!target && (
              <text className="line-chart__end" x={x(lastTrend.date) + 8} y={y(lastTrend.value)} dominantBaseline="middle">
                {fmt(lastTrend.value)}
              </text>
            )}
          </>
        )}
      </svg>
      {tip && (
        <div className="line-chart__tip" style={{ left: Math.min(Math.max(x(tip.date), 70), width - 70) }} role="status">
          <strong>{fmt(tip.value)}</strong>
          <span>{shortDate(tip.date)}</span>
          {tipTrend && (
            <span>
              {trendLabel}: {fmt(tipTrend.value)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
