"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, destroySession } from "@/lib/auth";
import { db } from "@/lib/db";

export type FormState = { error?: string } | undefined;

/** Only allow redirects back into this app (never to another website). */
function safeNext(next: FormDataEntryValue | null) {
  const s = typeof next === "string" ? next : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/groups";
}

const signupSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name.").max(60, "Name is too long."),
  email: z.string().trim().toLowerCase().email("Please enter a valid email."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
});

export async function signup(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password } = parsed.data;

  if (await db.user.findUnique({ where: { email } }))
    return { error: "An account with this email already exists. Try logging in." };

  const user = await db.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(password, 10) },
  });
  await createSession(user.id);
  redirect(safeNext(formData.get("next")));
}

const MAX_FAILED_LOGINS = 10;
const LOCKOUT_MINUTES = 15;

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  // Slow down password guessing: too many wrong tries locks this email for a while.
  const since = new Date(Date.now() - LOCKOUT_MINUTES * 60 * 1000);
  const recentFailures = await db.loginAttempt.count({ where: { email, createdAt: { gte: since } } });
  if (recentFailures >= MAX_FAILED_LOGINS)
    return { error: `Too many wrong attempts. Please wait ${LOCKOUT_MINUTES} minutes and try again.` };

  const user = await db.user.findUnique({ where: { email } });
  // Same message either way, so nobody can test which emails have accounts.
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    await db.loginAttempt.create({ data: { email } });
    return { error: "Wrong email or password." };
  }
  await db.loginAttempt.deleteMany({ where: { email } });
  await createSession(user.id);
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
