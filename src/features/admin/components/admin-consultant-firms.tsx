"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  addConsultantToFirmAsStaff,
  attachCustomerToConsultantFirmAsStaff,
  detachCustomerFromConsultantFirmAsStaff,
} from "@/server/actions/consultant-access.actions";

type ConsultantFirm = {
  id: string;
  name: string;
  orgNumber: string | null;
  approved: boolean;
  customers: Array<{ id: string; name: string }>;
  attachableTenants: Array<{ id: string; name: string; orgNumber: string | null }>;
  consultants: Array<{
    userId: string;
    name: string | null;
    email: string;
    role: string;
    customerNames: string[];
  }>;
};

export function AdminConsultantFirms({ firms }: { firms: ConsultantFirm[] }) {
  if (firms.length === 0) {
    return <p className="text-sm text-gray-500">Ingen konsulentfirma er registrert ennå.</p>;
  }

  return (
    <div className="space-y-4">
      {firms.map((firm) => (
        <ConsultantFirmCard key={firm.id} firm={firm} />
      ))}
    </div>
  );
}

function ConsultantFirmCard({ firm }: { firm: ConsultantFirm }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [tenantId, setTenantId] = useState("");
  const [tenantSearch, setTenantSearch] = useState("");
  const normalizedSearch = tenantSearch.trim().toLowerCase();
  const showSearchResults = normalizedSearch.length > 0 && !tenantId;
  const filteredTenants = showSearchResults
    ? firm.attachableTenants.filter((tenant) => {
        const haystack = `${tenant.name} ${tenant.orgNumber ?? ""}`.toLowerCase();
        return haystack.includes(normalizedSearch);
      })
    : [];

  const addColleague = () => {
    startTransition(async () => {
      const result = await addConsultantToFirmAsStaff({
        groupId: firm.id,
        name,
        email,
      });
      if (result.success === false) {
        toast({
          variant: "destructive",
          title: "Kunne ikke legge til konsulent",
          description: result.error,
        });
        return;
      }
      toast({ title: "Konsulenten er lagt til i firmaet og får invitasjon på e-post" });
      setName("");
      setEmail("");
      router.refresh();
    });
  };

  const attachCustomer = () => {
    if (!tenantId) return;
    startTransition(async () => {
      const result = await attachCustomerToConsultantFirmAsStaff({
        groupId: firm.id,
        tenantId,
      });
      if (result.success === false) {
        toast({
          variant: "destructive",
          title: "Kunne ikke knytte bedriften",
          description: result.error,
        });
        return;
      }
      toast({ title: "Bedriften er knyttet til konsulentfirmaet" });
      setTenantId("");
      setTenantSearch("");
      router.refresh();
    });
  };

  const detachCustomer = (customerId: string, customerName: string) => {
    if (!confirm(`Fjerne ${customerName} fra ${firm.name}?`)) return;
    startTransition(async () => {
      const result = await detachCustomerFromConsultantFirmAsStaff({
        groupId: firm.id,
        tenantId: customerId,
      });
      if (result.success === false) {
        toast({
          variant: "destructive",
          title: "Kunne ikke fjerne bedriften",
          description: result.error,
        });
        return;
      }
      toast({ title: "Bedriften er fjernet fra konsulentfirmaet" });
      router.refresh();
    });
  };

  return (
    <div className="rounded-lg border bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{firm.name}</h3>
          <p className="text-sm text-gray-500">
            {firm.orgNumber ? `Org.nr ${firm.orgNumber} · ` : ""}
            {firm.consultants.length} konsulent{firm.consultants.length === 1 ? "" : "er"}
            {firm.approved ? "" : " · ikke godkjent"}
          </p>
        </div>
      </div>

      <div className="mt-3">
        <p className="text-sm font-medium">Kundebedrifter</p>
        {firm.customers.length === 0 ? (
          <p className="mt-1 text-sm text-gray-500">Ingen kundebedrifter er koblet til ennå.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {firm.customers.map((customer) => (
              <li key={customer.id} className="flex items-center justify-between gap-2">
                <span>{customer.name}</span>
                <Button
                  type="button"
                  variant="outline"
                  className="bg-transparent"
                  disabled={pending}
                  onClick={() => detachCustomer(customer.id, customer.name)}
                >
                  Fjern
                </Button>
              </li>
            ))}
          </ul>
        )}
        {firm.approved ? (
          <div className="mt-3 space-y-2">
            <Label htmlFor={`consultant-tenant-search-${firm.id}`}>Søk etter bedrift</Label>
            <Input
              id={`consultant-tenant-search-${firm.id}`}
              placeholder="Søk etter bedrift eller org.nr"
              value={tenantSearch}
              onChange={(event) => {
                setTenantSearch(event.target.value);
                setTenantId("");
              }}
              disabled={pending || firm.attachableTenants.length === 0}
            />
            {firm.attachableTenants.length === 0 ? (
              <p className="text-sm text-gray-500">Ingen ledige bedrifter.</p>
            ) : showSearchResults && filteredTenants.length === 0 ? (
              <p className="text-sm text-gray-500">Ingen bedrifter matcher søket.</p>
            ) : showSearchResults ? (
              <div className="max-h-48 overflow-y-auto rounded-md border divide-y">
                {filteredTenants.map((tenant) => (
                  <button
                    key={tenant.id}
                    type="button"
                    onClick={() => {
                      setTenantId(tenant.id);
                      setTenantSearch(tenant.name);
                    }}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
                    disabled={pending}
                  >
                    {tenant.name}
                    {tenant.orgNumber ? ` · ${tenant.orgNumber}` : ""}
                  </button>
                ))}
              </div>
            ) : null}
            <Button type="button" onClick={attachCustomer} disabled={pending || !tenantId}>
              Knytt til firmaet
            </Button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-gray-500">
            Godkjenn konsulentfirmaet før kundebedrifter kan knyttes til.
          </p>
        )}
      </div>

      <ul className="mt-3 space-y-2 text-sm">
        {firm.consultants.map((consultant) => (
          <li key={consultant.userId} className="rounded-md bg-gray-50 px-3 py-2">
            <p>
              {consultant.name || consultant.email} · {consultant.email}
            </p>
            <p className="text-gray-500">
              {consultant.customerNames.length === 0
                ? "Ingen kundetilgang ennå"
                : `Kan gå inn på: ${consultant.customerNames.join(", ")}`}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`consultant-name-${firm.id}`}>Navn på ny konsulent</Label>
          <Input
            id={`consultant-name-${firm.id}`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={pending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`consultant-email-${firm.id}`}>E-post</Label>
          <Input
            id={`consultant-email-${firm.id}`}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={pending}
          />
        </div>
        <div className="sm:col-span-2">
          <Button
            type="button"
            onClick={addColleague}
            disabled={pending || !name.trim() || !email.trim()}
          >
            {pending ? "Lagrer..." : "Legg til konsulent i firmaet"}
          </Button>
        </div>
      </div>
    </div>
  );
}
