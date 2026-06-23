import { useState } from "react";
import { api, formatINR } from "@/lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";

const METHODS = ["UPI", "Bank Transfer", "Auto-Debit", "Cash", "Cheque", "Card", "Other"];

export default function MarkAsPaidDialog({ open, onOpenChange, policy, onSaved }) {
  const today = new Date().toISOString().slice(0, 10);
  const [amount, setAmount] = useState(policy?.premium_amount || "");
  const [paidOn, setPaidOn] = useState(today);
  const [paidBy, setPaidBy] = useState(policy?.policy_holder || "");
  const [method, setMethod] = useState("UPI");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [advance, setAdvance] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/policies/${policy.id}/payments`, {
        amount: parseFloat(amount) || 0,
        paid_on: paidOn,
        paid_by: paidBy,
        method,
        reference,
        notes,
        advance_next_due: advance,
      });
      toast.success(advance ? "Payment recorded · next due advanced" : "Payment recorded");
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast.error("Could not save payment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white max-w-lg" data-testid="mark-paid-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <CheckCircle2 className="text-[#3E7B52]" size={22}/> Mark premium as paid
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" data-testid="mark-paid-form">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="mb-1 block">Amount (₹)</Label>
              <Input data-testid="payment-amount" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} required className="h-11 bg-white border-[#E5E1D8] rounded-xl"/>
              <p className="text-xs text-[#5C5852] mt-1">Suggested: {formatINR(policy?.premium_amount)}</p>
            </div>
            <div>
              <Label className="mb-1 block">Paid on</Label>
              <Input data-testid="payment-date" type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} required className="h-11 bg-white border-[#E5E1D8] rounded-xl"/>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="mb-1 block">Paid by</Label>
              <Input data-testid="payment-paidby" value={paidBy} onChange={(e) => setPaidBy(e.target.value)} placeholder="e.g. Ramesh" className="h-11 bg-white border-[#E5E1D8] rounded-xl"/>
            </div>
            <div>
              <Label className="mb-1 block">Method</Label>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger data-testid="payment-method" className="h-11 bg-white border-[#E5E1D8] rounded-xl"><SelectValue/></SelectTrigger>
                <SelectContent>{METHODS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="mb-1 block">Reference / Receipt no.</Label>
            <Input data-testid="payment-reference" value={reference} onChange={(e) => setReference(e.target.value)} className="h-11 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>
          <div>
            <Label className="mb-1 block">Notes</Label>
            <Textarea data-testid="payment-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="bg-white border-[#E5E1D8] rounded-xl"/>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-[#F4F1E9] px-4 py-3">
            <div>
              <Label className="text-sm font-semibold">Auto-advance next due date</Label>
              <p className="text-xs text-[#5C5852] mt-0.5">
                Add <span className="font-medium">{policy?.premium_frequency || "Yearly"}</span> to the current next payment.
              </p>
            </div>
            <Switch data-testid="payment-advance-toggle" checked={advance} onCheckedChange={setAdvance}/>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} data-testid="payment-cancel">Cancel</Button>
            <Button type="submit" disabled={saving} data-testid="payment-save" className="rounded-xl bg-[#4A6741] hover:bg-[#3B5234] text-white">
              {saving ? "Saving…" : "Record payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
