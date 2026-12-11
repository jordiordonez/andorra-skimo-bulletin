import Icon from "./Icon";
export default function Legend() {
  return (
    <section
      id="metodologia"
      className="methodology"
      aria-labelledby="method-title"
    >
      <div>
        <span className="section-number">04 / AMB CRITERI</span>
        <h2 id="method-title">
          Les dades orienten.
          <br />
          Tu llegeixes el terreny.
        </h2>
        <p>
          Aquesta eina ajuda a preparar una sortida. El butlletí oficial,
          l’observació sobre el terreny i la teva experiència són
          imprescindibles.
        </p>
      </div>
      <div className="method-accordions">
        <details>
          <summary>
            Com s’ordenen les rutes? <Icon name="chevron" size={18} />
          </summary>
          <p>
            L’índex orientatiu combina un índex de quantitat de neu i un índex
            de terreny–perill. Pren el menor dels dos i resta 0,5 si hi ha
            coincidència amb orientacions assenyalades. No és una probabilitat
            d’allau ni una certificació de seguretat.
          </p>
          <p>
            Si el butlletí ha caducat o falta el nivell de perill, la valoració
            no es mostra. La selecció del dia inclou només rutes amb valoració
            vigent superior a zero.
          </p>
        </details>
        <details>
          <summary>
            Què volen dir les dades de neu? <Icon name="chevron" size={18} />
          </summary>
          <p>
            El gruix prové de les taules oficials per sector, cota i orientació.
            L’índex de quantitat estima disponibilitat de neu amb les cotes de
            la ruta; no mesura la qualitat del lliscament ni garanteix
            continuïtat del mantell.
          </p>
          <p>
            La interpretació amb IA resumeix el text de qualitat de la neu i
            conserva fragments de la font. Pot contenir errors i no modifica el
            grau de perill oficial.
          </p>
        </details>
        <details>
          <summary>
            Què és el terreny ATES? <Icon name="chevron" size={18} />
          </summary>
          <p>
            ATES classifica l’exposició del terreny a les allaus: simple,
            exigent o complex. Descriu l’itinerari; les condicions de la neu
            canvien cada dia.
          </p>
          <p>
            Consulta el traçat, els detalls i la cartografia al{" "}
            <a href="https://visor.allaus.ad" target="_blank" rel="noreferrer">
              Visor Allaus d’Andorra Recerca + Innovació
            </a>
            .
          </p>
        </details>
        <details>
          <summary>
            D’on surten les dades? <Icon name="chevron" size={18} />
          </summary>
          <p>
            <a
              href="https://meteo.ad/estatneu"
              target="_blank"
              rel="noreferrer"
            >
              Servei Meteorològic Nacional
            </a>
            : butlletí, perill i gruixos.{" "}
            <a href="https://visor.allaus.ad" target="_blank" rel="noreferrer">
              Andorra Recerca + Innovació
            </a>
            : rutes i classificació del terreny.{" "}
            <a href="https://open-meteo.com" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>
            : previsió de referència del sector.
          </p>
          <p>
            Les rutes desades es guarden només en aquest navegador. No cal crear
            un compte.
          </p>
        </details>
      </div>
    </section>
  );
}
