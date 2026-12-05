import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const api = axios.create({ baseURL: API_URL + "/api" });

api.interceptors.request.use((c) => {
  const t = localStorage.getItem("token");
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});

api.interceptors.response.use(
  (r) => r,
  (e) => {
    const p = location.pathname;
    if (e.response?.status === 401 && !p.startsWith("/login") && !p.startsWith("/signup")) {
      localStorage.clear();
      location.href = "/login";
    }
    return Promise.reject(e);
  }
);

export const errMsg = (e) => e.response?.data?.message || "Cannot reach the server. Is the backend running on port 5000?";

export default api;
