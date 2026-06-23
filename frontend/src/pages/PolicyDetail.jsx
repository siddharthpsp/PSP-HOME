import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, API, getToken, formatINR, CATEGORIES } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Edit3, FileUp, FileText, Sparkles, Download, Trash2, Loader2, CheckCircle2, Receipt, Calendar } from "lucide-react";
import { toast } from "sonner";
import MarkAsPaidDialog from "@/components/app/MarkAsPaidDialog";

const categoryLabel = (k) => CATEGORIES.find(c => c.key === k)?.label || k;

const InfoRow = ({ label, value }) => (
  <div className="py-3 border-b border-[#F0EBE0] last:border-0">
    <div className="text-xs uppercase tracking-wide text-[#5C5852]">{label}</div>
    <div className="text-base text-[#2D2A26] mt-1">{value || <span className="text-[#A09B92]">—</span>}</div>
  </div>
);

export default function PolicyDetail() {
  const { id } = useParams();
  const [policy, setPolicy] = useState(null);
  const [docs, setDocs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [kind, setKind] = useState("policy_copy");
  const [payOpen, setPayOpen] = useState(false);
  const fileRef = useRef();

  const load = async () => {
    const [p, d, pay] = await Promise.all([
      api.get(`/policies/${id}`),
      api.get(`/policies/${id}/documents`),
      api.get(`/policies/${id}/payments`),
    ]);
    setPolicy(p.data);
    setDocs(d.data);
    setPayments(pay.data);
  };

  useEffect(() => { load(); }, [id]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast.error("File too large (max 15 MB)");
      return;
    }
    setUploading(true);
    toast.loading("Uploading & summarising…", { id: "up" });
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      await api.post(`/policies/${id}/documents`, fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success("Document uploaded", { id: "up" });
      await load();
    } catch (err) {
      toast.error("Upload failed", { id: "up" });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!window.confirm("Remove this document?")) return;
    await api.delete(`/documents/${docId}`);
    toast.success("Removed");
    load();
  };

  const handleApplyExtracted = async (doc) => {
    if (!doc.extracted_fields) return;
    if (!window.confirm("Apply AI-extracted fields to this policy? Existing values will be overwritten where the AI found a value.")) return;
    try {
      await api.post(`/policies/${id}/apply-extracted`, { fields: doc.extracted_fields });
      toast.success("Policy fields updated from document");
      load();
    } catch {
      toast.error("Could not apply fields");
    }
  };

  const downloadUrl = (docId) => `${API}/documents/${docId}/file?auth=${encodeURIComponent(getToken())}`;

  if (!policy) return <div className="p-10 text-[#5C5852]">Loading…</div>;

  return (
    <div className="p-6 lg:p-10 max-w-5xl mx-auto fade-up">
      <Link to="/policies" className="text-sm text-[#5C5852] flex items-center gap-1 mb-6 hover:text-[#2D2A26]" data-testid="detail-back">
        <ArrowLeft size={16}/> All policies
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-8">
        <div>
          <span className="inline-block px-3 py-1 rounded-full text-xs font-medium bg-[#F4F1E9] text-[#5C5852] mb-3">{categoryLabel(policy.category)}</span>
          <h1 className="text-3xl sm:text-4xl font-bold">{policy.name}</h1>
          <p className="text-[#5C5852] mt-2">{policy.policy_holder} {policy.insurer ? `· ${policy.insurer}` : ""}</p>
        </div>
        <Link to={`/policies/${id}/edit`} data-testid="edit-policy-btn">
          <Button variant="outline" className="rounded-xl border-[#4A6741] text-[#4A6741] hover:bg-[#4A6741]/10 h-11"><Edit3 size={16} className="mr-2"/> Edit</Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-3 mb-8">
        <Button data-testid="mark-paid-btn" onClick={() => setPayOpen(true)} className="h-11 rounded-xl bg-[#3E7B52] hover:bg-[#356A47] text-white">
          <CheckCircle2 size={18} className="mr-2"/> Mark premium as paid
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-[#E5E1D8] p-6">
          <h3 className="text-xl font-bold mb-4">Policy details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
            <InfoRow label="Policy number" value={policy.policy_number} />
            <InfoRow label="Nominee" value={policy.nominee} />
            <InfoRow label="Premium" value={`${formatINR(policy.premium_amount)} / ${policy.premium_frequency || "—"}`} />
            <InfoRow label={policy.category === "Medical" ? "Sum insured" : "Sum assured"} value={formatINR(policy.sum_assured)} />
            <InfoRow label="Start date" value={policy.start_date} />
            <InfoRow label="Next payment" value={policy.next_payment_date} />
            {["Medical", "Vehicle"].includes(policy.category) ? (
              <InfoRow label="Renewal date" value={policy.renewal_date} />
            ) : (
              <InfoRow label="Maturity date" value={policy.maturity_date} />
            )}
            <InfoRow label="Insurer" value={policy.insurer} />
            {policy.category === "Medical" && (
              <>
                <InfoRow label="Room rent limit" value={policy.room_rent_limit} />
                <InfoRow label="Co-pay" value={policy.copay} />
                <InfoRow label="Waiting period" value={policy.waiting_period} />
              </>
            )}
            {policy.category === "Vehicle" && <InfoRow label="Vehicle number" value={policy.vehicle_number} />}
            {policy.category === "MutualFund" && <InfoRow label="Folio number" value={policy.folio_number} />}
          </div>
          {policy.category === "Medical" && policy.covered_persons && policy.covered_persons.length > 0 && (
            <div className="mt-5 p-5 rounded-xl bg-[#3E7B52]/10 border border-[#3E7B52]/20" data-testid="covered-persons-block">
              <div className="text-xs uppercase tracking-wide text-[#3E7B52] font-semibold mb-2">Covered family members ({policy.covered_persons.length})</div>
              <div className="flex flex-wrap gap-2">
                {policy.covered_persons.map((p, i) => (
                  <span key={i} className="px-3 py-1.5 rounded-full bg-white text-[#3E7B52] text-sm font-medium border border-[#3E7B52]/20">{p}</span>
                ))}
              </div>
            </div>
          )}
          {policy.coverage_details && (
            <div className="mt-6 p-5 rounded-xl bg-[#F4F1E9]">
              <div className="text-xs uppercase tracking-wide text-[#5C5852] mb-2">What is included</div>
              <p className="whitespace-pre-line text-[#2D2A26]">{policy.coverage_details}</p>
            </div>
          )}
          {policy.notes && (
            <div className="mt-4">
              <div className="text-xs uppercase tracking-wide text-[#5C5852] mb-1">Notes</div>
              <p className="whitespace-pre-line text-[#2D2A26]">{policy.notes}</p>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#4A6741] text-white p-6">
          <h3 className="text-lg font-bold mb-3">Upload a document</h3>
          <p className="text-sm opacity-90 mb-5">Upload your policy copy or a payment receipt — we&apos;ll save it and AI will summarise it.</p>

          <div className="flex gap-2 mb-4">
            <button data-testid="kind-policy" onClick={() => setKind("policy_copy")} className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${kind === "policy_copy" ? "bg-white text-[#4A6741]" : "bg-white/10 text-white hover:bg-white/20"}`}>Policy copy</button>
            <button data-testid="kind-receipt" onClick={() => setKind("receipt")} className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${kind === "receipt" ? "bg-white text-[#4A6741]" : "bg-white/10 text-white hover:bg-white/20"}`}>Payment receipt</button>
          </div>

          <input ref={fileRef} type="file" accept="application/pdf,image/*" hidden onChange={handleUpload} data-testid="file-input" />
          <Button
            data-testid="upload-btn"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="w-full h-12 rounded-xl bg-[#E8B059] hover:bg-[#D69F4C] text-[#2D2A26] font-semibold"
          >
            {uploading ? <><Loader2 size={18} className="mr-2 animate-spin"/> Uploading…</> : <><FileUp size={18} className="mr-2"/> Choose file</>}
          </Button>
          <p className="text-xs opacity-80 mt-3">PDFs are summarised by AI automatically.</p>
        </div>
      </div>

      <div>
        <h3 className="text-2xl font-bold mb-5">Documents</h3>
        {docs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E5E1D8] bg-white p-10 text-center" data-testid="docs-empty">
            <FileText size={32} className="mx-auto text-[#A09B92] mb-3"/>
            <p className="text-[#5C5852]">No documents yet. Upload your first policy copy or receipt.</p>
          </div>
        ) : (
          <div className="space-y-5 stagger" data-testid="docs-list">
            {docs.map(d => (
              <div key={d.id} className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#F4F1E9] grid place-items-center"><FileText size={20} className="text-[#4A6741]"/></div>
                    <div>
                      <div className="font-semibold">{d.original_filename}</div>
                      <div className="text-xs text-[#5C5852] mt-0.5">
                        <span className={`px-2 py-0.5 rounded-full mr-1 ${d.kind === "receipt" ? "bg-[#E8B059]/30 text-[#8C5A1E]" : "bg-[#4A6741]/15 text-[#4A6741]"}`}>
                          {d.kind === "receipt" ? "Payment receipt" : "Policy copy"}
                        </span>
                        {(d.size / 1024).toFixed(0)} KB · {new Date(d.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <a href={downloadUrl(d.id)} target="_blank" rel="noreferrer" data-testid={`doc-open-${d.id}`}
                      className="p-2 rounded-lg hover:bg-[#F4F1E9] text-[#4A6741]" title="Open">
                      <Download size={18}/>
                    </a>
                    <button data-testid={`doc-delete-${d.id}`} onClick={() => handleDeleteDoc(d.id)} className="p-2 rounded-lg hover:bg-[#B04238]/10 text-[#B04238]" title="Remove">
                      <Trash2 size={18}/>
                    </button>
                  </div>
                </div>
                {d.ai_summary && (
                  <div className="mt-3 rounded-xl bg-[#FAF3E2] border border-[#E8B059]/40 p-5">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 text-[#8C5A1E] text-sm font-semibold"><Sparkles size={16}/> AI Summary</div>
                      {d.extracted_fields && Object.keys(d.extracted_fields).length > 0 && (
                        <Button
                          data-testid={`apply-extracted-${d.id}`}
                          size="sm"
                          onClick={() => handleApplyExtracted(d)}
                          className="h-8 rounded-lg bg-[#4A6741] hover:bg-[#3B5234] text-white"
                        >
                          <Sparkles size={14} className="mr-1.5"/> Apply to policy ({Object.keys(d.extracted_fields).length})
                        </Button>
                      )}
                    </div>
                    <pre className="whitespace-pre-wrap font-[IBM_Plex_Sans] text-[#2D2A26] text-sm leading-relaxed">{d.ai_summary}</pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-12">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-2xl font-bold flex items-center gap-2"><Receipt size={22} className="text-[#4A6741]"/> Payment history</h3>
          <Button data-testid="mark-paid-btn-bottom" onClick={() => setPayOpen(true)} variant="outline" className="rounded-xl border-[#3E7B52] text-[#3E7B52] hover:bg-[#3E7B52]/10">
            <CheckCircle2 size={16} className="mr-2"/> Record payment
          </Button>
        </div>
        {payments.length === 0 ? (
          <div data-testid="payments-empty" className="rounded-2xl border border-dashed border-[#E5E1D8] bg-white p-8 text-center">
            <p className="text-[#5C5852]">No payments recorded yet. Use &quot;Mark premium as paid&quot; when you pay a premium.</p>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-hidden" data-testid="payments-list">
            <table className="w-full">
              <thead>
                <tr className="bg-[#F4F1E9] text-left text-xs uppercase tracking-wide text-[#5C5852]">
                  <th className="p-4">Date</th>
                  <th className="p-4">Paid by</th>
                  <th className="p-4">Method</th>
                  <th className="p-4">Reference</th>
                  <th className="p-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {payments.map(p => (
                  <tr key={p.id} className="border-t border-[#F0EBE0] text-base" data-testid={`payment-row-${p.id}`}>
                    <td className="p-4 whitespace-nowrap"><div className="flex items-center gap-2"><Calendar size={14} className="text-[#5C5852]"/>{p.paid_on}</div></td>
                    <td className="p-4">{p.paid_by || "—"}</td>
                    <td className="p-4">{p.method || "—"}</td>
                    <td className="p-4 text-[#5C5852]">{p.reference || "—"}</td>
                    <td className="p-4 text-right font-bold">{formatINR(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {policy && (
        <MarkAsPaidDialog
          open={payOpen}
          onOpenChange={setPayOpen}
          policy={policy}
          onSaved={load}
        />
      )}
    </div>
  );
}
