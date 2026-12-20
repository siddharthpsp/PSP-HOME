import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, setToken, clearToken } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { KeyRound, ShieldCheck, LogOut } from "lucide-react";
import { GoogleCalendarSyncWidget } from "@/components/app/GoogleCalendarWidgets";

export default function Settings() {
  const navigate = useNavigate();
  const [curr, setCurr] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  const handleChange = async (e) => {
    e.preventDefault();
    if (next !== confirm) { toast.error("New password and confirmation don't match"); return; }
    if (next.length < 4) { toast.error("New password must be at least 4 characters"); return; }
    setSaving(true);
    try {
      const r = await api.post("/auth/change-password", { current_password: curr, new_password: next });
      setToken(r.data.token);
      toast.success("Family password updated · everyone uses the new password from now on");
      setCurr(""); setNext(""); setConfirm("");
    } catch (err) {
      const msg = err?.response?.data?.detail || "Could not change password";
      toast.error(msg);
    } finally { setSaving(false); }
  };

  const handleSignOut = () => { clearToken(); navigate("/login"); };

  return (
    <div className="p-6 lg:p-10 max-w-2xl mx-auto fade-up">
      <div className="text-sm text-[#5C5852] tracking-wide uppercase mb-2">Settings</div>
      <h1 className="text-3xl sm:text-4xl font-bold mb-8">Family account</h1>

      <div className="rounded-2xl bg-white border border-[#E5E1D8] p-6 mb-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#4A6741] text-white grid place-items-center"><KeyRound size={20}/></div>
          <div>
            <h3 className="font-bold text-lg">Change family password</h3>
            <p className="text-sm text-[#5C5852]">Everyone signed in will need to re-login with the new password.</p>
          </div>
        </div>
        <form onSubmit={handleChange} className="space-y-4" data-testid="change-password-form">
          <div>
            <Label className="mb-2 block">Current password</Label>
            <Input data-testid="curr-password" type="password" value={curr} onChange={(e) => setCurr(e.target.value)} required className="h-11 bg-white border-[#E5E1D8] rounded-xl"/>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="mb-2 block">New password</Label>
              <Input data-testid="new-password" type="password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={4} className="h-11 bg-white border-[#E5E1D8] rounded-xl"/>
            </div>
            <div>
              <Label className="mb-2 block">Confirm new password</Label>
              <Input data-testid="confirm-password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required className="h-11 bg-white border-[#E5E1D8] rounded-xl"/>
            </div>
          </div>
          <Button data-testid="change-password-submit" type="submit" disabled={saving} className="h-11 rounded-xl bg-[#4A6741] hover:bg-[#3B5234] text-white">
            <ShieldCheck size={16} className="mr-2"/> {saving ? "Updating…" : "Update password"}
          </Button>
        </form>
      </div>

      <GoogleCalendarSyncWidget className="mb-6" />

      <div className="rounded-2xl bg-white border border-[#E5E1D8] p-6">
        <h3 className="font-bold text-lg mb-2">Sign out of this device</h3>
        <p className="text-sm text-[#5C5852] mb-4">You&apos;ll need the family password to sign back in.</p>
        <Button data-testid="settings-signout" onClick={handleSignOut} variant="outline" className="rounded-xl border-[#B04238] text-[#B04238] hover:bg-[#B04238]/10">
          <LogOut size={16} className="mr-2"/> Sign out
        </Button>
      </div>
    </div>
  );
}
