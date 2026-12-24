"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SearchConsoleChart({
  data,
}: {
  data: Array<{ date: string; clicks: number; impressions: number }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Søk i Google</CardTitle>
        <CardDescription>Klikk og visninger per dag fra Search Console</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="clicks" name="Klikk" stroke="#166534" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="impressions" name="Visninger" stroke="#2563eb" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

export function SiteTrafficChart({
  data,
}: {
  data: Array<{ date: string; visits: number; visitors: number; registrations: number }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Besøk og registreringer</CardTitle>
        <CardDescription>Førsteparts sidevisninger, nye besøkende og nye kunder</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="visits" name="Sidevisninger" stroke="#0f766e" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="visitors" name="Besøkende" stroke="#7c3aed" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="registrations" name="Registreringer" stroke="#c2410c" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
