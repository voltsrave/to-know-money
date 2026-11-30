import { notFound } from "next/navigation";
import { requireOwner } from "@/server/auth";
import { getDb } from "@/server/db";
import { getEntry, listCategories, UserError } from "@/server/services";
import { EditEntryForm } from "./edit-form";

export default async function EntryPage({ params }: PageProps<"/entries/[id]">) {
  await requireOwner();
  const { id } = await params;
  const db = await getDb();
  const entry = await getEntry(db, Number(id)).catch((e) => {
    if (e instanceof UserError) notFound();
    throw e;
  });
  if (entry.deletedAt) notFound();
  const categories = await listCategories(db, { includeHidden: true });
  return (
    <>
      <h1 className="text-xl font-bold">แก้รายการ</h1>
      <EditEntryForm entry={entry} categories={categories} />
    </>
  );
}
