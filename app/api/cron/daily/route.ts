import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { expireHolds } from "@/lib/reservations";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const expired = await expireHolds(conn);
    await conn.commit();
    return NextResponse.json({ ok: true, expired });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}