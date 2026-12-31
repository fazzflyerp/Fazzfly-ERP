// คำนวณวงเงิน Member จากประวัติรายการ (ใช้ร่วมกันระหว่าง CRM และฟอร์มขาย)

export interface MemberTx {
  program: string;
  program_status: string;
  quantity: number;
  price: number;
  member_used?: number;
}

const text = (tx: MemberTx) => `${tx.program} ${tx.program_status}`.toLowerCase();

export const isMemberAdd = (tx: MemberTx) => /เปิด.{0,5}member|member.{0,5}เปิด/i.test(text(tx));
export const isMemberDeduct = (tx: MemberTx) => /ตัด.{0,5}member|member.{0,5}ตัด/i.test(text(tx));

// เปิด Member: "จำนวน" = วงเงินที่ได้, "จำนวนเงิน" = ที่จ่ายจริง (แถวเก่าที่กรอกจำนวน = 1 ใช้ยอดจ่ายแทน)
// ตัด Member: ใช้ยอดช่อง "ใช้ Member" ถ้าไม่มีใช้จำนวนเงิน
export const memberAmount = (tx: MemberTx) =>
  isMemberAdd(tx) ? Math.max(tx.quantity, tx.price) : (tx.member_used || tx.price);

export function memberBalanceOf(txList: MemberTx[]): number {
  return txList.reduce((balance, tx) => {
    if (isMemberAdd(tx)) return balance + memberAmount(tx);
    if (isMemberDeduct(tx)) return balance - memberAmount(tx);
    return balance;
  }, 0);
}
