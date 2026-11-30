import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteStatement } from "@/lib/data/statements";
import { deleteStatementFiles } from "@/lib/storage";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const deleted = await deleteStatement(authData.user.id, id);
  if (!deleted) {
    return NextResponse.json({ error: "Statement not found." }, { status: 404 });
  }

  await deleteStatementFiles(authData.user.id, id);
  return NextResponse.json({ ok: true });
}
