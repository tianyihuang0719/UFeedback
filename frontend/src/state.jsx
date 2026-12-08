import { createContext, useContext, useEffect, useState, useRef } from "react";
import {
  useLocation,
  useNavigate as useRouterNavigate,
} from "react-router-dom";
import { api } from "./lib/api.js";

const Context = createContext(null);
function read(storage, key, fallback) {
  try {
    return JSON.parse(storage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}
let memoryReports = [];
export function savedReports() {
  try {
    return read(localStorage, "ufeedback.reports", memoryReports);
  } catch {
    return memoryReports;
  }
}
export function saveReport(value) {
  memoryReports = [
    value,
    ...savedReports().filter((r) => r.id !== value.id),
  ].slice(0, 100);
  try {
    localStorage.setItem("ufeedback.reports", JSON.stringify(memoryReports));
  } catch {}
}
export function removeSavedReport(id) {
  memoryReports = savedReports().filter((report) => report.id !== id);
  try {
    localStorage.setItem("ufeedback.reports", JSON.stringify(memoryReports));
  } catch {}
}
export function clearSavedReports() {
  memoryReports = [];
  try {
    localStorage.removeItem("ufeedback.reports");
  } catch {}
}
export function useRoute() {
  const location = useLocation();
  return {
    path: location.pathname === "/" ? "/report" : location.pathname,
    query: new URLSearchParams(location.search),
  };
}
export function AppProvider({ children }) {
  const navigate = useRouterNavigate();
  const [session, setSession] = useState(() => {
    let value = null;
    try {
      value = read(sessionStorage, "ufeedback.session", null);
    } catch {}
    return value && Date.parse(value.expiresAt) > Date.now() ? value : null;
  });
  const [meta, setMeta] = useState(null);
  const currentSession = useRef(session);
  const [notice, setNotice] = useState(null);
  function notify(message, type = "success") {
    setNotice({ message, type });
  }
  function signIn({ recoveryCode, ...value }) {
    try {
      sessionStorage.setItem("ufeedback.session", JSON.stringify(value));
    } catch {}
    setSession(value);
    currentSession.current = value;
  }
  function clear() {
    try {
      sessionStorage.removeItem("ufeedback.session");
    } catch {}
    setSession(null);
    currentSession.current = null;
  }
  useEffect(() => {
    const expired = (event) => {
      if (
        event.detail?.token &&
        event.detail.token !== currentSession.current?.token
      )
        return;
      clear();
      setNotice({
        message: "Your session expired. Sign in again to continue.",
        type: "error",
      });
    };
    window.addEventListener("ufeedback:session-expired", expired);
    api("/meta")
      .then(setMeta)
      .catch(() =>
        setNotice({
          message:
            "The server is unavailable. Please check the connection and try again.",
          type: "error",
        }),
      );
    return () =>
      window.removeEventListener("ufeedback:session-expired", expired);
  }, []);
  useEffect(() => {
    if (!session?.token) return;
    api("/auth/me", { token: session.token }).catch((error) => {
      if (
        error.status === 401 &&
        session.token === currentSession.current?.token
      )
        clear();
    });
    const remaining = Date.parse(session.expiresAt) - Date.now();
    const timer = setTimeout(clear, Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [session?.token, session?.expiresAt]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 7000);
    return () => clearTimeout(timer);
  }, [notice]);
  async function signOut() {
    try {
      await api("/auth/logout", { method: "POST", token: session?.token });
    } finally {
      clear();
      navigate("/report");
    }
  }
  return (
    <Context.Provider
      value={{
        user: session?.user,
        token: session?.token,
        meta,
        notify,
        signIn,
        signOut,
      }}
    >
      {children}
      {notice && (
        <div
          className={`toast ${notice.type}`}
          role={notice.type === "error" ? "alert" : "status"}
        >
          {notice.message}
          <button
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
export const useApp = () => useContext(Context);
