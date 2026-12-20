import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatINR, daysLabel, CATEGORIES } from "@/lib/api";
import { CalendarClock, TrendingUp, Wallet, ShieldCheck, Plus, ArrowRight, AlertCircle, RefreshCw, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import GoogleCalendarWidgets from "@/components/app/GoogleCalendarWidgets";

const categoryLabel = (k) => CATEGORIES.find(c => c.key === k)?.label || k;

const Stat = ({ icon: Icon, label, value, tone = "primary", testid }) => {
  const tones = {
    primary: "bg-[#4A6741] text-white",
    gold: "bg-[#E8B059] text-[#2D2A26]",
    soft: "bg-white border border-[#E5E1D8] text-[#2D2A26]",
  };
  return (
    <div data-testid={testid} className={`lift-card rounded-2xl p-6 ${tones[tone]}`}>
      <div className={`w-10 h-10 rounded-xl grid place-items-center mb-5 ${tone === 'soft' ? 'bg-[#F4F1E9]' : 'bg-white/15'}`}>
        <Icon size={20} strokeWidth={2.1} />
      </div>
      <div className={`text-sm ${tone === 'primary' ? 'opacity-80' : 'text-[#5C5852]'}`}>{label}</div>
      <div className="text-3xl font-bold font-[Manrope] mt-1">{value}</div>
    </div>
  );
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [allPolicies, setAllPolicies] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get("/dashboard").then(r => setData(r.data)),
      api.get("/policies").then(r => setAllPolicies(r.data)),
    ]).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-10 text-[#5C5852]">Loading dashboard…</div>;
  if (!data) return <div className="p-10 text-[#5C5852]">No data.</div>;

  const empty = data.total_policies === 0;

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
        <div>
          <div className="text-sm text-[#5C5852] mb-2 tracking-wide uppercase">Family vault</div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold">Hello, family 👋</h1>
          <p className="text-[#5C5852] mt-2 max-w-2xl">Every policy, premium and document — at a glance.</p>
        </div>
        <Link to="/policies/new" data-testid="dashboard-add-policy-btn">
          <Button className="h-12 rounded-xl bg-[#4A6741] hover:bg-[#3B5234] text-white px-6">
            <Plus size={18} className="mr-2" /> Add Policy
          </Button>
        </Link>
      </div>

      {empty && (
        <div data-testid="empty-state" className="rounded-3xl border border-[#E5E1D8] bg-white p-10 text-center mb-10">
          <img src="https://images.unsplash.com/photo-1585119192382-71236d43b689?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1Nzh8MHwxfHNlYXJjaHwxfHxkb2N1bWVudHMlMjBvbiUyMHdvb2RlbiUyMGRlc2slMjB3YXJtfGVufDB8fHx8MTc4MjE3ODk4OHww&ixlib=rb-4.1.0&q=85"
            alt="Start" className="w-40 h-40 object-cover rounded-2xl mx-auto mb-6" />
          <h3 className="text-2xl font-bold mb-2">Start with your first policy</h3>
          <p className="text-[#5C5852] mb-6 max-w-md mx-auto">Add an LIC plan, health insurance, FD or SIP — and we&apos;ll start tracking premiums & maturities for your whole family.</p>
          <Link to="/policies/new"><Button className="h-11 rounded-xl bg-[#4A6741] hover:bg-[#3B5234] text-white px-6">Add your first policy</Button></Link>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 stagger mb-12">
        <Stat testid="stat-policies" icon={ShieldCheck} label="Total Policies" value={data.total_policies} tone="primary" />
        <Stat testid="stat-sum-assured" icon={TrendingUp} label="Total Sum Assured" value={formatINR(data.total_sum_assured)} tone="soft" />
        <Stat testid="stat-paid-ytd" icon={Wallet} label={`Paid in ${new Date().getFullYear()}`} value={formatINR(data.total_paid_ytd || 0)} tone="soft" />
        <Stat testid="stat-upcoming" icon={CalendarClock} label="Upcoming Payments" value={data.upcoming_payments.length} tone="gold" />
      </div>

      {!empty && <GoogleCalendarWidgets />}

      {allPolicies.length > 0 && (() => {
        const medical = allPolicies.filter(p => p.category === "Medical");
        const investments = allPolicies.filter(p => p.category !== "Medical");
        const renderTable = (list, title, accent) => {
          const freqMap = { Monthly: 12, Quarterly: 4, "Half-Yearly": 2, Yearly: 1, "One-Time": 0 };
          const totalPrem = list.reduce((s, p) => s + ((p.premium_amount || 0) * (freqMap[p.premium_frequency] ?? 1)), 0);
          const totalSum = list.reduce((s, p) => s + (p.sum_assured || 0), 0);
          return (
          <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-hidden mb-8">
            <div className="px-6 py-5 border-b border-[#F0EBE0] flex flex-wrap items-center justify-between gap-3" style={{ background: accent + "15" }}>
              <div>
                <h3 className="text-xl font-bold" style={{ color: accent }}>{title}</h3>
                <p className="text-sm text-[#5C5852]">{list.length} {list.length === 1 ? "policy" : "policies"}</p>
              </div>
              <div className="flex gap-4 text-right">
                <div><div className="text-xs uppercase text-[#5C5852]">Yearly Premium</div><div className="font-bold text-base" style={{ color: accent }}>{formatINR(totalPrem)}</div></div>
                {title.includes("Life") && <div><div className="text-xs uppercase text-[#5C5852]">Total Sum</div><div className="font-bold text-base" style={{ color: accent }}>{formatINR(totalSum)}</div></div>}
              </div>
            </div>
            {list.length === 0 ? (
              <div className="p-8 text-center text-[#5C5852] text-sm">No policies in this section yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="bg-[#F4F1E9] text-left text-xs uppercase tracking-wide text-[#5C5852]">
                    <th className="p-4">Policy</th><th className="p-4">Holder / Covers</th><th className="p-4">Premium</th>
                    <th className="p-4">Sum / Cover</th><th className="p-4">Next Payment</th><th className="p-4">Expiry / Maturity</th><th className="p-4">Insurer</th>
                  </tr></thead>
                  <tbody>
                    {list.map(p => {
                      const isMedVeh = ["Medical","Vehicle"].includes(p.category);
                      const expiry = isMedVeh ? p.renewal_date : p.maturity_date;
                      const covers = p.category === "Medical" && p.covered_persons?.length > 0 ? p.covered_persons.join(", ") : p.policy_holder;
                      return (
                        <tr key={p.id} className="border-t border-[#F0EBE0] hover:bg-[#FAF7F0] cursor-pointer" onClick={() => window.location.assign(`/policies/${p.id}`)}>
                          <td className="p-4"><div className="font-semibold">{p.name}</div><div className="text-xs text-[#5C5852] mt-0.5"><span className="px-2 py-0.5 rounded-full bg-[#F4F1E9]">{categoryLabel(p.category)}</span>{p.policy_number ? <span className="ml-2">#{p.policy_number}</span> : null}</div></td>
                          <td className="p-4 max-w-[220px]"><div className="truncate" title={covers}>{covers}</div>{p.category==="Medical" && p.covered_persons?.length>0 && <div className="text-xs text-[#5C5852] mt-0.5">{p.covered_persons.length} covered</div>}</td>
                          <td className="p-4 whitespace-nowrap"><div className="font-semibold">{formatINR(p.premium_amount)}</div><div className="text-xs text-[#5C5852]">{p.premium_frequency || "—"}</div></td>
                          <td className="p-4 whitespace-nowrap font-semibold" style={{ color: accent }}>{formatINR(p.sum_assured)}</td>
                          <td className="p-4 whitespace-nowrap">{p.next_payment_date || <span className="text-[#A09B92]">—</span>}</td>
                          <td className="p-4 whitespace-nowrap">{expiry ? <><div>{expiry}</div><div className="text-xs text-[#5C5852]">{isMedVeh?"Renews":"Matures"}</div></> : <span className="text-[#A09B92]">—</span>}</td>
                          <td className="p-4 whitespace-nowrap text-[#5C5852]">{p.insurer || "—"}</td>
                        </tr>);
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ); };
        return <div className="mb-4">
          {renderTable(medical, "🏥 Medical Insurance", "#3E7B52")}
          {renderTable(investments, "📈 Life Insurance & Investments", "#4A6741")}
        </div>;
      })()}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-xl font-bold flex items-center gap-2"><CalendarClock size={20} className="text-[#C77B31]"/> Upcoming Payments</h3>
            <Link to="/policies" className="text-sm text-[#4A6741] flex items-center gap-1 hover:underline">View all <ArrowRight size={14}/></Link>
          </div>
          {data.upcoming_payments.length === 0 ? (
            <p className="text-[#5C5852] text-sm">No payments due in the next 60 days.</p>
          ) : (
            <ul className="divide-y divide-[#F0EBE0]" data-testid="upcoming-payments-list">
              {data.upcoming_payments.map((p) => (
                <li key={p.policy_id + p.date} className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <Link to={`/policies/${p.policy_id}`} className="font-semibold hover:underline">{p.name}</Link>
                    <div className="text-sm text-[#5C5852]">{p.policy_holder} · {categoryLabel(p.category)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#2D2A26]">{formatINR(p.amount)}</div>
                    <div className={`text-xs mt-1 ${p.days < 7 ? "text-[#C77B31]" : "text-[#5C5852]"}`}>{daysLabel(p.days)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-xl font-bold flex items-center gap-2"><AlertCircle size={20} className="text-[#3E7B52]"/> Upcoming Maturities</h3>
          </div>
          {data.upcoming_maturities.length === 0 ? (
            <p className="text-[#5C5852] text-sm">No maturities in the next 365 days.</p>
          ) : (
            <ul className="divide-y divide-[#F0EBE0]" data-testid="upcoming-maturities-list">
              {data.upcoming_maturities.map((p) => (
                <li key={p.policy_id} className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <Link to={`/policies/${p.policy_id}`} className="font-semibold hover:underline">{p.name}</Link>
                    <div className="text-sm text-[#5C5852]">{p.policy_holder} · {categoryLabel(p.category)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#3E7B52]">{formatINR(p.sum_assured)}</div>
                    <div className="text-xs mt-1 text-[#5C5852]">{daysLabel(p.days)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {data.upcoming_renewals && data.upcoming_renewals.length > 0 && (
          <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold flex items-center gap-2"><RefreshCw size={20} className="text-[#C77B31]"/> Upcoming Renewals (Medical / Vehicle)</h3>
            </div>
            <ul className="divide-y divide-[#F0EBE0]" data-testid="upcoming-renewals-list">
              {data.upcoming_renewals.map(r => (
                <li key={r.policy_id} className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <Link to={`/policies/${r.policy_id}`} className="font-semibold hover:underline">{r.name}</Link>
                    <div className="text-sm text-[#5C5852]">{r.policy_holder} · {categoryLabel(r.category)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#2D2A26]">{formatINR(r.amount)}</div>
                    <div className={`text-xs mt-1 ${r.days < 14 ? "text-[#C77B31]" : "text-[#5C5852]"}`}>Renew on {r.date} · {daysLabel(r.days)}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {data.medical_cover && data.medical_cover.length > 0 && (
          <div className="rounded-2xl bg-[#3E7B52] text-white p-6 lg:col-span-2" data-testid="medical-cover-card">
            <h3 className="text-xl font-bold mb-1 flex items-center gap-2"><Users size={20}/> Family medical cover</h3>
            <p className="text-sm opacity-90 mb-5">Who is covered, under which mediclaim policy.</p>
            <div className="space-y-3">
              {data.medical_cover.map(m => (
                <div key={m.policy_id} className="rounded-xl bg-white/10 backdrop-blur-sm p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Link to={`/policies/${m.policy_id}`} className="font-bold text-white hover:underline">{m.name}</Link>
                      <div className="text-sm opacity-90">{m.insurer || ""}{m.renewal_date ? ` · Renews ${m.renewal_date}` : ""}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs opacity-80">Sum insured</div>
                      <div className="font-bold">{formatINR(m.sum_insured)}</div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(m.covered_persons || []).filter(Boolean).map((p, idx) => (
                      <span key={idx} className="px-2.5 py-1 rounded-full bg-white text-[#3E7B52] text-xs font-medium">{p}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.medical_cover && data.by_member.length > 0 && (() => {
          const covered = new Set();
          (data.medical_cover || []).forEach(m => (m.covered_persons || []).forEach(p => p && covered.add(p.trim().toLowerCase())));
          const gaps = data.by_member.map(m => m.member).filter(m => m && !covered.has(m.trim().toLowerCase()));
          if (gaps.length === 0) return null;
          return (
            <div className="rounded-2xl bg-[#FDECE0] border border-[#C77B31]/40 p-6 lg:col-span-2" data-testid="cover-gap-alert">
              <h3 className="text-lg font-bold flex items-center gap-2 text-[#8C4A1E]"><AlertCircle size={20}/> Cover gap detected</h3>
              <p className="text-sm text-[#8C4A1E] mt-1 mb-3">These family members are not listed in any mediclaim policy:</p>
              <div className="flex flex-wrap gap-2">
                {gaps.map(g => <span key={g} className="px-3 py-1.5 rounded-full bg-white text-[#8C4A1E] text-sm font-medium border border-[#C77B31]/30">{g}</span>)}
              </div>
              <Link to="/policies/new" className="inline-block mt-4 text-sm text-[#8C4A1E] underline hover:no-underline">Add a mediclaim policy →</Link>
            </div>
          );
        })()}

        {data.by_category.length > 0 && (
          <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
            <h3 className="text-xl font-bold mb-5">By Category</h3>
            <div className="flex flex-wrap gap-2">
              {data.by_category.map(c => (
                <Link key={c.category} to={`/policies?category=${c.category}`} className="px-4 py-2 rounded-full bg-[#F4F1E9] text-[#2D2A26] text-sm hover:bg-[#E8B059]/40 transition-colors">
                  {categoryLabel(c.category)} · <span className="font-semibold">{c.count}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {data.by_member.length > 0 && (
          <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
            <h3 className="text-xl font-bold mb-5">By Family Member</h3>
            <div className="flex flex-wrap gap-2">
              {data.by_member.map(m => (
                <span key={m.member} className="px-4 py-2 rounded-full bg-[#4A6741]/10 text-[#4A6741] text-sm">
                  {m.member} · <span className="font-semibold">{m.count}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
