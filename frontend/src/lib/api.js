import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const TOKEN_KEY = "famsure_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY) || "";
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export const api = axios.create({ baseURL: API });
api.interceptors.request.use((config) => {
  const t = getToken();
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

export const login = async (password) => {
  const { data } = await axios.post(`${API}/auth/login`, { password });
  setToken(data.token);
  return data;
};

export const checkAuth = async () => {
  const t = getToken();
  if (!t) return false;
  try {
    await api.get("/auth/check");
    return true;
  } catch {
    clearToken();
    return false;
  }
};

export const CATEGORIES = [
  { key: "LIC", label: "LIC" },
  { key: "Life", label: "Life Insurance" },
  { key: "Medical", label: "Medical / Health" },
  { key: "Vehicle", label: "Vehicle" },
  { key: "Term", label: "Term" },
  { key: "ULIP", label: "ULIP" },
  { key: "MutualFund", label: "Mutual Fund / SIP" },
  { key: "FixedDeposit", label: "Fixed Deposit" },
];

export const FREQUENCIES = ["Monthly", "Quarterly", "Half-Yearly", "Yearly", "One-Time"];

export const formatINR = (n) => {
  if (n === null || n === undefined || isNaN(n)) return "—";
  return "₹" + Number(n).toLocaleString("en-IN");
};

export const downloadCsv = async (path, filename) => {
  const r = await api.get(path, { responseType: "blob" });
  const url = URL.createObjectURL(r.data);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 100);
};

export const daysLabel = (d) => {
  if (d === undefined || d === null) return "—";
  if (d < 0) return `Overdue by ${Math.abs(d)} days`;
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  if (d <= 7) return `In ${d} days`;
  if (d <= 31) return `In ${d} days`;
  return `In ${d} days`;
};
