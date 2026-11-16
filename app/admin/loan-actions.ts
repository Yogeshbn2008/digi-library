"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ResultSetHeader } from "mysql2";
import { pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { todayIST, addDays } from "@/lib/dates";
import { logAction, bookLabel } from "@/lib/audit";
import { expireHolds, getActiveHold, promoteNext } from "@/lib/reservations";

const to = (path: string, key: "msg" | "error", text: string) =>
  `${path}?${key}=${encodeURIComponent(text)}`;

export async function issueBook(formData: FormData) {
  const admin = await requireAdmin();

  const bookId = Number(formData.get("bookId"));
  const name = String(formData.get("borrowerName") ?? "").trim();
  const regNo = String(formData.get("registrationNo") ?? "").trim();
  const due = String(formData.get("dueDate") ?? "");
  const issuePath = `/admin/books/${bookId}/issue`;

  if (!Number.isInteger(bookId) || bookId <= 0) redirect("/admin");
  if (!name || !regNo) redirect(to(issuePath, "error", "Borrower name and registration number are required."));
  if (name.length > 100 || regNo.length > 30) redirect(to(issuePath, "error", "Name or registration number is too long."));

  const today = todayIST();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || due < today || due > addDays(today, 90)) {
    redirect(to(issuePath, "error", "Choose a due date from today up to 90 days ahead."));
  }

  let problem: string | null = null;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Close holds that ran out and pass the book to the next student in line
    await expireHolds(conn, bookId);
    const hold = await getActiveHold(conn, bookId);

    if (hold && hold.registration_no.toLowerCase() !== regNo.toLowerCase()) {
      await conn.rollback();
      problem = `This book is on hold for another student until ${new Date(hold.expires_at).toLocaleDateString("en-IN")}.`;
    } else {
      const [res] = await conn.query<ResultSetHeader>(
        "UPDATE books SET status = 'borrowed', due_date = ? WHERE id = ? AND status = 'available'",
        [due, bookId]
      );

      if (res.affectedRows !== 1) {
        await conn.rollback();
        problem = "This book is not available (it may have just been issued).";
      } else {
        await conn.query(
          `INSERT INTO loans (book_id, borrower_name, registration_no, issue_date, due_date, issued_by)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [bookId, name, regNo, today, due, admin.id]
        );
        if (hold) {
          await conn.query(
            "UPDATE reservations SET status = 'fulfilled', closed_at = NOW() WHERE id = ?",
            [hold.id]
          );
        }
        await conn.commit();
      }
    }
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  if (problem) redirect(to("/admin", "error", problem));

  await logAction(admin, "loan.issue", await bookLabel(bookId), `${name} (${regNo}), due ${due}`);
  revalidatePath("/");
  revalidatePath("/admin");
  redirect(to("/admin", "msg", "Book issued."));
}

export async function returnBook(formData: FormData) {
  const admin = await requireAdmin();

  const bookId = Number(formData.get("bookId"));
  if (!Number.isInteger(bookId) || bookId <= 0) redirect("/admin");

  let problem: string | null = null;
  let promoted = false;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query(
      "UPDATE loans SET return_date = ? WHERE book_id = ? AND return_date IS NULL",
      [todayIST(), bookId]
    );
    const [res] = await conn.query<ResultSetHeader>(
      "UPDATE books SET status = 'available', due_date = NULL WHERE id = ? AND status = 'borrowed'",
      [bookId]
    );

    if (res.affectedRows !== 1) {
      await conn.rollback();
      problem = "This book is not currently borrowed.";
    } else {
      promoted = await promoteNext(conn, bookId); // first student in the queue gets a hold
      await conn.commit();
    }
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  if (problem) redirect(to("/admin", "error", problem));

  await logAction(
    admin,
    "loan.return",
    await bookLabel(bookId),
    promoted ? "next student in the reservation queue now has a hold" : null
  );
  revalidatePath("/");
  revalidatePath("/admin");
  redirect(
    to(
      "/admin",
      "msg",
      promoted
        ? "Book returned. It is now on hold for the next student in the reservation queue (see Reminders and reservations)."
        : "Book returned."
    )
  );
}