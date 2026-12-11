import { useEffect, useRef, useState } from "react";
import { loadLeaflet } from "../utils/leafletLoader";

export default function RouteMap({ detail }) {
  const container = useRef(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true,
      map,
      observer;
    loadLeaflet()
      .then((L) => {
        if (!active) return;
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
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Traçat: <a href="https://visor.allaus.ad">AR+I</a>',
        })
          .on("tileerror", () => {
            if (active)
              setError(
                "El mapa de fons no es pot carregar. El traçat continua disponible.",
              );
          })
          .addTo(map);
        const collection = {
          type: "FeatureCollection",
          features: detail.trails.map((trail) => ({
            type: "Feature",
            properties: { down: trail.down, main: trail.main },
            geometry: trail.geometry,
          })),
        };
        const line = L.geoJSON(collection, {
          style: (feature) => ({
            color: feature.properties.down ? "#b44e38" : "#204f46",
            weight: 5,
            opacity: 1,
            dashArray: feature.properties.main ? undefined : "7 6",
          }),
        }).addTo(map);
        for (const [index, point] of (detail.waypoints || []).entries()) {
          const xy = point.geometry?.coordinates;
          if (
            point.geometry?.type !== "Point" ||
            !xy ||
            !Number.isFinite(xy[0]) ||
            !Number.isFinite(xy[1])
          )
            continue;
          const label = document.createElement("span");
          label.textContent = `${index + 1}. ${point.name || (point.kind === "ALERT" ? "Punt d’atenció" : "Punt de decisió")}${point.description ? ` — ${point.description}` : ""}`;
          L.circleMarker([xy[1], xy[0]], {
            radius: 7,
            color: "#fff",
            weight: 2,
            fillColor: point.kind === "ALERT" ? "#b44e38" : "#183e38",
            fillOpacity: 1,
          })
            .bindPopup(label)
            .addTo(map);
        }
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
        if (active)
          setError(
            "No s’ha pogut carregar el mapa. La descripció de la ruta continua disponible.",
          );
      });
    return () => {
      active = false;
      observer?.disconnect();
      map?.remove();
    };
  }, [detail]);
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
      <p className="map-legend">
        <span className="line-key" /> Traçat de pujada{" "}
        <span className="line-key descent" /> Baixada{" "}
        <span className="line-key alternate" /> Variant
      </p>
    </div>
  );
}
