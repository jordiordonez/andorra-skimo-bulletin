import { useEffect, useMemo, useRef, useState } from "react";
import { loadVisorTerrain } from "../utils/visorRoutes";
import { TERRAIN, UNCLASSIFIED, terrainIndex, terrainStyle } from "../utils/terrain";
import {
  buildProfile,
  defaultTrailIndex,
  isDescent,
  gradeLengths,
  gradeRuns,
  nearestSample,
  niceTicks,
} from "../utils/profile";

const HEIGHT = 190;
const MARGIN = { top: 12, right: 12, bottom: 26, left: 46 };
const km = (metres) => (metres / 1000).toFixed(1).replace(".", ",");
const metres = (value) => Math.round(value).toLocaleString("ca");

const trailLabel = (trail, index, trails) => {
  const kindOf = (item) =>
    isDescent(item) ? "Baixada" : item.main ? "Pujada" : "Variant";
  const kind = kindOf(trail);
  const same = trails.filter((other) => kindOf(other) === kind);
  return same.length > 1 ? `${kind} ${same.indexOf(trail) + 1}` : kind;
};

// Elevation profile of one trail; the area under the line takes the colour of
// the ATES terrain the trail crosses. The cursor is shared with the map:
// `onHover` receives the [lat, lon] under the cursor (or null), and `pointer`
// is { lat, lon, tolerance } while the visitor points at the trail on the map.
export default function RouteProfile({ detail, onHover, pointer }) {
  const frame = useRef(null);
  const [width, setWidth] = useState(0);
  const [terrain, setTerrain] = useState({ status: "loading", index: [] });
  const [chosen, setChosen] = useState(() =>
    defaultTrailIndex(detail.trails, detail.departure),
  );
  const [cursor, setCursor] = useState(null);
  useEffect(() => {
    let alive = true;
    loadVisorTerrain()
      .then((data) => {
        if (alive) setTerrain({ status: "ready", index: terrainIndex(data) });
      })
      .catch(() => {
        if (alive) setTerrain({ status: "error", index: [] });
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const trail = detail.trails[chosen] || detail.trails[0];
  const profile = useMemo(
    () => buildProfile(trail.geometry.coordinates, terrain.index),
    [trail, terrain.index],
  );
  const fromMap = useMemo(
    () =>
      profile && pointer
        ? nearestSample(profile.samples, pointer.lon, pointer.lat, pointer.tolerance)
        : null,
    [profile, pointer],
  );
  // The map wins while the visitor is pointing at the trail there.
  const activeIndex =
    fromMap ?? (profile && cursor < profile.samples.length ? cursor : null);
  const activeSample = activeIndex === null ? null : profile.samples[activeIndex];
  useEffect(() => {
    onHover?.(activeSample ? [activeSample.lat, activeSample.lon] : null);
  }, [activeSample, onHover]);
  const leave = () => setCursor(null);
  const choose = (index) => {
    leave();
    setChosen(index);
  };
  const picker = detail.trails.length > 1 && (
    <div className="profile-trails" role="group" aria-label="Traçat del perfil">
      {detail.trails.map((item, index) => (
        <button
          key={index}
          className={item === trail ? "is-active" : undefined}
          aria-pressed={item === trail}
          onClick={() => choose(index)}
        >
          {trailLabel(item, index, detail.trails)}
        </button>
      ))}
    </div>
  );
  if (!profile)
    return (
      <div className="route-profile">
        <h3>Perfil de la ruta</h3>
        {picker}
        <p className="notice">
          AR+I no publica prou altituds d’aquest traçat per dibuixar-ne el
          perfil.
        </p>
      </div>
    );

  const { samples } = profile;
  const classified = terrain.status === "ready";
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const pad = Math.max(20, (profile.high - profile.low) * 0.08);
  const floor = profile.low - pad;
  const ceiling = profile.high + pad;
  const x = (distance) => MARGIN.left + (distance / profile.length) * plotWidth;
  const y = (altitude) =>
    MARGIN.top + (1 - (altitude - floor) / (ceiling - floor)) * plotHeight;
  const base = MARGIN.top + plotHeight;
  const point = (sample) => `${x(sample.distance).toFixed(1)},${y(sample.altitude).toFixed(1)}`;
  const runs = classified
    ? gradeRuns(samples)
    : [{ grade: null, from: 0, to: samples.length - 1 }];
  const lengths = gradeLengths(samples);
  const shares = [...TERRAIN, UNCLASSIFIED]
    .map((item) => ({
      ...item,
      share: (lengths.get(item.grade) || 0) / profile.length,
    }))
    .filter((item) => item.share >= 0.005);
  const active = activeSample;
  const move = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const distance =
      ((event.clientX - box.left - MARGIN.left) / plotWidth) * profile.length;
    // Samples are evenly ordered by distance: a binary search finds the nearest.
    let low = 0,
      high = samples.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (samples[middle].distance < distance) low = middle;
      else high = middle;
    }
    const nearest =
      Math.abs(samples[low].distance - distance) <=
      Math.abs(samples[high].distance - distance)
        ? low
        : high;
    setCursor(nearest);
  };
  const stepKeys = (event) => {
    const stride = Math.max(1, Math.round(samples.length / 100));
    const moves = {
      ArrowRight: stride,
      ArrowLeft: -stride,
      PageDown: stride * 10,
      PageUp: -stride * 10,
      Home: -samples.length,
      End: samples.length,
    };
    if (event.key === "Escape") return leave();
    if (!(event.key in moves)) return;
    event.preventDefault();
    setCursor(
      Math.min(samples.length - 1, Math.max(0, (activeIndex ?? 0) + moves[event.key])),
    );
  };
  const summary =
    `Perfil de ${km(profile.length)} km, entre ${metres(profile.low)} i ${metres(profile.high)} m d’altitud.` +
    (classified
      ? ` Terreny: ${shares.map((item) => `${item.label.toLowerCase()} ${Math.round(item.share * 100)} %`).join(", ")}.`
      : "");
  return (
    <div className="route-profile">
      <h3>Perfil de la ruta</h3>
      {picker}
      <p className="profile-readout" aria-live="off">
        {active ? (
          <>
            <strong>{km(active.distance)} km</strong> · {metres(active.altitude)} m
            {classified && (
              <>
                {" · "}
                <span
                  className="terrain-key"
                  style={{ background: terrainStyle(active.grade).colour }}
                />{" "}
                {active.grade
                  ? `Terreny ${terrainStyle(active.grade).label.toLowerCase()}`
                  : UNCLASSIFIED.label}
              </>
            )}
          </>
        ) : (
          <>
            De {metres(samples[0].altitude)} m a {metres(samples.at(-1).altitude)} m ·
            cota màxima {metres(profile.high)} m. Passa el cursor pel perfil o
            pel traçat del mapa.
          </>
        )}
      </p>
      <div ref={frame} className="profile-frame">
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={`${summary} Amb el focus aquí, les fletxes esquerra i dreta mouen el cursor.`}
            tabIndex={0}
            onKeyDown={stepKeys}
            onBlur={leave}
            onPointerMove={move}
            onPointerDown={move}
            onPointerLeave={leave}
          >
            {niceTicks(floor, ceiling, 3).map((tick) => (
              <g key={tick}>
                <line
                  className="profile-grid"
                  x1={MARGIN.left}
                  x2={MARGIN.left + plotWidth}
                  y1={y(tick)}
                  y2={y(tick)}
                />
                <text className="profile-tick" x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end">
                  {metres(tick)}
                </text>
              </g>
            ))}
            {runs.map((run) => (
              <polygon
                key={run.from}
                fill={terrainStyle(run.grade).colour}
                fillOpacity={classified ? 0.8 : 0.5}
                points={`${x(samples[run.from].distance).toFixed(1)},${base} ${samples
                  .slice(run.from, run.to + 1)
                  .map(point)
                  .join(" ")} ${x(samples[run.to].distance).toFixed(1)},${base}`}
              />
            ))}
            <polyline className="profile-line" points={samples.map(point).join(" ")} />
            <line className="profile-axis" x1={MARGIN.left} x2={MARGIN.left + plotWidth} y1={base} y2={base} />
            {niceTicks(0, profile.length / 1000, plotWidth < 380 ? 3 : 6).map((tick) => (
              <text
                key={tick}
                className="profile-tick"
                x={x(tick * 1000)}
                y={base + 16}
                textAnchor={tick === 0 ? "start" : "middle"}
              >
                {String(tick).replace(".", ",")}
                {tick === 0 ? " km" : ""}
              </text>
            ))}
            {active && (
              <g pointerEvents="none">
                <line
                  className="profile-cursor"
                  x1={x(active.distance)}
                  x2={x(active.distance)}
                  y1={MARGIN.top}
                  y2={base}
                />
                <circle className="profile-dot" cx={x(active.distance)} cy={y(active.altitude)} r="5" />
              </g>
            )}
          </svg>
        )}
      </div>
      {classified ? (
        <p className="map-legend profile-shares">
          {shares.map((item) => (
            <span key={item.label}>
              <span className="terrain-key" style={{ background: item.colour }} />{" "}
              {item.label} {Math.round(item.share * 100)} %
            </span>
          ))}
          <span>del recorregut, segons la classificació ATES d’AR+I</span>
        </p>
      ) : (
        <p className="map-legend">
          {terrain.status === "loading"
            ? "Carregant la complexitat del terreny…"
            : "No s’ha pogut carregar la complexitat del terreny: el perfil es mostra sense colors."}
        </p>
      )}
      <p className="fine-print">
        Altituds en metres segons el traçat d’AR+I; l’escala vertical està
        exagerada.
        {profile.estimated > 0 &&
          ` AR+I no publica l’altitud de ${profile.estimated} ${profile.estimated === 1 ? "punt" : "punts"} d’aquest traçat: s’ha estimat entre els punts veïns.`}
        {detail.dem_altitudes > 0 &&
          ` AR+I no publica l’altitud de ${detail.dem_altitudes} ${detail.dem_altitudes === 1 ? "punt" : "punts"} d’aquesta ruta: s’ha pres del model d’elevació ASTER GDEM (malla de 30 m), amb un error habitual de menys de 10 m.`}
      </p>
    </div>
  );
}
