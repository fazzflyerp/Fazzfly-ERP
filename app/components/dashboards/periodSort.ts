/**
 * Period helpers shared by dashboard filters
 * Location: app/components/dashboards/periodSort.ts
 */

const TH_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const TH_FULL = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const EN_SHORT = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function toGregorian(year: number): number {
  if (year < 100) return year >= 50 ? 2500 + year - 543 : 2000 + year;
  return year > 2400 ? year - 543 : year;
}

// อ่านปี/เดือนจากชื่องวด เช่น "ม.ค. 2026", "มกราคม 2569", "Jan 2026", "2026-01", "1/2026"
function parsePeriod(label: string): { year: number; month: number } | null {
  const text = label.trim().toLowerCase();

  const iso = text.match(/^(\d{4})[-/](\d{1,2})$/);
  if (iso) return { year: toGregorian(+iso[1]), month: +iso[2] };
  const monthFirst = text.match(/^(\d{1,2})[-/](\d{4})$/);
  if (monthFirst) return { year: toGregorian(+monthFirst[2]), month: +monthFirst[1] };

  let month = TH_FULL.findIndex((m) => text.includes(m));
  if (month === -1) month = TH_SHORT.findIndex((m) => text.includes(m));
  if (month === -1) month = EN_SHORT.findIndex((m) => new RegExp(`\\b${m}`).test(text));
  const year = text.match(/(\d{4}|\d{2})\s*$/);
  if (month === -1) return /^\d{4}$/.test(text) ? { year: toGregorian(+text), month: 0 } : null;
  return { year: year ? toGregorian(+year[1]) : 0, month: month + 1 };
}

/**
 * รายการงวดไม่ซ้ำ เรียงใหม่ → เก่า
 * ใช้ชื่องวดเป็นหลัก ถ้าอ่านไม่ออกใช้ค่ากลางของวันที่ในงวดนั้น
 */
export function sortPeriodsNewestFirst(
  data: any[],
  periodField: string,
  dateField?: string,
  toISO?: (value: string) => string | null
): string[] {
  const periodDates = new Map<string, string[]>();
  data.forEach((row) => {
    const raw = row[periodField];
    if (raw === null || raw === undefined || String(raw).trim() === "") return;
    const period = String(raw);
    const dates = periodDates.get(period) ?? [];
    const date = dateField && toISO ? toISO(String(row[dateField] || "")) : null;
    if (date) dates.push(date);
    periodDates.set(period, dates);
  });

  const sortKey = (period: string, dates: string[]) => {
    const parsed = parsePeriod(period);
    if (parsed) return parsed.year * 100 + parsed.month;
    const middle = [...dates].sort()[Math.floor(dates.length / 2)];
    return middle ? +middle.slice(0, 4) * 100 + +middle.slice(5, 7) : 0;
  };

  return Array.from(periodDates, ([period, dates]) => ({ period, key: sortKey(period, dates) }))
    .sort((a, b) => b.key - a.key || b.period.localeCompare(a.period, "th-TH", { numeric: true }))
    .map((p) => p.period);
}

/** ปีที่มีในรายการงวด เรียงใหม่ → เก่า */
export function getPeriodYears(periods: string[]): number[] {
  const years = periods.map((p) => parsePeriod(p)?.year ?? 0).filter((y) => y > 0);
  return Array.from(new Set(years)).sort((a, b) => b - a);
}

export function getPeriodsInYear(periods: string[], year: number): string[] {
  return periods.filter((p) => parsePeriod(p)?.year === year);
}

/** ปีที่ถูกเลือกครบทุกงวดพอดี (ไม่มีงวดปีอื่นปน) */
export function getSelectedPeriodYear(periods: string[], selected: string[]): number | null {
  return (
    getPeriodYears(periods).find((year) => {
      const inYear = getPeriodsInYear(periods, year);
      return inYear.length === selected.length && inYear.every((p) => selected.includes(p));
    }) ?? null
  );
}
