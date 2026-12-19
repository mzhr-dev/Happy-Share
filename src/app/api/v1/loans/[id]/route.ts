import { ApiError, apiUser, json } from "@/lib/api";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** One loan person with their full history (newest first). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return json(async () => {
    const user = await apiUser();
    const person = await db.loanPerson.findFirst({
      where: { id, ownerId: user.id },
      include: { entries: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] } },
    });
    if (!person) throw new ApiError(404, "This person was deleted.");
    return {
      person: { id: person.id, name: person.name, currency: person.currency },
      me: user.name,
      entries: person.entries.map((e) => ({ id: e.id, type: e.type, amount: e.amount, note: e.note, date: e.date.toISOString() })),
    };
  });
}
