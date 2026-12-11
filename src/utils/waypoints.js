export const waypointLabel = (point) =>
  point.name ||
  (point.kind === "ALERT" ? "Punt d’atenció" : "Punt de decisió");

export const hasPosition = (point) =>
  point.geometry?.type === "Point" &&
  Number.isFinite(point.geometry.coordinates?.[0]) &&
  Number.isFinite(point.geometry.coordinates?.[1]);
