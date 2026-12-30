/**
 * Sales Dashboard Utilities - FIXED DATE PARSING
 * Location: app/components/dashboards/sales/salesUtils.ts
 */

export interface ConfigField {
  fieldName: string;
  label: string;
  type: string;
  order: number;
}

export interface KPIData {
  sum: number;
  avg: number;
  max: number;
  count: number;
}

// ============================================================
// DATE UTILITIES
// ============================================================

/**
 * ✅ FIXED: Normalize date to YYYY-MM-DD
 * Support: "1/9/2025", "2025-09-01", "09-01-2025"
 * Handle D/M/YYYY format (1/9/2025 = 1 Sept, not 9 Jan)
 */
export function normalizeDate(dateStr: string): string | null {
  if (!dateStr) return null;

  const val = String(dateStr).trim();
  
  if (Math.random() < 0.01) { // Log 1% of calls
  }

  // ✅ Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    return val;
  }

  // ✅ Parse M/D/YYYY or D/M/YYYY format
  const parts = val.split(/[\/\-\.]/);
  if (parts.length === 3) {
    const nums = parts.map((p) => parseInt(p, 10));
    const [first, second, third] = nums;

    let year: number, month: number, day: number;

    // Determine format based on value ranges
    if (third >= 1900 && third <= 2100) {
      // Format: ?/?/YYYY (need to figure out first 2 parts)
      year = third;
      
      // ✅ KEY FIX: If first > 12, it MUST be day (can't be month)
      // If second > 12, it MUST be day (can't be month)
      if (first > 12) {
        // first is definitely day
        day = first;
        month = second;
      } else if (second > 12) {
        // second is definitely day
        month = first;
        day = second;
      } else {
        // Both <= 12, ambiguous: assume D/M/YYYY (Thai convention)
        day = first;
        month = second;
      }
    } else if (first >= 1900 && first <= 2100) {
      // Format: YYYY/M/D
      year = first;
      month = second;
      day = third;
    } else if (third < 100) {
      // Format: M/D/YY or D/M/YY
      year = third > 50 ? 1900 + third : 2000 + third;
      
      if (first > 12) {
        day = first;
        month = second;
      } else if (second > 12) {
        month = first;
        day = second;
      } else {
        // Both <= 12, ambiguous: assume D/M/YYYY (Thai convention)
        day = first;
        month = second;
      }
    } else {
      return null;
    }

    // Validate
    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
      return null;
    }

    const m = String(month).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    return `${year}-${m}-${d}`;
  }

  // ✅ Try Date object as fallback
  try {
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${dd}`;
    }
  } catch (e) {
    // fallback
  }

  return null;
}

/**
 * Filter data by date range
 */
export function filterByDateRange(
  data: any[],
  dateFieldName: string,
  startDate?: string,
  endDate?: string
): any[] {
  if (!startDate && !endDate) return data;

  const sNorm = startDate ? normalizeDate(startDate) : null;
  const eNorm = endDate ? normalizeDate(endDate) : null;

  if (!sNorm && !eNorm) return data;

  return data.filter((row) => {
    const rawVal = String(row[dateFieldName] || "").trim();
    if (!rawVal) return false;

    const vNorm = normalizeDate(rawVal);
    if (!vNorm) return false;

    if (sNorm && eNorm && sNorm === eNorm) {
      return vNorm === sNorm;
    }

    if (sNorm && eNorm) {
      return vNorm >= sNorm && vNorm <= eNorm;
    }

    if (sNorm && !eNorm) {
      return vNorm >= sNorm;
    }

    if (!sNorm && eNorm) {
      return vNorm <= eNorm;
    }

    return true;
  });
}

/**
 * Get available dates from data (เฉพาะ Period ที่เลือก)
 */
export function getAvailableDatesFromData(
  data: any[],
  periodFieldName: string,
  dateFieldName: string,
  selectedPeriod: string
): string[] {
  if (!selectedPeriod || !periodFieldName || !dateFieldName) return [];


  // Filter by period
  const filteredRows = data.filter((row) => {
    const rowPeriod = String(row[periodFieldName] || "").trim();
    return rowPeriod === String(selectedPeriod).trim();
  });


  // Get raw dates
  const rawDates = filteredRows
    .map((r) => {
      const val = r[dateFieldName];
      return String(val || "").trim();
    })
    .filter((v) => v !== "");


  // Normalize dates
  const normalizedDates = rawDates
    .map((val) => normalizeDate(val))
    .filter((d): d is string => !!d);


  // Remove duplicates and sort
  const uniqueSorted = Array.from(new Set(normalizedDates)).sort();

  return uniqueSorted;
}

// ============================================================
// KPI GENERATION
// ============================================================

/**
 * Parse numeric value from string or number
 */
function parseNumericValue(raw: any): number | null {
  if (raw === null || raw === undefined) return null;

  if (typeof raw === "number") return raw;
  if (typeof raw === "string") {
    const clean = raw.replace(/,/g, "").trim();
    return clean === "" ? null : parseFloat(clean);
  }
  return null;
}

/**
 * Generate KPI data from rows
 */
export function generateKPI(
  rows: any[],
  configFields: ConfigField[]
): { [key: string]: KPIData } {
  const newKpiData: { [key: string]: KPIData } = {};
  const numberFields = configFields.filter((f) => f.type === "number");

  numberFields.forEach((field) => {
    const values = rows
      .map((r) => parseNumericValue(r[field.fieldName]))
      .filter((v): v is number => typeof v === "number" && !isNaN(v));

    if (values.length === 0) {
      newKpiData[field.fieldName] = { sum: 0, avg: 0, max: 0, count: 0 };
    } else {
      const sum = values.reduce((acc, curr) => acc + curr, 0);
      const avg = sum / values.length;
      const max = Math.max(...values);
      const count = values.length;

      newKpiData[field.fieldName] = {
        sum: Number(sum.toFixed(2)),
        avg: Number(avg.toFixed(2)),
        max: Number(max.toFixed(2)),
        count,
      };
    }
  });

  return newKpiData;
}

/**
 * Calculate metric change from previous period
 */
export function getMetricChange(
  fieldName: string,
  currentMonth: string,
  allData: any[],
  configFields: ConfigField[]
): { change: number | null; icon: string } {
  if (!currentMonth) {
    return { change: null, icon: "" };
  }

  const periodField = configFields.find((f) => f.type === "period");
  if (!periodField) return { change: null, icon: "" };

  // รายการงวดเรียงใหม่ → เก่า งวดก่อนหน้าจึงอยู่ตำแหน่งถัดไป
  const periods = getPeriodOptions(allData, configFields);
  const currentIndex = periods.indexOf(currentMonth.trim());
  const previousMonth = periods[currentIndex + 1];
  if (currentIndex === -1 || !previousMonth) {
    return { change: null, icon: "" };
  }

  const currentData = allData.filter(
    (row) => String(row[periodField.fieldName]).trim() === currentMonth
  );
  const previousData = allData.filter(
    (row) => String(row[periodField.fieldName]).trim() === previousMonth
  );

  if (fieldName === "cust_status") {
    const currentCount = currentData.filter(
      (r) => r.cust_status && String(r.cust_status).trim() !== ""
    ).length;
    const previousCount = previousData.filter(
      (r) => r.cust_status && String(r.cust_status).trim() !== ""
    ).length;

    if (previousCount === 0) {
      return { change: null, icon: "" };
    }

    const changePercent =
      ((currentCount - previousCount) / previousCount) * 100;
    const icon =
      changePercent > 0 ? "📈" : changePercent < 0 ? "📉" : "➡️";

    return { change: changePercent, icon };
  }

  const calculateSum = (data: any[], field: string) => {
    return data
      .map((r) => parseNumericValue(r[field]))
      .filter((v): v is number => typeof v === "number" && !isNaN(v))
      .reduce((acc, curr) => acc + curr, 0);
  };

  const currentSum = calculateSum(currentData, fieldName);
  const previousSum = calculateSum(previousData, fieldName);

  if (previousSum === 0) {
    return { change: null, icon: "" };
  }

  const changePercent = ((currentSum - previousSum) / previousSum) * 100;
  const icon =
    changePercent > 0 ? "📈" : changePercent < 0 ? "📉" : "➡️";

  return { change: changePercent, icon };
}

// ============================================================
// CHART DATA GENERATION
// ============================================================

/**
 * Generate line chart data (Daily View)
 */
export function generateLineChartData(
  rows: any[],
  configFields: ConfigField[]
): any[] {
  const dateField = configFields.find((f) => f.type === "date");
  if (!dateField) {
    return [];
  }

  const TARGET_FIELDS = ["total_sales", "cost", "profit"];
  const grouped: Record<string, any> = {};

  rows.forEach((row) => {
    const rawDate = String(row[dateField.fieldName] || "").trim();
    if (!rawDate) return;

    const normalized = normalizeDate(rawDate);
    if (!normalized) return;

    const dateKey = normalized;

    if (!grouped[dateKey]) grouped[dateKey] = { date: dateKey };

    TARGET_FIELDS.forEach((f) => {
      const val = parseNumericValue(row[f]) || 0;
      grouped[dateKey][f] = (grouped[dateKey][f] || 0) + val;
    });
  });

  const sorted = Object.values(grouped).sort(
    (a: any, b: any) =>
      new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  return sorted;
}

/**
 * Generate pie chart data (Customer channels)
 */
export function generatePieChartData(rows: any[]): any[] {
  const grouped: Record<string, number> = {};

  rows.forEach((row) => {
    const chan = String(row["cust_chan"] || "").trim();
    if (!chan) return;

    grouped[chan] = (grouped[chan] || 0) + 1;
  });

  const result = Object.entries(grouped)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  return result;
}

/**
 * Generate waterfall chart data (Profit by Program)
 */
export function generateWaterfallData(rows: any[]): any[] {
  const grouped: Record<string, { profit: number; sales: number; memberUsed: number; base: number }> = {};

  rows.forEach((row) => {
    const program = String(row["program"] || "").trim();
    if (!program) return;

    //const programLower = program.toLowerCase();
    //if (programLower.includes("member") || programLower.includes("มัดจำ")) {
      //return;
    //}

    const profitValue = parseNumericValue(row["profit"]) || 0;
    const salesValue = parseNumericValue(row["total_sales"]) || 0;

    if (!grouped[program]) {
      grouped[program] = { profit: 0, sales: 0, memberUsed: 0, base: 0 };
    }
    const memberUsed = parseNumericValue(row["member_used"]) || 0;
    // ฐานคิด % กำไร = ยอดขาย + ตัด Member
    // แถวเปิด Member ที่ยังไม่มีกำไร ไม่นับเป็นฐาน ไม่งั้นเงินก้อนเดียวจะถูกนับซ้ำตอนตัด
    const isOpenMember = /เปิด\s*member|member\s*เปิด/i.test(program);

    grouped[program].profit += profitValue;
    grouped[program].sales += salesValue;
    grouped[program].memberUsed += memberUsed;
    grouped[program].base += isOpenMember && profitValue === 0 ? 0 : salesValue + memberUsed;
  });

  const sortedPrograms = Object.entries(grouped)
    .map(([name, data]) => ({
      name,
      value: data.profit,
      sales: data.sales,
      memberUsed: data.memberUsed,
      base: data.base,
      profitMargin:
        data.base > 0 ? (data.profit / data.base) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  let cumulative = 0;
  let totalSales = 0;
  let totalMemberUsed = 0;
  let totalBase = 0;
  const waterfallData = sortedPrograms.map((item) => {
    const start = cumulative;
    cumulative += item.value;
    totalSales += item.sales;
    totalMemberUsed += item.memberUsed;
    totalBase += item.base;

    return {
      name: item.name,
      value: item.value,
      sales: item.sales,
      memberUsed: item.memberUsed,
      profitMargin: item.profitMargin,
      start: start,
      end: cumulative,
      fill: item.value >= 0 ? "#10b981" : "#ef4444",
    };
  });

  const totalProfitMargin =
    totalBase > 0 ? (cumulative / totalBase) * 100 : 0;
  waterfallData.push({
    name: "รวมทั้งหมด",
    value: cumulative,
    sales: totalSales,
    memberUsed: totalMemberUsed,
    profitMargin: totalProfitMargin,
    start: 0,
    end: cumulative,
    fill: "#3b82f6",
  });

  return waterfallData;
}

/**
 * Generate doctor-program breakdown data
 * Output: [{ doctor, totalSales, count, programs: [{ program, totalSales, count }] }]
 * sorted by doctor totalSales desc
 */
export function generateDoctorProgramData(rows: any[]): {
  doctor: string;
  totalSales: number;
  count: number;
  programs: { program: string; totalSales: number; count: number }[];
}[] {
  const grouped: Record<string, Record<string, { totalSales: number; count: number }>> = {};

  rows.forEach((row) => {
    const doctor  = String(row["doctor"]  || "").trim();
    const program = String(row["program"] || "").trim();
    if (!doctor || !program) return;

    const sales = parseNumericValue(row["total_sales"]) || 0;

    if (!grouped[doctor]) grouped[doctor] = {};
    if (!grouped[doctor][program]) grouped[doctor][program] = { totalSales: 0, count: 0 };
    grouped[doctor][program].totalSales += sales;
    grouped[doctor][program].count      += 1;
  });

  return Object.entries(grouped)
    .map(([doctor, programs]) => {
      const programList = Object.entries(programs)
        .map(([program, d]) => ({ program, totalSales: d.totalSales, count: d.count }))
        .sort((a, b) => b.totalSales - a.totalSales);
      const totalSales = programList.reduce((s, p) => s + p.totalSales, 0);
      const count      = programList.reduce((s, p) => s + p.count, 0);
      return { doctor, totalSales, count, programs: programList };
    })
    .sort((a, b) => b.totalSales - a.totalSales);
}

/**
 * Generate ranking table data (Top 10 Customers)
 */
export function generateRankingTableData(rows: any[]): any[] {
  const grouped: {
    [key: string]: { cust_id: string; count: number; total_sales: number; profit: number };
  } = {};

  rows.forEach((row) => {
    const custName = String(row["cust_name"] || "").trim();
    if (!custName) return;

    const salesValue = parseNumericValue(row["total_sales"]) || 0;
    const profitValue = parseNumericValue(row["profit"]) || 0;

    if (!grouped[custName]) {
      grouped[custName] = { cust_id: "", count: 0, total_sales: 0, profit: 0 };
    }
    if (!grouped[custName].cust_id) grouped[custName].cust_id = String(row["cust_id"] || "").trim();
    grouped[custName].count += 1;
    grouped[custName].total_sales += salesValue;
    grouped[custName].profit += profitValue;
  });

  const tableData = Object.entries(grouped)
    .map(([name, data]) => ({
      cust_name: name,
      cust_id: data.cust_id,
      count: data.count,
      total_sales: data.total_sales,
      profit: data.profit,
    }))
    .sort((a, b) => b.total_sales - a.total_sales)
    .slice(0, 10);

  return tableData;
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

/**
 * Get unique periods from data
 */
export function getPeriodOptions(
  data: any[],
  configFields: ConfigField[]
): string[] {
  // ✅ Try finding by type first
  let periodField = configFields.find((f) => f.type === "period");
  
  // ✅ Fallback: use known field name
  if (!periodField) {
    // 🔧 เปลี่ยนชื่อ field ตรงนี้ให้ตรงกับข้อมูลจริง
    periodField = configFields.find((f) => 
      f.fieldName === "Period" ||  // ลองเปลี่ยนเป็นชื่อจริง
      f.fieldName === "Month" ||
      f.fieldName === "เดือน"
    );
  }
  
  if (!periodField) {
    return [];
  }

  // เรียงใหม่ → เก่า ตามวันที่ของรายการในงวดนั้น (เรียงตามชื่อเดือนตรงๆ จะผิดลำดับ)
  const dateField = configFields.find((f) => f.type === "date");
  const periodDates = new Map<string, string[]>();
  data.forEach((row) => {
    const raw = row[periodField.fieldName];
    if (raw === null || raw === undefined || String(raw).trim() === "") return;
    const period = String(raw).trim();
    const dates = periodDates.get(period) ?? [];
    const date = dateField ? normalizeDate(String(row[dateField.fieldName] || "")) : null;
    if (date) dates.push(date);
    periodDates.set(period, dates);
  });

  // ใช้ค่ากลาง เพื่อไม่ให้วันที่กรอกผิดบางแถวทำให้ลำดับเพี้ยน
  const middle = (dates: string[]) => dates.sort()[Math.floor(dates.length / 2)] ?? "";

  return Array.from(periodDates, ([period, dates]) => ({ period, date: middle(dates) }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.period.localeCompare(a.period, "th-TH", { numeric: true }))
    .map((p) => p.period);
}

/**
 * Count customer status
 */
export function getCustomerStatusCounts(data: any[]): {
  newCount: number;
  oldCount: number;
  total: number;
} {
  const newCount = data.filter(
    (r) =>
      r.cust_status &&
      String(r.cust_status).toLowerCase().includes("ใหม่")
  ).length;

  const oldCount = data.filter(
    (r) =>
      r.cust_status &&
      String(r.cust_status).toLowerCase().includes("เก่า")
  ).length;

  return {
    newCount,
    oldCount,
    total: newCount + oldCount,
  };
}

/**
 * Generate transaction details table (All records, sorted by customer name)
 */
export function generateTransactionTableData(rows: any[]): any[] {
  return rows
    .map((row) => ({
      date: row.date || "-",
      cust_name: String(row.cust_name || "-").trim(),
      program: String(row.program || "-").trim(),
      quantity: parseNumericValue(row.quantity) || 0,
      total_sales: parseNumericValue(row.total_sales) || 0,
      cost: parseNumericValue(row.cost) || 0,
      profit: parseNumericValue(row.profit) || 0,
    }))
    .filter((row) => row.cust_name !== "-") // Filter out empty names
    .sort((a, b) => a.cust_name.localeCompare(b.cust_name, "th-TH")); // Sort by customer name
}
