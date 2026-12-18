"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, signup } from "@/app/actions/auth";
import { FormError, SubmitButton } from "./form-bits";

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  const [state, action] = useActionState(mode === "login" ? login : signup, undefined);
  const suffix = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <form action={action} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {mode === "signup" && (
        <div>
          <label className="label" htmlFor="name">Your name</label>
          <input id="name" name="name" className="field" autoComplete="name" required maxLength={60} placeholder="e.g. Ali Khan" />
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" className="field" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          className="field"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          minLength={mode === "signup" ? 8 : undefined}
          required
        />
        {mode === "signup" && <p className="mt-1 text-xs text-stone-500">At least 8 characters.</p>}
      </div>
      <FormError error={state?.error} />
      <SubmitButton pendingText={mode === "login" ? "Logging in…" : "Creating account…"}>
        {mode === "login" ? "Log in" : "Create account"}
      </SubmitButton>
      <p className="text-center text-sm text-stone-600">
        {mode === "login" ? (
          <>New here? <Link className="font-semibold text-emerald-700" href={`/signup${suffix}`}>Create an account</Link></>
        ) : (
          <>Already have an account? <Link className="font-semibold text-emerald-700" href={`/login${suffix}`}>Log in</Link></>
        )}
      </p>
    </form>
  );
}
