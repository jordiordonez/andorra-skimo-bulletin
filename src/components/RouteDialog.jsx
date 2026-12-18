import { useEffect, useRef, useState } from "react";
import {
  loadVisorCatalogue,
  loadVisorRoute,
  matchVisorRoute,
} from "../utils/visorRoutes";
import { downloadGpx } from "../utils/gpx";
import Icon from "./Icon";
import { hasPosition, waypointLabel } from "../utils/waypoints";
import RouteMap from "./RouteMap";
import RouteProfile from "./RouteProfile";

export default function RouteDialog({ route, onClose }) {
  const dialog = useRef(null);
  const [state, setState] = useState({ loading: true });
  const [chosen, setChosen] = useState(null);
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState(false);
  const [gpxError, setGpxError] = useState(false);
  const [activePoint, setActivePoint] = useState(null);
  const [profileCursor, setProfileCursor] = useState(null);
  const [mapPointer, setMapPointer] = useState(null);
  useEffect(() => {
    const element = dialog.current;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);
  useEffect(() => {
    let active = true;
    const load = async () => {
      const catalogue = await loadVisorCatalogue();
      const result = chosen
        ? { match: catalogue.find((item) => item.code === chosen) }
        : matchVisorRoute(route, catalogue);
      if (!active) return;
      if (!result.match) {
        setState({ loading: false, candidates: result.candidates || [] });
        return;
      }
      const detail = await loadVisorRoute(result.match.code);
      if (active) setState({ loading: false, detail });
    };
    load().catch((error) => {
      if (active) setState({ loading: false, error: error.message });
    });
    return () => {
      active = false;
    };
  }, [route, chosen]);
  const share = async () => {
    const url = new URL(window.location.href);
    url.hash = `ruta-${route.route_index_global}`;
    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(true);
      setShareError(false);
    } catch {
      setCopied(false);
      setShareError(true);
    }
  };
  const detail = state.detail;
  const copiedAt = detail?.retrievedAt && new Date(detail.retrievedAt);
  const copyDate =
    copiedAt && !Number.isNaN(copiedAt.getTime())
      ? copiedAt.toLocaleDateString("ca", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "";
  const saveGpx = () => {
    try {
      downloadGpx(detail);
      setGpxError(false);
    } catch (error) {
      console.error("GPX export failed", error);
      setGpxError(true);
    }
  };
  return (
    <dialog
      ref={dialog}
      className="route-dialog"
      aria-labelledby="route-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-header">
        <div>
          <span className="section-number">FITXA DE RUTA · DADES D’AR+I</span>
          <h2 id="route-dialog-title">{detail?.name || route.route_name}</h2>
          <p>{detail?.zone || route.zone}</p>
        </div>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Tanca el mapa"
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="dialog-body">
        {state.loading && (
          <p className="map-loading" role="status">
            Carregant el traçat i la fitxa…
          </p>
        )}
        {!state.loading && !detail && (
          <div className="map-fallback">
            <h3>
              {state.candidates?.length
                ? "Tria la variant de la ruta"
                : "No podem identificar aquest traçat amb certesa."}
            </h3>
            <p>
              {state.error ||
                "Per evitar mostrar una ruta equivocada, comprova la variant al catàleg oficial."}
            </p>
            {state.candidates?.map((item) => (
              <button
                className="variant-choice"
                key={item.code}
                onClick={() => {
                  setState({ loading: true });
                  setActivePoint(null);
                  setChosen(item.code);
                }}
              >
                <span>
                  {item.name}
                  <small>{item.zone}</small>
                </span>
                <span>
                  {(item.distance / 1000).toFixed(1)} km · {item.elevation} m{" "}
                  <Icon name="arrow" size={16} />
                </span>
              </button>
            ))}
          </div>
        )}
        {detail && (
          <>
            <RouteMap
              detail={detail}
              active={activePoint}
              onSelectPoint={(id) => setActivePoint({ id, scroll: false })}
              cursor={profileCursor}
              onPoint={setMapPointer}
            />
            {/* Right under the map: both are read together with one cursor. */}
            <RouteProfile
              key={detail.code}
              detail={detail}
              onHover={setProfileCursor}
              pointer={mapPointer}
            />
            <div className="dialog-facts">
              <span>
                <Icon name="route" size={18} />{" "}
                {(detail.distance / 1000).toFixed(1).replace(".", ",")} km
              </span>
              <span>
                <Icon name="elevation" size={18} /> {detail.elevation} m
              </span>
              <span>
                <Icon name="clock" size={18} />{" "}
                {Math.floor(detail.duration / 60)} h{" "}
                {detail.duration % 60 ? `${detail.duration % 60} min` : ""}
              </span>
              <span>{detail.circular ? "Circular" : "No circular"}</span>
            </div>
            {Math.abs(detail.distance / 1000 - parseFloat(route.distance)) >
              Math.max(0.3, parseFloat(route.distance) * 0.1) && (
              <p className="notice">
                La distància publicada per AR+I (
                {(detail.distance / 1000).toFixed(1).replace(".", ",")} km)
                difereix del nostre catàleg ({route.distance}). Comprova aquesta
                dada abans de planificar la sortida.
              </p>
            )}
            <p className="map-scope">
              Traçat orientatiu d’AR+I sobre un mapa de{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
              >
                © col·laboradors d’OpenStreetMap
              </a>
              , amb la complexitat del terreny (ATES) d’AR+I. El perill
              d’allaus del dia no es dibuixa al mapa: és a la valoració de la
              ruta i al butlletí oficial.
            </p>
            <div className="route-description">
              <h3>Descripció de la ruta</h3>
              {(detail.description || "Sense descripció disponible.")
                .split("\n")
                .filter(Boolean)
                .map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              <dl>
                <div>
                  <dt>Sortida</dt>
                  <dd>{detail.departure || "No indicada"}</dd>
                </div>
                <div>
                  <dt>Arribada</dt>
                  <dd>{detail.arrival || "No indicada"}</dd>
                </div>
              </dl>
            </div>
            {detail.waypoints === null ? (
              <p className="notice">
                No s’han pogut carregar els punts d’atenció de la ruta.
              </p>
            ) : (
              detail.waypoints.length > 0 && (
                <div className="waypoint-list">
                  <h3>Punts del recorregut</h3>
                  <p className="waypoint-hint">
                    Cada número és el mateix que veus marcat sobre el mapa. Obre
                    un punt per ressaltar-lo, o toca un número del mapa per
                    obrir-ne la descripció aquí.
                  </p>
                  {detail.waypoints.map((point, index) => {
                    const located = hasPosition(point);
                    const open = activePoint?.id === point.id;
                    return (
                      <details
                        key={point.id}
                        open={open}
                        className={open ? "is-active" : undefined}
                      >
                        <summary
                          onClick={(event) => {
                            event.preventDefault();
                            setActivePoint(
                              open ? null : { id: point.id, scroll: false },
                            );
                          }}
                        >
                          <span>
                            <span
                              className={`pin-key${point.kind === "ALERT" ? " alert" : ""}${located ? "" : " unlocated"}`}
                            >
                              {index + 1}
                            </span>
                            {waypointLabel(point)}
                          </span>
                          <Icon name="chevron" size={16} />
                        </summary>
                        <p>
                          {point.description ||
                            (located
                              ? "Consulta la posició al mapa."
                              : "Sense descripció.")}
                        </p>
                        {located ? (
                          <button
                            className="waypoint-locate"
                            onClick={() =>
                              setActivePoint({ id: point.id, scroll: true })
                            }
                          >
                            <Icon name="location" size={15} /> Mostra’l al mapa
                          </button>
                        ) : (
                          <p className="waypoint-missing">
                            AR+I no publica la posició d’aquest punt.
                          </p>
                        )}
                      </details>
                    );
                  })}
                </div>
              )
            )}
            <p className="fine-print">
              Fitxa, traçat i terreny copiats del catàleg públic del Visor
              Allaus{copyDate ? ` el ${copyDate}` : ""}. Si AR+I ha actualitzat
              l’itinerari després, el Visor oficial en té la versió vigent.
            </p>
          </>
        )}
        {shareError && (
          <p role="status" className="notice">
            No s’ha pogut copiar l’enllaç. Pots copiar l’adreça d’aquesta pàgina
            del navegador.
          </p>
        )}
        {gpxError && (
          <p role="status" className="notice">
            No s’ha pogut generar el fitxer GPX d’aquesta ruta.
          </p>
        )}
        <div className="dialog-actions">
          {detail && (
            <button className="button button-dark" onClick={saveGpx}>
              <Icon name="download" size={16} />
              Descarrega el GPX
            </button>
          )}
          <button className="button button-outline" onClick={share}>
            <Icon name="external" size={16} />
            {copied ? "Enllaç copiat" : "Comparteix aquesta ruta"}
          </button>
          <a
            className="button button-outline"
            href="https://visor.allaus.ad"
            target="_blank"
            rel="noreferrer"
          >
            Visor oficial complet <Icon name="external" size={16} />
          </a>
        </div>
        <p className="fine-print">
          El GPX conté el traçat i els punts d’AR+I amb altitud, per a rellotge,
          GPS o aplicació de mapes; és orientatiu i no porta informació de
          perill. El Visor oficial s’obre a la vista general; el mapa d’aquesta
          fitxa ja mostra la ruta seleccionada.
        </p>
      </div>
    </dialog>
  );
}
