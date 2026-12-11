import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { useApp, useRoute } from "../state.jsx";
import {
  Badge,
  Empty,
  ErrorBox,
  formatDate,
  Icon,
  labels,
  PageTitle,
  PhotoGallery,
  useLoad,
  ToolsUsed,
} from "../ui.jsx";

export function InboxPage() {
  const route = useRoute();
  const selectedIssueId = route.query.get("issue");
  const [filters, setFilters] = useState({
      status: "open",
      urgency: "",
      reviewStatus: "",
      category: "",
      q: "",
    }),
    [offset, setOffset] = useState(0);
  const query = new URLSearchParams({
    limit: "25",
    offset: String(offset),
    ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
  });
  const result = useLoad(`/staff/issues?${query}`);
  const items = (result.data?.items || []).filter(
    (item) =>
      !filters.q || item.title.toLowerCase().includes(filters.q.toLowerCase()),
  );
  function filter(key, value) {
    setFilters((v) => ({ ...v, [key]: value }));
    setOffset(0);
  }
  function chooseView(view) {
    setFilters((current) => ({
      ...current,
      status: view === "all" ? "" : "open",
      urgency: view === "urgent" ? "urgent" : "",
      reviewStatus: view === "review" ? "needs_review" : "",
    }));
    setOffset(0);
  }
  const activeView =
    filters.reviewStatus === "needs_review"
      ? "review"
      : filters.urgency === "urgent"
        ? "urgent"
        : filters.status === "open"
          ? "open"
          : "all";
  const activeIssueId = selectedIssueId || items[0]?.id;
  const detail = useLoad(
    activeIssueId ? `/staff/issues/${encodeURIComponent(activeIssueId)}` : null,
  );
  function refreshInbox() {
    result.reload();
    detail.reload();
  }
  return (
    <>
      <PageTitle
        title="Triage inbox"
        action={
          <button className="secondary" onClick={refreshInbox}>
            Refresh
          </button>
        }
      />
      <div className="filter-bar">
        <label className="search-label">
          Search
          <input
            type="search"
            value={filters.q}
            onChange={(e) => filter("q", e.target.value)}
            placeholder="Search issue titles"
          />
        </label>
        {[
          ["status", "Status", ["open", "acknowledged", "resolved"]],
          ["urgency", "Urgency", ["urgent", "normal", "low"]],
          ["reviewStatus", "Review", ["needs_review", "reviewed"]],
          ["category", "Category", ["facilities", "dining", "events", "other"]],
        ].map(([key, title, options]) => (
          <label key={key}>
            {title}
            <select
              value={filters[key]}
              onChange={(e) => filter(key, e.target.value)}
            >
              <option value="">All {title.toLowerCase()}</option>
              {options.map((value) => (
                <option key={value} value={value}>
                  {labels[value]}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <ErrorBox error={result.error} />
      <div className={`staff-inbox ${selectedIssueId ? "has-selection" : ""}`}>
        <section className="panel flush inbox-list">
          <div className="list-heading">
            <b>{result.data?.total ?? "—"} issues</b>
            <span>Urgent first</span>
          </div>
          <div className="inbox-views" aria-label="Issue queue views">
            {[
              ["open", "Open"],
              ["review", "Needs review"],
              ["urgent", "Urgent"],
              ["all", "All"],
            ].map(([value, title]) => (
              <button
                className={activeView === value ? "active" : ""}
                type="button"
                key={value}
                aria-pressed={activeView === value}
                onClick={() => chooseView(value)}
              >
                {title}
              </button>
            ))}
          </div>
          {result.loading ? (
            <p className="loading">Loading inbox…</p>
          ) : items.length ? (
            <div className="issue-table">
              {items.map((item) => (
                <Link
                  className={`issue-row ${activeIssueId === item.id ? "is-active" : ""}`}
                  key={item.id}
                  to={`/staff?issue=${encodeURIComponent(item.id)}`}
                  aria-current={activeIssueId === item.id ? "true" : undefined}
                >
                  <span className={`priority-dot ${item.urgency}`} />
                  <div className="issue-row-main">
                    <b>{item.title}</b>
                    <small>
                      <Icon name="pin" size={13} />
                      {item.location.name} · {labels[item.category]} ·{" "}
                      {item.reportCount} reports
                    </small>
                  </div>
                  <div className="issue-row-badges">
                    <Badge value={item.urgency} />
                    <Badge value={item.status} />
                    {item.reviewStatus === "needs_review" && (
                      <Badge value="needs_review" />
                    )}
                  </div>
                  <small className="issue-date">
                    Reported {formatDate(item.createdAt)}
                  </small>
                  <Icon name="arrow" size={17} />
                </Link>
              ))}
            </div>
          ) : (
            <Empty title="The queue is clear">
              No issues match these filters.
            </Empty>
          )}
          {result.data && (
            <div className="pager">
              <button
                className="secondary"
                disabled={!offset}
                onClick={() => setOffset((v) => v - 25)}
              >
                Previous
              </button>
              <span>
                {result.data.total
                  ? `${offset + 1}–${Math.min(offset + 25, result.data.total)} of ${result.data.total}`
                  : "0 results"}
              </span>
              <button
                className="secondary"
                disabled={offset + 25 >= result.data.total}
                onClick={() => setOffset((v) => v + 25)}
              >
                Next
              </button>
            </div>
          )}
        </section>
        {activeIssueId && (
          <InboxIssuePanel
            result={detail}
            showBack={Boolean(selectedIssueId)}
            onSaved={refreshInbox}
          />
        )}
      </div>
    </>
  );
}

function InboxIssuePanel({ result, showBack, onSaved }) {
  const { token, notify } = useApp();
  const navigate = useNavigate();
  const issue = result.data;
  const ticket = issue?.tickets?.find(
    (item) => item.source === "ai" && item.status !== "cancelled",
  );
  return (
    <section className="panel inbox-detail">
      {showBack && (
        <button
          className="text-button inbox-mobile-back"
          type="button"
          onClick={() => navigate("/staff")}
        >
          ← Back to queue
        </button>
      )}
      <ErrorBox error={result.error} />
      {result.loading || !issue ? (
        <p className="loading">
          {result.error ? "Issue details unavailable." : "Loading issue…"}
        </p>
      ) : (
        <>
          <div className="inbox-issue-heading">
            <div>
              <p className="helper">
                {issue.location.name} · {labels[issue.department]}
              </p>
              <h2>{issue.title}</h2>
            </div>
            <Link className="text-button" to={`/staff/issues/${issue.id}`}>
              Full details <Icon name="arrow" size={15} />
            </Link>
          </div>
          <div className="inline-badges inbox-issue-badges">
            <Badge value={issue.status} />
            <Badge value={issue.urgency} />
            <Badge value={issue.reviewStatus} />
          </div>
          <div className="meta-row inbox-issue-meta">
            <span>{issue.reportCount} reports</span>
            <span>
              Average rating {issue.averageRating?.toFixed(1) ?? "—"}/5
            </span>
          </div>
          <section className="ai-panel inbox-ai-panel">
            <div className="card-top">
              <h3>AI triage</h3>
              <span className="muted">Per-report recommendation</span>
            </div>
            {issue.triageReason ? (
              <p>{issue.triageReason}</p>
            ) : (
              <p className="helper">
                Run AI review on a report to get a routing recommendation.
              </p>
            )}
          </section>
          {ticket && (
            <AiTicketUndo
              ticket={ticket}
              token={token}
              notify={notify}
              onSaved={onSaved}
            />
          )}
          <div className="inbox-reports-heading">
            <h3>Reports</h3>
          </div>
          {issue.reports.map((report) => (
            <article className="inbox-report" key={report.id}>
              <div className="card-top">
                <strong>
                  {report.anonymous
                    ? "Anonymous student"
                    : report.reporter?.displayName || "Student"}
                </strong>
                <span className="inline-badges">
                  {report.archivedAt && <Badge value="archived" />}
                  <span className="rating-chip">{report.rating}/5</span>
                </span>
              </div>
              <p className="pre-wrap">{report.description}</p>
              <small className="muted">{formatDate(report.createdAt)}</small>
              {!report.archivedAt && (
                <ManualReview
                  key={`${report.id}:${JSON.stringify(report.triage)}`}
                  report={report}
                  onSaved={onSaved}
                />
              )}
            </article>
          ))}
        </>
      )}
    </section>
  );
}

function AiTicketUndo({ ticket, token, notify, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function undo() {
    setBusy(true);
    setError(null);
    try {
      await api(`/staff/tickets/${ticket.id}/cancel`, {
        method: "POST",
        token,
        body: { reason: "Undone by staff from AI triage." },
      });
      onSaved();
      notify("AI-created maintenance ticket cancelled.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ai-ticket-note">
      <div>
        <strong>AI created a maintenance ticket</strong>
        <p>{ticket.reason}</p>
      </div>
      <button
        className="text-button"
        type="button"
        disabled={busy || ticket.status === "resolved"}
        onClick={undo}
      >
        {busy ? "Undoing…" : "Undo"}
      </button>
      <ErrorBox error={error} />
    </div>
  );
}

export function IssuePage({ id }) {
  const { token, meta, user, notify } = useApp();
  const result = useLoad(`/staff/issues/${id}`);
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  const issue = result.data;
  async function update(status) {
    setBusy(true);
    setError(null);
    try {
      if (status)
        await api(`/staff/issues/${id}/status`, {
          method: "POST",
          token,
          body: { status, ...(message.trim() ? { message } : {}) },
        });
      else
        await api(`/staff/issues/${id}/updates`, {
          method: "POST",
          token,
          body: { message },
        });
      setMessage("");
      result.reload();
      notify(status ? "Status updated." : "Update shared with reporters.");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Link className="back-link" to="/staff">
        ← Back to inbox
      </Link>
      <ErrorBox error={result.error} />
      {!issue ? (
        <p className="loading">Loading issue…</p>
      ) : (
        <>
          <p className="helper">
            {issue.location.name} · {labels[issue.department]}
          </p>
          <PageTitle title={issue.title}>
            <span className="inline-badges">
              <Badge value={issue.status} />
              <Badge value={issue.urgency} />
              <Badge value={issue.reviewStatus} />
            </span>
          </PageTitle>
          {issue.mergedInto && (
            <div className="info-box">
              This issue was merged.{" "}
              <Link to={`/staff/issues/${issue.mergedInto}`}>
                Open the combined issue
              </Link>
              .
            </div>
          )}
          <div className="detail-layout staff-detail">
            <div>
              <section className="panel ai-panel">
                <div className="card-top">
                  <h2>Review & routing</h2>
                </div>
                <p>{issue.triageReason}</p>
                <div className="meta-row">
                  <span>{issue.reportCount} reports</span>
                  <span>
                    Average rating {issue.averageRating?.toFixed(1) ?? "—"}/5
                  </span>
                </div>
                {!meta?.features.aiTriage && (
                  <p className="helper">
                    AI is not connected. Review manually.
                  </p>
                )}
              </section>
              <section className="panel">
                <h2>Send an update to reporters</h2>
                <p className="helper">Visible to all reporters.</p>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={2000}
                  placeholder="Share progress or the outcome."
                  aria-label="Public update message"
                />
                <ErrorBox error={error} />
                <div className="action-row">
                  <button
                    className="primary"
                    disabled={busy || !message.trim()}
                    onClick={() => update(null)}
                  >
                    Send update
                  </button>
                  {issue.status === "open" && (
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => update("acknowledged")}
                    >
                      Acknowledge issue
                    </button>
                  )}
                  {issue.status === "acknowledged" && (
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => update("resolved")}
                    >
                      Mark resolved
                    </button>
                  )}
                  {issue.status !== "open" && (
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() => update("open")}
                    >
                      Reopen issue
                    </button>
                  )}
                </div>
              </section>
              <section className="panel">
                <h2>
                  Reports <span className="count">{issue.reportCount}</span>
                </h2>
                {issue.reports.map((report) => (
                  <div className="staff-report" key={report.id}>
                    <div className="card-top">
                      <strong>
                        {report.anonymous
                          ? "Anonymous student"
                          : report.reporter?.displayName || "Student"}
                      </strong>
                      <span className="inline-badges">
                        {report.archivedAt && <Badge value="archived" />}
                        <span className="rating-chip">{report.rating}/5</span>
                      </span>
                    </div>
                    <p className="pre-wrap">{report.description}</p>
                    <small className="muted">
                      {formatDate(report.createdAt)}
                    </small>
                    <PhotoGallery reportId={report.id} />
                    {!report.archivedAt && (
                      <ManualReview report={report} onSaved={result.reload} />
                    )}
                  </div>
                ))}
              </section>
              <section className="panel">
                <h2>Updates & audit trail</h2>
                {issue.updates.map((item) => (
                  <div className="update" key={item.id}>
                    <p className="pre-wrap">{item.message}</p>
                    <small>{formatDate(item.createdAt)}</small>
                  </div>
                ))}
                <details>
                  <summary>
                    View internal audit history ({issue.history.length})
                  </summary>
                  <div className="audit-list">
                    {issue.history.map((item) => (
                      <div key={item.id}>
                        <strong>{item.event.replaceAll("_", " ")}</strong>
                        <small>{formatDate(item.createdAt)}</small>
                        {item.event.includes("status") && (
                          <p>
                            {item.fromStatus || "—"} → {item.toStatus}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </details>
              </section>
            </div>
            <aside>
              <IssueSettings issue={issue} onSaved={result.reload} />
              <Tickets issue={issue} onSaved={result.reload} />
              <MergePanel issue={issue} />
            </aside>
          </div>
        </>
      )}
    </>
  );
}

function IssueSettings({ issue, onSaved }) {
  const { token, user, notify } = useApp();
  const staff = useLoad("/staff/users");
  const [form, setForm] = useState({}),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  useEffect(
    () =>
      setForm({
        title: issue.title,
        category: issue.category,
        urgency: issue.urgency,
        triageReason: issue.triageReason,
        assigneeId: issue.assigneeId || "",
        publicVisible: issue.publicVisible,
      }),
    [issue],
  );
  const canAssign = (person, category) =>
    person.role === "admin" ||
    person.department === (category === "other" ? "general" : category);
  const assignees = (staff.data?.items || []).filter((person) =>
    canAssign(person, form.category || issue.category),
  );
  function change(key, value) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "category" && current.assigneeId) {
        const assigned = staff.data?.items.find(
          (person) => person.id === current.assigneeId,
        );
        if (!assigned || !canAssign(assigned, value)) next.assigneeId = "";
      }
      return next;
    });
  }
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/staff/issues/${issue.id}`, {
        method: "PATCH",
        token,
        body: { ...form, assigneeId: form.assigneeId || null },
      });
      onSaved();
      notify("Issue details saved.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel settings-form" onSubmit={submit}>
      <h3>Issue details</h3>
      <label>
        Title
        <input
          value={form.title || ""}
          maxLength={160}
          onChange={(e) => change("title", e.target.value)}
          required
        />
      </label>
      <label>
        Category
        <select
          value={form.category || issue.category}
          onChange={(e) => change("category", e.target.value)}
        >
          {["facilities", "dining", "events", "other"].map((value) => (
            <option
              key={value}
              value={value}
              disabled={user.role !== "admin" && value !== issue.category}
            >
              {labels[value]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Urgency
        <select
          value={form.urgency || issue.urgency}
          onChange={(e) => change("urgency", e.target.value)}
        >
          {["low", "normal", "urgent"].map((value) => (
            <option key={value} value={value}>
              {labels[value]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Assign to
        <select
          value={form.assigneeId || ""}
          onChange={(e) => change("assigneeId", e.target.value)}
        >
          <option value="">Unassigned</option>
          {assignees.map((value) => (
            <option key={value.id} value={value.id}>
              {value.displayName} · {labels[value.department] || "Admin"}
            </option>
          ))}
        </select>
      </label>
      <label>
        Routing reason
        <textarea
          value={form.triageReason || ""}
          maxLength={500}
          rows={3}
          onChange={(e) => change("triageReason", e.target.value)}
          required
        />
      </label>
      <label className="check-row">
        <input
          type="checkbox"
          checked={!!form.publicVisible}
          onChange={(e) => change("publicVisible", e.target.checked)}
        />
        <span>
          Share as a similar open issue
          <small>
            The title will be visible to other students. Remove private
            information first.
          </small>
        </span>
      </label>
      <ErrorBox error={error} />
      <button className="secondary wide" disabled={busy}>
        Save details
      </button>
    </form>
  );
}

function ManualReview({ report, onSaved }) {
  const { token, meta, user, notify } = useApp();
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  const [form, setForm] = useState(() => ({
    category: report.triage?.category || report.category,
    subcategory: report.triage?.subcategory || "general",
    sentiment: report.triage?.sentiment || "neutral",
    urgency: report.triage?.urgency || "normal",
    reason: report.triage?.reason || "",
    needsReview: report.triage?.needsReview || false,
  }));
  const change = (key, value) => setForm((v) => ({ ...v, [key]: value }));
  function cancelEdit() {
    setForm({
      category: report.triage?.category || report.category,
      subcategory: report.triage?.subcategory || "general",
      sentiment: report.triage?.sentiment || "neutral",
      urgency: report.triage?.urgency || "normal",
      reason: report.triage?.reason || "",
      needsReview: report.triage?.needsReview || false,
    });
    setError(null);
    setOpen(false);
  }
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/staff/reports/${report.id}/triage`, {
        method: "POST",
        token,
        body: form,
      });
      setOpen(false);
      onSaved();
      notify("Report review saved.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  async function runAI() {
    setBusy(true);
    setError(null);
    try {
      const result = await api(`/staff/reports/${report.id}/ai`, {
        method: "POST",
        token,
        body: {},
      });
      onSaved();
      notify(
        result.ticket
          ? "AI review completed; a maintenance ticket is linked to this report."
          : "AI review completed; no maintenance ticket was created.",
      );
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="manual-review">
      <div className="action-row">
        <Badge value={report.triageStatus} />
        <button
          className="text-button"
          type="button"
          onClick={() => (open ? cancelEdit() : setOpen(true))}
        >
          {open ? "Cancel editing" : "Edit labels"}
        </button>
        <button
          className="text-button"
          type="button"
          disabled={
            busy ||
            !meta?.features.aiTriage ||
            report.triage?.source === "staff"
          }
          onClick={runAI}
        >
          {busy ? "Working…" : "Run AI review"}
        </button>
      </div>
      <ErrorBox error={error} />
      {report.triage && (
        <div className="triage-result">
          <div className="triage-result-top">
            <Badge value={report.triageStatus} />
            <span>{report.triage.source === "ai" ? "AI generated" : "Staff"}</span>
          </div>
          <dl className="triage-fields">
            <div>
              <dt>Category</dt>
              <dd>{labels[report.triage.category]}</dd>
            </div>
            <div>
              <dt>Sentiment</dt>
              <dd>{report.triage.sentiment}</dd>
            </div>
            <div>
              <dt>Urgency</dt>
              <dd>{labels[report.triage.urgency]}</dd>
            </div>
            <div>
              <dt>Subcategory</dt>
              <dd>{report.triage.subcategory}</dd>
            </div>
            <div className="triage-reason">
              <dt>Reason</dt>
              <dd>{report.triage.reason}</dd>
            </div>
          </dl>
          {report.triage.source === "ai" && <ToolsUsed toolsUsed={report.triage.toolsUsed} />}
        </div>
      )}
      {open && (
        <form className="review-form" onSubmit={submit}>
          <div className="form-grid">
            <label>
              Category
              <select
                value={form.category}
                onChange={(e) => change("category", e.target.value)}
              >
                {["facilities", "dining", "events", "other"].map((value) => (
                  <option
                    key={value}
                    value={value}
                    disabled={
                      user.role !== "admin" && value !== report.category
                    }
                  >
                    {labels[value]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Subcategory
              <input
                value={form.subcategory}
                onChange={(e) => change("subcategory", e.target.value)}
                maxLength={80}
                required
              />
            </label>
            <label>
              Sentiment
              <select
                value={form.sentiment}
                onChange={(e) => change("sentiment", e.target.value)}
              >
                {["negative", "neutral", "positive"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label>
              Urgency
              <select
                value={form.urgency}
                onChange={(e) => change("urgency", e.target.value)}
              >
                {["low", "normal", "urgent"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Reason
            <textarea
              value={form.reason}
              onChange={(e) => change("reason", e.target.value)}
              maxLength={500}
              required
            />
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={form.needsReview}
              onChange={(e) => change("needsReview", e.target.checked)}
            />
            <span>Keep in needs-review queue</span>
          </label>
          <div className="review-form-actions">
            <button className="primary" disabled={busy}>
              Save review
            </button>
            <button
              className="secondary"
              type="button"
              disabled={busy}
              onClick={cancelEdit}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function Tickets({ issue, onSaved }) {
  const { token, notify } = useApp();
  const [reason, setReason] = useState(""),
    [cancelId, setCancelId] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  const active = issue.tickets.find((item) => item.status !== "cancelled");
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(
        cancelId
          ? `/staff/tickets/${cancelId}/cancel`
          : `/staff/issues/${issue.id}/tickets`,
        { method: "POST", token, body: { reason } },
      );
      setReason("");
      setCancelId(null);
      onSaved();
      notify(
        cancelId
          ? "Ticket cancelled; audit record retained."
          : "Maintenance ticket created.",
      );
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h3>Maintenance tickets</h3>
      {issue.tickets.map((item) => (
        <div className="ticket" key={item.id}>
          <div className="card-top">
            <code>#{item.id.slice(0, 8)}</code>
            <Badge value={item.status} />
          </div>
          <p>{item.reason}</p>
          <small>
            {item.source === "ai" ? "Created by AI" : "Created by staff"}
          </small>
          {!["resolved", "cancelled"].includes(item.status) && (
            <button
              className="text-button danger"
              onClick={() => {
                setCancelId(item.id);
                setReason("");
              }}
            >
              Cancel ticket
            </button>
          )}
        </div>
      ))}
      {((!active &&
        issue.category === "facilities" &&
        issue.status !== "resolved") ||
        cancelId) && (
        <form onSubmit={send}>
          <label>
            {cancelId ? "Reason for cancellation" : "Reason for maintenance"}
            <textarea
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
              required
              rows={2}
            />
          </label>
          <button className="secondary wide" disabled={busy}>
            {cancelId ? "Confirm cancellation" : "Create internal ticket"}
          </button>
          {cancelId && (
            <button
              className="text-button"
              type="button"
              onClick={() => setCancelId(null)}
            >
              Keep ticket
            </button>
          )}
        </form>
      )}
      {!issue.tickets.length && issue.category !== "facilities" && (
        <p className="helper">
          Maintenance tickets are available for facilities issues.
        </p>
      )}
      <ErrorBox error={error} />
    </section>
  );
}

function MergePanel({ issue }) {
  const { token, notify } = useApp();
  const navigate = useNavigate();
  const candidates = useLoad(
    `/staff/issues?locationId=${encodeURIComponent(issue.location.id)}&limit=100`,
  );
  const [target, setTarget] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  const items = (candidates.data?.items || []).filter(
    (item) =>
      item.id !== issue.id &&
      item.department === issue.department &&
      item.status !== "resolved",
  );
  async function merge(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api(`/staff/issues/${issue.id}/merge`, {
        method: "POST",
        token,
        body: { targetIssueId: target },
      });
      notify(
        "Issues combined. Existing reports and audit records are retained.",
      );
      navigate(`/staff/issues/${result.issueId}`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <details>
        <summary>Merge a duplicate</summary>
        <p className="helper">
          Move these reports to the selected issue. Duplicate tickets will be
          cancelled; history is retained.
        </p>
        <form onSubmit={merge}>
          <label>
            Keep this target issue
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              required
            >
              <option value="">Choose an issue</option>
              {items.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <ErrorBox error={error} />
          <button className="secondary wide" disabled={busy || !target}>
            Merge into selected issue
          </button>
        </form>
      </details>
    </section>
  );
}
