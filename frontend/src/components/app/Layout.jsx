import { Link, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, FileText, LogOut, Plus, ShieldCheck, Receipt, Settings as SettingsIcon } from "lucide-react";
import { clearToken } from "@/lib/api";

const navItems = [
  { to: "/hub", label: "← House of PSP", icon: LayoutDashboard, testid: "nav-hub" },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, testid: "nav-dashboard" },
  { to: "/policies", label: "Policies", icon: FileText, testid: "nav-policies" },
  { to: "/ledger", label: "Payments", icon: Receipt, testid: "nav-ledger" },
  { to: "/settings", label: "Settings", icon: SettingsIcon, testid: "nav-settings" },
];

export default function Layout({ children }) {
  const navigate = useNavigate();
  const handleLogout = () => {
    clearToken();
    navigate("/login");
  };
  return (
    <div className="min-h-screen grain-bg flex">
      <aside className="hidden lg:flex flex-col w-64 border-r border-[#E5E1D8] bg-white/70 backdrop-blur-md">
        <div className="px-6 py-7 border-b border-[#E5E1D8]">
          <Link to="/" className="flex items-center gap-2.5" data-testid="brand-link">
            <div className="w-9 h-9 rounded-xl bg-[#4A6741] text-white grid place-items-center">
              <ShieldCheck size={20} strokeWidth={2.2} />
            </div>
            <div>
              <div className="font-[Manrope] font-bold text-lg text-[#2D2A26] leading-none">House of PSP</div>
              <div className="text-xs text-[#5C5852] mt-1">Family manager</div>
            </div>
          </Link>
        </div>
        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map(({ to, label, icon: Icon, testid }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              data-testid={testid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium transition-colors ${
                  isActive
                    ? "bg-[#4A6741] text-white"
                    : "text-[#2D2A26] hover:bg-[#F4F1E9]"
                }`
              }
            >
              <Icon size={20} strokeWidth={2.1} />
              {label}
            </NavLink>
          ))}
          <Link
            to="/policies/new"
            data-testid="nav-add-policy"
            className="mt-3 flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium bg-[#E8B059] text-[#2D2A26] hover:bg-[#D69F4C] transition-colors"
          >
            <Plus size={20} strokeWidth={2.2} />
            Add Policy
          </Link>
        </nav>
        <div className="p-4 border-t border-[#E5E1D8]">
          <button
            data-testid="logout-btn"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[#5C5852] hover:bg-[#F4F1E9] transition-colors"
          >
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="lg:hidden border-b border-[#E5E1D8] bg-white/80 backdrop-blur-md px-5 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2" data-testid="brand-link-mobile">
            <div className="w-8 h-8 rounded-lg bg-[#4A6741] text-white grid place-items-center">
              <ShieldCheck size={18} />
            </div>
            <span className="font-[Manrope] font-bold text-lg">House of PSP</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/policies" data-testid="nav-policies-mobile" className="px-3 py-2 rounded-lg text-sm font-medium hover:bg-[#F4F1E9]">Policies</Link>
            <Link to="/policies/new" data-testid="nav-add-mobile" className="px-3 py-2 rounded-lg text-sm font-medium bg-[#4A6741] text-white">Add</Link>
            <button data-testid="logout-mobile" onClick={handleLogout} className="p-2 rounded-lg hover:bg-[#F4F1E9]"><LogOut size={18} /></button>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
