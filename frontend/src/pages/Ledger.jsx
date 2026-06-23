import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatINR, downloadCsv } from "@/lib/api";
import { Receipt, ArrowUpRight, Filter, X, Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import MarkAsPaidDialog from "@/components/app/MarkAsPaidDialog";

export default function Ledger() {
  const [payments, setPayments] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [member, setMember] = useState("");
  const [q, setQ] = useState("");
  const [policies, setPolicies] = useState([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [chosen, setChosen] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get("/ledger", { params: member ? { member } : {} }).then(r => setPayments(r.data)),
      api.get("/family").then(r => setMembers(r.data.members || [])),
      api.get("/policies").then(r => setPolicies(r.data)),
    ]).finally(() => setLoading(false));
  }, [member]);

  const yearTotals = useMemo(() => {
    const map = {};
    payments.forEach(p => {
      const y = (p.paid_on || "").slice(0, 4);
      if (!y) return;
      map[y] = (map[y] || 0) + (p.amount || 0);
    });
    return Object.entries(map).sort((a,b) => b[0].localeCompare(a[0]));
  }, [payments]);

  const filtered = useMemo(() => {
    const t = q.toLowerCase().trim();
    if (!t) return payments;
    return payments.filter(p =>
      p.policy_name?.toLowerCase().includes(t) ||
      p.policy_holder?.toLowerCase().includes(t) ||
      p.reference?.toLowerCase().includes(t) ||
      p.method?.toLowerCase().includes(t)
    );
  }, [payments, q]);

  const total = filtered.reduce((s, p) => s + (p.amount || 0), 0);

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <div className="text-sm text-[#5C5852] tracking-wide uppercase mb-2">Family ledger</div>
          <h1 className="text-3xl sm:text-4xl font-bold">Payment history</h1>
          <p className="text-[#5C5852] mt-2">Every premium paid by the family, in one place.</p>
        </div>
        <div className="rounded-2xl bg-[#4A6741] text-white px-6 py-4 flex items-center gap-6">
          <div>
            <div className="text-xs opacity-80">Showing total</div>
            <div className="text-2xl font-bold font-[Manrope]" data-testid="ledger-total">{formatINR(total)}</div>
            <div className="text-xs opacity-80">{filtered.length} payments</div>
          </div>
          <Button
            data-testid="export-ledger-csv"
            onClick={() => downloadCsv("/export/ledger.csv", "famsure_ledger.csv")}
            className="h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white"
          >
            <Download size={16} className="mr-2"/> CSV
          </Button>
          <Button
            data-testid="export-ledger-xlsx"
            onClick={() => downloadCsv("/export/all.xlsx", "famsure_all.xlsx")}
            className="h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white"
          >
            <Download size={16} className="mr-2"/> Excel
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <Button data-testid="add-payment-btn" onClick={() => setPickerOpen(true)} className="h-11 rounded-xl bg-[#3E7B52] hover:bg-[#356A47] text-white">
          <Plus size={18} className="mr-2"/> Add payment
        </Button>
        <div className="md:w-80">
          <Input data-testid="ledger-search" placeholder="Search policy, ref or method…" value={q} onChange={(e) => setQ(e.target.value)} className="h-11 bg-white border-[#E5E1D8] rounded-xl"/>
        </div>
        <div className="md:w-64 flex items-center gap-2">
          <Filter size={16} className="text-[#5C5852]"/>
          <Select value={member || "all"} onValueChange={(v) => setMember(v === "all" ? "" : v)}>
            <SelectTrigger data-testid="ledger-member-filter" className="h-11 bg-white border-[#E5E1D8] rounded-xl"><SelectValue placeholder="All members"/></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All members</SelectItem>
              {members.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
          {member && (
            <button data-testid="ledger-clear-member" onClick={() => setMember("")} className="p-2 rounded-lg hover:bg-[#F4F1E9]"><X size={16}/></button>
          )}
        </div>
      </div>

      {yearTotals.length > 1 && (
        <div className="flex flex-wrap gap-2 mb-6" data-testid="year-totals">
          {yearTotals.map(([y, t]) => (
            <div key={y} className="px-4 py-2.5 rounded-xl bg-white border border-[#E5E1D8]">
              <div className="text-xs text-[#5C5852] uppercase">{y}</div>
              <div className="font-bold text-[#2D2A26]">{formatINR(t)}</div>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="text-[#5C5852]">Loading…</div>
      ) : filtered.length === 0 ? (
        <div data-testid="ledger-empty" className="rounded-2xl border border-[#E5E1D8] bg-white p-12 text-center">
          <Receipt size={36} className="mx-auto text-[#A09B92] mb-3"/>
          <h3 className="text-xl font-bold">No payments yet</h3>
          <p className="text-[#5C5852] mt-1">Mark a premium as paid from any policy to start building your ledger.</p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-[#E5E1D8] overflow-hidden" data-testid="ledger-list">
          <table className="w-full">
            <thead>
              <tr className="bg-[#F4F1E9] text-left text-xs uppercase tracking-wide text-[#5C5852]">
                <th className="p-4">Date</th>
                <th className="p-4">Policy</th>
                <th className="p-4">Paid by</th>
                <th className="p-4">Method</th>
                <th className="p-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="text-base">
              {filtered.map(p => (
                <tr key={p.id} className="border-t border-[#F0EBE0] hover:bg-[#FAF7F0]" data-testid={`ledger-row-${p.id}`}>
                  <td className="p-4 whitespace-nowrap">{p.paid_on}</td>
                  <td className="p-4">
                    <Link to={`/policies/${p.policy_id}`} className="font-semibold hover:underline inline-flex items-center gap-1">
                      {p.policy_name} <ArrowUpRight size={14}/>
                    </Link>
                    <div className="text-xs text-[#5C5852]">{p.category}{p.reference ? ` · Ref ${p.reference}` : ""}</div>
                  </td>
                  <td className="p-4">{p.paid_by || "—"}</td>
                  <td className="p-4">{p.method || "—"}</td>
                  <td className="p-4 text-right font-bold">{formatINR(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="bg-white max-w-md" data-testid="policy-picker-dialog">
          <DialogHeader><DialogTitle>Pick a policy</DialogTitle></DialogHeader>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {policies.length === 0 ? <p className="text-sm text-[#5C5852]">No policies yet. Add one first.</p> : policies.map(p => (
              <button
                key={p.id}
                data-testid={`pick-policy-${p.id}`}
                onClick={() => { setChosen(p); setPickerOpen(false); }}
                className="w-full text-left p-3 rounded-xl border border-[#E5E1D8] hover:bg-[#F4F1E9] transition-colors"
              >
                <div className="font-semibold">{p.name}</div>
                <div className="text-xs text-[#5C5852]">{p.policy_holder} · {p.category} · {formatINR(p.premium_amount)} / {p.premium_frequency}</div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {chosen && (
        <MarkAsPaidDialog
          open={!!chosen}
          onOpenChange={(o) => !o && setChosen(null)}
          policy={chosen}
          onSaved={() => { setChosen(null); api.get("/ledger", { params: member ? { member } : {} }).then(r => setPayments(r.data)); }}
        />
      )}
    </div>
  );
}
