"use client";

import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserPlus, Trash2, Shield, User, AlertCircle, ChevronLeft, ChevronRight, Search, Upload, FileSpreadsheet, HelpCircle, Pencil, Check, X } from "lucide-react";
import { consultantAccessSourceLabel, formatConsultantGrantDate } from "@/lib/consultant-access-policy";
import { InviteConsultantDialog } from "@/features/settings/components/invite-consultant-dialog";
import { employeeContactLabel } from "@/lib/competence-directory";
import {
  inviteUser,
  updateUserRole,
  removeUserFromTenant,
  importUsersFromFile,
  updateEmployeeNumber,
  updateUserManager,
  updateUserPosition,
  updateUserExtraRoles,
  updateChiefSafetyRep,
  updateUserNotificationsMuted,
  assignManagerToUsers,
} from "@/server/actions/settings.actions";
import { assignUserDepartment } from "@/server/actions/department.actions";
import { getRoleDisplayName } from "@/lib/permissions";
import { membershipRoles, parseExtraRoles } from "@/lib/extra-roles";
import type { Role } from "@prisma/client";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useRefreshAfterSave } from "@/hooks/use-refresh-after-save";
import { UserOverviewDialog } from "@/features/settings/components/user-overview-dialog";
import { ManagerSelect } from "@/features/settings/components/manager-select";
import { formatLastSeen } from "@/lib/last-seen";

interface UserManagementProps {
  users: Array<{
    userId: string;
    role: string;
    employeeNumber: string | null;
    position: string | null;
    managerId: string | null;
  departmentId: string | null;
  extraRoles: string | null;
  isChiefSafetyRep?: boolean;
  notificationsMuted?: boolean;
  isExternalConsultant?: boolean;
  consultantAccessGrantedAt?: string | Date | null;
  consultantAccessSource?: string | null;
  user: {
      id: string;
      name: string | null;
      email: string;
      createdAt: Date;
      lastSeenAt: string | Date | null;
    };
  }>;
  currentUserId: string;
  isAdmin: boolean;
  canManagePeople?: boolean;
  invitableRoles?: string[];
  departments?: Array<{ id: string; name: string }>;
  pricingTier: string | null;
  maxUsers: number;
}

const NO_MANAGER_VALUE = "__no_manager__";

function LastSeen({ value }: { value: string | Date | null | undefined }) {
  const seen = formatLastSeen(value);
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs">
      <span className={`h-2 w-2 rounded-full ${seen.online ? "bg-green-600" : "bg-muted-foreground/40"}`} />
      {seen.label}
    </span>
  );
}

