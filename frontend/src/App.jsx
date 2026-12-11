import { useEffect, useState } from "react";
import {
  HashRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useParams,
} from "react-router-dom";
import { AppProvider, useApp, useRoute } from "./state.jsx";
import { Icon, Protected, labels } from "./ui.jsx";
import { ReportPage, TrackPage, MyReportsPage } from "./components/Student.jsx";
import { InboxPage, IssuePage } from "./components/Staff.jsx";
import { InsightsPage } from "./components/Insights.jsx";
import { LocationsPage } from "./components/Other.jsx";
import { LoginPage, AccountPage } from "./components/Auth.jsx";
import "./App.css";
import { isResourceId } from "./lib/ids.js";

function Workspace() {
  const { user, signOut } = useApp();
  const route = useRoute();
  const [navOpen, setNavOpen] = useState(false);
  const staff = user && ["staff", "admin"].includes(user.role);
  const nav = [
    ["/report", "report", "New feedback"],
    ["/my", "clock", "My reports"],
    ...(staff
      ? [
          ["/staff", "inbox", "Triage inbox"],
          ["/insights", "chart", "Insights"],
        ]
      : []),
    ["/locations", "pin", "Location QR codes"],
    ...(user ? [["/account", "shield", "Account"]] : []),
  ];
  const title = route.path.startsWith("/staff")
    ? "Staff workspace"
    : route.path === "/insights"
      ? "Insights"
      : route.path === "/notifications"
        ? "Notifications"
        : "Campus feedback";
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `${title} · UFeedback`;
  }, [route.path, title]);
  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
          document.getElementById("main-content")?.scrollIntoView();
        }}
      >
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="sidebar-header">
          <Link
            className="brand"
            to="/report"
            onClick={() => setNavOpen(false)}
          >
            <span className="brand-mark">
              U<i />
            </span>
            <span>UFeedback</span>
          </Link>
          <button
            className="nav-toggle"
            type="button"
            aria-label={navOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={navOpen}
            aria-controls="primary-navigation"
            onClick={() => setNavOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
        <nav
          id="primary-navigation"
          className={navOpen ? "is-open" : ""}
          aria-label="Main navigation"
        >
          {nav.map(([path, icon, label]) => {
            const active =
              route.path === path ||
              (path === "/staff" && route.path.startsWith("/staff/")) ||
              (path === "/my" && route.path.startsWith("/track/"));
            return (
              <Link
                key={path}
                to={path}
                className={active ? "active" : ""}
                aria-current={active ? "page" : undefined}
                onClick={() => setNavOpen(false)}
              >
                <Icon name={icon} />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <span className="breadcrumb">
            UFeedback <span>/</span> {title}
          </span>
          <div className="account">
            {user ? (
              <>
                <span className="avatar">
                  {user.displayName.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <strong>{user.displayName}</strong>
                  <small>
                    {user.role === "admin"
                      ? "Administrator"
                      : user.role === "staff"
                        ? `${labels[user.department]} team`
                        : "Student account"}
                  </small>
                </div>
                <button
                  className="icon-button"
                  onClick={signOut}
                  aria-label="Sign out"
                >
                  <Icon name="logout" size={18} />
                </button>
              </>
            ) : (
              <Link className="secondary small-button" to="/login">
                Sign in
              </Link>
            )}
          </div>
        </header>
        <main id="main-content" className="content" tabIndex={-1}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/my" element={<MyReportsPage />} />
            <Route path="/track/:id" element={<TrackRoute route={route} />} />
            <Route
              path="/staff"
              element={
                <Protected>
                  <InboxPage />
                </Protected>
              }
            />
            <Route
              path="/staff/issues/:id"
              element={
                <Protected>
                  <IssueRoute />
                </Protected>
              }
            />
            <Route
              path="/insights"
              element={
                <Protected>
                  <InsightsPage />
                </Protected>
              }
            />
            <Route path="/locations" element={<LocationsPage />} />
            <Route path="/report" element={<ReportPage route={route} />} />
            <Route path="/" element={<Navigate to="/report" replace />} />
            <Route
              path="*"
              element={
                <div className="panel">
                  <h1>Page not found</h1>
                  <Link to="/report">Go to feedback</Link>
                </div>
              }
            />
          </Routes>
        </main>
        <footer className="app-footer no-print">
          <span>UFeedback · Team 09 · UW Campus Feedback</span>
        </footer>
      </div>
    </div>
  );
}
function TrackRoute({ route }) {
  const { id } = useParams();
  if (!isResourceId(id)) return <Navigate to="/report" replace />;
  return <TrackPage key={id} id={id} route={route} />;
}

function IssueRoute() {
  const { id } = useParams();
  if (!isResourceId(id)) return <Navigate to="/staff" replace />;
  return <IssuePage key={id} id={id} />;
}

export default function App() {
  return (
    <HashRouter>
      <AppProvider>
        <Workspace />
      </AppProvider>
    </HashRouter>
  );
}
