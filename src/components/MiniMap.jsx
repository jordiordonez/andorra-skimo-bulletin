import map from "../data/minimap.json";

// Andorra's outline with the bulletin's three sectors (scripts/build_minimap.mjs).
// `sector` highlights one sector; `point` adds the route's dot.
export default function MiniMap({ sector, point, className = "", label }) {
  return (
    <svg
      className={`minimap ${className}`}
      viewBox={map.viewBox}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : "true"}
    >
      {Object.entries(map.sectors).map(([id, d]) => (
        <path
          key={id}
          d={d}
          className={`minimap-sector ${id === sector ? "on" : ""}`}
        />
      ))}
      <path d={map.outline} className="minimap-outline" />
      {point && (
        <circle className="minimap-dot" cx={point[0]} cy={point[1]} r="6.5" />
      )}
    </svg>
  );
}

