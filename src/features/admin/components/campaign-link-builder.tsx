"use client";

import { useMemo, useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  MANUAL_EMAIL_DESTINATIONS,
  MANUAL_EMAIL_SENDERS,
  buildManualEmailLink,
  chatGptTrackingPrompt,
  slugifyCampaign,
} from "@/lib/acquisition/email-links";

export function CampaignLinkBuilder() {
  const [sender, setSender] = useState<string>(MANUAL_EMAIL_SENDERS[0].id);
  const [campaign, setCampaign] = useState("");
  const [path, setPath] = useState<string>("/registrer-bedrift");
  const [copied, setCopied] = useState<"link" | "prompt" | null>(null);

  const slug = slugifyCampaign(campaign);
  const links = useMemo(() => {
    if (!slug) return [];
    return MANUAL_EMAIL_DESTINATIONS.map((destination) => ({
      label: destination.label,
      url: buildManualEmailLink({
        path: destination.path,
        campaign: slug,
        sender,
        content: destination.path === "/" ? "forside" : destination.path.slice(1),
      }),
    }));
  }, [sender, slug]);

  const selectedLink = links.find((link) => {
    const destination = MANUAL_EMAIL_DESTINATIONS.find((item) => item.label === link.label);
    return destination?.path === path;
  })?.url;

  const prompt = slug
    ? chatGptTrackingPrompt({
        campaign: slug,
        sender,
        links,
      })
    : "";

  async function copy(value: string, kind: "link" | "prompt") {
    await navigator.clipboard.writeText(value);
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1500);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sporingslenke til manuell e-post</CardTitle>
        <CardDescription>
          Lag lenker før utsending. Da skilles Kai Arne sine e-poster fra nyhetsbrev og andre kilder på denne siden.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="sender">Avsender</Label>
            <Select value={sender} onValueChange={setSender}>
              <SelectTrigger id="sender">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MANUAL_EMAIL_SENDERS.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="campaign">Kampanjenavn</Label>
            <Input
              id="campaign"
              value={campaign}
              onChange={(event) => setCampaign(event.target.value)}
              placeholder="oppfolging-hotell-januar"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="path">Side</Label>
            <Select value={path} onValueChange={setPath}>
              <SelectTrigger id="path">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MANUAL_EMAIL_DESTINATIONS.map((item) => (
                  <SelectItem key={item.path} value={item.path}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {selectedLink ? (
          <div className="space-y-2">
            <Label>Lenke til e-posten</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input readOnly value={selectedLink} />
              <Button type="button" variant="outline" className="bg-transparent" onClick={() => copy(selectedLink, "link")}>
                <Copy className="h-4 w-4" />
                {copied === "link" ? "Kopiert" : "Kopier lenke"}
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Skriv et kampanjenavn for å lage sporingslenken.</p>
        )}

        {prompt && (
          <div className="space-y-2">
            <Label htmlFor="chatgpt-prompt">Lim inn i ChatGPT sammen med e-postutkastet</Label>
            <Textarea id="chatgpt-prompt" readOnly value={prompt} className="min-h-[160px] font-mono text-xs" />
            <Button type="button" variant="outline" className="bg-transparent" onClick={() => copy(prompt, "prompt")}>
              <Copy className="h-4 w-4" />
              {copied === "prompt" ? "Kopiert" : "Kopier ChatGPT-instruks"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
