import { useEffect } from "react";
import { AppProvider, useApp, useRoute } from "./state.jsx";
import { Icon, Protected, labels } from "./ui.jsx";
import { ReportPage, TrackPage, MyReportsPage } from "./pages/Student.jsx";
import { InboxPage, IssuePage } from "./pages/Staff.jsx";
import { InsightsPage } from "./pages/Insights.jsx";
import {
  LoginPage,
  OIDCCallbackPage,
  LocationsPage,
  NotificationsPage,
} from "./pages/Other.jsx";
import "./App.css";

function Workspace() {
  const { user, meta, signOut } = useApp();
  const route = useRoute();
  const staff = user && ["staff", "admin"].includes(user.role);
  const nav = [
    ["/report", "report", "New feedback"],
    ["/my", "clock", "My reports"],
    ...(staff
      ? [
          ["/staff", "inbox", "Triage inbox"],
          ["/insights", "chart", "Insights"],
          ["/notifications", "bell", "Notifications"],
        ]
      : []),
    ["/locations", "pin", "Location QR codes"],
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
  let page;
  if (route.path === "/login") page = <LoginPage />;
  else if (route.path === "/auth/callback")
    page = <OIDCCallbackPage route={route} />;
  else if (route.path === "/my") page = <MyReportsPage />;
  else if (route.path.startsWith("/track/"))
    page = (
      <TrackPage key={route.path} id={route.path.split("/")[2]} route={route} />
    );
  else if (route.path === "/staff")
    page = (
      <Protected>
        <InboxPage />
      </Protected>
    );
  else if (route.path.startsWith("/staff/issues/"))
    page = (
      <Protected>
        <IssuePage key={route.path} id={route.path.split("/")[3]} />
      </Protected>
    );
  else if (route.path === "/insights")
    page = (
      <Protected>
        <InsightsPage />
      </Protected>
    );
  else if (route.path === "/notifications")
    page = (
      <Protected>
        <NotificationsPage />
      </Protected>
    );
  else if (route.path === "/locations") page = <LocationsPage />;
  else if (route.path === "/report") page = <ReportPage route={route} />;
  else
    page = (
      <div className="panel">
        <h1>Page not found</h1>
        <a href="#/report">Go to feedback</a>
      </div>
    );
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
        <a className="brand" href="#/report">
          <span className="brand-mark">
            U<i />
          </span>
          <span>UFeedback</span>
        </a>
        <div className="sidebar-label">YOUR WORKSPACE</div>
        <nav aria-label="Main navigation">
          {nav.map(([path, icon, label]) => {
            const active =
              route.path === path ||
              (path === "/staff" && route.path.startsWith("/staff/")) ||
              (path === "/my" && route.path.startsWith("/track/"));
            return (
              <a
                key={path}
                href={`#${path}`}
                className={active ? "active" : ""}
                aria-current={active ? "page" : undefined}
              >
                <Icon name={icon} />
                {label}
                {path === "/report" && <span className="nav-plus">+</span>}
              </a>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="connection-note">
            <span className={meta ? "online" : "offline"} />
            <div>
              <b>{meta ? "Workspace ready" : "Connecting…"}</b>
              <small>
                {meta?.features.aiTriage
                  ? "AI-assisted triage"
                  : meta
                    ? "Staff review available"
                    : "Waiting for server"}
              </small>
            </div>
          </div>
        </div>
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
              <a className="secondary small-button" href="#/login">
                Sign in
              </a>
            )}
          </div>
        </header>
        <main id="main-content" className="content" tabIndex={-1}>
          {page}
        </main>
      </div>
    </div>
  );
}
export default function App() {
  return (
    <AppProvider>
      <Workspace />
    </AppProvider>
  );
}
