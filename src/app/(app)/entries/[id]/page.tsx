import { notFound } from "next/navigation";
import { requireMember } from "@/server/auth";
import { getDb } from "@/server/db";
import { getEntry, listCategories, UserError } from "@/server/services";
import { EditEntryForm } from "./edit-form";

export default async function EntryPage({ params }: PageProps<"/entries/[id]">) {
  const { bookId } = await requireMember();
  const { id } = await params;
  const db = await getDb();
  const entry = await getEntry(db, bookId, Number(id)).catch((e) => {
    if (e instanceof UserError) notFound();
    throw e;
  });
  if (entry.deletedAt) notFound();
  const categories = await listCategories(db, bookId, { includeHidden: true });
  return (
    <>
      <h1 className="text-xl font-bold">แก้รายการ</h1>
      <EditEntryForm entry={entry} categories={categories} />
    </>
  );
}
