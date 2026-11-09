import { useEffect, useState } from "react";
import { AppProvider, useApp, useRoute } from "./state.jsx";
import { Icon, Protected, labels } from "./ui.jsx";
import { ReportPage, TrackPage, MyReportsPage } from "./components/Student.jsx";
import { InboxPage, IssuePage } from "./components/Staff.jsx";
import { InsightsPage } from "./components/Insights.jsx";
import { LocationsPage } from "./components/Other.jsx";
import { LoginPage, AccountPage } from "./components/Auth.jsx";
import "./App.css";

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
  let page;
  if (route.path === "/login") page = <LoginPage />;
  else if (route.path === "/account") page = <AccountPage />;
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
        <div className="sidebar-header">
          <a
            className="brand"
            href="#/report"
            onClick={() => setNavOpen(false)}
          >
            <span className="brand-mark">
              U<i />
            </span>
            <span>UFeedback</span>
          </a>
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
              <a
                key={path}
                href={`#${path}`}
                className={active ? "active" : ""}
                aria-current={active ? "page" : undefined}
                onClick={() => setNavOpen(false)}
              >
                <Icon name={icon} />
                {label}
              </a>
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
