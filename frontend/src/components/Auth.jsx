import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { useApp } from "../state.jsx";
import { ErrorBox, useLoad, PageTitle } from "../ui.jsx";

function RecoveryCode({ code, onDone }) {
  const [saved, setSaved] = useState(false);
  return (
    <section className="panel auth-form">
      <h1>Save your recovery code</h1>
      <p>
        Use this code to reset your password. It is shown only here. Keep it
        private.
      </p>
      <textarea
        readOnly
        aria-label="Account recovery code"
        value={code}
        rows={3}
        onFocus={(e) => e.target.select()}
      />
      <label className="check-row">
        <input
          type="checkbox"
          checked={saved}
          onChange={(e) => setSaved(e.target.checked)}
        />{" "}
        I saved this code somewhere safe.
      </label>
      <button className="primary wide" disabled={!saved} onClick={onDone}>
        Continue
      </button>
    </section>
  );
}
export function LoginPage() {
  const { signIn } = useApp();
  const navigate = useNavigate();
  const schools = useLoad("/schools", { public: true });
  const [mode, setMode] = useState("login"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null),
    [result, setResult] = useState(null);
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [school, setSchool] = useState(""),
    [code, setCode] = useState("");
  function finish(value) {
    signIn(value);
    navigate(value.user.role === "student" ? "/my" : "/staff");
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const value = await api(
        `/auth/${mode === "register" ? "register" : mode === "recover" ? "recover" : "login"}`,
        {
          method: "POST",
          body: {
            username,
            password,
            ...(mode === "register"
              ? { displayName: name, schoolId: school }
              : {}),
            ...(mode === "recover" ? { recoveryCode: code } : {}),
          },
        },
      );
      setPassword("");
      setCode("");
      if (value.recoveryCode) setResult(value);
      else finish(value);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  function change(next) {
    setMode(next);
    setError(null);
    setPassword("");
  }
  if (result)
    return (
      <div className="auth-layout">
        <RecoveryCode
          code={result.recoveryCode}
          onDone={() => {
            if (result.user) finish(result);
            else {
              setResult(null);
              change("login");
            }
          }}
        />
      </div>
    );
  return (
    <div className="auth-layout">
      <form className="panel auth-form" onSubmit={submit}>
        <h1>
          {mode === "register"
            ? "Create account"
            : mode === "recover"
              ? "Reset password"
              : "Sign in"}
        </h1>
        {mode === "register" && (
          <>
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
            <label>
              School
              <select
                value={school}
                onChange={(e) => setSchool(e.target.value)}
                required
              >
                <option value="">Choose your school</option>
                {schools.data?.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <span className="field-meta">
                Self-declared; no school account required.
              </span>
            </label>
            <ErrorBox error={schools.error} />
          </>
        )}
        <label>
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            pattern="[A-Za-z0-9][A-Za-z0-9_.\-]{2,39}"
            minLength={3}
            maxLength={40}
            required
          />
          {mode === "register" && (
            <span className="field-meta">
              3–40 letters, numbers, dots, underscores or hyphens.
            </span>
          )}
        </label>
        {mode === "recover" && (
          <label>
            Recovery code
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="off"
              required
            />
          </label>
        )}
        <label>
          {mode === "recover" ? "New password" : "Password"}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            minLength={mode === "login" ? undefined : 12}
            maxLength={128}
            required
          />
          {mode !== "login" && (
            <span className="field-meta">Use at least 12 characters.</span>
          )}
        </label>
        <ErrorBox error={error} />
        <button className="primary wide" disabled={busy}>
          {busy
            ? "Please wait…"
            : mode === "register"
              ? "Create account"
              : mode === "recover"
                ? "Reset password"
                : "Sign in"}
        </button>
        <button
          className="text-button wide"
          type="button"
          onClick={() => change(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? "New here? Create an account" : "Back to sign in"}
        </button>
        {mode === "login" && (
          <button
            className="text-button wide"
            type="button"
            onClick={() => change("recover")}
          >
            Forgot password?
          </button>
        )}
        <p className="helper">
          Staff access is assigned by an administrator.{" "}
          <Link to="/report">Continue without signing in</Link>.
        </p>
      </form>
    </div>
  );
}
export function AccountPage() {
  const { user, token, notify } = useApp();
  const schools = useLoad("/schools", { public: true });
  const [password, setPassword] = useState(""),
    [code, setCode] = useState(""),
    [error, setError] = useState(null),
    [busy, setBusy] = useState(false);
  const [username, setUsername] = useState(""),
    [role, setRole] = useState("staff"),
    [department, setDepartment] = useState("facilities");
  if (!user)
    return (
      <section className="panel">
        <Link to="/login">Sign in to view your account</Link>
      </section>
    );
  async function rotate(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const value = await api("/auth/recovery-code", {
        method: "POST",
        token,
        body: { password },
      });
      setPassword("");
      setCode(value.recoveryCode);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  async function grant(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/admin/roles", {
        method: "POST",
        token,
        body: { username, role, ...(role === "staff" ? { department } : {}) },
      });
      notify("Account permissions updated.");
      setUsername("");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  if (code) return <RecoveryCode code={code} onDone={() => setCode("")} />;
  return (
    <>
      <PageTitle title="Account" />
      <section className="panel narrow">
        <h2>{user.username}</h2>
        <p>
          {schools.data?.items.find((s) => s.id === user.schoolId)?.name ||
            user.schoolId}
        </p>
        <p className="helper">Your school is fixed for this account.</p>
        <form className="auth-form" onSubmit={rotate}>
          <h3>Replace recovery code</h3>
          <p className="helper">Your previous code will stop working.</p>
          <label>
            Current password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              maxLength={128}
            />
          </label>
          <button className="secondary" disabled={busy}>
            Generate new code
          </button>
        </form>
        {user.role === "admin" && (
          <form className="auth-form" onSubmit={grant}>
            <h3>School staff access</h3>
            <label>
              Existing username
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </label>
            <label>
              Role
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="staff">Staff</option>
                <option value="student">Student</option>
              </select>
            </label>
            {role === "staff" && (
              <label>
                Department
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                >
                  {["facilities", "dining", "events", "general"].map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
            )}
            <button className="secondary" disabled={busy}>
              Update access
            </button>
          </form>
        )}
        <ErrorBox error={error} />
      </section>
    </>
  );
}
