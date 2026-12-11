import Icon from "./Icon";
import { bulletinStatus } from "../utils/bulletinStatus";

const unavailable = {
  disabled:
    "Consulta la descripció original del butlletí per conèixer la textura i l’evolució de la neu.",
  insufficient_text:
    "La secció de qualitat de la neu no aporta prou informació per fer una interpretació.",
  unavailable:
    "La interpretació no està disponible. Pots consultar el text oficial del butlletí.",
  source_too_long:
    "Consulta el text oficial per conèixer les condicions descrites al butlletí.",
};

export default function SnowQuality({ bulletin, now }) {
  const current = bulletinStatus(bulletin, now).current;
  const quality = bulletin?.snow_quality;
  const analysis =
    current &&
    quality?.status === "ok" &&
    quality.source_date === bulletin?.metadata?.data_elaboracio
      ? quality.analysis
      : null;
  return (
    <section className="snow-quality" aria-labelledby="snow-quality-title">
      <div className="snow-quality-intro">
        <span className="section-number">02 / LA NEU</span>
        <h2 id="snow-quality-title">
          Quina neu <br />
          hi trobaràs?
        </h2>
        <span className="source-tag">
          <Icon name="snow" size={15} />{" "}
          {analysis ? "Interpretació amb IA" : "Font: meteo.ad"}
        </span>
      </div>
      <div className="snow-quality-body">
        {analysis ? (
          <>
            <p className="quality-summary">{analysis.summary}</p>
            <span className="fine-print">
              Suport textual: {analysis.confidence} · Butlletí del{" "}
              {bulletin.metadata.data_elaboracio}
            </span>
            <div className="snow-conditions">
              {analysis.conditions.map((condition, i) => (
                <div className="snow-condition" key={i}>
                  <span className="snow-type">Neu {condition.snow_type}</span>
                  <p>{condition.context}</p>
                  <details>
                    <summary>Veure el fragment original</summary>
                    <blockquote>{condition.evidence}</blockquote>
                  </details>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <h3>
              {current
                ? "Esperant més detall del butlletí."
                : "Cal consultar un butlletí vigent."}
            </h3>
            <p>
              {current
                ? unavailable[quality?.status] ||
                  "Consulta la descripció original de la neu al butlletí."
                : "La informació publicada ha caducat o no té una vigència verificable. No es mostra una interpretació actual."}
            </p>
          </>
        )}
        {!analysis && current && bulletin?.estabilitat_text && (
          <div className="official-excerpt">
            <span className="detail-label">
              El butlletí diu · Estabilitat del mantell
            </span>
            <blockquote>{bulletin.estabilitat_text}</blockquote>
          </div>
        )}
        <details className="source-details">
          <summary>
            Llegeix el text oficial <Icon name="chevron" size={17} />
          </summary>
          <div className="source-text">
            <h4>Qualitat de la neu</h4>
            <p>
              {bulletin?.qualitat_neu_text ||
                "Secció sense text en aquest butlletí."}
            </p>
            <h4>Estabilitat del mantell</h4>
            <p>{bulletin?.estabilitat_text || "Text no disponible."}</p>
            <a
              href="https://meteo.ad/estatneu"
              target="_blank"
              rel="noreferrer"
            >
              Butlletí complet a meteo.ad <Icon name="external" size={15} />
            </a>
          </div>
        </details>
        <p className="quality-note">
          <Icon name="info" size={16} /> La qualitat per esquiar no determina el
          perill d’allaus.
        </p>
      </div>
    </section>
  );
}
