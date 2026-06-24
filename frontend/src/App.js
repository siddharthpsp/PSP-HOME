import { useEffect, useState } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { checkAuth, getToken } from "@/lib/api";
import Layout from "@/components/app/Layout";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Policies from "@/pages/Policies";
import PolicyForm from "@/pages/PolicyForm";
import PolicyDetail from "@/pages/PolicyDetail";
import Ledger from "@/pages/Ledger";
import Wallet from "@/pages/Wallet";
import Settings from "@/pages/Settings";
import Hub from "@/pages/Hub";

function Protected({ children }) {
  const [state, setState] = useState({ loading: true, ok: false });
  const location = useLocation();
  useEffect(() => {
    if (!getToken()) {
      setState({ loading: false, ok: false });
      return;
    }
    checkAuth().then(ok => setState({ loading: false, ok }));
  }, [location.pathname]);

  if (state.loading) return <div className="p-10 text-[#5C5852]">Loading…</div>;
  if (!state.ok) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Layout>{children}</Layout>;
}

function HubProtected({ children }) {
  const [state, setState] = useState({ loading: true, ok: false });
  const location = useLocation();
  useEffect(() => {
    if (!getToken()) { setState({ loading: false, ok: false }); return; }
    checkAuth().then(ok => setState({ loading: false, ok }));
  }, [location.pathname]);
  if (state.loading) return <div className="p-10 text-[#5C5852]">Loading…</div>;
  if (!state.ok) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Toaster position="top-right" richColors />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/hub" element={<HubProtected><Hub /></HubProtected>} />
          <Route path="/" element={<HubProtected><Hub /></HubProtected>} />
          <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
          <Route path="/policies" element={<Protected><Policies /></Protected>} />
          <Route path="/ledger" element={<Protected><Ledger /></Protected>} />
          <Route path="/wallet" element={<Protected><Wallet /></Protected>} />
          <Route path="/settings" element={<Protected><Settings /></Protected>} />
          <Route path="/policies/new" element={<Protected><PolicyForm /></Protected>} />
          <Route path="/policies/:id" element={<Protected><PolicyDetail /></Protected>} />
          <Route path="/policies/:id/edit" element={<Protected><PolicyForm /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
