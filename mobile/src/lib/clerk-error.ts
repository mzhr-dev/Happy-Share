/** Clerk's own message for a failed request (for example "Password is incorrect"), or a fallback. */
export function clerkError(e: unknown, fallback: string): string {
  const errors = (e as { errors?: { longMessage?: string; message?: string }[] } | null)?.errors;
  const first = errors?.[0];
  return first?.longMessage || first?.message || fallback;
}
