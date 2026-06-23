import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, CATEGORIES, FREQUENCIES } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Save, Trash2, Sparkles, FileUp, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

const blank = {
  category: "LIC",
  name: "",
  policy_holder: "",
  policy_number: "",
  insurer: "",
  premium_amount: "",
  premium_frequency: "Yearly",
  sum_assured: "",
  start_date: "",
  next_payment_date: "",
  maturity_date: "",
  renewal_date: "",
  coverage_details: "",
  nominee: "",
  notes: "",
  covered_persons: "",
  room_rent_limit: "",
  copay: "",
  waiting_period: "",
  vehicle_number: "",
  folio_number: "",
};

export default function PolicyForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [pendingDocId, setPendingDocId] = useState(null);
  const [extractedKeys, setExtractedKeys] = useState([]);
  const fileRef = useRef();

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/policies/${id}`).then(r => {
      const d = r.data;
      setForm({
        ...blank, ...d,
        premium_amount: d.premium_amount || "",
        sum_assured: d.sum_assured || "",
        covered_persons: Array.isArray(d.covered_persons) ? d.covered_persons.join(", ") : (d.covered_persons || ""),
      });
    });
  }, [id, isEdit]);

  const update = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  const handlePdfAutofill = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) { toast.error("File too large (max 15 MB)"); return; }
    setExtracting(true);
    toast.loading("Reading PDF with AI…", { id: "ext" });
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await api.post("/extract-pdf", fd, { headers: { "Content-Type": "multipart/form-data" } });
      const ex = r.data.extracted_fields || {};
      const filled = Object.keys(ex).filter(k => ex[k] !== null && ex[k] !== "");
      setForm(prev => ({
        ...prev,
        category: ex.category ?? prev.category,
        name: ex.name ?? prev.name,
        policy_number: ex.policy_number ?? prev.policy_number,
        insurer: ex.insurer ?? prev.insurer,
        policy_holder: ex.policy_holder ?? prev.policy_holder,
        nominee: ex.nominee ?? prev.nominee,
        premium_amount: ex.premium_amount ?? prev.premium_amount,
        premium_frequency: ex.premium_frequency ?? prev.premium_frequency,
        sum_assured: ex.sum_assured ?? prev.sum_assured,
        start_date: ex.start_date ?? prev.start_date,
        maturity_date: ex.maturity_date ?? prev.maturity_date,
        renewal_date: ex.renewal_date ?? prev.renewal_date,
        coverage_details: ex.coverage_details ?? prev.coverage_details,
        covered_persons: Array.isArray(ex.covered_persons) ? ex.covered_persons.join(", ") : (ex.covered_persons ?? prev.covered_persons),
        room_rent_limit: ex.room_rent_limit ?? prev.room_rent_limit,
        copay: ex.copay ?? prev.copay,
        waiting_period: ex.waiting_period ?? prev.waiting_period,
        vehicle_number: ex.vehicle_number ?? prev.vehicle_number,
        folio_number: ex.folio_number ?? prev.folio_number,
      }));
      setPendingDocId(r.data.document_id);
      setExtractedKeys(filled);
      toast.success(filled.length ? `Auto-filled ${filled.length} field${filled.length>1?"s":""}` : "PDF saved (no fields extracted)", { id: "ext" });
    } catch (err) {
      toast.error("Could not read PDF", { id: "ext" });
    } finally {
      setExtracting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        premium_amount: parseFloat(form.premium_amount) || 0,
        sum_assured: parseFloat(form.sum_assured) || 0,
        start_date: form.start_date || null,
        next_payment_date: form.next_payment_date || null,
        maturity_date: form.maturity_date || null,
        renewal_date: form.renewal_date || null,
        covered_persons: typeof form.covered_persons === "string"
          ? form.covered_persons.split(",").map(s => s.trim()).filter(Boolean)
          : (form.covered_persons || []),
      };
      if (isEdit) {
        await api.put(`/policies/${id}`, payload);
        toast.success("Policy updated");
        navigate(`/policies/${id}`);
      } else {
        const r = await api.post(`/policies`, payload);
        if (pendingDocId) {
          try { await api.post(`/documents/${pendingDocId}/attach/${r.data.id}`); } catch { /* non-fatal */ }
        }
        toast.success("Policy added");
        navigate(`/policies/${r.data.id}`);
      }
    } catch (err) {
      toast.error("Could not save. Please check inputs.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this policy and all its documents?")) return;
    await api.delete(`/policies/${id}`);
    toast.success("Policy deleted");
    navigate("/policies");
  };

  return (
    <div className="p-6 lg:p-10 max-w-3xl mx-auto fade-up">
      <button
        data-testid="back-btn"
        onClick={() => navigate(-1)}
        className="text-sm text-[#5C5852] flex items-center gap-1 mb-6 hover:text-[#2D2A26]"
      >
        <ArrowLeft size={16} /> Back
      </button>

      <h1 className="text-3xl font-bold mb-2">{isEdit ? "Edit Policy" : "Add New Policy"}</h1>
      <p className="text-[#5C5852] mb-6">Fill in what you know — you can always edit later.</p>

      {!isEdit && (
        <div className="rounded-2xl bg-[#FAF3E2] border border-[#E8B059]/40 p-5 mb-8" data-testid="autofill-card">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#E8B059] text-[#2D2A26] grid place-items-center shrink-0">
              <Sparkles size={20}/>
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-base flex items-center gap-2">Auto-fill from PDF</h3>
              <p className="text-sm text-[#5C5852] mt-0.5 mb-3">Upload your policy PDF — AI will read it and fill the form below for you. You can still edit anything before saving.</p>
              <input ref={fileRef} type="file" accept="application/pdf" hidden onChange={handlePdfAutofill} data-testid="autofill-input"/>
              <Button
                type="button"
                data-testid="autofill-btn"
                disabled={extracting}
                onClick={() => fileRef.current?.click()}
                className="h-11 rounded-xl bg-[#4A6741] hover:bg-[#3B5234] text-white"
              >
                {extracting ? <><Loader2 size={16} className="mr-2 animate-spin"/> Reading PDF…</> : <><FileUp size={16} className="mr-2"/> Upload PDF & auto-fill</>}
              </Button>
              {extractedKeys.length > 0 && (
                <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#3E7B52]/15 text-[#356A47] text-sm" data-testid="autofill-success">
                  <CheckCircle2 size={14}/> Filled {extractedKeys.length} field{extractedKeys.length > 1 ? "s" : ""} — review below
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6" data-testid="policy-form">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="md:col-span-2">
            <Label className="mb-2 block">Category</Label>
            <Select value={form.category} onValueChange={(v) => update("category", v)}>
              <SelectTrigger data-testid="form-category" className="h-12 bg-white border-[#E5E1D8] rounded-xl"><SelectValue/></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map(c => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Label className="mb-2 block">Policy / Plan name *</Label>
            <Input data-testid="form-name" required value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="e.g. LIC Jeevan Anand" className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>

          <div>
            <Label className="mb-2 block">Policy holder *</Label>
            <Input data-testid="form-holder" required value={form.policy_holder} onChange={(e) => update("policy_holder", e.target.value)} placeholder="e.g. Ramesh Sharma" className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>
          <div>
            <Label className="mb-2 block">Insurer / Bank</Label>
            <Input data-testid="form-insurer" value={form.insurer} onChange={(e) => update("insurer", e.target.value)} placeholder="LIC of India / HDFC Life…" className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>

          <div>
            <Label className="mb-2 block">Policy number</Label>
            <Input data-testid="form-policy-number" value={form.policy_number} onChange={(e) => update("policy_number", e.target.value)} className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>
          <div>
            <Label className="mb-2 block">Nominee</Label>
            <Input data-testid="form-nominee" value={form.nominee} onChange={(e) => update("nominee", e.target.value)} className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>

          <div>
            <Label className="mb-2 block">Premium amount (₹)</Label>
            <Input data-testid="form-premium" type="number" value={form.premium_amount} onChange={(e) => update("premium_amount", e.target.value)} className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>
          <div>
            <Label className="mb-2 block">Premium frequency</Label>
            <Select value={form.premium_frequency} onValueChange={(v) => update("premium_frequency", v)}>
              <SelectTrigger data-testid="form-frequency" className="h-12 bg-white border-[#E5E1D8] rounded-xl"><SelectValue/></SelectTrigger>
              <SelectContent>{FREQUENCIES.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          <div>
            <Label className="mb-2 block">Sum assured / Target amount (₹)</Label>
            <Input data-testid="form-sum" type="number" value={form.sum_assured} onChange={(e) => update("sum_assured", e.target.value)} className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>
          <div>
            <Label className="mb-2 block">Start date</Label>
            <Input data-testid="form-start" type="date" value={form.start_date || ""} onChange={(e) => update("start_date", e.target.value)} className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>

          <div>
            <Label className="mb-2 block">Next payment date (reminder)</Label>
            <Input data-testid="form-next-payment" type="date" value={form.next_payment_date || ""} onChange={(e) => update("next_payment_date", e.target.value)} className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>
          {["Medical", "Vehicle"].includes(form.category) ? (
            <div>
              <Label className="mb-2 block">Renewal date</Label>
              <Input data-testid="form-renewal" type="date" value={form.renewal_date || ""} onChange={(e) => update("renewal_date", e.target.value)} className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
            </div>
          ) : (
            <div>
              <Label className="mb-2 block">Maturity date</Label>
              <Input data-testid="form-maturity" type="date" value={form.maturity_date || ""} onChange={(e) => update("maturity_date", e.target.value)} className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
            </div>
          )}

          {form.category === "Medical" && (
            <>
              <div className="md:col-span-2">
                <Label className="mb-2 block">Covered persons (comma-separated names)</Label>
                <Input data-testid="form-covered" value={form.covered_persons} onChange={(e) => update("covered_persons", e.target.value)} placeholder="e.g. Ramesh, Sita, Aarav, Riya" className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
                <p className="text-xs text-[#5C5852] mt-1">List every family member insured under this mediclaim (family floater or individual).</p>
              </div>
              <div>
                <Label className="mb-2 block">Room rent limit</Label>
                <Input data-testid="form-room-rent" value={form.room_rent_limit} onChange={(e) => update("room_rent_limit", e.target.value)} placeholder='e.g. "1% of SI" or "₹5000/day"' className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
              </div>
              <div>
                <Label className="mb-2 block">Co-pay</Label>
                <Input data-testid="form-copay" value={form.copay} onChange={(e) => update("copay", e.target.value)} placeholder="e.g. 10% on age >60" className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
              </div>
              <div className="md:col-span-2">
                <Label className="mb-2 block">Waiting period</Label>
                <Input data-testid="form-waiting" value={form.waiting_period} onChange={(e) => update("waiting_period", e.target.value)} placeholder="e.g. 30 days initial / 2 years pre-existing" className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
              </div>
            </>
          )}
          {form.category === "Vehicle" && (
            <div className="md:col-span-2">
              <Label className="mb-2 block">Vehicle number</Label>
              <Input data-testid="form-vehicle" value={form.vehicle_number} onChange={(e) => update("vehicle_number", e.target.value)} placeholder="MH-12 AB 1234" className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
            </div>
          )}
          {form.category === "MutualFund" && (
            <div className="md:col-span-2">
              <Label className="mb-2 block">Folio number</Label>
              <Input data-testid="form-folio" value={form.folio_number} onChange={(e) => update("folio_number", e.target.value)} className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
            </div>
          )}

          <div className="md:col-span-2">
            <Label className="mb-2 block">What is included / coverage details</Label>
            <Textarea data-testid="form-coverage" rows={4} value={form.coverage_details} onChange={(e) => update("coverage_details", e.target.value)} placeholder="Hospitalization, critical illness, accidental death benefit…" className="bg-white border-[#E5E1D8] rounded-xl"/>
          </div>

          <div className="md:col-span-2">
            <Label className="mb-2 block">Notes</Label>
            <Textarea data-testid="form-notes" rows={3} value={form.notes} onChange={(e) => update("notes", e.target.value)} className="bg-white border-[#E5E1D8] rounded-xl"/>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Button data-testid="form-save-btn" type="submit" disabled={saving} className="h-12 px-6 rounded-xl bg-[#4A6741] hover:bg-[#3B5234] text-white">
            <Save size={18} className="mr-2"/> {saving ? "Saving…" : (isEdit ? "Save changes" : "Add policy")}
          </Button>
          {isEdit && (
            <Button data-testid="form-delete-btn" type="button" onClick={handleDelete} variant="outline" className="h-12 px-5 rounded-xl border-[#B04238] text-[#B04238] hover:bg-[#B04238]/10">
              <Trash2 size={18} className="mr-2"/> Delete
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
