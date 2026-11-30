"use client";

import { useActionState } from "react";
import { toast } from "sonner";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SUPPORTED_CURRENCIES } from "@/lib/constants";
import { updateCurrencyAction } from "./actions";

export function SettingsForm({ currentCurrency }: { currentCurrency: string }) {
  const [state, formAction, pending] = useActionState(updateCurrencyAction, undefined);

  useEffect(() => {
    if (state?.success) toast.success("Preferences saved.");
    if (state?.error) toast.error(state.error);
  }, [state]);

  return (
    <form action={formAction} className="flex items-end gap-4">
      <div className="space-y-1.5">
        <Label htmlFor="currency">Default currency</Label>
        <Select name="currency" defaultValue={currentCurrency}>
          <SelectTrigger className="w-40" id="currency">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SUPPORTED_CURRENCIES.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
