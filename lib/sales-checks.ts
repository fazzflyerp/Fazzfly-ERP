// ตัวดักก่อนบันทึกรายการขาย: errors = บันทึกไม่ได้, warnings = ให้พนักงานยืนยันก่อน

export interface SalesCheckInput {
  rows: Record<string, string>[];
  /** ชื่อ field ช่องทางชำระ (ไม่รวม Member) */
  paymentFields: string[];
  /** ชื่อ field ประเภทราคา (ราคาปกติ / ราคาพิเศษ) */
  priceTypeFields: string[];
  /** ชื่อ field ของช่อง "ใช้ Member" */
  memberField: string;
  /** วงเงินคงเหลือก่อนบิลนี้, null = ตรวจไม่ได้ */
  balance: number | null;
  /** จำนวนที่พบตามปกติ (percentile 95) ของแต่ละโปรแกรม */
  usualQuantity: Record<string, number>;
}

export interface SalesCheckResult {
  errors: string[];
  warnings: string[];
  summary: string[];
}

const BONUS_WARN_RATIO = 0.2;

export const isOpenMemberProgram = (program: string) => /เปิด\s*member/i.test(program);
export const isCutMemberStatus = (status: string) => /ตัด\s*member/i.test(status);
const isFreeStatus = (status: string) => /ของแถม|คอร์สเก่า|ตัดคอร์ส/.test(status);

const num = (value: unknown) => parseFloat(String(value ?? "").replace(/,/g, "")) || 0;
const baht = (value: number) => value.toLocaleString("th-TH", { maximumFractionDigits: 2 });
const differs = (a: number, b: number) => Math.abs(a - b) > 0.01;

export function checkSalesRows(input: SalesCheckInput): SalesCheckResult {
  const { rows, paymentFields, priceTypeFields, memberField, usualQuantity } = input;
  const errors: string[] = [];
  const warnings: string[] = [];
  const summary: string[] = [];
  const billHasPrice = rows.some((row) => num(row.price) > 0);
  let balance = input.balance;
  let cutTotal = 0;

  rows.forEach((row, index) => {
    const label = `รายการที่ ${index + 1}`;
    const program = String(row.program ?? "");
    const status = String(row.program_status ?? "").trim();
    const price = num(row.price);
    const quantity = num(row.quantity);
    const paid = paymentFields.reduce((sum, field) => sum + num(row[field]), 0);
    const usedTyped = num(row[memberField]);
    const open = isOpenMemberProgram(program);
    const cut = isCutMemberStatus(status);
    let used = 0;

    if (cut) {
      used = usedTyped || Math.max(price - paid, 0);
      if (price <= 0) errors.push(`${label}: ตัด Member ต้องกรอก "จำนวนเงิน" (ราคาบริการ)`);
      else if (differs(paid + used, price))
        errors.push(`${label}: ยอดชำระ ${baht(paid)} + ใช้ Member ${baht(used)} ไม่เท่าราคา ${baht(price)}`);
      if (price > 0 && used === 0)
        warnings.push(`${label}: สถานะ "ตัด Member" แต่ยอดตัดเป็น 0 (จ่ายเต็มราคา)`);
      cutTotal += used;
    } else {
      if (usedTyped > 0) errors.push(`${label}: มียอด "Member" แต่สถานะไม่ใช่ "ตัด Member"`);
      if (price > 0 && differs(paid, price))
        errors.push(`${label}: ช่องทางชำระรวม ${baht(paid)} ไม่เท่าจำนวนเงิน ${baht(price)}`);
      // ช่องราคาปกติใช้คิดค่าคอม ถ้าไม่เลือกประเภทราคา รายการนั้นจะไม่ได้คอม
      if (price > 0 && priceTypeFields.length > 0 && !priceTypeFields.some((field) => num(row[field]) > 0))
        errors.push(`${label}: เลือก "ประเภทของราคา" (ราคาปกติ / ราคาพิเศษ)`);
      if (price <= 0 && !isFreeStatus(status)) {
        if (billHasPrice) warnings.push(`${label}: ${program} ไม่มีจำนวนเงิน`);
        else errors.push(`${label}: ต้องกรอก "จำนวนเงิน" (ยกเว้นของแถม / ตัดคอร์ส)`);
      }
    }

    if (open) {
      if (price <= 0) errors.push(`${label}: เปิด Member ต้องกรอกยอดจ่ายจริง`);
      if (quantity < price) errors.push(`${label}: วงเงินที่ได้ (${baht(quantity)}) น้อยกว่ายอดจ่าย (${baht(price)})`);
      else if (price > 0 && quantity > price * (1 + BONUS_WARN_RATIO))
        warnings.push(`${label}: วงเงิน ${baht(quantity)} แถมเกิน ${BONUS_WARN_RATIO * 100}% ของยอดจ่าย ${baht(price)}`);
      if (balance !== null) balance += quantity;
    } else if (usualQuantity[program] && quantity > usualQuantity[program] * 2) {
      warnings.push(`${label}: จำนวน ${baht(quantity)} สูงผิดปกติ (${program} ปกติไม่เกิน ${baht(usualQuantity[program])})`);
    }

    summary.push(
      `${index + 1}. ${status} | ${program} | ${open ? "วงเงิน" : "จำนวน"} ${baht(quantity)} | จ่าย ${baht(paid)}` +
        (used > 0 ? ` | ใช้ Member ${baht(used)}` : "")
    );
  });

  if (cutTotal > 0) {
    if (balance === null) warnings.push("ตรวจวงเงิน Member คงเหลือไม่ได้");
    else if (cutTotal > balance)
      warnings.push(`วงเงิน Member ไม่พอ: มี ${baht(balance)} แต่ตัด ${baht(cutTotal)}`);
    else summary.push(`วงเงิน Member คงเหลือหลังบิลนี้ ${baht(balance - cutTotal)}`);
  }

  return { errors, warnings, summary };
}
