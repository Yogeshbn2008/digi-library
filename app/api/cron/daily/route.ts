import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { expireHolds } from "@/lib/reservations";
import { sendReminders } from "@/lib/reminders";
import { mailConfigured } from "@/lib/mailer";

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 1. Close holds that ran out and promote the next student in line
  const conn = await pool.getConnection();
  let expired = 0;
  try {
    await conn.beginTransaction();
    expired = await expireHolds(conn);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  // 2. Send email reminders (only if mail is set up)
  const reminders = mailConfigured()
    ? await sendReminders()
    : { skipped: "mail is not configured" };

  return NextResponse.json({ ok: true, expired, reminders });
}