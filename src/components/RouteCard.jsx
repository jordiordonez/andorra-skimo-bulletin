import { useState } from "react";
import Icon from "./Icon";
import WeatherDisplay from "./WeatherDisplay";
import { sectorName, terrainName, routeId } from "../utils/explorer";

export default function RouteCard({ route, weather, saved, onSave, onOpen }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const available = route.ratings_available === true;
  const id = routeId(route);
  const score = available
    ? Number(route.rating_final).toFixed(1).replace(".", ",")
    : "—";
  const copyName = async () => {
    try {
      await navigator.clipboard.writeText(route.route_name);
      setCopied(true);
      setCopyError(false);
    } catch {
      setCopyError(true);
    }
  };
  return (
    <article className="route-card">
      <div className="route-card-top">
        <span className="route-sector">
          <span className={`sector-dot ${route.zona_meteo}`} /> Sector{" "}
          {sectorName(route.zona_meteo)}
        </span>
        <button
          className={`icon-button save-button ${saved ? "saved" : ""}`}
          onClick={() => onSave(id)}
          aria-pressed={saved}
          aria-label={`${saved ? "Treu de desades" : "Desa"}: ${route.route_name}`}
        >
          <Icon name="bookmark" />
        </button>
      </div>
      <p className="route-area">{route.zone || "Andorra"}</p>
      <h3>{route.route_name}</h3>
      <div className="route-terrain">
        <span className={`terrain-tag terrain-${route.terreny?.toLowerCase()}`}>
          ATES · {terrainName(route.terreny)}
        </span>
        <span>{route.orientation?.replaceAll("+", " · ")}</span>
      </div>
      <dl className="route-metrics">
        <div>
          <dt>
            <Icon name="route" size={17} /> Distància
          </dt>
          <dd>
            {route.distance?.replace("km", "") || "—"} <small>km</small>
          </dd>
        </div>
        <div>
          <dt>
            <Icon name="elevation" size={17} /> Desnivell
          </dt>
          <dd>
            {route.elevation_gain?.replace("m", "") || "—"} <small>m</small>
          </dd>
        </div>
        <div>
          <dt>
            <Icon name="mountain" size={17} /> Cota final
          </dt>
          <dd>
            {route.end_altitude || "—"} <small>m</small>
          </dd>
        </div>
      </dl>
      <div className={`route-assessment ${available ? "assessed" : ""}`}>
        <div>
          <span className="detail-label">Índex orientatiu</span>
          <p>
            {available
              ? "Calculat amb el butlletí vigent"
              : "Sense valoració actual"}
          </p>
        </div>
        <span className="route-score">
          {score}
          {available && <small>/5</small>}
        </span>
      </div>
      <details className="route-details">
        <summary>
          Detalls de la ruta <Icon name="chevron" size={17} />
        </summary>
        <div className="route-detail-content">
          <dl>
            <div>
              <dt>Sortida</dt>
              <dd>
                {route.start_point || "No indicada"} ·{" "}
                {route.start_altitude || "—"} m
              </dd>
            </div>
            <div>
              <dt>Arribada</dt>
              <dd>{route.end_point || "No indicada"}</dd>
            </div>
          </dl>
          <p className="fine-print">
            Cota d’arribada indicada al catàleg. La distància correspon a
            l’itinerari de la font.
          </p>
          {available && (
            <div className="assessment-detail">
              <p>
                Quantitat de neu <strong>{route.rating_neu}/5</strong>
              </p>
              <p>
                Índex terreny–perill <strong>{route.rating_perill}/5</strong>
              </p>
              <p>
                Orientacions assenyalades{" "}
                <strong>
                  {route.rating_vent || "Cap coincidència indicada"}
                </strong>
              </p>
              <a href="#metodologia">
                Com llegir aquests índexs <Icon name="arrow" size={15} />
              </a>
            </div>
          )}
          <WeatherDisplay weather={weather} />
          <div className="visor-help">
            <p>Al Visor Allaus, cerca el nom de la ruta.</p>
            <button className="text-button" onClick={copyName}>
              <Icon name={copied ? "check" : "route"} size={16} />{" "}
              {copied ? "Nom copiat" : "Copia el nom"}
            </button>
            {copyError && (
              <p role="status">
                No s’ha pogut copiar. Selecciona el nom de la ruta manualment.
              </p>
            )}
          </div>
        </div>
      </details>
      <button className="route-link" onClick={() => onOpen(route)}>
        Veure ruta i mapa <Icon name="arrow" size={17} />
      </button>
    </article>
  );
}
