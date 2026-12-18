import { useEffect, useState } from "react";
import Icon from "./Icon";
import MiniMap from "./MiniMap";
import { SECTORS } from "../utils/explorer";
import {
  DIRECTIONS,
  readOrientations,
  describeOrientations,
  catalanDirection,
  skyLabel,
  sectorForecast,
} from "../utils/sectorConditions";

const levels = {
  1: "Feble",
  2: "Moderat",
  3: "Marcat",
  4: "Fort",
  5: "Molt fort",
};

// The workflow copies the Open-Meteo forecast next to the bulletin, so the
// visitor's browser only asks our own site for it.
const weatherUrl = `${import.meta.env?.BASE_URL || "./"}data/weather.json`;
function useSectorWeather() {
  const [weather, setWeather] = useState(null);
  useEffect(() => {
    let active = true;
    fetch(`${weatherUrl}?_=${Date.now()}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => active && setWeather(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return weather;
}

function wedge(index) {
  const r = 22;
  const point = (degrees) => {
    const radians = ((degrees - 90) * Math.PI) / 180;
    return `${(r * Math.cos(radians)).toFixed(2)} ${(r * Math.sin(radians)).toFixed(2)}`;
  };
  return `M0 0L${point(index * 45 - 22.5)}A${r} ${r} 0 0 1 ${point(index * 45 + 22.5)}Z`;
}

function OrientationRose({ orientations, active }) {
  const rose = active ? readOrientations(orientations) : { marked: [], unknown: true };
  const text = active ? describeOrientations(rose) : "—";
  return (
    <div className="orientation-rose">
      <svg viewBox="-30 -30 60 60" aria-hidden="true">
        {DIRECTIONS.map((direction, index) => (
          <path
            key={direction}
            d={wedge(index)}
            className={rose.marked.includes(direction) ? "on" : undefined}
          />
        ))}
        <circle r="5" />
        <text y="-24.5">N</text>
      </svg>
      <div>
        <span className="detail-label">Orientacions</span>
        <strong aria-label={`Orientacions destacades: ${text}`}>{text}</strong>
      </div>
    </div>
  );
}

const temperature = (value) =>
  Number.isFinite(value) ? `${Math.round(value)}°` : "—";
const snowfall = (value) => {
  if (!Number.isFinite(value)) return "—";
  if (value > 0 && value < 1) return `${value.toFixed(1).replace(".", ",")} cm`;
  return `${Math.round(value)} cm`;
};
const hour = (date) =>
  date.toLocaleTimeString("ca", {
    timeZone: "Europe/Andorra",
    hour: "2-digit",
    minute: "2-digit",
  });

function SectorWeather({ forecast }) {
  if (!forecast) return null;
  return (
    <div className="sector-weather">
      <span className="detail-label">Meteo a 2.000 m</span>
      <ul>
        {forecast.days.map((day) => (
          <li key={day.date}>
            <span className="weather-day">{day.label}</span>
            <span className="weather-sky">{skyLabel(day.code)}</span>
            <span className="weather-temp" title="Mínima / màxima">
              {temperature(day.t_min)} / {temperature(day.t_max)}
            </span>
            <span className="weather-wind" title="Vent màxim">
              <Icon name="wind" size={13} />
              {Number.isFinite(day.wind_max) ? Math.round(day.wind_max) : "—"}{" "}
              km/h {catalanDirection(day.wind_dir)}
            </span>
            <span className="weather-snow" title="Neu prevista">
              <Icon name="snow" size={13} />
              {snowfall(day.snow_cm)}
            </span>
          </li>
        ))}
      </ul>
      <span className="weather-source">
        Open-Meteo · previsió de les {hour(forecast.fetchedAt)}
      </span>
    </div>
  );
}

export default function ConditionsOverview({
  bulletin,
  current,
  loading,
  onSector,
}) {
  const weather = useSectorWeather();
  return (
    <section
      className="conditions-section"
      id="condicions"
      aria-labelledby="conditions-title"
    >
      <div className="conditions-header">
        <div>
          <span className="section-number">01 / EL BUTLLETÍ</span>
          <h2 id="conditions-title">Perill d’allaus i meteo per sector</h2>
        </div>
        <a
          className="light-link"
          href="https://meteo.ad/estatneu"
          target="_blank"
          rel="noreferrer"
        >
          Font oficial <Icon name="external" size={16} />
        </a>
      </div>
      <div className="condition-grid">
        {SECTORS.map((zone) => {
          const zoneData = bulletin?.zones?.[zone.id];
          const level =
            current && levels[zoneData?.nivell_perill]
              ? zoneData.nivell_perill
              : null;
          const snow =
            bulletin?.gruixos_mantell?.[zone.id.replace("zona_", "")];
          return (
            <article className="condition-card" key={zone.id}>
              <div className="condition-inner">
                <div className="condition-zone">
                  <span>{zone.number}</span>
                  <h3>Sector {zone.name}</h3>
                  <MiniMap
                    className="sector-minimap"
                    sector={zone.id}
                    label={`Mapa d’Andorra amb el sector ${zone.name} ressaltat`}
                  />
                </div>
                <div className="condition-main">
                  <div className="condition-top">
                    <div className="danger-line">
                      <span
                        className={`danger-level danger-${level || "unknown"}`}
                      >
                        {loading ? "·" : level || "—"}
                      </span>
                      <div>
                        <span className="detail-label">Perill d’allaus</span>
                        <strong>
                          {loading
                            ? "Carregant…"
                            : level
                              ? levels[level]
                              : current
                                ? "No publicat"
                                : "Sense dada vigent"}
                        </strong>
                      </div>
                    </div>
                    <OrientationRose
                      orientations={zoneData?.orientacions}
                      active={Boolean(level)}
                    />
                  </div>
                  {level && zoneData.nivells_perill && (
                    <p className="altitude-danger">
                      {zoneData.nivells_perill.alt_altitud} per sobre de{" "}
                      {zoneData.nivells_perill.altitud_critica ||
                        "la cota indicada"}{" "}
                      · {zoneData.nivells_perill.baix_altitud} per sota
                    </p>
                  )}
                  <div className="sector-snow">
                    <span>Neu a 2.000 m</span>
                    <strong>
                      N {current ? snow?.N?.gruix_2000m || "—" : "—"}{" "}
                      <span>/</span> S{" "}
                      {current ? snow?.S?.gruix_2000m || "—" : "—"}
                    </strong>
                  </div>
                </div>
                <SectorWeather forecast={sectorForecast(weather, zone.id)} />
                <button
                  className="sector-link"
                  onClick={() => onSector(zone.id)}
                >
                  Explora el sector <Icon name="arrow" size={17} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <p className="conditions-note">
        <Icon name="info" size={15} /> Un nivell de perill no publicat no equival
        a perill zero. Gruixos fora de pista, segons el butlletí oficial. Meteo:
        previsió d’Open-Meteo per a un punt de referència de cada sector.
      </p>
    </section>
  );
}
