import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  api,
  MAX_PHOTO_BYTES,
  PHOTO_TOO_LARGE_MESSAGE,
  uploadPhoto,
} from "../lib/api.js";
import { reportWithLatestEdit } from "../lib/reports.js";
import {
  savedReports,
  saveReport,
  removeSavedReport,
  clearSavedReports,
  useApp,
} from "../state.jsx";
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
} from "../ui.jsx";

const categories = [
  ["facilities", "Something is broken", "Heating, lighting, restrooms, Wi-Fi"],
  ["dining", "Food & dining", "Meals, service, menus, dining spaces"],
  ["events", "Campus events", "Activities, clubs, event experience"],
  ["other", "Something else", "Suggestions and other campus concerns"],
];
const ratingLabels = ["Very poor", "Poor", "Okay", "Good", "Excellent"];

export function ReportPage({ route }) {
  const { token, user, meta, notify } = useApp();
  const navigate = useNavigate();
  const schools = useLoad("/schools", { public: true });
  const [selection, setSelection] = useState(
    route.query.get("school") || "uw-tacoma",
  );
  const school = user?.schoolId || selection;
  const [locationSearch, setLocationSearch] = useState("");
  useEffect(() => {
    setLocationSearch("");
  }, [school]);
  const locations = useLoad(
    `/locations?schoolId=${encodeURIComponent(school)}`,
    { public: true },
  );
  const initial =
    route.query.get("location") ||
    new URLSearchParams(window.location.search).get("location") ||
    "";
  const [location, setLocation] = useState(initial),
    [category, setCategory] = useState("facilities"),
    [rating, setRating] = useState(0);
  const [description, setDescription] = useState(""),
    [anonymous, setAnonymous] = useState(true);
  const [files, setFiles] = useState([]),
    [suggestions, setSuggestions] = useState([]),
    [joining, setJoining] = useState(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  const invalidLocation =
    initial &&
    locations.data &&
    !locations.data.items.some((item) => item.id === initial);
  useEffect(() => {
    if (initial) {
      setLocation(initial);
      const controller = new AbortController();
      api(`/locations/${encodeURIComponent(initial)}`, {
        signal: controller.signal,
      })
        .then((value) => {
          if (!user) setSelection(value.schoolId);
        })
        .catch(() => {});
      return () => controller.abort();
    }
  }, [initial, user?.schoolId]);
  useEffect(() => {
    setJoining(null);
  }, [location, category]);
  useEffect(() => {
    if (!location) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        api(
          `/similar?locationId=${encodeURIComponent(location)}&text=${encodeURIComponent(description.slice(0, 500))}`,
          { signal: controller.signal },
        )
          .then((data) =>
            setSuggestions(
              data.items.filter((item) => item.category === category),
            ),
          )
          .catch(() => {}),
      400,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [location, category, description]);
  async function submit(event) {
    event.preventDefault();
    setError(null);
    if (!rating) {
      setError("Choose a rating before submitting.");
      return;
    }
    if (files.some((file) => file.size > MAX_PHOTO_BYTES)) {
      setError(PHOTO_TOO_LARGE_MESSAGE);
      return;
    }
    setBusy(true);
    try {
      const result = await api("/reports", {
        method: "POST",
        token,
        body: {
          locationId: location,
          category,
          rating,
          description,
          anonymous: !user || anonymous,
          ...(joining ? { issueId: joining } : {}),
        },
      });
      saveReport({
        id: result.report.id,
        trackingToken: result.trackingToken,
        description: result.report.description,
        createdAt: result.report.createdAt,
        locationId: location,
      });
      let failed = 0;
      for (const file of files) {
        try {
          await uploadPhoto(result.report.id, file, {
            token,
            trackingToken: result.trackingToken,
          });
        } catch {
          failed++;
        }
      }
      notify(
        failed
          ? "Your report was saved. Some photos could not upload; retry from the tracking page."
          : "Your report has been received.",
        failed ? "error" : "success",
      );
      navigate(`/track/${result.report.id}?sent=1`);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle title="New feedback" />
      <div className="student-layout">
        <form className="panel report-form" onSubmit={submit}>
          <div className="section-heading">
            <span className="step-number">1</span>
            <h2>Where are you?</h2>
          </div>
          <label>
            School
            <select
              value={school}
              disabled={!!user}
              onChange={(e) => {
                setSelection(e.target.value);
                setLocation("");
                setSuggestions([]);
              }}
            >
              {schools.data?.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <ErrorBox error={locations.error || schools.error} />
          {invalidLocation && (
            <p className="helper warning">
              This QR location is not recognized. Choose a location below.
            </p>
          )}
          <label>
            Search buildings
            <input
              type="search"
              value={locationSearch}
              onChange={(e) => setLocationSearch(e.target.value)}
              placeholder="Building name or abbreviation"
            />
          </label>
          <label>
            Campus location
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              required
            >
              <option value="">Choose a location</option>
              {locations.data?.items
                .filter((item) => item.id === location ||
                  `${item.name} ${item.building}`.toLowerCase()
                    .includes(locationSearch.trim().toLowerCase()))
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}{item.building !== item.name ? ` · ${item.building}` : ""}
                  </option>
                ))}
            </select>
          </label>
          <div className="section-heading">
            <span className="step-number">2</span>
            <h2>What is going on?</h2>
          </div>
          <div className="category-grid">
            {categories.map(([value, title, detail]) => (
              <button
                key={value}
                type="button"
                className={`category-card ${category === value ? "selected" : ""}`}
                aria-pressed={category === value}
                onClick={() => setCategory(value)}
              >
                <Icon
                  name={
                    value === "facilities"
                      ? "shield"
                      : value === "events"
                        ? "bell"
                        : value === "dining"
                          ? "inbox"
                          : "report"
                  }
                />
                <strong>{title}</strong>
                <small>{detail}</small>
              </button>
            ))}
          </div>
          <label className="rating-label">How was your experience?</label>
          <div
            className="rating-options"
            role="group"
            aria-label="Experience rating"
          >
            {ratingLabels.map((label, i) => (
              <button
                key={label}
                type="button"
                aria-label={`${i + 1} — ${label}`}
                aria-pressed={rating === i + 1}
                className={rating === i + 1 ? "selected" : ""}
                onClick={() => setRating(i + 1)}
              >
                <b>{i + 1}</b>
                <small>{label}</small>
              </button>
            ))}
          </div>
          <label>
            Describe the issue
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              minLength={5}
              maxLength={4000}
              rows={5}
              placeholder="What happened?"
              required
            />
            <span className="field-meta">
              {description.length}/4000 · Avoid including private information.
            </span>
          </label>
          {suggestions.length > 0 && (
            <div className="similar-box">
              <strong>Could this be the same issue?</strong>
              {suggestions.map((item) => (
                <label className="check-row" key={item.id}>
                  <input
                    type="radio"
                    name="existingIssue"
                    checked={joining === item.id}
                    onChange={() => setJoining(item.id)}
                  />
                  <span>
                    {item.title}
                    <small>
                      {item.reportCount} reports · {labels[item.status]}
                    </small>
                  </span>
                </label>
              ))}
              {joining && (
                <button
                  className="text-button"
                  type="button"
                  onClick={() => setJoining(null)}
                >
                  My issue is different
                </button>
              )}
            </div>
          )}
          <label>
            Add photos <span className="muted">(optional)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => {
                const values = Array.from(e.target.files || []);
                if (values.length > 3) {
                  notify("Choose up to three photos.", "error");
                  e.target.value = "";
                  return;
                }
                setFiles(values);
              }}
            />
            <span className="field-meta">
              Up to 3 photos, 3 MB each. Visible to you and authorized staff.
            </span>
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={!user || anonymous}
              disabled={!user}
              onChange={(e) => setAnonymous(e.target.checked)}
            />
            <span>
              Keep my identity hidden from staff
              <small>
                {user
                  ? "Still linked privately in My Reports."
                  : "No account required. Save the recovery code after submitting."}
              </small>
            </span>
          </label>

          <p className="helper">
            For emergencies, use your campus emergency channel.
          </p>
          <ErrorBox error={error} />
          <button className="primary wide" disabled={busy || locations.loading}>
            {busy
              ? "Saving your report…"
              : joining
                ? "Add my report to this issue"
                : "Send report"}
            <Icon name="arrow" size={18} />
          </button>
        </form>
      </div>
    </>
  );
}

