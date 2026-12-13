import { useState } from "react";
import Icon from "./Icon";
import WeatherDisplay from "./WeatherDisplay";
import MiniMap from "./MiniMap";
import { routePoint } from "../utils/minimap";
import { sectorName, terrainName, routeId } from "../utils/explorer";
import {
  DANGER_LABEL,
  QUALITY_LABEL,
  SAFETY_LABEL,
  SNOW_LABEL,
  isExposed,
} from "../utils/scales";

function Stars({ value }) {
  return (
    <span
      className={`route-stars ${value === 0 ? "none" : ""}`}
      role="img"
      aria-label={`${value} de 5 estrelles`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          className={star <= value ? "on" : ""}
          viewBox="0 0 24 24"
          width="19"
          height="19"
          aria-hidden="true"
        >
          <path d="m12 2.6 2.9 6 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9Z" />
        </svg>
      ))}
    </span>
  );
}

export default function RouteCard({
  route,
  weather,
  weatherLoading,
  onNeedWeather,
  saved,
  onSave,
  onOpen,
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const available = route.ratings_available === true;
  const id = routeId(route);
  const exposed = isExposed(route);
  const verdict = !available
    ? "Sense valoració actual"
    : route.seguretat === "no"
      ? "No recomanada avui"
      : route.neu === "sense"
        ? "Sense neu a la ruta"
        : route.estrelles >= 4
          ? "Bona opció avui"
          : "Possible amb reserves";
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
      {/* Where the route is, then its name with the day's stars beside it. */}
      <div className={`route-head ${available ? "assessed" : ""}`}>
        <MiniMap
          className="route-minimap"
          sector={route.zona_meteo}
          point={routePoint(route.route_index_global)}
        />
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
        <p className="route-area">{route.zone || "Andorra"}</p>
        <h3>{route.route_name}</h3>
        {available ? (
          <Stars value={route.estrelles} />
        ) : (
          <span className="route-score" aria-hidden="true">
            —
          </span>
        )}
        <p className="route-verdict">{verdict}</p>
      </div>
      {available && (
        <ul className="assessment-tags">
          <li className={`tag-safety ${route.seguretat}`}>
            {SAFETY_LABEL[route.seguretat]}
          </li>
          <li className={`tag-snow ${route.neu}`}>{SNOW_LABEL[route.neu]}</li>
          {route.qualitat && route.neu !== "sense" && (
            <li className={`tag-quality ${route.qualitat}`}>
              {QUALITY_LABEL[route.qualitat]}
            </li>
          )}
          {exposed && (
            <li className="tag-exposed">
              <Icon name="alert" size={13} /> Vessants exposats
            </li>
          )}
        </ul>
      )}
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
      <div className="route-card-foot">
        <details
          className="route-details"
          onToggle={(event) => event.currentTarget.open && onNeedWeather?.()}
        >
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
                  Seguretat <strong>{SAFETY_LABEL[route.seguretat]}</strong>
                  <small>
                    Terreny {terrainName(route.terreny).toLowerCase()} amb perill{" "}
                    {route.perill_grau} ({DANGER_LABEL[route.perill_grau]})
                    {exposed && ", llegit un nivell més pels vessants exposats"}
                  </small>
                </p>
                <p>
                  Vessants exposats{" "}
                  <strong>
                    {exposed
                      ? route.rating_vent.replaceAll("+", " · ")
                      : "Cap segons el butlletí"}
                  </strong>
                </p>
                <p>
                  Neu <strong>{SNOW_LABEL[route.neu]}</strong>
                  <small>Gruix estimat al punt més baix de la ruta</small>
                </p>
                <p>
                  Qualitat{" "}
                  <strong>
                    {route.neu === "sense"
                      ? "—"
                      : route.qualitat
                        ? { bona: "Bona", irregular: "Irregular", dolenta: "Dolenta" }[
                            route.qualitat
                          ]
                        : "El butlletí no en parla"}
                  </strong>
                  {route.qualitat && route.qualitat_motius && (
                    <small>Segons el butlletí: {route.qualitat_motius}</small>
                  )}
                </p>
                <a href="#metodologia">
                  Com es calculen les estrelles <Icon name="arrow" size={15} />
                </a>
              </div>
            )}
            <WeatherDisplay weather={weather} loading={weatherLoading} />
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
      </div>
    </article>
  );
}
