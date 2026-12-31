/**
 * GET /api/module/quantity-stats?spreadsheetId=&sheetName=&programCol=&quantityCol=
 *
 * คืนจำนวนที่พบตามปกติ (percentile 95) ของแต่ละโปรแกรม ใช้เตือนตอนกรอกจำนวนผิด
 * programCol / quantityCol = order ของ field ใน config (เริ่มที่ 1)
 */

import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { saReadRange } from "@/lib/google-sa";
import { verifySheetAccess } from "@/lib/verify-sheet-access";

const MIN_SAMPLES = 5;

export async function GET(request: NextRequest) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sp = request.nextUrl.searchParams;
  const spreadsheetId = sp.get("spreadsheetId");
  const sheetName = sp.get("sheetName");
  const programCol = Number(sp.get("programCol")) - 1;
  const quantityCol = Number(sp.get("quantityCol")) - 1;
  if (!spreadsheetId || !sheetName || !(programCol >= 0) || !(quantityCol >= 0))
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });

  const access = await verifySheetAccess(((token as any).email || "").toLowerCase(), spreadsheetId);
  if (!access.allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const rows = await saReadRange(spreadsheetId, sheetName);
    const byProgram = new Map<string, number[]>();
    rows.slice(1).forEach((row) => {
      const program = String(row[programCol] ?? "");
      const quantity = parseFloat(String(row[quantityCol] ?? "").replace(/,/g, ""));
      if (!program || !(quantity > 0)) return;
      const list = byProgram.get(program) ?? [];
      list.push(quantity);
      byProgram.set(program, list);
    });

    const usualQuantity: Record<string, number> = {};
    byProgram.forEach((list, program) => {
      if (list.length < MIN_SAMPLES) return;
      list.sort((a, b) => a - b);
      usualQuantity[program] = list[Math.floor((list.length - 1) * 0.95)];
    });

    return NextResponse.json({ usualQuantity });
  } catch (err: any) {
    console.error("❌ module/quantity-stats:", err.message);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
