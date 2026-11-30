import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const { id: userId, email } = await getCurrentUser();

  const preference = await prisma.userPreference.findUnique({ where: { userId } });

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Signed in as</p>
          <p className="font-medium">{email}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Preferences</CardTitle>
          <CardDescription>Default currency used for new statement uploads.</CardDescription>
        </CardHeader>
        <CardContent>
          <SettingsForm currentCurrency={preference?.currency ?? "LKR"} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Privacy</CardTitle>
          <CardDescription>
            Your statements and extracted data are private to your account. Deleting a statement permanently
            removes its files and extracted records — this cannot be undone.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
