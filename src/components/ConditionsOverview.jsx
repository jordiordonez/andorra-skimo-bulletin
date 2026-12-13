import Icon from "./Icon";
import MiniMap from "./MiniMap";
import { SECTORS } from "../utils/explorer";

const levels = {
  1: "Feble",
  2: "Moderat",
  3: "Marcat",
  4: "Fort",
  5: "Molt fort",
};
export default function ConditionsOverview({
  bulletin,
  current,
  loading,
  onSector,
}) {
  return (
    <section
      className="conditions-section"
      id="condicions"
      aria-labelledby="conditions-title"
    >
      <div className="conditions-header">
        <div>
          <span className="section-number">01 / EL BUTLLETÍ</span>
          <h2 id="conditions-title">Tres sectors. Una mirada clara.</h2>
        </div>
        <a
          className="light-link"
          href="https://meteo.ad/estatneu"
          target="_blank"
          rel="noreferrer"
        >
          Font oficial <Icon name="external" size={16} />
        </a>
      </div>
      <div className="condition-grid">
        {SECTORS.map((zone) => {
          const zoneData = bulletin?.zones?.[zone.id];
          const level =
            current && levels[zoneData?.nivell_perill]
              ? zoneData.nivell_perill
              : null;
          const snow =
            bulletin?.gruixos_mantell?.[zone.id.replace("zona_", "")];
          return (
            <article className="condition-card" key={zone.id}>
              <div className="condition-zone">
                <span>{zone.number}</span>
                <h3>Sector {zone.name}</h3>
                <MiniMap
                  className="sector-minimap"
                  sector={zone.id}
                  label={`Mapa d’Andorra amb el sector ${zone.name} ressaltat`}
                />
              </div>
              <div className="danger-line">
                <span className={`danger-level danger-${level || "unknown"}`}>
                  {loading ? "·" : level || "—"}
                </span>
                <div>
                  <span className="detail-label">Perill d’allaus</span>
                  <strong>
                    {loading
                      ? "Carregant…"
                      : level
                        ? levels[level]
                        : current
                          ? "No publicat"
                          : "Sense dada vigent"}
                  </strong>
                </div>
              </div>
              {level && zoneData.nivells_perill && (
                <p className="altitude-danger">
                  {zoneData.nivells_perill.alt_altitud} per sobre de{" "}
                  {zoneData.nivells_perill.altitud_critica ||
                    "la cota indicada"}{" "}
                  · {zoneData.nivells_perill.baix_altitud} per sota
                </p>
              )}
              <div className="sector-snow">
                <span>Neu a 2.000 m</span>
                <strong>
                  N {current ? snow?.N?.gruix_2000m || "—" : "—"} <span>/</span>{" "}
                  S {current ? snow?.S?.gruix_2000m || "—" : "—"}
                </strong>
              </div>
              <button className="sector-link" onClick={() => onSector(zone.id)}>
                Explora el sector <Icon name="arrow" size={17} />
              </button>
            </article>
          );
        })}
      </div>
      <p className="conditions-note">
        <Icon name="info" size={15} /> Un nivell de perill no publicat no equival
        a perill zero. Gruixos fora de pista, segons el butlletí oficial.
      </p>
    </section>
  );
}
