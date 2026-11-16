import type { PoolConnection } from "mysql2/promise";
import { RowDataPacket } from "mysql2";
import { pool } from "./db";
import { todayIST, addDays } from "./dates";

export const HOLD_DAYS = 2;
export const MAX_ACTIVE_RESERVATIONS = 3;

// Give the book to the first student waiting for it
export async function promoteNext(conn: PoolConnection, bookId: number) {
  const [rows] = await conn.query<(RowDataPacket & { id: number })[]>(
    `SELECT id FROM reservations
     WHERE book_id = ? AND status = 'waiting'
     ORDER BY created_at, id LIMIT 1 FOR UPDATE`,
    [bookId]
  );
  if (!rows[0]) return false;
  await conn.query(
    `UPDATE reservations
     SET status = 'ready', ready_at = NOW(), expires_at = NOW() + INTERVAL ${HOLD_DAYS} DAY
     WHERE id = ?`,
    [rows[0].id]
  );
  return true;
}

// Close holds that ran out, then promote the next student in line
export async function expireHolds(conn: PoolConnection, bookId?: number) {
  const [rows] = await conn.query<(RowDataPacket & { id: number; book_id: number })[]>(
    `SELECT id, book_id FROM reservations
     WHERE status = 'ready' AND expires_at <= NOW() ${bookId ? "AND book_id = ?" : ""}
     FOR UPDATE`,
    bookId ? [bookId] : []
  );
  for (const r of rows) {
    await conn.query(
      "UPDATE reservations SET status = 'expired', closed_at = NOW() WHERE id = ?",
      [r.id]
    );
    await promoteNext(conn, r.book_id);
  }
  return rows.length;
}

export async function getActiveHold(conn: PoolConnection, bookId: number) {
  const [rows] = await conn.query<
    (RowDataPacket & { id: number; registration_no: string; name: string; expires_at: Date })[]
  >(
    `SELECT r.id, s.registration_no, s.name, r.expires_at
     FROM reservations r JOIN students s ON s.id = r.student_id
     WHERE r.book_id = ? AND r.status = 'ready' AND r.expires_at > NOW()
     LIMIT 1 FOR UPDATE`,
    [bookId]
  );
  return rows[0] ?? null;
}

// Used when a student is blocked or rejected
export async function cancelAllForStudent(conn: PoolConnection, studentId: number) {
  const [rows] = await conn.query<(RowDataPacket & { id: number; book_id: number; status: string })[]>(
    `SELECT id, book_id, status FROM reservations
     WHERE student_id = ? AND status IN ('waiting','ready') FOR UPDATE`,
    [studentId]
  );
  for (const r of rows) {
    await conn.query(
      "UPDATE reservations SET status = 'cancelled', closed_at = NOW() WHERE id = ?",
      [r.id]
    );
    if (r.status === "ready") await promoteNext(conn, r.book_id);
  }
}

export interface MyReservation extends RowDataPacket {
  id: number;
  book_id: number;
  title: string;
  book_code: string | null;
  status: "waiting" | "ready";
  created_at: Date;
  expires_at: Date | null;
  position: number;
}

export async function getMyReservations(studentId: number) {
  const [rows] = await pool.query<MyReservation[]>(
    `SELECT r.id, r.book_id, b.title, b.book_code, r.status, r.created_at, r.expires_at,
       (SELECT COUNT(*) FROM reservations r2
         WHERE r2.book_id = r.book_id AND r2.status IN ('waiting','ready')
           AND (r2.created_at < r.created_at
                OR (r2.created_at = r.created_at AND r2.id < r.id))) + 1 AS position
     FROM reservations r JOIN books b ON b.id = r.book_id
     WHERE r.student_id = ? AND r.status IN ('waiting','ready')
     ORDER BY r.created_at DESC`,
    [studentId]
  );
  return rows;
}

// Number shown on the "My books" badge: due soon + overdue + ready reservations
export async function getStudentAlerts(studentId: number, registrationNo: string) {
  const [loans] = await pool.query<(RowDataPacket & { n: number })[]>(
    `SELECT COUNT(*) AS n FROM loans
     WHERE registration_no = ? AND return_date IS NULL AND due_date <= ?`,
    [registrationNo, addDays(todayIST(), 2)]
  );
  const [ready] = await pool.query<(RowDataPacket & { n: number })[]>(
    `SELECT COUNT(*) AS n FROM reservations
     WHERE student_id = ? AND status = 'ready' AND expires_at > NOW()`,
    [studentId]
  );
  return Number(loans[0].n) + Number(ready[0].n);
}

// Committee lists
export async function getReminderList() {
  const today = todayIST();
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT l.id, b.book_code, b.title, l.borrower_name, l.registration_no, l.due_date,
            s.room_no, DATEDIFF(?, l.due_date) AS days_late
     FROM loans l
     JOIN books b ON b.id = l.book_id
     LEFT JOIN students s ON s.registration_no = l.registration_no
     WHERE l.return_date IS NULL AND l.due_date <= ?
     ORDER BY l.due_date, l.id`,
    [today, addDays(today, 2)]
  );
  return rows;
}

export async function getAdminReservations() {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT r.id, r.status, r.created_at, r.expires_at, b.book_code, b.title,
            s.name, s.registration_no, s.room_no
     FROM reservations r
     JOIN books b ON b.id = r.book_id
     JOIN students s ON s.id = r.student_id
     WHERE r.status IN ('waiting','ready')
     ORDER BY FIELD(r.status, 'ready', 'waiting'), b.title, r.created_at, r.id`
  );
  return rows;
}