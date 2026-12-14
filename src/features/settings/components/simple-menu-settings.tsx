"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { updateTenantSimpleMenuItems } from "@/server/actions/settings.actions";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/use-permissions";
import {
  DASHBOARD_NAV_CONFIG,
  DEFAULT_SIMPLE_MENU_HREFS,
} from "@/lib/dashboard-nav-config";
import { sortDashboardNavItems } from "@/lib/dashboard-nav-filter";
import { groupNavItemsByHub } from "@/lib/dashboard-nav-hub-groups";
import { PanelLeft, RotateCcw } from "lucide-react";

interface SimpleMenuSettingsProps {
  initialSimpleMenuItems: string[] | null;
  isAdmin: boolean;
}

export function SimpleMenuSettings({
  initialSimpleMenuItems,
  isAdmin,
}: SimpleMenuSettingsProps) {
  const t = useTranslations();
  const router = useRouter();
  const { toast } = useToast();
  const { visibleNavItems } = usePermissions();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  const eligibleGroups = groupNavItemsByHub(
    sortDashboardNavItems(
      DASHBOARD_NAV_CONFIG.filter(
        (item) =>
          !item.requiresKonsern &&
          visibleNavItems[item.permission as keyof typeof visibleNavItems]
      ),
    ),
  );

  const savedKey = (
    initialSimpleMenuItems && Array.isArray(initialSimpleMenuItems)
      ? initialSimpleMenuItems
      : DEFAULT_SIMPLE_MENU_HREFS
  ).join("\n");

  useEffect(() => {
    setSelected(new Set(savedKey.length > 0 ? savedKey.split("\n") : []));
  }, [savedKey]);

  const setHref = (href: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(href);
      else next.delete(href);
      return next;
    });
  };

  const resetToDefault = () => {
    setSelected(new Set(DEFAULT_SIMPLE_MENU_HREFS));
  };

  const handleSave = async () => {
    if (!isAdmin) {
      toast({
        variant: "destructive",
        title: t("settingsSimpleMenu.noAccessTitle"),
        description: t("settingsSimpleMenu.noAccessDescription"),
      });
      return;
    }
    setLoading(true);
    const hrefs = Array.from(selected);
    const result = await updateTenantSimpleMenuItems(hrefs);
    setLoading(false);
    if (result.success) {
      toast({
        title: t("settingsSimpleMenu.savedTitle"),
        description: t("settingsSimpleMenu.savedDescription"),
      });
      router.refresh();
    } else {
      toast({
        variant: "destructive",
        title: t("settingsSimpleMenu.saveFailedTitle"),
        description: result.error,
      });
    }
  };

  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">
            {t("settingsSimpleMenu.onlyAdminDescription")}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PanelLeft className="h-5 w-5" />
          {t("settingsSimpleMenu.title")}
        </CardTitle>
        <CardDescription>
          {t("settingsSimpleMenu.cardDescription")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-6">
          {eligibleGroups.map((group) => (
            <div key={group.hub} className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t(group.labelKey)}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {group.items.map((item) => (
                  <div
                    key={item.href}
                    className="flex cursor-pointer items-center space-x-2 rounded-lg border p-3"
                    onClick={() => setHref(item.href, !selected.has(item.href))}
                  >
                    <Checkbox
                      id={`simple-${item.href}`}
                      aria-label={t(item.label)}
                      checked={selected.has(item.href)}
                      onClick={(event) => event.stopPropagation()}
                      onCheckedChange={(checked) => setHref(item.href, checked === true)}
                    />
                    <span className="flex-1 text-sm">{t(item.label)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={handleSave} disabled={loading}>
            {loading ? t("settingsSimpleMenu.saving") : t("settingsSimpleMenu.saveButton")}
          </Button>
          <Button variant="outline" onClick={resetToDefault} disabled={loading}>
            <RotateCcw className="mr-2 h-4 w-4" />
            {t("settingsSimpleMenu.resetButton")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
