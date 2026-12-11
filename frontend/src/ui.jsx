import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, photoBlob } from "./lib/api.js";
import { toolUseRows } from "./lib/tools.js";
import { useApp } from "./state.jsx";

export const labels = {
  facilities: "Facilities",
  dining: "Dining",
  events: "Events",
  other: "Other",
  general: "General",
  open: "Open",
  acknowledged: "Acknowledged",
  resolved: "Resolved",
  archived: "Archived",
  needs_review: "Needs review",
  reviewed: "Reviewed",
  urgent: "Urgent",
  normal: "Normal",
  low: "Low",
  cancelled: "Cancelled",
};
export const formatDate = (value) =>
  new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export function Icon({ name, size = 20 }) {
  const paths = {
    report: "M12 5v14m-7-7h14",
    inbox: "M4 4h16v16H4zM4 14h5l2 3h2l2-3h5",
    chart: "M4 20h17M7 16V9m6 7V4m6 12v-5",
    pin: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM12 8v4",
    check: "m5 12 4 4L19 6",
    arrow: "M5 12h14m-5-5 5 5-5 5",
    clock: "M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
    bell: "M6 9a6 6 0 0 1 12 0v6l2 3H4l2-3ZM10 21h4",
    logout: "M9 4H4v16h5m4-12 4 4-4 4m-5-4h13",
    shield: "m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.report} />
    </svg>
  );
}
export function Badge({ value }) {
  return (
    <span className={`badge ${value}`}>
      {labels[value] || value?.replaceAll("_", " ")}
    </span>
  );
}
export function Empty({ title, children }) {
  return (
    <div className="empty">
      <Icon name="inbox" size={30} />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}
export function ErrorBox({ error }) {
  return error ? (
    <div className="error-box" role="alert">
      {error.message || error}
    </div>
  ) : null;
}
export function PageTitle({ title, children, action }) {
  return (
    <div className="page-title">
      <div>
        <h1>{title}</h1>
        {children && <div className="subtitle">{children}</div>}
      </div>
      {action}
    </div>
  );
}
export function useLoad(path, options = {}) {
  const { token } = useApp();
  const [data, setData] = useState(null),
    [error, setError] = useState(null),
    [version, setVersion] = useState(0);
  const [loadedKey, setLoadedKey] = useState(null),
    [errorKey, setErrorKey] = useState(null);
  const auth = options.public ? undefined : token;
  const key = path
    ? `${path}|${auth || ""}|${options.trackingToken || ""}`
    : null;
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let active = true;
    setError(null);
    api(path, {
      token: auth,
      trackingToken: options.trackingToken,
      signal: controller.signal,
    })
      .then((value) => {
        if (active) {
          setData(value);
          setLoadedKey(key);
        }
      })
      .catch((e) => {
        if (active && e.name !== "AbortError") {
          setError(e);
          setErrorKey(key);
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [path, auth, version, options.trackingToken]);
  return {
    data: key && loadedKey === key ? data : null,
    error: key && errorKey === key ? error : null,
    reload: () => setVersion((v) => v + 1),
    loading:
      Boolean(key) &&
      !(loadedKey === key && data) &&
      !(errorKey === key && error),
  };
}
export function Protected({ children }) {
  const { user } = useApp();
  return user && ["staff", "admin"].includes(user.role) ? (
    children
  ) : (
    <Empty title="Staff sign-in required">
      <Link to="/login">Sign in</Link>
    </Empty>
  );
}
export function PhotoGallery({ reportId, trackingToken, version = 0 }) {
  const { token } = useApp();
  const [items, setItems] = useState([]),
    [error, setError] = useState(null);
  useEffect(() => {
    let active = true;
    const urls = [];
    setError(null);
    api(`/reports/${reportId}/photos`, { token, trackingToken })
      .then(async (data) => {
        const values = await Promise.all(
          data.items.map(async (item) => {
            const blob = await photoBlob(item.id, { token, trackingToken });
            const url = URL.createObjectURL(blob);
            urls.push(url);
            return { ...item, url };
          }),
        );
        if (active) setItems(values);
        else urls.forEach(URL.revokeObjectURL);
      })
      .catch((e) => {
        if (active) setError(e);
      });
    return () => {
      active = false;
      urls.forEach(URL.revokeObjectURL);
    };
  }, [reportId, trackingToken, token, version]);
  return (
    <>
      <ErrorBox error={error} />
      {items.length > 0 && (
        <div className="photos">
          {items.map((item) => (
            <a key={item.id} href={item.url} target="_blank" rel="noreferrer">
              <img src={item.url} alt="Attached report photo" />
            </a>
          ))}
        </div>
      )}
    </>
  );
}

export function ToolsUsed({ toolsUsed }) {
  const rows = toolUseRows(toolsUsed);
  if (!rows.length) return null;
  return (
    <details className="tools-used">
      <summary>How this answer was produced</summary>
      <ul>
        {rows.map((row, index) => (
          <li key={index}>
            <code>{row.tool}</code>
            {row.service ? ` → ${row.service}` : ""}{" "}
            <span className="muted">{row.args}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
