import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, CATEGORIES, FREQUENCIES } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Save, Trash2 } from "lucide-react";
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
  coverage_details: "",
  nominee: "",
  notes: "",
};

export default function PolicyForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/policies/${id}`).then(r => {
      const d = r.data;
      setForm({
        ...blank, ...d,
        premium_amount: d.premium_amount || "",
        sum_assured: d.sum_assured || "",
      });
    });
  }, [id, isEdit]);

  const update = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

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
      };
      if (isEdit) {
        await api.put(`/policies/${id}`, payload);
        toast.success("Policy updated");
        navigate(`/policies/${id}`);
      } else {
        const r = await api.post(`/policies`, payload);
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
      <p className="text-[#5C5852] mb-8">Fill in what you know — you can always edit later.</p>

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
          <div>
            <Label className="mb-2 block">Maturity date</Label>
            <Input data-testid="form-maturity" type="date" value={form.maturity_date || ""} onChange={(e) => update("maturity_date", e.target.value)} className="h-12 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>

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
