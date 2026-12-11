import Icon from "./Icon";

// Mirrors scripts/generate_butlleti_csv.py (_rating_perill): keep both in step.
const DANGER = [
  [1, "Feble"],
  [2, "Moderat"],
  [3, "Marcat"],
  [4, "Fort"],
  [5, "Molt fort"],
];
const TERRAIN = [
  ["Simple", 1],
  ["Exigent", 1.5],
  ["Complex", 2],
];
const terrainIndex = (level, factor) =>
  Math.max(0, Math.floor(5 - factor * level));
const SAFETY_SCALE = [
  [4, "Condicions favorables", "Terreny poc complex i perill baix."],
  [3, "Cal precaució", "Terreny o perill moderats."],
  [2, "Molta precaució", "Terreny exigent o perill marcat."],
  [1, "Condicions perilloses", "Terreny molt exposat amb perill alt."],
  [0, "No recomanable", "La combinació de terreny i perill és excessiva."],
];
const SNOW_SCALE = [
  [5, "25 cm o més"],
  [4, "20 cm"],
  [3, "15 cm"],
  [2, "10 cm"],
  [1, "5 cm"],
  [0, "Sense neu contínua a la sortida o al cim"],
];
const Level = ({ value }) => (
  <span className={`method-level level-${value}`}>{value}</span>
);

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
          <p className="method-formula">
            índex = mínim (neu, terreny–perill) − 0,5 si hi ha orientacions
            assenyalades · sempre entre 0 i 5
          </p>
        </details>
        <details>
          <summary>
            Com es calcula l’índex de terreny–perill?{" "}
            <Icon name="chevron" size={18} />
          </summary>
          <p>
            Creuem la complexitat del terreny de la ruta (classificació ATES)
            amb el grau de perill del butlletí del dia, seguint la lògica de
            l’<strong>Avaluator</strong> d’Avalanche Canada: com més complex és
            el terreny, més penalitza cada grau de perill.
          </p>
          <div className="method-table-wrap">
            <table className="method-table">
              <caption>Índex de terreny–perill segons terreny i perill</caption>
              <thead>
                <tr>
                  <th scope="col">Perill del butlletí</th>
                  {TERRAIN.map(([name]) => (
                    <th scope="col" key={name}>
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DANGER.map(([level, name]) => (
                  <tr key={level}>
                    <th scope="row">
                      {level} · {name}
                    </th>
                    {TERRAIN.map(([terrain, factor]) => (
                      <td key={terrain}>
                        <Level value={terrainIndex(level, factor)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Càlcul: 5 − grau en terreny simple, 5 − 1,5 × grau en terreny
            exigent i 5 − 2 × grau en terreny complex, arrodonit cap avall i
            mai per sota de zero. Quan el butlletí dona un grau diferent per
            sobre i per sota d’una cota, fem servir el que correspon al punt més
            alt de la ruta.
          </p>
          <ul className="method-scale">
            {SAFETY_SCALE.map(([value, title, detail]) => (
              <li key={value}>
                <Level value={value} />
                <span>
                  <strong>{title}.</strong> {detail}
                </span>
              </li>
            ))}
          </ul>
          <figure className="method-figure">
            <img
              src={`${import.meta.env.BASE_URL}assets/avaluator_index.jpg`}
              alt="Gràfic de l’Avaluator: perill del butlletí a l’eix vertical, complexitat del terreny a l’horitzontal, i les franges diagonals que hi situen els nostres nivells de 0 a 4."
              loading="lazy"
              width="1062"
              height="663"
            />
            <figcaption>
              Els nostres nivells situats sobre l’Avaluator v2.0 Trip Planner.
              Adaptació pròpia; gràfic original © 2010{" "}
              <a
                href="https://www.avalanche.ca"
                target="_blank"
                rel="noreferrer"
              >
                Avalanche Canada
              </a>
              .
            </figcaption>
          </figure>
        </details>
        <details>
          <summary>
            Com es calcula l’índex de quantitat de neu?{" "}
            <Icon name="chevron" size={18} />
          </summary>
          <p>
            Mirem el gruix de neu al <strong>punt més baix de la ruta</strong>,
            que és on n’hi ha menys. El butlletí dona el gruix a 1.500, 2.000 i
            2.500 m per sector i orientació; entre aquestes cotes, i entre el
            límit del mantell continu i els 1.500 m, l’interpolem i
            l’arrodonim a 5 cm.
          </p>
          <ul className="method-scale">
            {SNOW_SCALE.map(([value, title]) => (
              <li key={value}>
                <Level value={value} />
                <span>{title}</span>
              </li>
            ))}
          </ul>
          <p>
            <strong>Criteri conservador.</strong> Si la ruta té algun vessant
            amb component sud, fem servir la taula de solana, que sol tenir
            menys neu; si no, la d’obaga. L’índex és zero quan la sortida queda
            per sota del límit del mantell continu, o quan no hi ha neu a la
            sortida o al cim.
          </p>
        </details>
        <details>
          <summary>
            Què són les orientacions assenyalades?{" "}
            <Icon name="chevron" size={18} />
          </summary>
          <p>
            El butlletí indica en quines orientacions es concentren els
            problemes d’allaus de cada sector. Si alguna orientació de la ruta
            hi coincideix, la fitxa ho avisa i l’índex orientatiu baixa 0,5
            punts, perquè una ruta sense vessants assenyalats passi al davant
            d’una altra d’equivalent que en té.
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
            : previsió de referència del sector. Mapa de fons de les fitxes
            de ruta:{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              © col·laboradors d’OpenStreetMap
            </a>,
            dades sota llicència ODbL.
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
