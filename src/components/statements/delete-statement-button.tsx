"use client";

import { useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function DeleteStatementButton({
  statementId,
  iconOnly = false,
}: {
  statementId: string;
  /** Compact icon-only trigger, for rows in a list rather than a page header. */
  iconOnly?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDeleting(true);
    const res = await fetch(`/api/statements/${statementId}`, { method: "DELETE" });
    setDeleting(false);
    if (!res.ok) {
      toast.error("Could not delete this statement.");
      return;
    }
    toast.success("Statement deleted.");
    setOpen(false);
    router.refresh();
    router.push("/statements");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size={iconOnly ? "icon" : "sm"}
            onClick={(e: MouseEvent) => e.stopPropagation()}
          />
        }
      >
        <Trash2 className="size-4" /> {iconOnly ? <span className="sr-only">Delete</span> : "Delete"}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this statement?</DialogTitle>
          <DialogDescription>
            This permanently removes the statement, its extracted transactions and installments, and the uploaded
            files. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
            {deleting ? "Deleting…" : "Delete permanently"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
