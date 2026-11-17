import nodemailer, { Transporter } from "nodemailer";

export function mailConfigured() {
  return (
    process.env.MAIL_DRY_RUN === "true" ||
    Boolean(
      process.env.SMTP_HOST &&
        process.env.SMTP_USER &&
        process.env.SMTP_PASS &&
        process.env.MAIL_FROM
    )
  );
}

let transporter: Transporter | null = null;

export async function sendMail(to: string, subject: string, text: string) {
  if (process.env.MAIL_DRY_RUN === "true") {
    console.log(`[mail dry run] to=${to} subject=${subject}\n${text}\n`);
    return;
  }

  const port = Number(process.env.SMTP_PORT) || 587;
  transporter ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465, // 465 = TLS from the start, 587 = STARTTLS
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });

  await transporter.sendMail({ from: process.env.MAIL_FROM, to, subject, text });
}