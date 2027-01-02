import "server-only";
import { createECDH, createHash } from "crypto";
import { after } from "next/server";
import webpush from "web-push";
import { fcmReady, sendToPhone } from "./fcm";
import { db } from "./db";

export type NotifyKind = "expense" | "payment" | "request" | "decision" | "role" | "member" | "mention" | "salary" | "income";

type Recipient = { userId: string; memberId: string; role: string };

type Notice = {
  kind: NotifyKind;
  /** Words for one person (or null to skip them). Gets their member id and role. */
  body: (r: Recipient) => string | null;
  url: string;
  /** Only these people (user ids). Default: everyone in the group with an account. */
  only?: string[];
  /** Only admins and managers. */
  managersOnly?: boolean;
};

/**
 * The key pair that signs phone notifications. Set VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY
 * to use your own; otherwise it is derived from the server's Clerk secret, so
 * there is no extra secret to manage. (Changing that secret means phones have
 * to turn notifications on again.)
 */
let keys: { publicKey: string; privateKey: string } | null | undefined;
export function pushKeys() {
  if (keys !== undefined) return keys;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (pub && priv) return (keys = { publicKey: pub, privateKey: priv });
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) return (keys = null);
  const seed = createHash("sha256").update(`paynest-web-push:${secret}`).digest();
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(seed);
  return (keys = { publicKey: ecdh.getPublicKey().toString("base64url"), privateKey: seed.toString("base64url") });
}

let vapidReady: boolean | null = null;
function vapid() {
  if (vapidReady !== null) return vapidReady;
  const k = pushKeys();
  vapidReady = !!k;
  if (k) webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://happy-share-smoky.vercel.app", k.publicKey, k.privateKey);
  return vapidReady;
}

/**
 * Tells the other people in a group that something happened: saved for the
 * bell, and sent to their phones once the page has answered (so it never
 * slows down the person making the change). Never fails the change itself.
 */
export async function notifyGroup(groupId: string, actorUserId: string, notice: Notice) {
  try {
    const [group, members] = await Promise.all([
      db.group.findUnique({ where: { id: groupId }, select: { name: true, icon: true } }),
      db.member.findMany({
        where: { groupId, active: true, userId: { not: null } },
        select: { id: true, userId: true, role: true },
      }),
    ]);
    if (!group) return;
    const title = group.icon ? `${group.icon} ${group.name}` : group.name;
    const rows = members
      .filter((m) => m.userId && m.userId !== actorUserId)
      .filter((m) => !notice.only || notice.only.includes(m.userId!))
      .filter((m) => !notice.managersOnly || m.role === "admin" || m.role === "manager")
      .map((m) => ({ userId: m.userId!, body: notice.body({ userId: m.userId!, memberId: m.id, role: m.role }) }))
      .filter((r): r is { userId: string; body: string } => !!r.body);
    if (!rows.length) return;

    await db.notification.createMany({
      data: rows.map((r) => ({ userId: r.userId, groupId, kind: notice.kind, title, body: r.body, url: notice.url })),
    });
    after(() => sendPush(rows.map((r) => ({ ...r, title, url: notice.url, tag: `${groupId}:${notice.kind}` }))));
  } catch (e) {
    console.error("notify failed", e);
  }
}

async function sendPush(items: { userId: string; title: string; body: string; url: string; tag: string }[]) {
  const userIds = items.map((i) => i.userId);
  const [subs, phones] = await Promise.all([
    vapid() ? db.pushSubscription.findMany({ where: { userId: { in: userIds } } }) : Promise.resolve([]),
    fcmReady() ? db.deviceToken.findMany({ where: { userId: { in: userIds } } }) : Promise.resolve([]),
  ]);
  if (!subs.length && !phones.length) return;
  const unread = new Map<string, number>();
  const unreadFor = async (userId: string) => {
    if (!unread.has(userId)) unread.set(userId, await db.notification.count({ where: { userId, readAt: null } }));
    return unread.get(userId)!;
  };
  await Promise.all([
    // Browsers and the installed website (web push).
    ...subs.map(async (s) => {
      const item = items.find((i) => i.userId === s.userId)!;
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: item.title, body: item.body, url: item.url, tag: item.tag, badge: await unreadFor(s.userId) }),
          { TTL: 60 * 60 * 24 },
        );
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // The phone turned notifications off or the app was removed: forget it.
        if (code === 404 || code === 410) await db.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        else console.error("push failed", code ?? (e as Error).message);
      }
    }),
    // The Paynest phone app (Firebase).
    ...phones.map(async (p) => {
      const item = items.find((i) => i.userId === p.userId)!;
      const result = await sendToPhone(p.token, { ...item, badge: await unreadFor(p.userId) });
      if (result === "gone") await db.deviceToken.delete({ where: { id: p.id } }).catch(() => {});
    }),
  ]);
}
