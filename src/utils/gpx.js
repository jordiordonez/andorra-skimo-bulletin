// Builds a GPX 1.1 file from the AR+I route detail already loaded by the dialog.
// Coordinates arrive as GeoJSON [longitude, latitude, elevation?].
import { hasAltitude, isDescent, orderTrails } from "./profile.js";

const escapeXml = (value) =>
  String(value ?? "")
    // Characters that XML 1.0 forbids would make the whole file unreadable.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const coordinate = (value) => Number(value).toFixed(6);

// AR+I stores 0 where it has no altitude: leave <ele> out instead of writing 0 m.
const elevationTag = (value, indent) =>
  hasAltitude(value) ? `\n${indent}<ele>${value.toFixed(1)}</ele>` : "";

function trailName(routeName, trail, index, total) {
  if (total === 1) return routeName;
  const kind = isDescent(trail) ? "baixada" : trail.main ? "pujada" : "variant";
  return `${routeName} · ${kind} ${index + 1}`;
}

export function gpxFileName(detail) {
  const slug = String(detail.name || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const code = String(detail.code || "").replace(/[^\w-]/g, "");
  return `${[code, slug].filter(Boolean).join("-") || "ruta"}.gpx`;
}

export function buildGpx(detail) {
  const trails = (detail.trails || []).filter(
    (trail) => trail.geometry?.coordinates?.length >= 2,
  );
  if (!trails.length) throw new Error("La ruta no té cap traçat per exportar.");
  // The ascent that leaves the starting point first (many devices only follow
  // the first track of a file), then the rest as the route is travelled.
  const ordered = orderTrails(trails, detail.departure);
  const name = detail.name || "Ruta";
  const waypoints = (detail.waypoints || [])
    .filter(
      (point) =>
        point.geometry?.type === "Point" &&
        Number.isFinite(point.geometry.coordinates?.[0]) &&
        Number.isFinite(point.geometry.coordinates?.[1]),
    )
    .map((point, index) => {
      const [lon, lat, ele] = point.geometry.coordinates;
      const label =
        point.name ||
        (point.kind === "ALERT" ? "Punt d’atenció" : "Punt de decisió");
      const description = point.description
        ? `\n    <desc>${escapeXml(point.description)}</desc>`
        : "";
      return `  <wpt lat="${coordinate(lat)}" lon="${coordinate(lon)}">${elevationTag(ele, "    ")}
    <name>${escapeXml(`${index + 1}. ${label}`)}</name>${description}
    <sym>${point.kind === "ALERT" ? "Danger Area" : "Flag, Blue"}</sym>
  </wpt>`;
    });
  const tracks = ordered.map((trail, index) => {
    const points = trail.geometry.coordinates
      .map(
        ([lon, lat, ele]) =>
          `      <trkpt lat="${coordinate(lat)}" lon="${coordinate(lon)}">${elevationTag(ele, "        ")}${hasAltitude(ele) ? "\n      " : ""}</trkpt>`,
      )
      .join("\n");
    return `  <trk>
    <name>${escapeXml(trailName(name, trail, index, ordered.length))}</name>
    <type>${isDescent(trail) ? "descent" : "ascent"}</type>
    <trkseg>
${points}
    </trkseg>
  </trk>`;
  });
  const time = detail.retrievedAt
    ? `\n    <time>${escapeXml(detail.retrievedAt)}</time>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Andorra Skimo Bulletin" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">
  <metadata>
    <name>${escapeXml(name)}</name>
    <desc>${escapeXml(
      `Traçat orientatiu d’Andorra Recerca + Innovació (visor.allaus.ad)${detail.code ? `, ruta ${detail.code}` : ""}.${detail.dem_altitudes > 0 ? ` L’altitud de ${detail.dem_altitudes} ${detail.dem_altitudes === 1 ? "punt" : "punts"} que AR+I no publica és del model ASTER GDEM (NASA/METI).` : ""} No inclou informació de perill d’allaus ni substitueix el butlletí oficial.`,
    )}</desc>
    <author>
      <name>Andorra Recerca + Innovació (AR+I)</name>
      <link href="https://visor.allaus.ad"><text>Visor Allaus</text></link>
    </author>
    <copyright author="Andorra Recerca + Innovació"/>
    <link href="https://visor.allaus.ad"><text>Visor Allaus</text></link>${time}
  </metadata>
${[...waypoints, ...tracks].join("\n")}
</gpx>
`;
}

export function downloadGpx(detail) {
  const blob = new Blob([buildGpx(detail)], {
    type: "application/gpx+xml",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = gpxFileName(detail);
  document.body.append(link);
  link.click();
  link.remove();
  // Safari needs the object URL to outlive the click handler.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
