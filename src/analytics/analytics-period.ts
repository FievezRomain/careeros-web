import { z } from "zod";

export interface FunnelPeriod {
  from: string;
  to: string;
}

const date = z.iso.date();
function utcDate(day: string) {
  return new Date(`${day}T00:00:00Z`);
}

function shiftDay(day: string, offset: number) {
  const instant = utcDate(day);
  instant.setUTCDate(instant.getUTCDate() + offset);
  return instant.toISOString().slice(0, 10);
}

export function initialPeriod(): FunnelPeriod {
  const today = new Date().toISOString().slice(0, 10);
  return { from: shiftDay(today, -29), to: shiftDay(today, 1) };
}

export function lastDay(period: FunnelPeriod) {
  return shiftDay(period.to, -1);
}

export function selectedPeriod(
  from: string,
  through: string,
): FunnelPeriod | null {
  if (
    !date.safeParse(from).success ||
    !date.safeParse(through).success ||
    from < "0001-01-01" ||
    through < from ||
    through > "9999-12-30"
  ) {
    return null;
  }
  return { from, to: shiftDay(through, 1) };
}

export function periodLabel(period: FunnelPeriod, locale = "en") {
  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const start = formatter.format(utcDate(period.from));
  const end = formatter.format(utcDate(lastDay(period)));
  return start === end ? `${start} UTC` : `${start} – ${end} UTC`;
}
