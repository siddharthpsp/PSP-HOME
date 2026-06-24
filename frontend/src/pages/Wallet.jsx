import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatINR, CATEGORIES } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Printer, ArrowLeft, ShieldCheck } from "lucide-react";

const cat = (k) => CATEGORIES.find(c => c.key === k)?.label || k;

export default function Wallet() {
  const [data, setData] = useState(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [ledger, setLedger] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get("/policies"),
      api.get("/dashboard"),
      api.get("/ledger", { params: { limit: 500 } }),
    ]).then(([p, d, l]) => { setData({ policies: p.data, dash: d.data }); setLedger(l.data); });
  }, []);

  const yearLedger = (ledger || []).filter(p => (p.paid_on || "").startsWith(String(year)));
  const yearTotal = yearLedger.reduce((s, p) => s + (p.amount || 0), 0);

  if (!data) return <div className="p-10 text-[#5C5852]">Loading…</div>;

  const today = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="bg-white min-h-screen">
      <style>{`@media print { .no-print { display: none !important; } body { background: white !important; } }`}</style>

      <div className="no-print bg-[#F4F1E9] border-b border-[#E5E1D8] px-6 py-4 flex items-center justify-between">
        <Link to="/policies" className="text-sm text-[#5C5852] flex items-center gap-1 hover:text-[#2D2A26]" data-testid="wallet-back">
          <ArrowLeft size={16}/> Back to policies
        </Link>
        <Button data-testid="wallet-print-btn" onClick={() => window.print()} className="rounded-xl bg-[#4A6741] hover:bg-[#3B5234] text-white">
          <Printer size={16} className="mr-2"/> Print / Save as PDF
        </Button>
      </div>

      <div className="max-w-4xl mx-auto p-8 print:p-0">
        <div className="flex items-center justify-between border-b-2 border-[#4A6741] pb-5 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#4A6741] text-white grid place-items-center"><ShieldCheck size={24}/></div>
            <div>
              <h1 className="text-3xl font-bold text-[#2D2A26]">House of PSP · Family Wallet</h1>
              <p className="text-sm text-[#5C5852]">Generated on {today}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-10">
          <div className="border border-[#E5E1D8] rounded-xl p-4">
            <div className="text-xs uppercase text-[#5C5852]">Total policies</div>
            <div className="text-2xl font-bold">{data.dash.total_policies}</div>
          </div>
          <div className="border border-[#E5E1D8] rounded-xl p-4">
            <div className="text-xs uppercase text-[#5C5852]">Sum assured</div>
            <div className="text-2xl font-bold">{formatINR(data.dash.total_sum_assured)}</div>
          </div>
          <div className="border border-[#E5E1D8] rounded-xl p-4">
            <div className="text-xs uppercase text-[#5C5852]">Paid this year</div>
            <div className="text-2xl font-bold">{formatINR(data.dash.total_paid_ytd || 0)}</div>
          </div>
        </div>

        <h2 className="text-2xl font-bold mb-4">All Policies</h2>
        <div className="space-y-4" data-testid="wallet-policies">
          {data.policies.map(p => (
            <div key={p.id} className="border border-[#E5E1D8] rounded-xl p-5 break-inside-avoid">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <div className="text-xs uppercase tracking-wide text-[#5C5852]">{cat(p.category)}</div>
                  <h3 className="text-lg font-bold">{p.name}</h3>
                  <p className="text-sm text-[#5C5852]">{p.policy_holder}{p.insurer ? ` · ${p.insurer}` : ""}{p.policy_number ? ` · ${p.policy_number}` : ""}</p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#5C5852]">Sum Assured</div>
                  <div className="font-bold text-[#4A6741]">{formatINR(p.sum_assured)}</div>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-3 text-sm mt-3 pt-3 border-t border-[#F0EBE0]">
                <div><div className="text-xs text-[#5C5852]">Premium</div><div>{formatINR(p.premium_amount)} / {p.premium_frequency || "—"}</div></div>
                <div><div className="text-xs text-[#5C5852]">Next Payment</div><div>{p.next_payment_date || "—"}</div></div>
                <div><div className="text-xs text-[#5C5852]">Maturity</div><div>{p.maturity_date || "—"}</div></div>
                <div><div className="text-xs text-[#5C5852]">Nominee</div><div>{p.nominee || "—"}</div></div>
              </div>
              {p.coverage_details && (
                <div className="mt-3 text-sm"><span className="text-xs text-[#5C5852] uppercase">Includes: </span>{p.coverage_details}</div>
              )}
            </div>
          ))}
        </div>

        <p className="text-xs text-[#5C5852] mt-10 text-center">Generated by House of PSP · For family use only</p>

        <div className="mt-12 pt-8 border-t-2 border-[#4A6741]">
          <div className="flex items-center justify-between mb-4 no-print">
            <h2 className="text-2xl font-bold">Tax-year snapshot</h2>
            <select data-testid="snapshot-year" value={year} onChange={(e) => setYear(parseInt(e.target.value))} className="h-10 rounded-xl border border-[#E5E1D8] px-3 bg-white">
              {[0,1,2,3,4].map(o => { const y = new Date().getFullYear() - o; return <option key={y} value={y}>{y}</option>; })}
            </select>
          </div>
          <h2 className="text-2xl font-bold print:block hidden">Tax-year snapshot · {year}</h2>
          <div className="mb-4 text-sm text-[#5C5852]">Total premium paid in {year}: <span className="font-bold text-[#2D2A26]">{formatINR(yearTotal)}</span> across {yearLedger.length} payment(s).</div>
          {yearLedger.length > 0 && (
            <table className="w-full text-sm border border-[#E5E1D8] rounded-xl overflow-hidden">
              <thead><tr className="bg-[#F4F1E9] text-left text-xs uppercase tracking-wide text-[#5C5852]">
                <th className="p-3">Date</th><th className="p-3">Policy</th><th className="p-3">Paid by</th><th className="p-3">Method</th><th className="p-3 text-right">Amount</th>
              </tr></thead>
              <tbody>{yearLedger.map(p => (
                <tr key={p.id} className="border-t border-[#F0EBE0]">
                  <td className="p-3 whitespace-nowrap">{p.paid_on}</td><td className="p-3">{p.policy_name}<div className="text-xs text-[#5C5852]">{p.category}</div></td>
                  <td className="p-3">{p.paid_by || "—"}</td><td className="p-3">{p.method || "—"}</td><td className="p-3 text-right font-semibold">{formatINR(p.amount)}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
