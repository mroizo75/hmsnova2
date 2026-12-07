import { sendEmail } from "@/lib/email";

/**
 * Vernerunde og sjekklister oppretter mange avvik rett etter hverandre.
 * Uten samling blir det én e-post per avvik per mottaker, og Resend svarer 429.
 * Stille-vinduet nullstilles for hver nye varsel, så én lagring blir én e-post.
 */
export const NOTIFICATION_EMAIL_QUIET_MS = 8_000;
export const NOTIFICATION_EMAIL_MAX_HOLD_MS = 60_000;

export type NotificationEmailItem = {
  title: string;
  message: string;
  link?: string;
};

type Scheduled = {
  cancel: () => void;
};

type SendNotificationEmail = (input: {
  to: string;
  subject: string;
  html: string;
}) => Promise<void>;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function plainText(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export function notificationEmailUrl(appUrl: string, link?: string): string {
  const base = appUrl.replace(/\/$/, "");
  if (!link) return `${base}/dashboard/notifications`;
  if (/^https?:\/\//i.test(link)) return link;
  return `${base}${link.startsWith("/") ? link : `/${link}`}`;
}

function actionLink(href: string, label: string): string {
  const safeHref = escapeHtml(href);
  return `<a href="${safeHref}" style="display:inline-block;padding:10px 18px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:6px;">${label}</a>`;
}

export function buildCoalescedNotificationEmail(input: {
  appUrl: string;
  items: NotificationEmailItem[];
}): { subject: string; html: string } {
  const items = input.items.filter((item) => item.title.trim().length > 0 || item.message.trim().length > 0);
  const first = items[0];
  if (!first || items.length === 1) {
    const title = plainText(first?.title ?? "Varsel");
    const message = escapeHtml(first?.message ?? "");
    const href = notificationEmailUrl(input.appUrl, first?.link);
    return {
      subject: `HMS Nova: ${title}`,
      html: `
      <h2>${escapeHtml(title)}</h2>
      <p>${message}</p>
      <p>
        ${actionLink(href, "Åpne varsling")}
      </p>
    `,
    };
  }

  const titles = new Set(items.map((item) => plainText(item.title)));
  const heading =
    titles.size === 1
      ? `${items.length} varsler: ${plainText(first.title)}`
      : `${items.length} nye varsler`;
  const visible = items.slice(0, 30);
  const hidden = items.length - visible.length;
  const list = visible
    .map((item) => {
      const href = notificationEmailUrl(input.appUrl, item.link);
      return `<li style="margin:0 0 16px;">
        <strong>${escapeHtml(plainText(item.title))}</strong>
        <p style="margin:6px 0;">${escapeHtml(item.message)}</p>
        ${actionLink(href, "Åpne varsling")}
      </li>`;
    })
    .join("");
  const more =
    hidden > 0
      ? `<p>Og ${hidden} til. ${actionLink(notificationEmailUrl(input.appUrl), "Se alle varsler")}</p>`
      : "";

  return {
    subject: `HMS Nova: ${heading}`,
    html: `
      <h2>${escapeHtml(heading)}</h2>
      <p>Flere varsler kom inn samtidig og er samlet i én e-post.</p>
      <ul style="padding-left:18px;">${list}</ul>
      ${more}
    `,
  };
}

function itemKey(item: NotificationEmailItem): string {
  return `${item.title}\n${item.message}\n${item.link ?? ""}`;
}

export function createNotificationEmailBatcher(options: {
  appUrl: string;
  quietMs?: number;
  maxHoldMs?: number;
  now?: () => number;
  schedule?: (run: () => void, ms: number) => Scheduled;
  send: SendNotificationEmail;
}) {
  const quietMs = options.quietMs ?? NOTIFICATION_EMAIL_QUIET_MS;
  const maxHoldMs = options.maxHoldMs ?? NOTIFICATION_EMAIL_MAX_HOLD_MS;
  const now = options.now ?? (() => Date.now());
  const schedule =
    options.schedule ??
    ((run, ms) => {
      const timer = setTimeout(run, ms);
      return { cancel: () => clearTimeout(timer) };
    });

  type Bucket = {
    to: string;
    items: NotificationEmailItem[];
    seen: Set<string>;
    startedAt: number;
    timer: Scheduled | null;
  };

  const buckets = new Map<string, Bucket>();

  async function flush(key: string): Promise<void> {
    const bucket = buckets.get(key);
    if (!bucket || bucket.items.length === 0) return;
    buckets.delete(key);
    bucket.timer?.cancel();
    const email = buildCoalescedNotificationEmail({
      appUrl: options.appUrl,
      items: bucket.items,
    });
    await options.send({ to: bucket.to, subject: email.subject, html: email.html });
  }

  function arm(key: string, bucket: Bucket): void {
    bucket.timer?.cancel();
    const heldFor = now() - bucket.startedAt;
    const wait = Math.max(0, Math.min(quietMs, maxHoldMs - heldFor));
    bucket.timer = schedule(() => {
      void flush(key).catch((error: unknown) => {
        console.error("Samlet varslings-e-post feilet:", error);
      });
    }, wait);
  }

  return {
    enqueue(input: { to: string; title: string; message: string; link?: string }): void {
      const to = input.to.trim();
      if (!to) return;
      const key = to.toLowerCase();
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { to, items: [], seen: new Set(), startedAt: now(), timer: null };
        buckets.set(key, bucket);
      }

      const item = { title: input.title, message: input.message, link: input.link };
      const dedupeKey = itemKey(item);
      if (!bucket.seen.has(dedupeKey)) {
        bucket.seen.add(dedupeKey);
        bucket.items.push(item);
      }

      if (now() - bucket.startedAt >= maxHoldMs) {
        void flush(key).catch((error: unknown) => {
          console.error("Samlet varslings-e-post feilet:", error);
        });
        return;
      }

      arm(key, bucket);
    },
  };
}

const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || "https://hmsnova.no";

export const notificationEmailBatcher = createNotificationEmailBatcher({
  appUrl,
  send: async (email) => {
    await sendEmail(email);
  },
});

export function enqueueCoalescedNotificationEmail(input: {
  to: string;
  title: string;
  message: string;
  link?: string;
}): void {
  if (!process.env.RESEND_API_KEY) return;
  notificationEmailBatcher.enqueue(input);
}
