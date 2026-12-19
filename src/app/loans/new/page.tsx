import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { NewPersonForm } from "./form";

export const metadata = { title: "Add person" };

export default async function NewLoanPersonPage() {
  await requireUser();
  return (
    <>
      <PageHeader title="Add person" back="/loans" />
      <main className="mx-auto max-w-2xl px-4 py-5">
        <NewPersonForm />
      </main>
    </>
  );
}
