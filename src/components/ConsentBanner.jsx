export default function ConsentBanner({ onChoose }) {
  return (
    <section
      className="consent-banner"
      role="region"
      aria-label="Consentiment d’analítica"
    >
      <div>
        <h2>Vols que es comptin les visites?</h2>
        <p>
          La web fa servir Google Analytics per saber quanta gent la visita i
          quines parts. Només s’activa si l’acceptes, i posa galetes al teu
          navegador. La web funciona igual si dius que no.{" "}
          <a href="privacitat.html">Política de privacitat</a>
        </p>
      </div>
      <div className="consent-actions">
        <button className="button button-outline" onClick={() => onChoose(false)}>
          Rebutja
        </button>
        <button className="button button-outline" onClick={() => onChoose(true)}>
          Accepta
        </button>
      </div>
    </section>
  );
}
