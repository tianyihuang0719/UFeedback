import { useState } from "react";
import { api } from "../lib/api.js";
import { useApp } from "../state.jsx";
import {
  Badge,
  Empty,
  ErrorBox,
  formatDate,
  labels,
  PageTitle,
  useLoad,
} from "../ui.jsx";

const day = (value) => value.toISOString().slice(0, 10);
export function InsightsPage() {
  const { token, user, meta, notify } = useApp();
  const [start, setStart] = useState(() =>
      day(new Date(Date.now() - 6 * 86400000)),
    ),
    [through, setThrough] = useState(() => day(new Date())),
    [category, setCategory] = useState("");
  const [content, setContent] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  const end =
    through && Number.isFinite(Date.parse(through))
      ? new Date(Date.parse(through) + 86400000).toISOString().slice(0, 10)
      : "";
  const query = new URLSearchParams({
    start,
    end,
    ...(category ? { category } : {}),
  });
  const stats = useLoad(start && end ? `/staff/stats?${query}` : null);
  const summaries = useLoad("/staff/summaries?limit=100");
  async function create(ai = false) {
    setBusy(true);
    setError(null);
    try {
      const scope = { start, end, ...(category ? { category } : {}) };
      await api(ai ? "/staff/summaries/generate" : "/staff/summaries", {
        method: "POST",
        token,
        body: ai ? scope : { ...scope, content },
      });
      setContent("");
      summaries.reload();
      notify(
        ai
          ? "AI summary saved as a draft. Review it before publishing."
          : "Summary draft saved.",
      );
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  async function publish(id) {
    setError(null);
    try {
      await api(`/staff/summaries/${id}/publish`, {
        method: "POST",
        token,
        body: {},
      });
      summaries.reload();
      notify("Summary published to the staff workspace.");
    } catch (e) {
      setError(e);
    }
  }
  const data = stats.data;
  const resolved =
    data?.byStatus.find((item) => item.status === "resolved")?.issueCount || 0;
  return (
    <>
      <PageTitle eyebrow="LISTEN. UNDERSTAND. IMPROVE." title="Campus insights">
        See the patterns behind individual reports and turn them into action.
      </PageTitle>
      <div className="filter-bar">
        <label>
          From
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required
          />
        </label>
        <label>
          Through
          <input
            type="date"
            value={through}
            min={start}
            onChange={(e) => setThrough(e.target.value)}
            required
          />
        </label>
        {user.role === "admin" && (
          <label>
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All categories</option>
              {["facilities", "dining", "events", "other"].map((value) => (
                <option key={value} value={value}>
                  {labels[value]}
                </option>
              ))}
            </select>
          </label>
        )}
        <span className="filter-note">Reporting dates use UTC.</span>
      </div>
      <ErrorBox error={stats.error} />
      <div className="stat-grid">
        {[
          ["Reports received", data?.reportCount],
          ["Distinct issues", data?.issueCount],
          [
            "Average experience",
            data?.averageRating == null
              ? "—"
              : `${data.averageRating.toFixed(1)} / 5`,
          ],
          ["Issues now resolved", data ? resolved : undefined],
        ].map(([title, value]) => (
          <div className="stat-card" key={title}>
            <span>{title}</span>
            <strong>{value ?? "—"}</strong>
          </div>
        ))}
      </div>
      <div className="insight-grid">
        <section className="panel">
          <div className="card-top">
            <h2>Reports over time</h2>
          </div>
          {data?.daily.length ? (
            <div
              className="bar-chart"
              role="img"
              aria-label="Daily report counts"
            >
              {data.daily.map((item) => (
                <div className="bar-column" key={item.date}>
                  <span>{item.reportCount}</span>
                  <div
                    style={{
                      height: `${Math.max(4, (item.reportCount / Math.max(...data.daily.map((v) => v.reportCount))) * 140)}px`,
                    }}
                    title={`${item.reportCount} reports, average ${item.averageRating.toFixed(1)}/5`}
                  />
                  <small>{item.date.slice(5)}</small>
                  <small className="muted">
                    {item.averageRating.toFixed(1)}/5
                  </small>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="No feedback in this range">
              Choose a different date range or collect some reports.
            </Empty>
          )}
        </section>
        <section className="panel">
          <h2>By category</h2>
          {data?.byCategory.length ? (
            data.byCategory.map((item) => (
              <div className="category-stat" key={item.category}>
                <div className="card-top">
                  <b>{labels[item.category]}</b>
                  <span>{item.reportCount} reports</span>
                </div>
                <div className="meter">
                  <span
                    style={{
                      width: `${(item.reportCount / data.reportCount) * 100}%`,
                    }}
                  />
                </div>
                <small>
                  Average experience {item.averageRating.toFixed(1)}/5
                </small>
              </div>
            ))
          ) : (
            <p className="muted">
              Category totals will appear when feedback is available.
            </p>
          )}
        </section>
      </div>
      <section className="panel">
        <h2>Top concerns</h2>
        {data?.topIssues.length ? (
          data.topIssues.map((item) => (
            <a
              className="report-link"
              key={item.id}
              href={`#/staff/issues/${item.id}`}
            >
              <div>
                <b>{item.title}</b>
                <small>
                  {item.locationName} · {item.reportCount} reports · average{" "}
                  {item.averageRating.toFixed(1)}/5
                </small>
              </div>
              <span className="inline-badges">
                <Badge value={item.urgency} />
                <Badge value={item.status} />
              </span>
            </a>
          ))
        ) : (
          <p className="muted">No issues to rank for this range.</p>
        )}
      </section>
      <section className="panel">
        <div className="card-top">
          <div>
            <h2>Weekly summary</h2>
          </div>
          <button
            className="secondary"
            disabled={busy || !meta?.features.aiTriage || !data?.reportCount}
            onClick={() => create(true)}
          >
            {busy ? "Working…" : "Generate AI draft"}
          </button>
        </div>
        {!meta?.features.aiTriage && (
          <div className="info-box compact">
            AI is not connected. Manual drafts are available.
          </div>
        )}
        <label>
          Manual summary
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={12000}
            placeholder="Top concerns and suggested actions."
          />
        </label>
        <ErrorBox error={error} />
        <button
          className="primary"
          disabled={busy || !content.trim() || !data}
          onClick={() => create(false)}
        >
          Save manual draft
        </button>
      </section>
      <section className="panel">
        <h2>Summary history</h2>
        <ErrorBox error={summaries.error} />
        {summaries.data?.items.length ? (
          summaries.data.items.map((item) => (
            <article className="summary" key={item.id}>
              <div className="card-top">
                <div className="inline-badges">
                  <Badge value={item.status} />
                  <span className="small muted">
                    {item.source === "ai" ? "AI generated" : "Staff written"} ·{" "}
                    {labels[item.category] || "All categories"}
                  </span>
                </div>
                {item.status === "draft" && (
                  <button
                    className="secondary"
                    onClick={() => publish(item.id)}
                  >
                    Publish summary
                  </button>
                )}
              </div>
              <p className="small muted">
                {day(new Date(item.start))} —{" "}
                {day(new Date(Date.parse(item.end) - 1))} ·{" "}
                {item.stats.reportCount} reports ·{" "}
                {item.stats.averageRating == null
                  ? "No ratings"
                  : `${item.stats.averageRating.toFixed(1)}/5 average`}
              </p>
              {item.evidence ? (
                <>
                  <h3>{item.evidence.headline}</h3>
                  {item.evidence.points.map((point, i) => (
                    <div key={i}>
                      <p>{point.text}</p>
                      <div className="evidence-links">
                        {point.issueIds.map((id) => (
                          <a key={id} href={`#/staff/issues/${id}`}>
                            {item.stats.topIssues.find(
                              (issue) => issue.id === id,
                            )?.title || `Issue ${id.slice(0, 8)}`}{" "}
                            ↗
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <p className="pre-wrap">{item.content}</p>
              )}
              <small className="muted">
                Saved {formatDate(item.createdAt)}
                {item.publishedAt
                  ? ` · Published ${formatDate(item.publishedAt)}`
                  : ""}
              </small>
            </article>
          ))
        ) : (
          <Empty title="No summaries yet">Create your first draft above.</Empty>
        )}
      </section>
    </>
  );
}
