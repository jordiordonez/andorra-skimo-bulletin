import Icon from "./Icon";
import { SECTORS } from "../utils/explorer";

export default function FilterPanel({
  filters,
  onFiltersChange,
  zones,
  isOpen,
  onToggle,
  ratingsAvailable,
}) {
  const set = (key, value) => onFiltersChange({ ...filters, [key]: value });
  const count = [filters.area, filters.terrain, filters.minSnow].filter(
    Boolean,
  ).length;
  const hasFilters = Object.values(filters).some(Boolean);
  return (
    <div className="filter-panel">
      <div className="search-row">
        <div className="search-field">
          <Icon name="search" size={22} />
          <label className="sr-only" htmlFor="route-search">
            Cerca una ruta o una vall
          </label>
          <input
            id="route-search"
            type="search"
            value={filters.search || ""}
            onChange={(e) => set("search", e.target.value)}
            placeholder="Cerca un cim, una ruta o una vall…"
            autoComplete="off"
          />
        </div>
        <button
          className={`button filter-toggle ${isOpen ? "is-open" : ""}`}
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-controls="advanced-filters"
        >
          <Icon name="sliders" /> Filtres
          {count > 0 && <span className="count-badge">{count}</span>}
        </button>
      </div>
      <div
        className="sector-filters"
        role="group"
        aria-label="Sector meteorològic"
      >
        <button
          className={`filter-chip ${!filters.sector ? "selected" : ""}`}
          aria-pressed={!filters.sector}
          onClick={() => set("sector", "")}
        >
          Tots els sectors
        </button>
        {SECTORS.map((zone) => (
          <button
            key={zone.id}
            className={`filter-chip ${filters.sector === zone.id ? "selected" : ""}`}
            aria-pressed={filters.sector === zone.id}
            onClick={() => set("sector", zone.id)}
          >
            {zone.name}
          </button>
        ))}
        {hasFilters && (
          <button
            className="text-button clear-filters"
            onClick={() => onFiltersChange({})}
          >
            <Icon name="close" size={15} /> Neteja els filtres
          </button>
        )}
      </div>
      {isOpen && (
        <div id="advanced-filters" className="advanced-filters">
          <label>
            Vall o zona
            <select
              value={filters.area || ""}
              onChange={(e) => set("area", e.target.value)}
            >
              <option value="">Totes les valls</option>
              {zones.map((zone) => (
                <option key={zone}>{zone}</option>
              ))}
            </select>
          </label>
          <label>
            Terreny ATES
            <select
              value={filters.terrain || ""}
              onChange={(e) => set("terrain", e.target.value)}
            >
              <option value="">Tots els terrenys</option>
              <option value="SIMPLE">Simple</option>
              <option value="EXIGENT">Exigent</option>
              <option value="COMPLEX">Complex</option>
            </select>
          </label>
          <label>
            Neu mínima
            <select
              disabled={!ratingsAvailable}
              value={filters.minSnow || ""}
              onChange={(e) => set("minSnow", e.target.value)}
            >
              <option value="">
                {ratingsAvailable
                  ? "Qualsevol quantitat"
                  : "Sense valoracions vigents"}
              </option>
              <option value="1">Neu justa o més</option>
              <option value="3">Neu suficient o més</option>
              <option value="5">Ben nevada</option>
            </select>
          </label>
        </div>
      )}
    </div>
  );
}
