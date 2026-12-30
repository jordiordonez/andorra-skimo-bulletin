import { useEffect, useRef, useState } from "react";
import { loadLeaflet } from "../utils/leafletLoader";
import { hasPosition, waypointLabel } from "../utils/waypoints";
import { loadVisorTerrain } from "../utils/visorRoutes";
import { TERRAIN, terrainStyle } from "../utils/terrain";
import { isDescent } from "../utils/profile";

// `active` is { id, scroll }: the waypoint chosen in the list (or on the map).
// `cursor` is [lat, lon]: the position pointed at on the elevation profile.
// `onPoint` receives { lat, lon, tolerance } while the visitor points at the
// map (tolerance: metres covered by 30 px at the current zoom), null on leave.
export default function RouteMap({
  detail,
  active,
  onSelectPoint,
  cursor,
  onPoint,
}) {
  const container = useRef(null);
  const mapRef = useRef(null);
  const markers = useRef(new Map());
  const selectPoint = useRef(onSelectPoint);
  const terrainLayer = useRef(null);
  const cursorMarker = useRef(null);
  const leaflet = useRef(null);
  const [ready, setReady] = useState(false);
  // "loading" | "ready" | "error": the terrain layer arrives after the trail.
  const [terrain, setTerrain] = useState("loading");
  const [showTerrain, setShowTerrain] = useState(true);
  const pointAt = useRef(onPoint);
  useEffect(() => {
    selectPoint.current = onSelectPoint;
    pointAt.current = onPoint;
  }, [onSelectPoint, onPoint]);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true,
      map,
      observer;
    loadLeaflet()
      .then((L) => {
        if (!alive) return;
        const reduced = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        map = L.map(container.current, {
          scrollWheelZoom: false,
          zoomAnimation: !reduced,
          fadeAnimation: !reduced,
          attributionControl: true,
        }).setView([42.55, 1.55], 11);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">col·laboradors d’OpenStreetMap</a> · Traçat: <a href="https://visor.allaus.ad">AR+I</a> · Terreny ATES: <a href="https://visor.allaus.ad">AR+I</a>',
        })
          .on("tileerror", () => {
            if (alive)
              setError(
                "El mapa de fons no es pot carregar. El traçat continua disponible.",
              );
          })
          .addTo(map);
        const collection = {
          type: "FeatureCollection",
          features: detail.trails.map((trail) => ({
            type: "Feature",
            properties: { down: isDescent(trail), main: trail.main },
            geometry: trail.geometry,
          })),
        };
        // Terrain sits between the base map and the trail, in its own pane.
        map.createPane("terrain").style.zIndex = 350;
        loadVisorTerrain()
          .then((data) => {
            if (!alive) return;
            terrainLayer.current = L.geoJSON(data, {
              pane: "terrain",
              renderer: L.canvas({ pane: "terrain" }),
              interactive: false,
              style: (feature) => ({
                stroke: false,
                fillColor: terrainStyle(feature.properties.grade).colour,
                fillOpacity: 0.5,
              }),
            });
            setTerrain("ready");
          })
          .catch((error) => {
            console.error("Terrain layer could not load", error);
            if (alive) setTerrain("error");
          });
        // A light casing keeps the trail readable over dark (complex) terrain.
        L.geoJSON(collection, {
          interactive: false,
          style: { color: "#fff", weight: 9, opacity: 0.85 },
        }).addTo(map);
        const line = L.geoJSON(collection, {
          style: (feature) => ({
            color: feature.properties.down ? "#b44e38" : "#204f46",
            weight: 5,
            opacity: 1,
            dashArray: feature.properties.main ? undefined : "7 6",
          }),
        }).addTo(map);
        // Same numbers as the "Punts del recorregut" list under the map.
        for (const [index, point] of (detail.waypoints || []).entries()) {
          if (!hasPosition(point)) continue;
          const xy = point.geometry.coordinates;
          const title = `${index + 1}. ${waypointLabel(point)}`;
          const label = document.createElement("span");
          const strong = document.createElement("strong");
          strong.textContent = title;
          label.append(strong);
          if (point.description)
            label.append(document.createElement("br"), point.description);
          const marker = L.marker([xy[1], xy[0]], {
            icon: L.divIcon({
              className: `waypoint-pin${point.kind === "ALERT" ? " alert" : ""}`,
              html: String(index + 1),
              iconSize: [28, 28],
              iconAnchor: [14, 14],
              popupAnchor: [0, -12],
            }),
            title,
            alt: title,
            riseOnHover: true,
          })
            .bindPopup(label)
            .on("click", () => selectPoint.current?.(point.id))
            .addTo(map);
          markers.current.set(point.id, marker);
        }
        const report = (event) => {
          const here = map.latLngToContainerPoint(event.latlng);
          pointAt.current?.({
            lat: event.latlng.lat,
            lon: event.latlng.lng,
            tolerance: map.distance(
              event.latlng,
              map.containerPointToLatLng([here.x + 30, here.y]),
            ),
          });
        };
        // Mouse: follow the pointer. Touch: a tap on the trail places the cursor.
        map.on("mousemove", report);
        map.on("click", report);
        map.on("mouseout", () => pointAt.current?.(null));
        mapRef.current = map;
        leaflet.current = L;
        setReady(true);
        map.fitBounds(line.getBounds(), {
          padding: [28, 28],
          maxZoom: 15,
          animate: false,
        });
        L.control.scale({ imperial: false }).addTo(map);
        observer = new ResizeObserver(() => map.invalidateSize());
        observer.observe(container.current);
      })
      .catch((error) => {
        console.error("Route map could not initialize", error);
        if (alive)
          setError(
            "No s’ha pogut carregar el mapa. La descripció de la ruta continua disponible.",
          );
      });
    const pins = markers.current;
    return () => {
      alive = false;
      observer?.disconnect();
      pins.clear();
      mapRef.current = null;
      terrainLayer.current = null;
      cursorMarker.current = null;
      setReady(false);
      setTerrain("loading");
      map?.remove();
    };
  }, [detail]);
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    for (const [id, marker] of markers.current)
      marker.getElement()?.classList.toggle("is-active", id === active?.id);
    const marker = markers.current.get(active?.id);
    if (!marker) {
      map.closePopup();
      return;
    }
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    map.panTo(marker.getLatLng(), { animate: !reduced });
    marker.openPopup();
    if (active.scroll)
      container.current?.scrollIntoView({
        block: "center",
        behavior: reduced ? "auto" : "smooth",
      });
  }, [active, ready]);
  useEffect(() => {
    const map = mapRef.current;
    const layer = terrainLayer.current;
    if (!ready || !map || terrain !== "ready" || !layer) return;
    if (showTerrain) layer.addTo(map);
    else layer.remove();
  }, [ready, terrain, showTerrain]);
  useEffect(() => {
    const map = mapRef.current;
    const L = leaflet.current;
    if (!ready || !map || !L) return;
    if (!cursor) {
      cursorMarker.current?.remove();
      return;
    }
    if (!cursorMarker.current)
      cursorMarker.current = L.circleMarker(cursor, {
        radius: 7,
        color: "#fff",
        weight: 3,
        fillColor: "#e8590c",
        fillOpacity: 1,
        interactive: false,
      });
    cursorMarker.current.setLatLng(cursor).addTo(map);
  }, [cursor, ready]);
  const points = detail.waypoints || [];
  return (
    <div className="route-map-wrap">
      <div
        ref={container}
        className="route-map"
        aria-label={`Mapa del traçat de ${detail.name}`}
      />
      {error && (
        <p className="map-error" role="status">
          {error}
        </p>
      )}
      {terrain === "error" ? (
        <p className="map-legend">
          No s’ha pogut carregar la capa de complexitat del terreny.
        </p>
      ) : (
        <p className="map-legend terrain-legend">
          <label>
            <input
              type="checkbox"
              checked={showTerrain}
              onChange={(event) => setShowTerrain(event.target.checked)}
            />{" "}
            Complexitat del terreny (ATES)
          </label>
          {TERRAIN.map(({ grade, label, colour }) => (
            <span key={grade}>
              <span className="terrain-key" style={{ background: colour }} />{" "}
              {label}
            </span>
          ))}
          {terrain === "loading" && <span role="status">Carregant…</span>}
        </p>
      )}
      <p className="map-legend">
        <span className="line-key" /> Traçat de pujada{" "}
        <span className="line-key descent" /> Baixada{" "}
        <span className="line-key alternate" /> Variant
        {points.some((point) => hasPosition(point) && point.kind !== "ALERT") && (
          <>
            <span className="pin-key">1</span> Punt de decisió
          </>
        )}
        {points.some((point) => hasPosition(point) && point.kind === "ALERT") && (
          <>
            <span className="pin-key alert">1</span> Punt d’atenció
          </>
        )}
      </p>
    </div>
  );
}