export function UserManagement({
  users,
  currentUserId,
  isAdmin,
  canManagePeople = isAdmin,
  invitableRoles,
  departments = [],
  pricingTier,
  maxUsers,
}: UserManagementProps) {
  const refreshAfterSave = useRefreshAfterSave();
  const { toast } = useToast();
  const [loading, setLoading] = useState<string | null>(null);
  const defaultInviteRole =
    invitableRoles?.includes("ANSATT") ? "ANSATT" : invitableRoles?.[0] ?? "ANSATT";
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteRole, setInviteRole] = useState(defaultInviteRole);
  const [inviteDepartmentId, setInviteDepartmentId] = useState("__none_dept__");
  const [inviteManagerId, setInviteManagerId] = useState(NO_MANAGER_VALUE);
  const [importLoading, setImportLoading] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [editingEmployeeNumber, setEditingEmployeeNumber] = useState<string | null>(null);
  const [employeeNumberDraft, setEmployeeNumberDraft] = useState("");
  const [editingPosition, setEditingPosition] = useState<string | null>(null);
  const [positionDraft, setPositionDraft] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [bulkManagerId, setBulkManagerId] = useState(NO_MANAGER_VALUE);
  const [bulkAssigning, setBulkAssigning] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [overviewUserId, setOverviewUserId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const currentUserCount = users.length;
  const remainingSlots = maxUsers - currentUserCount;
  const hasReachedLimit = currentUserCount >= maxUsers;

  const filteredUsers = searchQuery.trim().length > 0
    ? users.filter((u) => {
        const q = searchQuery.toLowerCase();
        return (
          (u.user.name?.toLowerCase().includes(q)) ||
          u.user.email.toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q) ||
          (u.employeeNumber?.toLowerCase().includes(q)) ||
          (u.position?.toLowerCase().includes(q))
        );
      })
    : users;

  const userLabelById = new Map(
    users.map((u) => [u.userId, u.user.name || u.user.email] as const)
  );

  const managerOptions = users.map((candidate) => ({
    userId: candidate.userId,
    label: candidate.user.name || candidate.user.email,
  }));

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = filteredUsers.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const handleInvite = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Sjekk brukergrense FØR vi sender
    if (hasReachedLimit) {
      toast({
        variant: "destructive",
        title: "❌ Brukergrense nådd",
        description: `Du har nådd maks antall brukere (${maxUsers}) for din pakke. Oppgrader abonnementet for å legge til flere.`,
      });
      return;
    }

    setInviteLoading(true);

    const formData = new FormData(e.currentTarget);
    const data = {
      email: formData.get("email") as string,
      name: formData.get("name") as string,
      role: inviteRole,
      employeeNumber: (formData.get("employeeNumber") as string) || null,
      position: (formData.get("position") as string) || null,
      departmentId: inviteDepartmentId === "__none_dept__" ? null : inviteDepartmentId,
      managerId: inviteManagerId === NO_MANAGER_VALUE ? null : inviteManagerId,
    };

    const result = await inviteUser(data);

    if (result.success) {
      toast({
        title: "✅ Bruker invitert",
        description: `${data.email} er lagt til`,
        className: "bg-green-50 border-green-200",
      });
      setInviteOpen(false);
      setCurrentPage(1);
      await refreshAfterSave();
    } else {
      toast({
        variant: "destructive",
        title: "Feil",
        description: result.error || "Kunne ikke invitere bruker",
      });
    }

    setInviteLoading(false);
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    setLoading(userId);
    const result = await updateUserRole(userId, newRole);

    if (result.success) {
      toast({
        title: "✅ Rolle oppdatert",
        description: "Brukerens rolle er endret",
        className: "bg-green-50 border-green-200",
      });
      await refreshAfterSave();
    } else {
      toast({
        variant: "destructive",
        title: "Feil",
        description: result.error || "Kunne ikke oppdatere rolle",
      });
    }

    setLoading(null);
  };

  const handleExtraToggle = async (userId: string, primary: string, current: string | null, role: string, checked: boolean) => {
    const next = parseExtraRoles(current, primary).filter((item) => item !== role);
    if (checked) next.push(role as (typeof next)[number]);
    setLoading(userId);
    const result = await updateUserExtraRoles(userId, next);
    if (result.success) {
      toast({
        title: "Tilleggsroller oppdatert",
        description: "Tilgang og varsling følger alle rollene brukeren har.",
        className: "bg-green-50 border-green-200",
      });
      await refreshAfterSave();
    } else {
      toast({
        variant: "destructive",
        title: "Feil",
        description: result.error || "Kunne ikke oppdatere tilleggsroller",
      });
    }
    setLoading(null);
  };

  const handleNotificationsMuted = async (userId: string, muted: boolean) => {
    setLoading(userId);
    const result = await updateUserNotificationsMuted(userId, muted);
    if (result.success) {
      toast({
        title: muted ? "Varsler slått av" : "Varsler slått på",
        description: muted
          ? "Personen beholder tilgangen, men får ikke varsler eller e-post."
          : "Personen får varsler igjen.",
        className: "bg-green-50 border-green-200",
      });
      await refreshAfterSave();
    } else {
      toast({
        variant: "destructive",
        title: "Feil",
        description: result.error || "Kunne ikke oppdatere varsler",
      });
    }
    setLoading(null);
  };

  const handleChiefToggle = async (userId: string, checked: boolean) => {
    setLoading(userId);
    const result = await updateChiefSafetyRep(userId, checked);
    if (result.success) {
      toast({
        title: checked ? "Hovedverneombud satt" : "Hovedverneombud fjernet",
        description: checked
          ? "Personen ser arbeidsmiljøavvik i hele virksomheten."
          : "Personen ser bare avvik i sine verneområder.",
        className: "bg-green-50 border-green-200",
      });
      await refreshAfterSave();
    } else {
      toast({
        variant: "destructive",
        title: "Feil",
        description: result.error || "Kunne ikke oppdatere hovedverneombud",
      });
    }
    setLoading(null);
  };

  const handleDepartmentChange = async (userId: string, departmentId: string) => {
    setLoading(userId);
    const result = await assignUserDepartment(userId, departmentId === "__none_dept__" ? null : departmentId);
    if (result.success === false) {
      toast({
        variant: "destructive",
        title: "Feil",
        description: result.error || "Kunne ikke oppdatere avdeling",
      });
    } else {
      toast({ title: "Avdeling oppdatert", className: "bg-green-50 border-green-200" });
      await refreshAfterSave();
    }
    setLoading(null);
  };

  const handleRemove = async (userId: string, userName: string) => {
    if (!confirm(`Er du sikker på at du vil fjerne ${userName} fra bedriften?`)) {
      return;
    }

    setLoading(userId);
    const result = await removeUserFromTenant(userId);

    if (result.success) {
      toast({
        title: "🗑️ Bruker fjernet",
        description: `${userName} er fjernet fra bedriften`,
      });
      await refreshAfterSave();
    } else {
      toast({
        variant: "destructive",
        title: "Feil",
        description: result.error || "Kunne ikke fjerne bruker",
      });
    }

    setLoading(null);
  };

  const handleImport = async () => {
    if (!importFile) {
      toast({
        variant: "destructive",
        title: "Velg fil",
        description: "Velg en CSV- eller Excel-fil først.",
      });
      return;
    }
    if (hasReachedLimit) {
      toast({
        variant: "destructive",
        title: "Brukergrense nådd",
        description: `Du har nådd maks antall brukere (${maxUsers}). Oppgrader for å importere flere.`,
      });
      return;
    }
    setImportLoading(true);
    const formData = new FormData();
    formData.set("file", importFile);
    const result = await importUsersFromFile(formData);
    setImportLoading(false);
    setImportFile(null);

    if (!result.success) {
      const errMsg = "error" in result ? result.error : "Kunne ikke importere";
      toast({
        variant: "destructive",
        title: "Import feilet",
        description: errMsg,
      });
      return;
    }

    const baseMsg =
      result.skipped > 0
        ? `${result.imported} importert, ${result.skipped} allerede medlem. Invitasjon er sendt på e-post.`
        : `${result.imported} brukere importert. Invitasjon er sendt på e-post.`;
    const warningMsg =
      result.errors.length > 0
        ? ` ${result.errors.length} merknad${result.errors.length === 1 ? "" : "er"}: ${result.errors[0]}`
        : "";
    toast({
      title: "Import fullført",
      description: baseMsg + warningMsg,
      className: "bg-green-50 border-green-200",
    });
    setCurrentPage(1);
    await refreshAfterSave();
  };

  const handleEmployeeNumberSave = async (userId: string) => {
    const result = await updateEmployeeNumber(userId, employeeNumberDraft);
    if (result.success) {
      toast({
        title: "Ansattnummer oppdatert",
        className: "bg-green-50 border-green-200",
      });
      setEditingEmployeeNumber(null);
      await refreshAfterSave();
    } else {
      toast({
        variant: "destructive",
        title: "Feil",
        description: result.error || "Kunne ikke oppdatere ansattnummer",
      });
    }
  };

  const handlePositionSave = async (userId: string) => {
    const result = await updateUserPosition(userId, positionDraft);
    if (result.success) {
      toast({
        title: "Stilling oppdatert",
        className: "bg-green-50 border-green-200",
      });
      setEditingPosition(null);
      await refreshAfterSave();
    } else {
      toast({
        variant: "destructive",
        title: "Feil",
        description: result.error || "Kunne ikke oppdatere stilling",
      });
    }
  };

  const handleManagerChange = async (userId: string, value: string) => {
    setLoading(userId);
    const result = await updateUserManager(
      userId,
      value === NO_MANAGER_VALUE ? null : value
    );
    setLoading(null);

    if (result.success) {
      toast({
        title: "Nærmeste leder oppdatert",
        className: "bg-green-50 border-green-200",
      });
      await refreshAfterSave();
    } else {
      toast({
        variant: "destructive",
        title: "Feil",
        description: result.error || "Kunne ikke oppdatere nærmeste leder",
      });
    }
  };

  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId]
    );
  };

  const toggleAllVisibleSelection = () => {
    const visibleIds = paginatedUsers.map((u) => u.userId);
    const allSelected = visibleIds.every((id) => selectedUserIds.includes(id));
    setSelectedUserIds((current) =>
      allSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : Array.from(new Set([...current, ...visibleIds]))
    );
  };

  const handleBulkManagerAssign = async () => {
    setBulkAssigning(true);
    const result = await assignManagerToUsers(
      selectedUserIds,
      bulkManagerId === NO_MANAGER_VALUE ? null : bulkManagerId
    );
    setBulkAssigning(false);

    if (result.success) {
      toast({
        title: "Nærmeste leder tildelt",
        description: `${result.updated} ansatt${result.updated === 1 ? "" : "e"} oppdatert`,
        className: "bg-green-50 border-green-200",
      });
      setSelectedUserIds([]);
      await refreshAfterSave();
    } else {
      toast({
        variant: "destructive",
        title: "Feil",
        description: result.error || "Kunne ikke tildele nærmeste leder",
      });
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "ADMIN":
        return <Badge className="bg-purple-100 text-purple-800 border-purple-200">⚙️ Admin</Badge>;
      case "LEDER":
        return <Badge className="bg-blue-100 text-blue-800 border-blue-200">👔 Leder</Badge>;
      case "HR":
        return <Badge className="bg-pink-100 text-pink-800 border-pink-200">👥 HR</Badge>;
      case "HMS":
        return <Badge className="bg-orange-100 text-orange-800 border-orange-200">🦺 HMS-ansvarlig</Badge>;
      case "HMS_KOORDINATOR":
        return <Badge className="bg-orange-100 text-orange-800 border-orange-200">🦺 HMS-koordinator</Badge>;
      case "VARSLINGSANSVARLIG":
        return <Badge className="bg-amber-100 text-amber-800 border-amber-200">🔔 Varslingsansvarlig</Badge>;
      case "VERNEOMBUD":
        return <Badge className="bg-green-100 text-green-800 border-green-200">🛡️ Verneombud</Badge>;
      case "BHT":
        return <Badge className="bg-teal-100 text-teal-800 border-teal-200">🩺 BHT</Badge>;
      case "REVISOR":
        return <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200">📋 Revisor</Badge>;
      case "ANSATT":
        return <Badge className="bg-gray-100 text-gray-800 border-gray-200">👤 Ansatt</Badge>;
      default:
        return <Badge variant="outline">{role}</Badge>;
    }
  };

  // Finn pakkenavn basert på pricing tier
  const getPlanName = (tier: string | null) => {
    switch (tier) {
      case "MICRO":
        return "Små bedrifter (1-20 ansatte)";
      case "SMALL":
        return "Mellomstore bedrifter (21-50 ansatte)";
      case "MEDIUM":
      case "LARGE":
        return "Store bedrifter (51+ ansatte)";
      default:
        return "Standard pakke";
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Brukere ({currentUserCount} / {maxUsers === 999 ? "∞" : maxUsers})
            </CardTitle>
            <CardDescription>
              Administrer brukere og deres tilgang • {getPlanName(pricingTier)}. Invitasjon sendes på e-post med en gang.
            </CardDescription>
          </div>
        </div>

          {canManagePeople && (
            <div className="flex flex-col items-end gap-3">
              {remainingSlots <= 3 && remainingSlots > 0 && maxUsers !== 999 && (
                <div className="flex items-center gap-1 text-xs text-amber-600">
                  <AlertCircle className="h-3 w-3" />
                  <span>{remainingSlots} ledig{remainingSlots === 1 ? '' : 'e'} plass{remainingSlots === 1 ? '' : 'er'}</span>
                </div>
              )}
              {maxUsers === 999 && (
                <div className="flex items-center gap-1 text-xs text-green-600">
                  <span>Ubegrenset brukere ✓</span>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2">
                  <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                  <input
                    type="file"
                    accept=".csv,.xlsx"
                    className="max-w-[180px] text-sm file:mr-2 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-foreground file:hover:bg-primary/90"
                    onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                    disabled={importLoading || (hasReachedLimit && maxUsers !== 999)}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleImport}
                    disabled={importLoading || !importFile || (hasReachedLimit && maxUsers !== 999)}
                  >
                    <Upload className="mr-1.5 h-4 w-4" />
                    {importLoading ? "Importerer..." : "Importer"}
                  </Button>
                  <a
                    href="/api/users/import-example"
                    download="Ansatt- og pårørendeliste.xlsx"
                    className="text-xs text-muted-foreground hover:underline"
                  >
                    Last ned Excel-eksempel
                  </a>
                </div>

                <details className="group rounded-md border bg-muted/20 px-3 py-2 text-sm">
                  <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                    <HelpCircle className="h-4 w-4" />
                    Hvordan importere brukere?
                  </summary>
                  <div className="mt-3 space-y-2 border-t pt-3 text-muted-foreground">
                    <p><strong>1. Last ned eksempelfil</strong> – Samme mal som «Ansatt- og pårørendeliste» (Fornavn, Etternavn, E-post, Avdeling, Stilling, adresse, pårørende, …).</p>
                    <p><strong>2. Påkrevd for innlogging</strong> – <code className="rounded bg-muted px-1">Fornavn</code>, <code className="rounded bg-muted px-1">Etternavn</code> og <code className="rounded bg-muted px-1">E-post</code>. Rolle blir ANSATT automatisk.</p>
                    <p><strong>3. Valgfritt</strong> – Avdeling, stilling, fødselsdato, adresse, mobil og pårørende kan fylles ut. Avdeling/stilling brukes ved brukerimport; øvrige felt kan senere brukes i HR-import.</p>
                    <p><strong>4. Importer filen</strong> – Velg din fil og klikk «Importer». Brukere legges til; aktiver under Handlinger for å sende invitasjon.</p>
                    <p className="text-xs pt-1">Støtter .xlsx (Excel) og .csv. Maks 500 brukere per import, filstørrelse inntil 2 MB.</p>
                  </div>
                </details>
                <div className="flex flex-wrap gap-2">
                {isAdmin ? <InviteConsultantDialog onInvited={refreshAfterSave} /> : null}
                <Dialog
                open={inviteOpen}
                onOpenChange={(open) => {
                  setInviteOpen(open);
                  if (!open) {
                    setInviteRole(defaultInviteRole);
                    setInviteDepartmentId("__none_dept__");
                    setInviteManagerId(NO_MANAGER_VALUE);
                  }
                }}
                >
                <DialogTrigger asChild>
                  <Button disabled={hasReachedLimit && maxUsers !== 999}>
                    <UserPlus className="mr-2 h-4 w-4" />
                    Inviter bruker
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Inviter ny bruker</DialogTitle>
                  <DialogDescription>
                    Legg til en ny bruker i bedriften. Organisasjonsfeltene er valgfrie.
                  </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleInvite} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Navn *</Label>
                    <Input
                      id="name"
                      name="name"
                      placeholder="Fornavn Etternavn"
                      required
                      disabled={inviteLoading}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">E-post *</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="bruker@bedrift.no"
                      required
                      disabled={inviteLoading}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="role">Rolle *</Label>
                    <Select
                      value={inviteRole}
                      onValueChange={setInviteRole}
                      disabled={inviteLoading}
                    >
                      <SelectTrigger id="role">
                        <SelectValue placeholder="Velg rolle" />
                      </SelectTrigger>
                            <SelectContent>
                              {(invitableRoles?.length
                                ? invitableRoles
                                : ["ANSATT", "LEDER", "HR", "HMS", "HMS_KOORDINATOR", "VARSLINGSANSVARLIG", "VERNEOMBUD", "BHT", "REVISOR", "ADMIN"]
                              ).map((role) => (
                                <SelectItem key={role} value={role}>
                                  {getRoleDisplayName(role as Parameters<typeof getRoleDisplayName>[0])}
                                </SelectItem>
                              ))}
                            </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="employeeNumber">Ansattnummer</Label>
                      <Input
                        id="employeeNumber"
                        name="employeeNumber"
                        placeholder="A-0042"
                        disabled={inviteLoading}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="position">Stilling</Label>
                      <Input
                        id="position"
                        name="position"
                        placeholder="f.eks. Tømrer"
                        disabled={inviteLoading}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="department">Avdeling</Label>
                      <Select
                        value={inviteDepartmentId}
                        onValueChange={setInviteDepartmentId}
                        disabled={inviteLoading}
                      >
                        <SelectTrigger id="department">
                          <SelectValue placeholder="Velg avdeling" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none_dept__">Ingen avdeling</SelectItem>
                          {departments.map((department) => (
                            <SelectItem key={department.id} value={department.id}>
                              {department.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="manager">Nærmeste leder</Label>
                      <ManagerSelect
                        id="manager"
                        value={inviteManagerId}
                        onValueChange={setInviteManagerId}
                        options={managerOptions}
                        noneValue={NO_MANAGER_VALUE}
                        noneLabel="Ingen leder"
                        disabled={inviteLoading}
                        placeholder="Velg nærmeste leder"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setInviteOpen(false)}
                      disabled={inviteLoading}
                    >
                      Avbryt
                    </Button>
                    <Button type="submit" disabled={inviteLoading}>
                      {inviteLoading ? "Inviterer..." : "Inviter bruker"}
                    </Button>
                  </div>
                </form>
                </DialogContent>
              </Dialog>
                </div>
              </div>
            </div>
          )}
      </CardHeader>
      <CardContent>
        {users.length > 0 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Søk etter navn, e-post, rolle..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Vis</span>
              <Select
                value={String(pageSize)}
                onValueChange={(v) => {
                  setPageSize(Number(v));
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="w-[70px] h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
              <span>per side</span>
            </div>
          </div>
        )}

        {isAdmin && selectedUserIds.length > 0 && (
          <div className="mb-4 flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-blue-900">
              {selectedUserIds.length} ansatt{selectedUserIds.length === 1 ? "" : "e"} valgt.
              Sett nærmeste leder for alle på én gang.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <ManagerSelect
                value={bulkManagerId}
                onValueChange={setBulkManagerId}
                options={managerOptions.filter(
                  (candidate) => !selectedUserIds.includes(candidate.userId)
                )}
                noneValue={NO_MANAGER_VALUE}
                noneLabel="Fjern nærmeste leder"
                placeholder="Velg nærmeste leder"
                className="w-[220px]"
                triggerClassName="bg-white"
              />
              <Button size="sm" onClick={handleBulkManagerAssign} disabled={bulkAssigning}>
                {bulkAssigning ? "Lagrer..." : "Sett nærmeste leder for valgte"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="bg-transparent text-foreground"
                onClick={() => setSelectedUserIds([])}
                disabled={bulkAssigning}
              >
                Nullstill valg
              </Button>
            </div>
          </div>
        )}

        {filteredUsers.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            {searchQuery.trim().length > 0
              ? `Ingen brukere funnet for "${searchQuery}"`
              : "Ingen brukere funnet"}
          </div>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  {isAdmin && (
                    <TableHead className="w-[40px]">
                      <Checkbox
                        checked={
                          paginatedUsers.length > 0 &&
                          paginatedUsers.every((u) => selectedUserIds.includes(u.userId))
                        }
                        onCheckedChange={toggleAllVisibleSelection}
                        aria-label="Velg alle synlige ansatte"
                      />
                    </TableHead>
                  )}
                  <TableHead>Navn</TableHead>
                  <TableHead>E-post</TableHead>
                  <TableHead>Ansattnr.</TableHead>
                  <TableHead>Stilling</TableHead>
                  <TableHead>Avdeling</TableHead>
                  <TableHead>Rolle</TableHead>
                  <TableHead>Nærmeste leder</TableHead>
                  <TableHead>Medlem siden</TableHead>
                  <TableHead>Sist inne</TableHead>
                  {isAdmin && <TableHead className="text-right">Handlinger</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedUsers.map((userTenant) => {
                  const isCurrentUser = userTenant.userId === currentUserId;

                  return (
                    <TableRow key={userTenant.userId}>
                      {isAdmin && (
                        <TableCell>
                          <Checkbox
                            checked={selectedUserIds.includes(userTenant.userId)}
                            onCheckedChange={() => toggleUserSelection(userTenant.userId)}
                            aria-label={`Velg ${userTenant.user.name || userTenant.user.email}`}
                          />
                        </TableCell>
                      )}
                      <TableCell className="font-medium">
                        <button
                          type="button"
                          className="text-left font-medium text-primary underline-offset-2 hover:underline"
                          onClick={() => setOverviewUserId(userTenant.userId)}
                        >
                          {userTenant.user.name || "Ingen navn"}
                        </button>
                        {isCurrentUser && (
                          <Badge variant="outline" className="ml-2">
                            Deg
                          </Badge>
                        )}
                        {userTenant.isExternalConsultant && (
                          <Badge variant="secondary" className="ml-2">
                            Ekstern HMS-konsulent
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{employeeContactLabel(userTenant.user.email)}</TableCell>
                      <TableCell>
                        {isAdmin && editingEmployeeNumber === userTenant.userId ? (
                          <div className="flex items-center gap-1">
                            <Input
                              value={employeeNumberDraft}
                              onChange={(e) => setEmployeeNumberDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleEmployeeNumberSave(userTenant.userId);
                                if (e.key === "Escape") setEditingEmployeeNumber(null);
                              }}
                              placeholder="f.eks. A-0042"
                              className="h-7 w-28 text-xs"
                              autoFocus
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => handleEmployeeNumberSave(userTenant.userId)}
                            >
                              <Check className="h-3.5 w-3.5 text-green-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => setEditingEmployeeNumber(null)}
                            >
                              <X className="h-3.5 w-3.5 text-muted-foreground" />
                            </Button>
                          </div>
                        ) : (
                          <button
                            className={`group flex items-center gap-1.5 text-sm ${isAdmin ? "cursor-pointer hover:text-foreground" : "cursor-default"}`}
                            onClick={() => {
                              if (!isAdmin) return;
                              setEmployeeNumberDraft(userTenant.employeeNumber ?? "");
                              setEditingEmployeeNumber(userTenant.userId);
                            }}
                            title={isAdmin ? "Klikk for å redigere" : undefined}
                          >
                            <span className={userTenant.employeeNumber ? "font-mono text-xs" : "text-muted-foreground text-xs italic"}>
                              {userTenant.employeeNumber || (isAdmin ? "Sett nr." : "—")}
                            </span>
                            {isAdmin && (
                              <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-60 transition-opacity" />
                            )}
                          </button>
                        )}
                      </TableCell>
                      <TableCell>
                        {isAdmin && editingPosition === userTenant.userId ? (
                          <div className="flex items-center gap-1">
                            <Input
                              value={positionDraft}
                              onChange={(e) => setPositionDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handlePositionSave(userTenant.userId);
                                if (e.key === "Escape") setEditingPosition(null);
                              }}
                              placeholder="f.eks. Tømrer"
                              className="h-7 w-32 text-xs"
                              autoFocus
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => handlePositionSave(userTenant.userId)}
                            >
                              <Check className="h-3.5 w-3.5 text-green-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => setEditingPosition(null)}
                            >
                              <X className="h-3.5 w-3.5 text-muted-foreground" />
                            </Button>
                          </div>
                        ) : (
                          <button
                            className={`group flex items-center gap-1.5 text-sm ${isAdmin ? "cursor-pointer hover:text-foreground" : "cursor-default"}`}
                            onClick={() => {
                              if (!isAdmin) return;
                              setPositionDraft(userTenant.position ?? "");
                              setEditingPosition(userTenant.userId);
                            }}
                            title={isAdmin ? "Klikk for å redigere" : undefined}
                          >
                            <span className={userTenant.position ? "text-xs" : "text-muted-foreground text-xs italic"}>
                              {userTenant.position || (isAdmin ? "Sett stilling" : "—")}
                            </span>
                            {isAdmin && (
                              <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-60 transition-opacity" />
                            )}
                          </button>
                        )}
                      </TableCell>
                      <TableCell>
                        {canManagePeople ? (
                          <Select
                            value={userTenant.departmentId ?? "__none_dept__"}
                            onValueChange={(value) => handleDepartmentChange(userTenant.userId, value)}
                            disabled={loading === userTenant.userId}
                          >
                            <SelectTrigger className="w-[150px]">
                              <SelectValue placeholder="Avdeling" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none_dept__">Ingen avdeling</SelectItem>
                              {departments.map((department) => (
                                <SelectItem key={department.id} value={department.id}>
                                  {department.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {departments.find((department) => department.id === userTenant.departmentId)?.name ?? "—"}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {canManagePeople && !isCurrentUser ? (
                          <div className="space-y-2">
                            <Select
                              value={userTenant.role}
                              onValueChange={(value) =>
                                handleRoleChange(userTenant.userId, value)
                              }
                              disabled={loading === userTenant.userId}
                            >
                              <SelectTrigger className="w-[150px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {(userTenant.isExternalConsultant
                                  ? ["HMS", "HMS_KOORDINATOR"]
                                  : invitableRoles?.length
                                    ? invitableRoles
                                    : ["ANSATT", "LEDER", "HR", "HMS", "HMS_KOORDINATOR", "VARSLINGSANSVARLIG", "VERNEOMBUD", "BHT", "REVISOR", "ADMIN"]
                                ).map((role) => (
                                  <SelectItem key={role} value={role}>
                                    {getRoleDisplayName(role as Parameters<typeof getRoleDisplayName>[0])}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {userTenant.isExternalConsultant ? (
                              <p className="text-[11px] text-muted-foreground">
                                {consultantAccessSourceLabel(
                                  userTenant.consultantAccessSource as
                                    | "CUSTOMER_ADMIN"
                                    | "SUPERADMIN"
                                    | "CUSTOMER_REGISTRATION"
                                    | null,
                                )}
                                {formatConsultantGrantDate(userTenant.consultantAccessGrantedAt)
                                  ? ` · ${formatConsultantGrantDate(userTenant.consultantAccessGrantedAt)}`
                                  : ""}
                              </p>
                            ) : null}
                            {userTenant.isExternalConsultant ? null : (
                            <div className="space-y-1">
                              <p className="text-[11px] text-muted-foreground">Også disse rollene. Verneombud etter AML § 6-2.</p>
                              {membershipRoles(userTenant.role as Role, userTenant.extraRoles).includes("VERNEOMBUD") && (
                                <label className="flex items-center gap-2 text-xs">
                                  <Checkbox
                                    checked={userTenant.isChiefSafetyRep === true}
                                    disabled={loading === userTenant.userId}
                                    onCheckedChange={(checked) =>
                                      handleChiefToggle(userTenant.userId, checked === true)
                                    }
                                  />
                                  Hovedverneombud (ser alle avvik)
                                </label>
                              )}
                              {(userTenant.isExternalConsultant ? [] : invitableRoles ?? [])
                                .filter((role) => role !== userTenant.role && role !== "ADMIN")
                                .map((role) => {
                                  const selected = parseExtraRoles(userTenant.extraRoles, userTenant.role).some((item) => item === role);
                                  return (
                                    <label key={role} className="flex items-center gap-2 text-xs">
                                      <Checkbox
                                        checked={selected}
                                        disabled={loading === userTenant.userId}
                                        onCheckedChange={(checked) =>
                                          handleExtraToggle(userTenant.userId, userTenant.role, userTenant.extraRoles, role, checked === true)
                                        }
                                      />
                                      {getRoleDisplayName(role as Parameters<typeof getRoleDisplayName>[0])}
                                    </label>
                                  );
                                })}
                              <label className="flex items-center gap-2 pt-1 text-xs">
                                <Checkbox
                                  checked={userTenant.notificationsMuted === true}
                                  disabled={loading === userTenant.userId}
                                  onCheckedChange={(checked) =>
                                    handleNotificationsMuted(userTenant.userId, checked === true)
                                  }
                                />
                                Ingen varsler
                              </label>
                            </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {getRoleBadge(userTenant.role)}
                            {userTenant.isExternalConsultant && (
                              <p className="text-[11px] text-muted-foreground">
                                Ekstern HMS-konsulent
                                {formatConsultantGrantDate(userTenant.consultantAccessGrantedAt)
                                  ? ` · tilgang gitt ${formatConsultantGrantDate(userTenant.consultantAccessGrantedAt)}`
                                  : ""}
                              </p>
                            )}
                            {parseExtraRoles(userTenant.extraRoles, userTenant.role).map((role) => (
                              <div key={role}>{getRoleBadge(role)}</div>
                            ))}
                            {isCurrentUser && isAdmin && userTenant.role === "ADMIN" && (
                              <label className="flex items-center gap-2 pt-1 text-xs">
                                <Checkbox
                                  checked={membershipRoles(userTenant.role as Role, userTenant.extraRoles).includes("HMS")}
                                  disabled={loading === userTenant.userId}
                                  onCheckedChange={(checked) =>
                                    handleExtraToggle(
                                      userTenant.userId,
                                      userTenant.role,
                                      userTenant.extraRoles,
                                      "HMS",
                                      checked === true,
                                    )
                                  }
                                />
                                Også HMS-ansvarlig
                              </label>
                            )}
                            {userTenant.isChiefSafetyRep && (
                              <Badge className="bg-green-100 text-green-800 border-green-200">Hovedverneombud</Badge>
                            )}
                            {isAdmin && (
                              <label className="flex items-center gap-2 pt-1 text-xs">
                                <Checkbox
                                  checked={userTenant.notificationsMuted === true}
                                  disabled={loading === userTenant.userId}
                                  onCheckedChange={(checked) =>
                                    handleNotificationsMuted(userTenant.userId, checked === true)
                                  }
                                />
                                Ingen varsler
                              </label>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {isAdmin ? (
                          <ManagerSelect
                            value={userTenant.managerId ?? NO_MANAGER_VALUE}
                            onValueChange={(value) =>
                              handleManagerChange(userTenant.userId, value)
                            }
                            options={managerOptions.filter(
                              (candidate) => candidate.userId !== userTenant.userId
                            )}
                            noneValue={NO_MANAGER_VALUE}
                            noneLabel="Ingen leder satt"
                            disabled={loading === userTenant.userId}
                            placeholder="Velg nærmeste leder"
                            className="w-[190px]"
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {userTenant.managerId
                              ? userLabelById.get(userTenant.managerId) ?? "—"
                              : "—"}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {new Date(userTenant.user.createdAt).toLocaleDateString("nb-NO")}
                      </TableCell>
                      <TableCell>
                        <LastSeen value={userTenant.user.lastSeenAt} />
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          {!isCurrentUser && (
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() =>
                                  handleRemove(
                                    userTenant.userId,
                                    userTenant.user.name || userTenant.user.email
                                  )
                                }
                                disabled={loading === userTenant.userId}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {filteredUsers.length > pageSize && (
          <div className="flex items-center justify-between mt-4">
            <p className="text-sm text-muted-foreground">
              Viser {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredUsers.length)} av {filteredUsers.length} brukere
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((page) => {
                  if (totalPages <= 7) return true;
                  if (page === 1 || page === totalPages) return true;
                  if (Math.abs(page - safePage) <= 1) return true;
                  return false;
                })
                .reduce<(number | "ellipsis")[]>((acc, page, idx, arr) => {
                  if (idx > 0 && page - (arr[idx - 1] as number) > 1) {
                    acc.push("ellipsis");
                  }
                  acc.push(page);
                  return acc;
                }, [])
                .map((item, idx) =>
                  item === "ellipsis" ? (
                    <span key={`ellipsis-${idx}`} className="px-2 text-muted-foreground">...</span>
                  ) : (
                    <Button
                      key={item}
                      variant={safePage === item ? "default" : "outline"}
                      size="sm"
                      className="min-w-[32px]"
                      onClick={() => setCurrentPage(item)}
                    >
                      {item}
                    </Button>
                  )
                )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {!isAdmin && (
          <Card className="bg-amber-50 border-amber-200 mt-4">
            <CardContent className="pt-4">
              <p className="text-sm text-amber-800">
                ℹ️ Kun administratorer kan administrere brukere
              </p>
            </CardContent>
          </Card>
        )}

        {isAdmin && hasReachedLimit && (
          <Card className="bg-red-50 border-red-200 mt-4">
            <CardContent className="pt-4">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-800">
                    Brukergrense nådd
                  </p>
                  <p className="text-sm text-red-700 mt-1">
                    Du har nådd maks antall brukere ({maxUsers}) for din abonnementspakke. 
                    Kontakt support for å oppgradere til en større pakke.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </CardContent>
      <UserOverviewDialog
        userId={overviewUserId}
        onClose={() => setOverviewUserId(null)}
        onSaved={() => void refreshAfterSave()}
      />
    </Card>
  );
}

