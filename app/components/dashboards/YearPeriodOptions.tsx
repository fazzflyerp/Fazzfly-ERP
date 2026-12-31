/**
 * ตัวเลือก "รายปี" ในเมนูช่วงเวลา: เลือกทุกงวดของปีนั้นในคลิกเดียว
 * Location: app/components/dashboards/YearPeriodOptions.tsx
 */

import React from "react";
import { getPeriodYears, getPeriodsInYear, getSelectedPeriodYear } from "./periodSort";

interface YearPeriodOptionsProps {
  periods: string[];
  selectedPeriods: string[];
  onPeriodToggle: (period: string) => void;
  onDone: () => void;
}

export default function YearPeriodOptions({ periods, selectedPeriods, onPeriodToggle, onDone }: YearPeriodOptionsProps) {
  const years = getPeriodYears(periods);
  if (years.length === 0) return null;
  const activeYear = getSelectedPeriodYear(periods, selectedPeriods);

  const handleSelect = (year: number) => {
    const target = activeYear === year ? [] : getPeriodsInYear(periods, year);
    // สลับเฉพาะงวดที่สถานะต่างจากเป้าหมาย
    selectedPeriods.filter((p) => !target.includes(p)).forEach(onPeriodToggle);
    target.filter((p) => !selectedPeriods.includes(p)).forEach(onPeriodToggle);
    onDone();
  };

  return (
    <>
      <p className="px-3 py-1.5 text-xs font-semibold text-slate-500 bg-slate-50">รายปี</p>
      {years.map((year) => (
        <button key={year} type="button" onClick={() => handleSelect(year)}
          className={`w-full text-left p-2 lg:p-3 border-b border-slate-100 text-xs lg:text-sm font-medium transition-colors ${activeYear === year ? "bg-blue-50 text-blue-700" : "text-slate-900 hover:bg-slate-50"}`}>
          ปี {year}
        </button>
      ))}
      <p className="px-3 py-1.5 text-xs font-semibold text-slate-500 bg-slate-50">รายเดือน</p>
    </>
  );
}
