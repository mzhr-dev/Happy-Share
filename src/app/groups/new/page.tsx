import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { CreateGroupForm } from "./form";

export const metadata = { title: "New group" };

export default async function NewGroupPage() {
  await requireUser();
  return (
    <>
      <PageHeader title="New group" back="/groups" />
      <main className="mx-auto max-w-2xl px-4 py-5">
        <CreateGroupForm />
      </main>
    </>
  );
}
