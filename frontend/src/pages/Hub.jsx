import { Link } from "react-router-dom";
import { ShieldCheck, Home, Car, GraduationCap, Plane, FileText, ArrowRight, Lock } from "lucide-react";

const modules = [
  { key: "insurance", title: "Insurance & Investments", desc: "LIC, mediclaim, FDs, SIPs · reminders, AI summaries, ledger", icon: ShieldCheck, to: "/dashboard", live: true, color: "#4A6741" },
  { key: "home", title: "Home Manager", desc: "Appliances, warranties, service contacts, bills", icon: Home, to: "#", live: false, color: "#C77B31" },
  { key: "vehicles", title: "Vehicles", desc: "RC, insurance, PUC, service history", icon: Car, to: "#", live: false, color: "#3E7B52" },
  { key: "education", title: "School & Education", desc: "Fee schedule, certificates, exam dates", icon: GraduationCap, to: "#", live: false, color: "#7B5BA1" },
  { key: "travel", title: "Travel & IDs", desc: "Passport, visa, tickets, vaccination", icon: Plane, to: "#", live: false, color: "#1F6F8B" },
  { key: "docs", title: "Family Documents", desc: "Aadhaar, PAN, marksheets, agreements", icon: FileText, to: "#", live: false, color: "#8C5A1E" },
];

export default function Hub() {
  return (
    <div className="min-h-screen grain-bg p-6 lg:p-12">
      <div className="max-w-6xl mx-auto fade-up">
        <div className="text-sm text-[#5C5852] tracking-wide uppercase mb-2">House of PSP</div>
        <h1 className="text-4xl sm:text-5xl font-bold mb-3">Welcome home 👋</h1>
        <p className="text-[#5C5852] text-lg mb-10 max-w-2xl">One app for everything your family manages. Pick a department to open.</p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 stagger">
          {modules.map(m => {
            const Icon = m.icon;
            const Card = (
              <div className={`lift-card rounded-2xl border border-[#E5E1D8] bg-white p-6 h-full ${m.live ? "" : "opacity-70"}`}>
                <div className="w-12 h-12 rounded-xl text-white grid place-items-center mb-5" style={{ background: m.color }}>
                  <Icon size={22}/>
                </div>
                <h3 className="text-xl font-bold mb-1.5 flex items-center gap-2">{m.title}
                  {!m.live && <Lock size={14} className="text-[#A09B92]"/>}
                </h3>
                <p className="text-sm text-[#5C5852] mb-5">{m.desc}</p>
                <div className="text-sm font-semibold flex items-center gap-1" style={{ color: m.live ? m.color : "#A09B92" }}>
                  {m.live ? "Open" : "Coming soon"} {m.live && <ArrowRight size={14}/>}
                </div>
              </div>
            );
            return m.live
              ? <Link key={m.key} to={m.to} data-testid={`module-${m.key}`}>{Card}</Link>
              : <div key={m.key} data-testid={`module-${m.key}`}>{Card}</div>;
          })}
        </div>
      </div>
    </div>
  );
}
