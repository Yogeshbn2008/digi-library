"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { RowDataPacket } from "mysql2";
import { pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { logAction } from "@/lib/audit";
import { promoteNext } from "@/lib/reservations";

export async function adminCancelReservation(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) redirect("/admin/reminders");

  let label = "";
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<
      (RowDataPacket & { book_id: number; status: string; title: string; name: string })[]
    >(
      `SELECT r.book_id, r.status, b.title, s.name
       FROM reservations r
       JOIN books b ON b.id = r.book_id
       JOIN students s ON s.id = r.student_id
       WHERE r.id = ? AND r.status IN ('waiting','ready') FOR UPDATE`,
      [id]
    );
    const r = rows[0];
    if (r) {
      await conn.query(
        "UPDATE reservations SET status = 'cancelled', closed_at = NOW() WHERE id = ?",
        [id]
      );
      if (r.status === "ready") await promoteNext(conn, r.book_id);
      label = `${r.title} - ${r.name}`;
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  if (label) await logAction(admin, "reservation.cancel", label);
  revalidatePath("/");
  revalidatePath("/admin/reminders");
  redirect("/admin/reminders?msg=" + encodeURIComponent("Reservation cancelled."));
}