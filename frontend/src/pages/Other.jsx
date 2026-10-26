import { useState } from "react";
import { api, apiBase } from "../lib/api.js";
import { useApp } from "../state.jsx";
import { ErrorBox, Icon, PageTitle, useLoad } from "../ui.jsx";

export function LocationsPage() {
  const { user } = useApp();
  const schools = useLoad("/schools", { public: true });
  const [selection, setSelection] = useState("uw-tacoma");
  const school = user?.schoolId || selection;
  const result = useLoad(`/locations?schoolId=${encodeURIComponent(school)}`, {
    public: true,
  });
  return (
    <div className="qr-page">
      <PageTitle
        title="Campus locations"
        action={
          <button className="secondary no-print" onClick={() => window.print()}>
            Print QR codes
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
      <ErrorBox error={result.error || schools.error} />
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
              href={`#/report?school=${encodeURIComponent(school)}&location=${encodeURIComponent(location.id)}`}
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
