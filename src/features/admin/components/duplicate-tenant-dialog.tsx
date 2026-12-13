"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { duplicateTenant } from "@/server/actions/tenant.actions";
import { useToast } from "@/hooks/use-toast";
import { Copy, Loader2 } from "lucide-react";

interface DuplicateTenantDialogProps {
  sourceTenantId: string;
  sourceName: string;
}

export function DuplicateTenantDialog({ sourceTenantId, sourceName }: DuplicateTenantDialogProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    const formData = new FormData(event.currentTarget);
    const result = await duplicateTenant({
      sourceTenantId,
      name: String(formData.get("name") ?? ""),
      orgNumber: String(formData.get("orgNumber") ?? ""),
      city: String(formData.get("city") ?? ""),
      adminName: String(formData.get("adminName") ?? ""),
      adminEmail: String(formData.get("adminEmail") ?? ""),
    });
    setIsSaving(false);

    if (!result.success) {
      toast({
        variant: "destructive",
        title: "Kunne ikke duplisere",
        description: result.error,
      });
      return;
    }

    toast({
      title: "Bedrift duplisert",
      description: result.message,
    });
    setOpen(false);
    router.push(`/admin/tenants/${result.data.id}`);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="w-full bg-transparent">
          <Copy className="mr-2 h-4 w-4" />
          Dupliser bedrift
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Dupliser {sourceName}</DialogTitle>
          <DialogDescription>
            Ny bedrift får samme HMS-oppsett: håndbok, rutiner, risikovurdering, skjemaer,
            sjekklister, maler, mål, organisasjonskart og moduler. Bedriftsnavnet byttes i tekstene.
            Brukere, avvik, signaturer og faktura kopieres ikke. Admin får ingen e-post.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="duplicate-name">Nytt bedriftsnavn</Label>
            <Input id="duplicate-name" name="name" required minLength={2} autoComplete="organization" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="duplicate-org">Org.nr</Label>
              <Input id="duplicate-org" name="orgNumber" inputMode="numeric" autoComplete="off" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="duplicate-city">Sted</Label>
              <Input id="duplicate-city" name="city" autoComplete="address-level2" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="duplicate-admin-name">Admin</Label>
            <Input id="duplicate-admin-name" name="adminName" required minLength={2} autoComplete="name" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="duplicate-admin-email">Admin e-post</Label>
            <Input
              id="duplicate-admin-email"
              name="adminEmail"
              type="email"
              required
              autoComplete="email"
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Opprett kopi
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
