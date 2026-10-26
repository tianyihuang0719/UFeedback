import { useEffect, useRef, useState } from "react";
import { api, apiBase } from "../lib/api.js";
import { navigate, useApp } from "../state.jsx";
import {
  Badge,
  ErrorBox,
  formatDate,
  Icon,
  PageTitle,
  useLoad,
  Empty,
} from "../ui.jsx";

export function LoginPage() {
  const { signIn, meta, notify } = useApp();
  const [register, setRegister] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState("");
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const value = await api(register ? "/auth/register" : "/auth/login", {
        method: "POST",
        body: { email, password, ...(register ? { displayName: name } : {}) },
      });
      signIn(value);
      notify(
        `Welcome${value.user.displayName ? `, ${value.user.displayName}` : ""}.`,
      );
      navigate(value.user.role === "student" ? "/my" : "/staff");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout">
      <form className="panel auth-form" onSubmit={submit}>
        <h1>{register ? "Create account" : "Sign in"}</h1>
        {register && (
          <label>
            Your name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={80}
              required
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            maxLength={254}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={register ? "new-password" : "current-password"}
            minLength={register ? 12 : undefined}
            maxLength={128}
            required
          />
          {register && (
            <span className="field-meta">Use at least 12 characters.</span>
          )}
        </label>
        <ErrorBox error={error} />
        <button className="primary wide" disabled={busy}>
          {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
        </button>
        {meta?.features.oidc && (
          <a className="secondary wide" href={`${apiBase}/auth/oidc/start`}>
            Continue with {meta.features.oidcLabel}
          </a>
        )}
        <button
          className="text-button wide"
          type="button"
          onClick={() => {
            setRegister(!register);
            setError(null);
          }}
        >
          {register
            ? "Already have an account? Sign in"
            : "New here? Create an account"}
        </button>
        <p className="helper">
          Staff access is assigned by an administrator.{" "}
          <a href="#/report">Continue without signing in</a>.
        </p>
      </form>
    </div>
  );
}

export function OIDCCallbackPage({ route }) {
  const { signIn } = useApp();
  const started = useRef(false);
  const [error, setError] = useState(null);
  const code = route.query.get("code");
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}#/auth/callback`,
    );
    api("/auth/oidc/exchange", { method: "POST", body: { code } })
      .then((value) => {
        signIn(value);
        navigate(value.user.role === "student" ? "/my" : "/staff");
      })
      .catch(setError);
  }, [code]);
  return (
    <section className="panel narrow">
      <h2>Completing sign-in…</h2>
      <ErrorBox error={error} />
      {error && <a href="#/login">Try signing in again</a>}
    </section>
  );
}

export function LocationsPage() {
  const result = useLoad("/locations", { public: true });
  return (
    <div className="qr-page">
      <PageTitle
        eyebrow="FEEDBACK STARTS HERE"
        title="Campus locations"
        action={
          <button className="secondary no-print" onClick={() => window.print()}>
            Print QR codes
          </button>
        }
      >
        Scan a code to open the feedback form with the location already
        selected.
      </PageTitle>
      <ErrorBox error={result.error} />
      <div className="qr-grid">
        {result.data?.items.map((location) => (
          <section className="panel qr-card" key={location.id}>
            <p className="eyebrow">{location.building}</p>
            <h2>{location.name}</h2>
            <img
              src={`${apiBase}/locations/${encodeURIComponent(location.id)}/qr`}
              width="220"
              height="220"
              alt={`Feedback QR code for ${location.name}`}
            />
            <strong>Scan to report an issue.</strong>
            <a
              className="secondary no-print"
              href={`#/report?location=${encodeURIComponent(location.id)}`}
            >
              Report at this location <Icon name="arrow" size={16} />
            </a>
            <a
              className="text-button no-print"
              download={`UFeedback-${location.id}.svg`}
              href={`${apiBase}/locations/${encodeURIComponent(location.id)}/qr`}
            >
              Download QR code
            </a>
          </section>
        ))}
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const { token, notify } = useApp();
  const result = useLoad("/staff/notifications");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  async function process() {
    setBusy(true);
    setError(null);
    try {
      const value = await api("/staff/notifications/process", {
        method: "POST",
        token,
        body: {},
      });
      notify(
        `${value.preview} local previews, ${value.sent} emails sent, ${value.blocked} blocked, ${value.failed} failed.`,
      );
      result.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  async function retry(id) {
    try {
      await api(`/staff/notifications/${id}/retry`, {
        method: "POST",
        token,
        body: {},
      });
      result.reload();
    } catch (e) {
      setError(e);
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="KEEP THE LOOP CLOSED"
        title="Notification outbox"
        action={
          <button className="secondary" disabled={busy} onClick={process}>
            {busy ? "Processing…" : "Process pending updates"}
          </button>
        }
      >
        Email updates are queued only for signed-in reporters who opted in.
      </PageTitle>
      <div className="info-box">
        {result.data?.mode === "smtp_allowlist"
          ? "Email delivery is restricted to configured test recipients."
          : "Local preview only. No email is sent."}
      </div>
      <ErrorBox error={error || result.error} />
      <section className="panel">
        {result.data?.items.length ? (
          result.data.items.map((item) => (
            <div className="report-link" key={item.id}>
              <div>
                <a href={`#/staff/issues/${item.issueId}`}>
                  Issue #{item.issueId.slice(0, 8)}
                </a>
                <small>
                  {formatDate(item.createdAt)} · {item.attempts} attempts
                  {item.errorCode
                    ? ` · ${item.errorCode.replaceAll("_", " ").toLowerCase()}`
                    : ""}
                </small>
              </div>
              <Badge value={item.status} />
              {["failed", "blocked"].includes(item.status) && (
                <button className="text-button" onClick={() => retry(item.id)}>
                  Retry
                </button>
              )}
            </div>
          ))
        ) : (
          <Empty title="No notification requests yet">
            Opted-in reporters create an outbox entry when staff share an
            update.
          </Empty>
        )}
      </section>
    </>
  );
}
