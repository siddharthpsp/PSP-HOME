import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { login } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShieldCheck, Lock } from "lucide-react";
import { toast } from "sonner";

export default function Login() {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(password);
      toast.success("Welcome back!");
      navigate("/hub");
    } catch (err) {
      toast.error("Wrong family password. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grain-bg grid lg:grid-cols-2">
      <div className="hidden lg:block relative">
        <img
          src="https://images.unsplash.com/photo-1681311311149-7254102442de?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAxODF8MHwxfHNlYXJjaHwyfHxoYXBweSUyMGZhbWlseSUyMHBvcnRyYWl0JTIwd2FybSUyMGxpZ2h0fGVufDB8fHx8MTc4MjE3ODk4OHww&ixlib=rb-4.1.0&q=85"
          alt="Family"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#2D2A26]/70 via-[#4A6741]/40 to-transparent" />
        <div className="relative h-full flex flex-col justify-end p-12 text-white">
          <div className="max-w-md">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 border border-white/20 backdrop-blur-sm text-sm mb-6">
              <ShieldCheck size={16} /> One place for the whole family
            </div>
            <h1 className="text-4xl lg:text-5xl font-bold leading-tight mb-4">
              Every policy, premium & receipt — under one roof.
            </h1>
            <p className="text-lg opacity-90">
              Track LIC, health & life insurance, FDs and SIPs. Never miss a payment, and let AI summarise your documents for you.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md fade-up">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-12 h-12 rounded-2xl bg-[#4A6741] text-white grid place-items-center">
              <ShieldCheck size={24} />
            </div>
            <div>
              <div className="font-[Manrope] font-bold text-2xl">FamSure</div>
              <div className="text-sm text-[#5C5852]">Family insurance & investments</div>
            </div>
          </div>

          <h2 className="text-3xl font-bold mb-2">Family sign-in</h2>
          <p className="text-[#5C5852] mb-8">Enter your shared family password to continue.</p>

          <form onSubmit={handleSubmit} className="space-y-5" data-testid="login-form">
            <div>
              <Label htmlFor="password" className="text-[#2D2A26] mb-2 block">Family password</Label>
              <div className="relative">
                <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#5C5852]" />
                <Input
                  id="password"
                  data-testid="login-password-input"
                  type="password"
                  placeholder="Enter the shared password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="pl-11 h-12 text-base bg-white border-[#E5E1D8] rounded-xl focus-visible:ring-[#4A6741]"
                  required
                />
              </div>
              <p className="text-xs text-[#5C5852] mt-2">
                Hint: <button type="button" data-testid="login-fill-default" onClick={() => setPassword("family123")} className="font-mono font-semibold text-[#4A6741] underline hover:text-[#3B5234]">family123</button> (tap to fill)
              </p>
            </div>

            <Button
              data-testid="login-submit-btn"
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl text-base bg-[#4A6741] hover:bg-[#3B5234] text-white"
            >
              {loading ? "Signing in…" : "Open Family Vault"}
            </Button>
          </form>

          <p className="text-xs text-[#5C5852] mt-8">
            One login for the whole family. Change the password by editing <span className="font-mono">FAMILY_PASSWORD</span> in backend env.
          </p>
        </div>
      </div>
    </div>
  );
}
