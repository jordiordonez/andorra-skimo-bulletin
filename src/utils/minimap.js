import map from "../data/minimap.json";

// Where a route sits on the minimap: the middle of its AR+I main trail.
export const routePoint = (id) => map.points[id] ?? null;
