"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { LOCALE_META, type AppLocale } from "@/i18n/routing";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const t = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{
    items: NotificationItem[];
    unreadCount: number;
  }>({
    queryKey: ["account", "notifications"],
    queryFn: async () => {
      const res = await fetch("/api/notifications", { credentials: "include" });
      if (!res.ok) throw new Error("Notifications error");
      return res.json();
    },
  });

  async function markRead(notificationId?: string) {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(notificationId ? { notificationId } : {}),
    });
    if (!res.ok) {
      toast.error("Error");
      return;
    }
    await queryClient.invalidateQueries({
      queryKey: ["account", "notifications"],
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">{t("notificationsTitle")}</h2>
        </div>
        {(data?.unreadCount ?? 0) > 0 && (
          <Button variant="outline" size="sm" onClick={() => markRead()}>
            <CheckCheck className="h-4 w-4" />
            {t("markAllRead")}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      ) : data?.items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Bell className="h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-medium">{t("noNotifications")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {data?.items.map((item) => (
            <Card
              key={item.id}
              className={item.isRead ? "opacity-75" : "border-foreground/30"}
            >
              <CardContent className="flex items-start justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{item.title}</span>
                    {!item.isRead && <Badge variant="accent">•</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {item.message}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(item.createdAt).toLocaleString(
                      LOCALE_META[locale].intlTag,
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {item.linkUrl && (
                    <Button variant="outline" size="sm" asChild>
                      <Link href={item.linkUrl}>→</Link>
                    </Button>
                  )}
                  {!item.isRead && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => markRead(item.id)}
                    >
                      ✓
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
