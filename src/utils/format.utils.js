import { getTimestamp } from '@/utils/date.utils';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Duração em horas para leitura humana: "40 min", "6,5 h", "3,2 dias" */
export function formatHours(hours) {
  if (hours === null || hours === undefined || !Number.isFinite(hours)) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${hours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;
  return `${(hours / 24).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} dias`;
}

/** Distância em metros: "40 m" */
export const formatMeters = (meters) => (Number.isFinite(meters) ? `${meters} m` : '—');

/** Quando `otherDate` aconteceu em relação a `baseDate`: "3 dias antes", "no mesmo dia" */
export function formatTimeOffset(baseDate, otherDate) {
  const base = getTimestamp(baseDate);
  const other = getTimestamp(otherDate);
  if (!Number.isFinite(base) || !Number.isFinite(other)) return '—';

  const days = Math.round(Math.abs(other - base) / DAY_MS);
  if (days === 0) return 'no mesmo dia';

  const direction = other < base ? 'antes' : 'depois';
  if (days === 1) return `1 dia ${direction}`;
  if (days < 60) return `${days} dias ${direction}`;
  return `${Math.round(days / 30)} meses ${direction}`;
}

/** Hash curto para telas: "a1b2c3d4…f9e8d7c6" */
export const shortHash = (hash) => (hash ? `${hash.slice(0, 8)}…${hash.slice(-8)}` : '—');
