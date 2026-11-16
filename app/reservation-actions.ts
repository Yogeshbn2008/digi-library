"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { RowDataPacket } from "mysql2";
import { pool } from "@/lib/db";
import { requireStudent } from "@/lib/student-auth";
import { MAX_ACTIVE_RESERVATIONS, expireHolds, promoteNext } from "@/lib/reservations";

const to = (key: "msg" | "error", text: string) =>
  `/my-books?${key}=${encodeURIComponent(text)}`;

export async function reserveBook(formData: FormData) {
  const student = await requireStudent();
  const bookId = Number(formData.get("bookId"));
  if (!Number.isInteger(bookId) || bookId <= 0) redirect("/");

  let problem: string | null = null;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await expireHolds(conn, bookId);

    const [books] = await conn.query<(RowDataPacket & { status: string })[]>(
      "SELECT status FROM books WHERE id = ? FOR UPDATE",
      [bookId]
    );
    const [held] = await conn.query<(RowDataPacket & { n: number })[]>(
      `SELECT COUNT(*) AS n FROM reservations
       WHERE book_id = ? AND status = 'ready' AND expires_at > NOW() AND student_id <> ?`,
      [bookId, student.id]
    );
    const [mine] = await conn.query<(RowDataPacket & { n: number })[]>(
      `SELECT COUNT(*) AS n FROM loans
       WHERE book_id = ? AND registration_no = ? AND return_date IS NULL`,
      [bookId, student.registration_no]
    );
    const [active] = await conn.query<(RowDataPacket & { n: number })[]>(
      `SELECT COUNT(*) AS n FROM reservations
       WHERE student_id = ? AND status IN ('waiting','ready')`,
      [student.id]
    );

    const book = books[0];
    if (!book) {
      problem = "That book was not found.";
    } else if (book.status !== "borrowed" && Number(held[0].n) === 0) {
      problem = "This book is not borrowed right now, so there is nothing to reserve. Ask the committee for it.";
    } else if (Number(mine[0].n) > 0) {
      problem = "You already have this book.";
    } else if (Number(active[0].n) >= MAX_ACTIVE_RESERVATIONS) {
      problem = `You can have at most ${MAX_ACTIVE_RESERVATIONS} reservations at a time.`;
    } else {
      await conn.query(
        "INSERT INTO reservations (book_id, student_id) VALUES (?, ?)",
        [bookId, student.id]
      );
    }

    if (problem) await conn.rollback();
    else await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (typeof err === "object" && err !== null && (err as { code?: string }).code === "ER_DUP_ENTRY") {
      problem = "You have already reserved this book.";
    } else {
      throw err;
    }
  } finally {
    conn.release();
  }

  if (problem) redirect(to("error", problem));
  revalidatePath("/");
  revalidatePath("/my-books");
  redirect(to("msg", "Reserved. When the book is returned, you get it first and have 2 days to collect it."));
}

export async function cancelReservation(formData: FormData) {
  const student = await requireStudent();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) redirect("/my-books");

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<(RowDataPacket & { book_id: number; status: string })[]>(
      `SELECT book_id, status FROM reservations
       WHERE id = ? AND student_id = ? AND status IN ('waiting','ready') FOR UPDATE`,
      [id, student.id]
    );
    const r = rows[0];
    if (r) {
      await conn.query(
        "UPDATE reservations SET status = 'cancelled', closed_at = NOW() WHERE id = ?",
        [id]
      );
      if (r.status === "ready") await promoteNext(conn, r.book_id);
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  revalidatePath("/");
  revalidatePath("/my-books");
  redirect(to("msg", "Reservation cancelled."));
}