export function TrackPage({ id, route }) {
  const { token, notify } = useApp();
  const [key, setKey] = useState(
    () => savedReports().find((r) => r.id === id)?.trackingToken,
  );
  const [recovery, setRecovery] = useState(""),
    [uploading, setUploading] = useState(false),
    [photoVersion, setPhotoVersion] = useState(0);
  const result = useLoad(`/reports/${id}`, { trackingToken: key });
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") result.reload();
    }, 8000);
    return () => clearInterval(timer);
  }, [id]);
  const data = result.data;
  function restore(event) {
    event.preventDefault();
    const [reportId, trackingToken] = recovery.trim().split(".");
    if (reportId !== id || !/^[A-Za-z0-9_-]{43}$/.test(trackingToken || "")) {
      notify("Paste the complete recovery code for this report.", "error");
      return;
    }
    saveReport({
      id,
      trackingToken,
      description: "Saved report",
      createdAt: new Date().toISOString(),
    });
    setKey(trackingToken);
    result.reload();
  }
  async function attach(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await uploadPhoto(id, file, { token, trackingToken: key });
      setPhotoVersion((v) => v + 1);
      notify("Photo added.");
    } catch (e) {
      notify(e.message, "error");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }
  return (
    <>
      <PageTitle
        title={route.query.get("sent") ? "Report submitted" : "Report progress"}
      />
      {result.error ? (
        <div className="panel narrow">
          <ErrorBox error={result.error} />
          <form onSubmit={restore}>
            <label>
              Private recovery code
              <input
                value={recovery}
                onChange={(e) => setRecovery(e.target.value)}
                placeholder="report-id.recovery-key"
                autoComplete="off"
                required
              />
            </label>
            <button className="primary">Recover report</button>
          </form>
          <p className="helper">
            Or sign in to the account that submitted this report.
          </p>
        </div>
      ) : !data ? (
        <p className="loading">Loading your report…</p>
      ) : (
        <div className="detail-layout">
          <div>
            <section className="panel">
              <div className="card-top">
                <span className="eyebrow">{data.issue.location.name}</span>
                <Badge value={data.issue.status} />
              </div>
              <h2>{data.issue.title}</h2>
              {data.report.description !== data.issue.title && (
                <p className="pre-wrap">{data.report.description}</p>
              )}
              <div className="meta-row">
                <Badge value={data.issue.category} />
                <span>Rating {data.report.rating}/5</span>
                <span>{formatDate(data.report.createdAt)}</span>
              </div>
              <PhotoGallery
                reportId={id}
                trackingToken={key}
                version={photoVersion}
              />
              <label className="upload-inline">
                {uploading ? "Uploading…" : "Add another photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploading}
                  onChange={attach}
                />
              </label>
            </section>
            <section className="panel">
              <h2>Updates from the team</h2>
              {data.updates.length ? (
                data.updates.map((update) => (
                  <div className="update" key={update.id}>
                    <p className="pre-wrap">{update.message}</p>
                    <small>{formatDate(update.createdAt)}</small>
                  </div>
                ))
              ) : (
                <p className="muted">No updates yet.</p>
              )}
            </section>
          </div>
          <aside>
            <section className="panel">
              <h3>Status history</h3>
              <div className="timeline">
                {["open", "acknowledged", "resolved"].map((value, i) => {
                  const reached =
                    ["open", "acknowledged", "resolved"].indexOf(
                      data.issue.status,
                    ) >= i;
                  return (
                    <div key={value} className={reached ? "reached" : ""}>
                      <span>
                        {reached ? <Icon name="check" size={12} /> : i + 1}
                      </span>
                      <div>
                        <b>{labels[value]}</b>
                        <p>
                          {data.timeline
                            .filter((item) => item.toStatus === value)
                            .at(-1)?.createdAt
                            ? formatDate(
                                data.timeline
                                  .filter((item) => item.toStatus === value)
                                  .at(-1).createdAt,
                              )
                            : ""}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
            <section className="panel subtle">
              <h3>
                {data.report.triage?.source === "ai"
                  ? "AI review"
                  : "Review status"}
              </h3>
              <Badge value={data.report.triageStatus} />
              <p>{data.report.triage?.reason || data.issue.triageReason}</p>
              {data.automation?.status === "failed" && (
                <p className="helper">
                  AI review failed. Awaiting staff review.
                </p>
              )}
            </section>
            {key && (
              <section className="panel">
                <h3>Keep your recovery code</h3>
                <p className="small muted">
                  Saved on this browser. Keep this code private.
                </p>
                <button
                  className="secondary wide"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(`${id}.${key}`);
                      notify("Private recovery code copied.");
                    } catch {
                      setRecovery(`${id}.${key}`);
                    }
                  }}
                >
                  Copy recovery code
                </button>
                {recovery && (
                  <textarea
                    readOnly
                    value={recovery}
                    aria-label="Recovery code"
                  />
                )}
              </section>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

export function MyReportsPage() {
  const { user, token } = useApp();
  const [offset, setOffset] = useState(0),
    [local, setLocal] = useState(savedReports);
  const server = useLoad(user ? `/my/reports?limit=25&offset=${offset}` : null);
  const items = server.data?.items || [];
  const localOnly = local.filter(
    (row) => !items.some((item) => item.id === row.id),
  );
  return (
    <>
      <PageTitle title="My reports" />
      <ErrorBox error={server.error} />
      {!user && (
        <div className="info-box">
          <Link to="/login">Sign in</Link> for account reports.
        </div>
      )}
      {user && (
        <section className="panel">
          <h2>Account reports</h2>
          {server.loading ? (
            <p className="loading">Loading…</p>
          ) : items.length ? (
            items.map((item) => (
              <AccountReport
                key={item.id}
                item={item}
                token={user && token}
                onChanged={server.reload}
                onArchived={(id) => {
                  removeSavedReport(id);
                  setLocal(savedReports());
                }}
              />
            ))
          ) : (
            <Empty title="No account reports yet">
              Your signed-in submissions will appear here.
            </Empty>
          )}
          {server.data && server.data.total > 25 && (
            <div className="pager">
              <button
                className="secondary"
                disabled={!offset}
                onClick={() => setOffset((v) => v - 25)}
              >
                Previous
              </button>
              <span>
                {offset + 1}–{Math.min(offset + 25, server.data.total)} of{" "}
                {server.data.total}
              </span>
              <button
                className="secondary"
                disabled={offset + 25 >= server.data.total}
                onClick={() => setOffset((v) => v + 25)}
              >
                Next
              </button>
            </div>
          )}
        </section>
      )}
      <section className="panel">
        <div className="card-top">
          <h2>Saved on this browser</h2>
          {local.length > 0 && (
            <button
              className="text-button danger"
              onClick={() => {
                clearSavedReports();
                setLocal([]);
              }}
            >
              Clear saved recovery keys
            </button>
          )}
        </div>
        {localOnly.length ? (
          localOnly.map((item) => <ReportLink key={item.id} item={item} />)
        ) : (
          <Empty title="No additional saved reports">
            Submit feedback to get a private tracking page.
          </Empty>
        )}
        <p className="helper">
          Clearing saved keys does not delete reports. Keep your recovery code
          before clearing.
        </p>
      </section>
    </>
  );
}
function ReportLink({ item }) {
  return (
    <Link className="report-link" to={`/track/${item.id}`}>
      <div>
        <b>
          {item.description.length > 100
            ? `${item.description.slice(0, 100)}…`
            : item.description}
        </b>
        <small>
          {item.locationName || item.locationId} · {formatDate(item.createdAt)}
        </small>
      </div>
      {item.status ? (
        <Badge value={item.status} />
      ) : (
        <Icon name="arrow" size={18} />
      )}
    </Link>
  );
}

function AccountReport({ item, token, onChanged, onArchived }) {
  const { notify } = useApp();
  const [editing, setEditing] = useState(false),
    [lastSaved, setLastSaved] = useState(null),
    [description, setDescription] = useState(item.description),
    [rating, setRating] = useState(item.rating),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  const current = reportWithLatestEdit(item, lastSaved);
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { report } = await api(`/reports/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        token,
        body: { description, rating: Number(rating) },
      });
      setLastSaved(report);
      const saved = savedReports().find((row) => row.id === item.id);
      if (saved) saveReport({ ...saved, description: report.description });
      setEditing(false);
      onChanged();
      notify("Report updated.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    if (!window.confirm("Archive this report? Its history will be retained."))
      return;
    setBusy(true);
    setError(null);
    try {
      await api(`/reports/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
        token,
      });
      onArchived(item.id);
      onChanged();
      notify("Report archived.");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  function startEditing() {
    setDescription(current.description);
    setRating(current.rating);
    setError(null);
    setEditing(true);
  }
  function cancelEditing() {
    setError(null);
    setEditing(false);
  }
  return (
    <div className="account-report">
      {!editing ? (
        <ReportLink item={current} />
      ) : (
        <form className="panel" onSubmit={save}>
          <label>
            Description
            <textarea
              required
              minLength={5}
              maxLength={4000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <label>
            Rating
            <select
              value={rating}
              onChange={(event) => setRating(Number(event.target.value))}
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>
                  {value} / 5
                </option>
              ))}
            </select>
          </label>
          <ErrorBox error={error} />
          <div className="card-top">
            <button className="primary" type="submit" disabled={busy}>
              Save changes
            </button>
            <button
              className="secondary"
              type="button"
              disabled={busy}
              onClick={cancelEditing}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {!editing && (
        <div className="card-top report-actions">
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={startEditing}
          >
            Edit
          </button>
          <button
            className="text-button danger"
            type="button"
            disabled={busy}
            onClick={archive}
          >
            Archive
          </button>
        </div>
      )}
      {!editing && <ErrorBox error={error} />}
    </div>
  );
}
