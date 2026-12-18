// Runs before the database setup during a build. It checks DATABASE_URL and
// DIRECT_URL for common mistakes and explains how to fix them in plain words.
// It never prints the password.

// On your own computer the settings live in .env (on Vercel they are real environment variables).
try {
  process.loadEnvFile(".env");
} catch {
  // no .env file: fine on Vercel
}

/** decodeURIComponent that never crashes (a stray "%" makes the real one throw). */
function safeDecode(text) {
  try {
    return { ok: true, value: decodeURIComponent(text) };
  } catch {
    return { ok: false, value: text };
  }
}

const problems = [];
const warnings = [];

function check(name, { direct }) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") {
    problems.push(`${name} is missing. Add it in Vercel → your project → Settings → Environment Variables (tick "Production"), then redeploy.`);
    return;
  }
  if (raw !== raw.trim()) problems.push(`${name} has a space or line break at the start or end. Delete it and paste the value again.`);
  const value = raw.trim();
  if (/^["'].*["']$/.test(value)) problems.push(`${name} is wrapped in quotes. Remove the " " around it.`);
  if (/YOUR-PASSWORD|\[|\]/i.test(value))
    problems.push(`${name} still contains [YOUR-PASSWORD] or square brackets. Replace the whole [YOUR-PASSWORD] part, brackets included, with your database password.`);
  if ((value.match(/@/g) ?? []).length > 1)
    problems.push(`${name} has more than one "@". Your password probably contains "@". Reset the database password in Supabase (Project Settings → Database) to one with only letters and numbers.`);

  const unquoted = value.replace(/^["']|["']$/g, "");
  let url;
  try {
    url = new URL(unquoted);
  } catch {
    problems.push(`${name} isn't a valid connection string. ${explainUnparseable(name, unquoted)}`);
    return;
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol))
    problems.push(`${name} must start with postgresql:// (it starts with ${url.protocol}//).`);

  const port = url.port || "5432";
  const host = url.hostname;
  const user = safeDecode(url.username).value;
  const pw = safeDecode(url.password);
  const pgbouncer = url.searchParams.get("pgbouncer") === "true";
  console.log(
    `  ${name}: user=${user || "(none)"} host=${host} port=${port} database=${url.pathname.slice(1) || "(none)"}` +
      ` password=${url.password ? `hidden (${pw.value.length} characters)` : "MISSING"}` +
      (pgbouncer ? " pgbouncer=true" : ""),
  );

  if (!url.password) problems.push(`${name} has no password in it.`);
  if (url.password && (!pw.ok || /%(?![0-9A-Fa-f]{2})/.test(url.password)))
    warnings.push(`${name}: your password contains a "%" sign. It may still work, but if the database step fails with a login error, write each % in the password as %25 (or reset the password to letters and numbers only).`);
  if (host.endsWith("pooler.supabase.com") && !user.includes("."))
    problems.push(`${name} uses the Supabase pooler, so the user must look like postgres.abcdefghijk (with your project ID), not just "${user}". Copy the string again from Supabase → Connect.`);
  if (/^db\.[a-z0-9]+\.supabase\.co$/.test(host))
    problems.push(`${name} uses Supabase's "Direct connection" (${host}). Vercel can't reach it. In Supabase → Connect, copy the ${direct ? '"Session pooler" (port 5432)' : '"Transaction pooler" (port 6543)'} string instead.`);
  if (direct && port === "6543")
    problems.push(`DIRECT_URL uses port 6543 (the Transaction pooler). It must be the "Session pooler" string with port 5432.`);
  if (direct && pgbouncer) warnings.push(`DIRECT_URL has ?pgbouncer=true. That should only be on DATABASE_URL.`);
  if (!direct && port === "6543" && !pgbouncer)
    problems.push(`DATABASE_URL uses port 6543 but doesn't end with ?pgbouncer=true. Add ?pgbouncer=true to the end.`);
}

/**
 * Describe what's wrong with a value that doesn't start with postgresql://,
 * using only its shape (length, positions, kinds of characters), never its content.
 */
function describeShape(v) {
  const hints = [];
  const invisible = v.match(/[\u200B-\u200F\u2028-\u202F\u2060-\u206F\uFEFF\u00AD]/g);
  if (invisible) hints.push(`it contains ${invisible.length} invisible character(s) picked up while copying`);
  if (/^[“”‘’«»`<(\[]/.test(v)) hints.push(`it starts with a quote or bracket symbol (${v[0]}). Phones often turn " into curly quotes “ ”`);
  const idx = v.toLowerCase().search(/postgres(ql)?:\/\//);
  if (idx > 0) hints.push(`there are ${idx} extra character(s) before postgresql://. Delete everything before it`);
  else if (idx === -1 && /postgres/i.test(v)) hints.push(`it mentions postgres but has no "postgresql://" at all`);
  else if (idx === -1 && v.includes("supabase")) hints.push("it looks like only the host name, not the full connection string");
  else if (idx === -1 && !v.includes("@") && !v.includes(" "))
    hints.push(`it's a single ${v.length}-character word with no "@" or "://". It may be only the password or the variable name`);
  else if (idx === -1) hints.push(`it is ${v.length} characters long but has no "postgresql://" in it`);
  if (/[“”‘’]$/.test(v)) hints.push("it also ends with a curly quote");
  return (
    `It doesn't start with postgresql:// because ${hints.join("; ")}. ` +
    "Delete the value in Vercel and paste it again. Copy it from Supabase → Connect (URI type), or type the postgresql:// part yourself, with no quotes around it."
  );
}

/** Say why a value can't be read, without ever printing the password. */
function explainUnparseable(name, v) {
  if (/^[A-Z_]+\s*=/.test(v))
    return `The value starts with "${v.split("=")[0].trim()}=". Put only the part starting with postgresql:// in the Value box (the name goes in the Key box).`;
  if (/^psql\s/.test(v)) return "It's a psql command. In Supabase → Connect, choose the \"URI\" / connection string type instead.";
  if (/^(user|host|dbname|password)=/.test(v))
    return "It's in key=value format. In Supabase → Connect, choose the \"URI\" / connection string type instead.";
  if (!/^postgres(ql)?:\/\//.test(v)) return describeShape(v);
  const at = v.lastIndexOf("@");
  const rest = v.replace(/^postgres(ql)?:\/\//, "");
  const creds = at > -1 ? v.slice(v.indexOf("//") + 2, at) : rest;
  const password = creds.includes(":") ? creds.slice(creds.indexOf(":") + 1) : "";
  const bad = [...new Set(password.match(/[/#?]/g) ?? [])];
  if (bad.length)
    return `Your password contains ${bad.map((c) => `"${c}"`).join(", ")}, which breaks the connection string. Reset the database password in Supabase (Project Settings → Database → Reset password) to letters and numbers only, then paste both strings again.`;
  if (/:[^\d/][^/]*\//.test(v.slice(at + 1))) return "The port after the host isn't a number. It should be 6543 or 5432.";
  return "Copy it again from Supabase → Connect. If your password has symbols like # / ? % :, reset it to letters and numbers only.";
}

console.log("Checking database settings…");
check("DATABASE_URL", { direct: false });
check("DIRECT_URL", { direct: true });

// Clerk (login). Values are never printed.
const CLERK_HELP = "Copy both keys from Clerk → your app → Configure → API keys, into Vercel → Settings → Environment Variables.";
function checkClerk() {
  const pk = (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "").trim();
  const sk = (process.env.CLERK_SECRET_KEY ?? "").trim();
  const before = problems.length;
  if (!pk) problems.push("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is missing.");
  else if (pk.startsWith("sk_")) problems.push("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY holds the secret key (sk_…). Swap the two values.");
  else if (!/^pk_(test|live)_[A-Za-z0-9+/=_-]+$/.test(pk)) problems.push("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY should start with pk_test_ or pk_live_ and have no spaces or quotes.");
  if (!sk) problems.push("CLERK_SECRET_KEY is missing.");
  else if (sk.startsWith("pk_")) problems.push("CLERK_SECRET_KEY holds the publishable key (pk_…). Swap the two values.");
  else if (!/^sk_(test|live)_[A-Za-z0-9]+$/.test(sk)) problems.push("CLERK_SECRET_KEY should start with sk_test_ or sk_live_ and have no spaces or quotes.");
  if (problems.length === before && pk.split("_")[1] !== sk.split("_")[1])
    problems.push("The Clerk keys are from different instances (one is test, one is live). Copy both from the same page.");
  if (problems.length > before) problems.push(CLERK_HELP);
}
console.log("Checking login (Clerk) settings…");
checkClerk();

for (const w of warnings) console.log(`  ⚠ ${w}`);
if (problems.length) {
  console.error("\n✖ These settings need fixing:");
  for (const p of problems) console.error(`  • ${p}`);
  console.error("\nAfter fixing them in Vercel → Settings → Environment Variables, go to Deployments → ⋯ → Redeploy.\n");
  process.exit(1);
}
console.log("✓ Database and login settings look right.\n");
