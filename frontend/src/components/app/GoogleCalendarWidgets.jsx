import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  CalendarPlus, CalendarDays, ChevronLeft, ChevronRight, BellRing, Copy, Download,
  RefreshCw, Link2, ExternalLink, Wallet, TrendingUp,
} from "lucide-react";
import { api, API, formatINR, daysLabel, CATEGORIES } from "@/lib/api";
import { Button } from "@/components/ui/button";

const categoryLabel = (k) => CATEGORIES.find(c => c.key === k)?.label || k;

const KIND_STYLE = {
  payment: { label: "Premium", color: "#C77B31", bg: "#FDECE0", icon: Wallet },
  renewal: { label: "Renewal", color: "#4A7B8C", bg: "#E3EEF1", icon: RefreshCw },
  maturity: { label: "Maturity", color: "#3E7B52", bg: "#E4F0E7", icon: TrendingUp },
};

const ymd = (iso) => iso.slice(0, 10).replace(/-/g, "");
const addDay = (iso) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return dt.toISOString().slice(0, 10);
};
const toKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** One-click "Add to Google Calendar" link (opens Google Calendar with the event pre-filled). */
export const googleCalendarLink = (r) => {
  const amountLabel = r.kind === "maturity" ? "Sum assured" : "Amount";
  const details = [
    `${r.title}`,
    `Holder: ${r.policy_holder || "—"}`,
    `Category: ${categoryLabel(r.category)}`,
    r.insurer ? `Insurer: ${r.insurer}` : null,
    r.policy_number ? `Policy #: ${r.policy_number}` : null,
    `${amountLabel}: ${formatINR(r.amount)}`,
    "",
    `Open in FamSure: ${window.location.origin}/policies/${r.policy_id}`,
  ].filter(v => v !== null).join("\n");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${r.title} (${r.policy_holder})`,
    dates: `${ymd(r.date)}/${ymd(addDay(r.date))}`,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

const Shell = ({ title, icon: Icon, iconColor = "#4A6741", right, children, className = "", testid }) => (
  <div data-testid={testid} className={`rounded-2xl border border-[#E5E1D8] bg-white p-6 ${className}`}>
    <div className="flex items-center justify-between gap-3 mb-5">
      <h3 className="text-xl font-bold flex items-center gap-2">
        <Icon size={20} style={{ color: iconColor }} /> {title}
      </h3>
      {right}
    </div>
    {children}
  </div>
);

const AddToGoogleBtn = ({ r, compact = false }) => (
  <a
    href={googleCalendarLink(r)}
    target="_blank"
    rel="noopener noreferrer"
    data-testid={`gcal-add-${r.id}`}
    title="Add to Google Calendar"
    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E1D8] text-[#2D2A26] hover:bg-[#F4F1E9] transition-colors min-h-[44px] ${compact ? "w-11" : "px-3 text-sm font-medium"}`}
  >
    <CalendarPlus size={18} className="text-[#4A6741]" />
    {!compact && <span>Google</span>}
  </a>
);

/* ---------- Widget 1: next reminder countdown ---------- */
export function NextReminderWidget({ reminders }) {
  const next = reminders.find(r => r.days >= 0);
  const overdue = reminders.filter(r => r.days < 0);
  if (!next && overdue.length === 0) {
    return (
      <Shell title="Next reminder" icon={BellRing} testid="widget-next-reminder">
        <p className="text-[#5C5852] text-sm">Nothing scheduled. Add payment, renewal or maturity dates to your policies.</p>
      </Shell>
    );
  }
  const r = next || overdue[0];
  const s = KIND_STYLE[r.kind];
  return (
    <div data-testid="widget-next-reminder" className="rounded-2xl p-6 text-[#2D2A26] border border-[#E5E1D8]" style={{ background: s.bg }}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide" style={{ color: s.color }}>
          <BellRing size={18} /> Next reminder
        </div>
        {overdue.length > 0 && (
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#B04238] text-white">{overdue.length} overdue</span>
        )}
      </div>
      <div className="flex items-end gap-3 mb-2">
        <div className="text-5xl font-bold font-[Manrope] leading-none" style={{ color: s.color }}>{Math.abs(r.days)}</div>
        <div className="text-base text-[#5C5852] pb-1">{r.days < 0 ? "days overdue" : r.days === 1 ? "day to go" : "days to go"}</div>
      </div>
      <Link to={`/policies/${r.policy_id}`} className="block text-lg font-bold hover:underline mt-3">{r.title}</Link>
      <div className="text-sm text-[#5C5852]">{r.policy_holder} · {r.date} · {formatINR(r.amount)}</div>
      <div className="mt-5">
        <a href={googleCalendarLink(r)} target="_blank" rel="noopener noreferrer" data-testid="widget-next-reminder-gcal">
          <Button className="h-11 rounded-xl bg-[#4A6741] hover:bg-[#3B5234] text-white">
            <CalendarPlus size={18} className="mr-2" /> Add to Google Calendar
          </Button>
        </a>
      </div>
    </div>
  );
}

/* ---------- Widget 2: month calendar with reminder dots ---------- */
export function ReminderMonthWidget({ reminders }) {
  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(toKey(today));

  const byDay = useMemo(() => {
    const m = {};
    reminders.forEach(r => { (m[r.date] = m[r.date] || []).push(r); });
    return m;
  }, [reminders]);

  const year = cursor.getFullYear(), month = cursor.getMonth();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1))];
  const monthCount = reminders.filter(r => r.date.startsWith(`${year}-${String(month + 1).padStart(2, "0")}`)).length;
  const selectedItems = byDay[selected] || [];

  return (
    <Shell
      title="Reminder calendar"
      icon={CalendarDays}
      testid="widget-reminder-calendar"
      right={
        <div className="flex items-center gap-1">
          <button data-testid="cal-prev" aria-label="Previous month" onClick={() => setCursor(new Date(year, month - 1, 1))} className="w-11 h-11 grid place-items-center rounded-xl hover:bg-[#F4F1E9]"><ChevronLeft size={20} /></button>
          <button data-testid="cal-next" aria-label="Next month" onClick={() => setCursor(new Date(year, month + 1, 1))} className="w-11 h-11 grid place-items-center rounded-xl hover:bg-[#F4F1E9]"><ChevronRight size={20} /></button>
        </div>
      }
    >
      <div className="flex items-baseline justify-between mb-3">
        <div className="font-bold text-lg">{cursor.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</div>
        <div className="text-sm text-[#5C5852]">{monthCount} reminder{monthCount === 1 ? "" : "s"}</div>
      </div>
      <div className="grid grid-cols-7 text-center text-xs uppercase tracking-wide text-[#5C5852] mb-1">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(d => <div key={d} className="py-1">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={`b${i}`} />;
          const k = toKey(d);
          const items = byDay[k] || [];
          const isToday = k === toKey(today);
          const isSel = k === selected;
          return (
            <button
              key={k}
              data-testid={`cal-day-${k}`}
              onClick={() => setSelected(k)}
              className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center text-sm transition-colors ${isSel ? "bg-[#4A6741] text-white" : isToday ? "bg-[#E8B059]/30" : "hover:bg-[#F4F1E9]"}`}
            >
              <span className={isToday && !isSel ? "font-bold" : ""}>{d.getDate()}</span>
              {items.length > 0 && (
                <span className="flex gap-0.5 mt-0.5">
                  {items.slice(0, 3).map(r => (
                    <span key={r.id} className="w-1.5 h-1.5 rounded-full" style={{ background: isSel ? "#fff" : KIND_STYLE[r.kind].color }} />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-3 mt-4 text-xs text-[#5C5852]">
        {Object.entries(KIND_STYLE).map(([k, s]) => (
          <span key={k} className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: s.color }} />{s.label}</span>
        ))}
      </div>
      <div className="mt-4 pt-4 border-t border-[#F0EBE0]">
        {selectedItems.length === 0 ? (
          <p className="text-sm text-[#5C5852]">No reminders on {selected}.</p>
        ) : (
          <ul className="space-y-2">
            {selectedItems.map(r => (
              <li key={r.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Link to={`/policies/${r.policy_id}`} className="font-semibold hover:underline block truncate">{r.title}</Link>
                  <div className="text-xs text-[#5C5852]">{r.policy_holder} · {formatINR(r.amount)}</div>
                </div>
                <AddToGoogleBtn r={r} compact />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Shell>
  );
}

/* ---------- Widget 3: agenda list with per-item "Add to Google Calendar" ---------- */
export function ReminderAgendaWidget({ reminders, windowDays = 90 }) {
  const [filter, setFilter] = useState("all");
  const list = reminders
    .filter(r => r.days <= windowDays)
    .filter(r => filter === "all" || r.kind === filter);
  return (
    <Shell
      title="Reminders → Google Calendar"
      icon={CalendarPlus}
      iconColor="#C77B31"
      testid="widget-reminder-agenda"
    >
      <div className="flex flex-wrap gap-2 mb-4">
        {[["all", "All"], ["payment", "Premiums"], ["renewal", "Renewals"], ["maturity", "Maturities"]].map(([k, l]) => (
          <button
            key={k}
            data-testid={`agenda-filter-${k}`}
            onClick={() => setFilter(k)}
            className={`px-4 min-h-[44px] rounded-full text-sm font-medium transition-colors ${filter === k ? "bg-[#4A6741] text-white" : "bg-[#F4F1E9] text-[#2D2A26] hover:bg-[#E8B059]/40"}`}
          >{l}</button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-[#5C5852]">No reminders in the next {windowDays} days.</p>
      ) : (
        <ul className="divide-y divide-[#F0EBE0]">
          {list.map(r => {
            const s = KIND_STYLE[r.kind];
            const Icon = s.icon;
            return (
              <li key={r.id} className="py-3 flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl grid place-items-center shrink-0" style={{ background: s.bg, color: s.color }}><Icon size={20} /></div>
                <div className="min-w-0 flex-1">
                  <Link to={`/policies/${r.policy_id}`} className="font-semibold hover:underline block truncate">{r.title}</Link>
                  <div className="text-sm text-[#5C5852]">{r.policy_holder} · {categoryLabel(r.category)} · {formatINR(r.amount)}</div>
                </div>
                <div className="text-right shrink-0 hidden sm:block">
                  <div className="text-sm font-semibold">{r.date}</div>
                  <div className={`text-xs ${r.days < 0 ? "text-[#B04238]" : r.days < 7 ? "text-[#C77B31]" : "text-[#5C5852]"}`}>{daysLabel(r.days)}</div>
                </div>
                <AddToGoogleBtn r={r} />
              </li>
            );
          })}
        </ul>
      )}
    </Shell>
  );
}

/* ---------- Widget 4: subscribe whole family calendar in Google Calendar ---------- */
export function GoogleCalendarSyncWidget({ className = "" }) {
  const [token, setToken] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/calendar/settings").then(r => setToken(r.data.token)).catch(() => {});
  }, []);

  const feedUrl = token ? `${API}/calendar/feed.ics?key=${token}` : "";
  const webcalUrl = feedUrl.replace(/^https?:\/\//, "webcal://");
  const googleSubscribe = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}`;

  const copy = async () => {
    try { await navigator.clipboard.writeText(feedUrl); toast.success("Calendar link copied"); }
    catch { toast.error("Could not copy — select the link and copy it manually"); }
  };
  const rotate = async () => {
    if (!window.confirm("Create a new calendar link? The old link will stop working and must be removed from Google Calendar.")) return;
    setBusy(true);
    try { const r = await api.post("/calendar/rotate"); setToken(r.data.token); toast.success("New calendar link created"); }
    catch { toast.error("Could not reset the link"); }
    finally { setBusy(false); }
  };

  return (
    <Shell title="Sync with Google Calendar" icon={Link2} testid="widget-gcal-sync" className={className}>
      <p className="text-sm text-[#5C5852] mb-4">
        Subscribe once and every premium, renewal and maturity date shows up in Google Calendar on
        every family member&apos;s phone. It updates automatically when you edit a policy or mark a premium as paid.
      </p>
      <div className="flex flex-wrap gap-3 mb-4">
        <a href={token ? googleSubscribe : undefined} target="_blank" rel="noopener noreferrer" data-testid="gcal-subscribe">
          <Button disabled={!token} className="h-11 rounded-xl bg-[#4A6741] hover:bg-[#3B5234] text-white">
            <ExternalLink size={16} className="mr-2" /> Add to Google Calendar
          </Button>
        </a>
        <Button data-testid="gcal-copy-link" disabled={!token} onClick={copy} variant="outline" className="h-11 rounded-xl border-[#E5E1D8]">
          <Copy size={16} className="mr-2" /> Copy link
        </Button>
        <a href={token ? feedUrl : undefined} download="famsure-reminders.ics" data-testid="gcal-download-ics">
          <Button disabled={!token} variant="outline" className="h-11 rounded-xl border-[#E5E1D8]">
            <Download size={16} className="mr-2" /> Download .ics
          </Button>
        </a>
      </div>
      {token && (
        <div className="rounded-xl bg-[#F4F1E9] p-3 text-xs text-[#5C5852] break-all font-mono mb-3" data-testid="gcal-feed-url">{feedUrl}</div>
      )}
      <details className="text-sm text-[#5C5852]">
        <summary className="cursor-pointer min-h-[44px] flex items-center font-medium text-[#2D2A26]">If the button doesn&apos;t work</summary>
        <ol className="list-decimal ml-5 space-y-1 mt-1">
          <li>Open Google Calendar on a computer → <b>Other calendars</b> → <b>+</b> → <b>From URL</b>.</li>
          <li>Paste the copied link and click <b>Add calendar</b>.</li>
          <li>Set alerts under the new calendar&apos;s <b>Settings → Event notifications</b> (e.g. 7 days and 1 day before).</li>
        </ol>
        <p className="mt-2">Google refreshes subscribed calendars every few hours, so new changes can take a while to appear.</p>
        <p className="mt-2">Anyone with this link can see reminder dates. If it leaks, reset it:{" "}
          <button data-testid="gcal-rotate" onClick={rotate} disabled={busy} className="underline text-[#B04238] min-h-[44px]">Reset link</button>
        </p>
      </details>
    </Shell>
  );
}

/* ---------- Combined section for the dashboard ---------- */
export default function GoogleCalendarWidgets() {
  const [reminders, setReminders] = useState(null);
  useEffect(() => {
    api.get("/reminders", { params: { days: 400 } }).then(r => setReminders(r.data)).catch(() => setReminders([]));
  }, []);
  if (reminders === null) return <div className="text-[#5C5852] text-sm mb-10">Loading reminders…</div>;
  return (
    <section className="mb-12" data-testid="gcal-widgets">
      <h2 className="text-2xl font-bold mb-5 flex items-center gap-2"><CalendarDays size={22} className="text-[#4A6741]" /> Reminders &amp; Google Calendar</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <NextReminderWidget reminders={reminders} />
        <GoogleCalendarSyncWidget />
        <ReminderMonthWidget reminders={reminders} />
        <ReminderAgendaWidget reminders={reminders} />
      </div>
    </section>
  );
}
