import { RowDataPacket } from "mysql2";
import { pool } from "./db";
import { sendMail } from "./mailer";
import { todayIST, addDays } from "./dates";

const SITE = process.env.SITE_URL ?? "https://digi-library-one.vercel.app";
const MAX_PER_KIND = 40; // the next daily run continues with the rest

interface Item extends RowDataPacket {
  student_id: number;
  name: string;
  email: string;
  ref_id: number;
  title: string;
  due_date: Date | null;
  expires_at: Date | null;
}

const fmt = (d: Date | null) => (d ? new Date(d).toLocaleDateString("en-IN") : "");
const footer = `\nYou can stop these emails any time on your profile page:\n${SITE}/profile\n`;

async function deliver(
  rows: Item[],
  kind: string,
  today: string,
  subject: (r: Item) => string,
  body: (r: Item) => string
) {
  let sent = 0;
  for (const r of rows) {
    try {
      await sendMail(r.email, subject(r), body(r));
      await pool.query(
        "INSERT IGNORE INTO reminder_log (student_id, kind, ref_id, sent_on) VALUES (?, ?, ?, ?)",
        [r.student_id, kind, r.ref_id, today]
      );
      sent++;
    } catch (err) {
      console.error("Reminder failed", kind, r.ref_id, err);
    }
  }
  return sent;
}

export async function sendReminders() {
  const today = todayIST();
  const soon = addDays(today, 2);
  const threeDaysAgo = addDays(today, -3);

  const optedIn = "s.status = 'approved' AND s.email_reminders = 1 AND s.email IS NOT NULL";

  const [dueSoon] = await pool.query<Item[]>(
    `SELECT s.id AS student_id, s.name, s.email, l.id AS ref_id, b.title, l.due_date
     FROM loans l
     JOIN books b ON b.id = l.book_id
     JOIN students s ON s.registration_no = l.registration_no
     WHERE l.return_date IS NULL AND l.due_date >= ? AND l.due_date <= ? AND ${optedIn}
       AND NOT EXISTS (SELECT 1 FROM reminder_log g WHERE g.kind = 'due_soon' AND g.ref_id = l.id)
     LIMIT ?`,
    [today, soon, MAX_PER_KIND]
  );

  const [overdue] = await pool.query<Item[]>(
    `SELECT s.id AS student_id, s.name, s.email, l.id AS ref_id, b.title, l.due_date
     FROM loans l
     JOIN books b ON b.id = l.book_id
     JOIN students s ON s.registration_no = l.registration_no
     WHERE l.return_date IS NULL AND l.due_date < ? AND ${optedIn}
       AND NOT EXISTS (
         SELECT 1 FROM reminder_log g
         WHERE g.kind = 'overdue' AND g.ref_id = l.id AND g.sent_on > ?)
     LIMIT ?`,
    [today, threeDaysAgo, MAX_PER_KIND]
  );

  const [holds] = await pool.query<Item[]>(
    `SELECT s.id AS student_id, s.name, s.email, r.id AS ref_id, b.title, r.expires_at
     FROM reservations r
     JOIN books b ON b.id = r.book_id
     JOIN students s ON s.id = r.student_id
     WHERE r.status = 'ready' AND r.expires_at > NOW() AND ${optedIn}
       AND NOT EXISTS (SELECT 1 FROM reminder_log g WHERE g.kind = 'hold_ready' AND g.ref_id = r.id)
     LIMIT ?`,
    [MAX_PER_KIND]
  );

  const dueSoonSent = await deliver(
    dueSoon, "due_soon", today,
    (r) => `Library reminder: "${r.title}" is due on ${fmt(r.due_date)}`,
    (r) =>
      `Hello ${r.name},\n\nA book you borrowed is due soon:\n\n${r.title}\nDue: ${fmt(r.due_date)}\n\n` +
      `Please return it to the library committee, or ask them if you need more time.\n${footer}`
  );

  const overdueSent = await deliver(
    overdue, "overdue", today,
    (r) => `Library: "${r.title}" is overdue`,
    (r) =>
      `Hello ${r.name},\n\nThis book was due on ${fmt(r.due_date)} and has not been returned yet:\n\n${r.title}\n\n` +
      `Please return it to the library committee as soon as you can.\n${footer}`
  );

  const holdSent = await deliver(
    holds, "hold_ready", today,
    (r) => `Library: your reserved book "${r.title}" is ready`,
    (r) =>
      `Hello ${r.name},\n\nThe book you reserved is now available for you:\n\n${r.title}\n\n` +
      `It is held for you until ${fmt(r.expires_at)}. Please ask the library committee for it before then.\n${footer}`
  );

  return { dueSoon: dueSoonSent, overdue: overdueSent, holdReady: holdSent };
}

export async function getEmailPrefs(studentId: number) {
  const [rows] = await pool.query<
    (RowDataPacket & { email: string | null; email_reminders: number })[]
  >("SELECT email, email_reminders FROM students WHERE id = ?", [studentId]);
  return rows[0] ?? { email: null, email_reminders: 0 };
}