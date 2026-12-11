import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiBase } from "../lib/api.js";
import { useApp } from "../state.jsx";
import { ErrorBox, Icon, PageTitle, useLoad } from "../ui.jsx";

export function LocationsPage() {
  const { user } = useApp();
  const schools = useLoad("/schools", { public: true });
  const [selection, setSelection] = useState("uw-tacoma");
  const school = user?.schoolId || selection;
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => {
    setSearch("");
    setPage(0);
  }, [school]);
  const result = useLoad(`/locations?schoolId=${encodeURIComponent(school)}`, {
    public: true,
  });
  const weather = useLoad(`/weather?schoolId=${encodeURIComponent(school)}`, {
    public: true,
  });
  const buildings = (result.data?.items || []).filter((item) =>
    `${item.name} ${item.building}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const pageCount = Math.max(1, Math.ceil(buildings.length / 12));
  const currentPage = Math.min(page, pageCount - 1);
  return (
    <div className="qr-page">
      <PageTitle
        title="Campus locations"
        action={
          <button className="secondary no-print" onClick={() => window.print()}>
            Print this page
          </button>
        }
      />
      <label className="no-print">
        School
        <select
          value={school}
          disabled={!!user}
          onChange={(e) => setSelection(e.target.value)}
        >
          {schools.data?.items.map((s) => (
            <option value={s.id} key={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="no-print">
        Search buildings
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          placeholder="Building name or abbreviation"
        />
      </label>
      <ErrorBox error={result.error || schools.error} />
      <section className="weather-strip no-print" aria-label="Campus weather">
        {weather.loading ? (
          <span className="muted">Loading campus weather…</span>
        ) : weather.data ? (
          <>
            <strong>{weather.data.schoolName} weather:</strong>{" "}
            <span>
              {Math.round(weather.data.temperatureF)}°F · {weather.data.condition} · Wind{" "}
              {Math.round(weather.data.windMph)} mph
            </span>
            <small className="muted">Source: Open-Meteo</small>
          </>
        ) : (
          <span className="muted">Campus weather is unavailable right now.</span>
        )}
      </section>
      <p>
        {buildings.length} buildings · Page {currentPage + 1} of {pageCount}
      </p>
      <div className="action-row no-print" aria-label="Building pages">
        <button className="secondary" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
          Previous
        </button>
        <button className="secondary" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}>
          Next
        </button>
      </div>
      <div className="qr-grid">
        {buildings.slice(currentPage * 12, (currentPage + 1) * 12).map((location) => (
          <section className="panel qr-card" key={location.id}>
            {location.building !== location.name && (
              <p className="eyebrow">{location.building}</p>
            )}
            <h2>{location.name}</h2>
            <img
              src={`${apiBase}/locations/${encodeURIComponent(location.id)}/qr`}
              width="220"
              height="220"
              alt={`Feedback QR code for ${location.name}`}
            />
            <strong>Scan to report an issue.</strong>
            <Link
              className="secondary no-print"
              to={`/report?school=${encodeURIComponent(school)}&location=${encodeURIComponent(location.id)}`}
            >
              Report at this location <Icon name="arrow" size={16} />
            </Link>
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
