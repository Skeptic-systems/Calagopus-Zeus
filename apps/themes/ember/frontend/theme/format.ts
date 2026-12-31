import { mapUnitToLocale, UNITS } from '@/lib/format/size.ts';

const number = (value: number) => (value >= 100 ? Math.round(value) : Number(value.toFixed(1))).toLocaleString();

/** Used and limit in the same unit, so that they can be compared at a glance: `1.1 / 4 GiB`. */
export function sizePair(used: number, limit: number): { value: string; unit: string; limit: string | null } {
  const base = Math.max(limit, used, 1);
  const step = Math.min(Math.floor(Math.log(base) / Math.log(1024)), UNITS.length - 1);
  // A few megabytes of a large disk would only read "0", so they keep their own unit.
  const own = Math.min(Math.floor(Math.log(Math.max(used, 1)) / Math.log(1024)), UNITS.length - 1);
  const small = used / 1024 ** step < 0.05 && used > 0;

  return {
    value: number(used / 1024 ** (small ? own : step)),
    unit: mapUnitToLocale(UNITS[small ? own : step]),
    limit: limit > 0 ? `${number(limit / 1024 ** step)} ${mapUnitToLocale(UNITS[step])}` : null,
  };
}

export const percent = (value: number) => `${Math.round(value)}%`;

/** From here on a value is shown as a warning. */
export const TIGHT = 0.9;
