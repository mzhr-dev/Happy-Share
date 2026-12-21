import { z } from "zod";
import { ApiError, apiUser, json } from "@/lib/api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const Body = z.object({ token: z.string().min(20).max(4096), platform: z.enum(["android", "ios"]).default("android") });

async function body(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, "Missing device token.");
  return parsed.data;
}

/** The app signs this phone up for alerts. A phone belongs to whoever signed in on it last. */
export function POST(req: Request) {
  return json(async () => {
    const user = await apiUser();
    const { token, platform } = await body(req);
    await db.deviceToken.upsert({
      where: { token },
      create: { token, platform, userId: user.id },
      update: { platform, userId: user.id },
    });
    return { ok: true };
  });
}

/** Alerts turned off, or signing out: stop sending to this phone. */
export function DELETE(req: Request) {
  return json(async () => {
    const user = await apiUser();
    const { token } = await body(req);
    await db.deviceToken.deleteMany({ where: { token, userId: user.id } });
    return { ok: true };
  });
}
