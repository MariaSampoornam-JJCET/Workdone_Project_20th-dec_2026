import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";

export type MailInput = {
  to: string | string[];
  cc?: string[];
  subject: string;
  html: string;
  attachments?: { filename: string; content: Buffer; contentType?: string }[];
};

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) {
    throw new Error(
      "Email is not set up: add SMTP_HOST, SMTP_USER and SMTP_PASS (and MAIL_FROM) to the app's environment variables. " +
        "For Gmail use smtp.gmail.com with an app password. For local testing only, set MAIL_MODE=file to save emails to the .mail-outbox folder.",
    );
  }
  const port = Number(process.env.SMTP_PORT ?? 587);
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  return transporter;
}

const safeName = (s: string) => s.replace(/[^a-z0-9._-]+/gi, "_").slice(0, 80);

/**
 * Local testing only (MAIL_MODE=file): writes the email and its attachments to
 * .mail-outbox/ instead of sending. It then throws, so nothing is ever recorded
 * as delivered and a real send can still happen later.
 */
async function saveToOutbox(input: MailInput): Promise<never> {
  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    throw new Error("MAIL_MODE=file is for local testing only. Configure SMTP_HOST, SMTP_USER and SMTP_PASS.");
  }
  const dir = path.join(process.cwd(), ".mail-outbox", `${Date.now()}-${safeName(input.subject)}`);
  await mkdir(dir, { recursive: true });
  const to = [input.to].flat().join(", ");
  const cc = input.cc?.length ? `<p>Cc: ${escapeHtml(input.cc.join(", "))}</p>` : "";
  await writeFile(
    path.join(dir, "email.html"),
    `<p>To: ${escapeHtml(to)}</p>${cc}<p>Subject: ${escapeHtml(input.subject)}</p><hr>${input.html}`,
  );
  for (const a of input.attachments ?? []) await writeFile(path.join(dir, safeName(a.filename)), a.content);
  throw new Error(`Not delivered: MAIL_MODE=file saved this email to ${dir}`);
}

export async function sendMail(input: MailInput) {
  if (process.env.MAIL_MODE === "file") return saveToOutbox(input);
  const from = process.env.MAIL_FROM ?? process.env.SMTP_USER;
  await getTransporter().sendMail({
    from,
    to: input.to,
    cc: input.cc?.length ? input.cc : undefined,
    subject: input.subject,
    html: input.html,
    attachments: input.attachments,
  });
}

export function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
