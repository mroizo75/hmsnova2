"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { inviteConsultantIntoCurrentTenant } from "@/server/actions/consultant-access.actions";

export function InviteConsultantDialog({ onInvited }: { onInvited: () => Promise<void> }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"HMS" | "HMS_KOORDINATOR">("HMS");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    const result = await inviteConsultantIntoCurrentTenant({ name, email, role });
    if (result.success === false) {
      toast({
        variant: "destructive",
        title: "Kunne ikke invitere konsulent",
        description: result.error,
      });
      setLoading(false);
      return;
    }
    toast({ title: "Konsulenten har fått HMS-tilgang" });
    setOpen(false);
    setName("");
    setEmail("");
    setRole("HMS");
    setLoading(false);
    await onInvited();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="bg-transparent">
          Inviter HMS-konsulent
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Inviter HMS-konsulent</DialogTitle>
          <DialogDescription>
            Konsulenten må være registrert hos HMS Nova. Tilgangen gjelder systematisk HMS,
            ikke varslingssaker eller HR-notater. Du kan fjerne tilgangen senere.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="consultant-invite-name">Navn</Label>
            <Input
              id="consultant-invite-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              disabled={loading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="consultant-invite-email">E-post</Label>
            <Input
              id="consultant-invite-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={loading}
            />
          </div>
          <div className="space-y-2">
            <Label>Rolle</Label>
            <Select
              value={role}
              onValueChange={(value) => setRole(value as "HMS" | "HMS_KOORDINATOR")}
              disabled={loading}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="HMS">HMS-ansvarlig</SelectItem>
                <SelectItem value="HMS_KOORDINATOR">HMS-koordinator</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" className="bg-transparent" onClick={() => setOpen(false)}>
              Avbryt
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Inviterer..." : "Gi HMS-tilgang"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
