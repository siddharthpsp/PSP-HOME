import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, formatINR, CATEGORIES, daysLabel, downloadCsv } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, ShieldCheck, Download, Printer } from "lucide-react";

const categoryLabel = (k) => CATEGORIES.find(c => c.key === k)?.label || k;

const daysUntil = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Math.ceil((d - new Date()) / 86400000);
};

export default function Policies() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = searchParams.get("category") || "";
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setLoading(true);
    api.get("/policies", { params: activeCategory ? { category: activeCategory } : {} })
      .then(r => setPolicies(r.data)).finally(() => setLoading(false));
  }, [activeCategory]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return policies;
    return policies.filter(p =>
      p.name?.toLowerCase().includes(q) ||
      p.policy_holder?.toLowerCase().includes(q) ||
      p.insurer?.toLowerCase().includes(q) ||
      p.policy_number?.toLowerCase().includes(q)
    );
  }, [policies, query]);

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <div className="text-sm text-[#5C5852] tracking-wide uppercase mb-2">All Policies</div>
          <h1 className="text-3xl sm:text-4xl font-bold">Family policies</h1>
        </div>
        <Link to="/policies/new" data-testid="policies-add-btn">
          <Button className="h-11 rounded-xl bg-[#4A6741] hover:bg-[#3B5234] text-white px-5">
            <Plus size={18} className="mr-2" /> Add Policy
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-3 mb-6">
        <Button
          data-testid="export-policies-csv"
          variant="outline"
          onClick={() => downloadCsv("/export/policies.csv", "famsure_policies.csv")}
          className="rounded-xl border-[#E5E1D8] hover:bg-[#F4F1E9]"
        >
          <Download size={16} className="mr-2"/> CSV
        </Button>
        <Button
          data-testid="export-policies-xlsx"
          variant="outline"
          onClick={() => downloadCsv("/export/all.xlsx", "famsure_all.xlsx")}
          className="rounded-xl border-[#E5E1D8] hover:bg-[#F4F1E9]"
        >
          <Download size={16} className="mr-2"/> Excel (policies + payments)
        </Button>
        <Link to="/wallet" data-testid="open-wallet-link">
          <Button variant="outline" className="rounded-xl border-[#E5E1D8] hover:bg-[#F4F1E9]">
            <Printer size={16} className="mr-2"/> PDF (printable wallet)
          </Button>
        </Link>
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-4 mb-6">
        <div className="relative md:w-80">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5C5852]"/>
          <Input
            data-testid="policies-search"
            placeholder="Search policies, people, insurers…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-10 h-11 rounded-xl bg-white border-[#E5E1D8]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            data-testid="filter-all"
            onClick={() => setSearchParams({})}
            className={`px-4 py-2 rounded-full text-sm transition-colors ${
              !activeCategory ? "bg-[#4A6741] text-white" : "bg-white border border-[#E5E1D8] text-[#2D2A26] hover:bg-[#F4F1E9]"
            }`}
          >All</button>
          {CATEGORIES.map(c => (
            <button
              key={c.key}
              data-testid={`filter-${c.key}`}
              onClick={() => setSearchParams({ category: c.key })}
              className={`px-4 py-2 rounded-full text-sm transition-colors ${
                activeCategory === c.key ? "bg-[#4A6741] text-white" : "bg-white border border-[#E5E1D8] text-[#2D2A26] hover:bg-[#F4F1E9]"
              }`}
            >{c.label}</button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="text-[#5C5852]">Loading…</div>
      ) : filtered.length === 0 ? (
        <div data-testid="policies-empty" className="rounded-2xl border border-[#E5E1D8] bg-white p-12 text-center">
          <ShieldCheck size={36} className="mx-auto text-[#4A6741] mb-3" />
          <h3 className="text-xl font-bold mb-1">No policies found</h3>
          <p className="text-[#5C5852] mb-5">Add your first policy to start tracking premiums and maturities.</p>
          <Link to="/policies/new">
            <Button className="rounded-xl bg-[#4A6741] hover:bg-[#3B5234] text-white">Add policy</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 stagger" data-testid="policies-grid">
          {filtered.map(p => {
            const d = daysUntil(p.next_payment_date);
            return (
              <Link
                key={p.id}
                to={`/policies/${p.id}`}
                data-testid={`policy-card-${p.id}`}
                className="lift-card rounded-2xl bg-white border border-[#E5E1D8] p-6 block"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#F4F1E9] text-[#5C5852]">{categoryLabel(p.category)}</span>
                  {d !== null && d <= 30 && (
                    <span className="text-xs font-medium text-[#C77B31]">{daysLabel(d)}</span>
                  )}
                </div>
                <h3 className="text-lg font-bold leading-snug mb-1">{p.name}</h3>
                <p className="text-sm text-[#5C5852] mb-5">{p.policy_holder} {p.insurer ? `· ${p.insurer}` : ""}</p>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-xs text-[#5C5852]">Premium</div>
                    <div className="font-semibold">{formatINR(p.premium_amount)}<span className="font-normal text-[#5C5852] text-xs"> / {p.premium_frequency || "—"}</span></div>
                  </div>
                  <div>
                    <div className="text-xs text-[#5C5852]">Sum Assured</div>
                    <div className="font-semibold">{formatINR(p.sum_assured)}</div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
