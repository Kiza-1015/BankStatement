import { NextResponse } from "next/server";
import { getCurrentUserOrNull } from "@/lib/auth/current-user";
import { deleteStatement } from "@/lib/data/statements";
import { deleteStatementFiles } from "@/lib/storage";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUserOrNull();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const deleted = await deleteStatement(user.id, id);
  if (!deleted) {
    return NextResponse.json({ error: "Statement not found." }, { status: 404 });
  }

  await deleteStatementFiles(user.id, id);
  return NextResponse.json({ ok: true });
}
