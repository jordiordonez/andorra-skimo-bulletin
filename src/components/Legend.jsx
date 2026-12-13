import Icon from "./Icon";
import {
  DANGER_LABEL,
  SAFETY_LABEL,
  TERRAINS,
  safetyLevel,
} from "../utils/scales";

const SAFETY_MEANING = [
  ["normal", "Les condicions habituals de la muntanya hivernal."],
  ["extra", "Cal més experiència, marges més amplis i triar bé el traçat."],
  ["no", "La combinació de terreny i perill és excessiva per sortir-hi."],
];
const SNOW_SCALE = [
  ["ben_nevada", "Ben nevada", "25 cm o més"],
  ["suficient", "Neu suficient", "15 a 20 cm"],
  ["justa", "Neu justa", "5 a 10 cm"],
  ["sense", "Sense neu", "Sense neu contínua a la sortida o al cim"],
];
const QUALITY_SCALE = [
  [
    "bona",
    "Bona",
    "Neu recent (15 cm o més caiguts), mantell tou, o neu primavera amb bon regel nocturn.",
  ],
  [
    "irregular",
    "Irregular",
    "Neu treballada pel vent, mantell molt variable, humidificació, una mica de pluja, regel feble o neu recent sobre crosta.",
  ],
  [
    "dolenta",
    "Dolenta",
    "Crosta dura o gel, pluja, mantell humit de manera generalitzada o nit sense regel.",
  ],
];
const STAR_EXAMPLES = [
  [5, "Precaució normal, ben nevada i qualitat bona."],
  [4, "Precaució normal i ben nevada, sense dades de qualitat."],
  [3, "Precaució extra i ben nevada: és el màxim amb precaució extra."],
  [1, "Precaució extra amb neu justa."],
  [0, "No recomanada, o sense neu a la ruta."],
];
const Level = ({ value }) => (
  <span className={`method-word ${value}`}>{SAFETY_LABEL[value]}</span>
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
            Què volen dir les estrelles? <Icon name="chevron" size={18} />
          </summary>
          <p>
            Cada ruta rep tres valoracions amb paraules:{" "}
            <strong>seguretat</strong>, <strong>neu</strong> i{" "}
            <strong>qualitat</strong>. Les estrelles les resumeixen per poder
            ordenar les rutes del dia. No són una probabilitat d’allau ni una
            certificació de seguretat, i no tenen res a veure amb l’escala de
            perill d’1 a 5 del butlletí.
          </p>
          <ul className="method-scale">
            {STAR_EXAMPLES.map(([value, text]) => (
              <li key={value}>
                <span className="method-stars">
                  {"★".repeat(value)}
                  <i>{"★".repeat(5 - value)}</i>
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <p className="method-formula">
            Precaució normal 2 punts, extra 1 · Ben nevada 2, suficient 1, justa
            0 · Qualitat bona +1, dolenta −1 · sempre entre 1 i 5, i com a màxim
            3 amb precaució extra
          </p>
          <p>
            A igualtat d’estrelles, passa al davant la ruta amb el nivell de
            seguretat més favorable, després la que no té vessants exposats i
            després la de millor qualitat. Si el butlletí ha caducat o no
            publica el nivell de perill, no es mostra cap valoració.
          </p>
        </details>
        <details>
          <summary>
            Com es decideix la seguretat? <Icon name="chevron" size={18} />
          </summary>
          <p>
            Creuem la complexitat del terreny de la ruta (classificació ATES)
            amb el nivell de perill del butlletí del dia, seguint les tres zones
            de l’<strong>Avaluator</strong> d’Avalanche Canada. Cap nivell vol
            dir «segur».
          </p>
          <ul className="method-scale">
            {SAFETY_MEANING.map(([value, text]) => (
              <li key={value}>
                <Level value={value} />
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <div className="method-table-wrap">
            <table className="method-table">
              <caption>
                Nivell de seguretat segons perill, terreny i vessants exposats
              </caption>
              <thead>
                <tr>
                  <th scope="col" rowSpan="2">
                    Perill
                  </th>
                  {TERRAINS.map(([key, name]) => (
                    <th scope="colgroup" colSpan="2" key={key}>
                      {name}
                    </th>
                  ))}
                </tr>
                <tr>
                  {TERRAINS.flatMap(([key]) => [
                    <th scope="col" key={`${key}-a`}>
                      Sense
                    </th>,
                    <th scope="col" key={`${key}-b`}>
                      Exposat
                    </th>,
                  ])}
                </tr>
              </thead>
              <tbody>
                {[1, 2, 3, 4, 5].map((danger) => (
                  <tr key={danger}>
                    <th scope="row">
                      {danger} · {DANGER_LABEL[danger]}
                    </th>
                    {TERRAINS.flatMap(([key]) =>
                      [false, true].map((exposed) => {
                        const value = safetyLevel(key, danger, exposed);
                        return (
                          <td
                            key={`${key}-${exposed}`}
                            className={`cell-${value}`}
                            title={SAFETY_LABEL[value]}
                          >
                            {
                              { normal: "Normal", extra: "Extra", no: "No" }[
                                value
                              ]
                            }
                          </td>
                        );
                      }),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            <strong>Vessants exposats.</strong> El butlletí assenyala en quines
            orientacions es concentra el perill de cada sector. Si algun vessant
            de la ruta mira cap a una d’aquestes orientacions, la ruta es valora
            com si el perill fos un nivell més alt: és la columna «Exposat» de la
            taula. Passa sovint, perquè molts dies el butlletí assenyala gairebé
            totes les orientacions. La fitxa de cada ruta diu quins vessants hi
            coincideixen, i el detall és al butlletí oficial.
          </p>
          <p>
            Quan el butlletí dona un nivell diferent per sobre i per sota d’una
            cota, fem servir el que correspon al punt més alt de la ruta.
          </p>
          <figure className="method-figure">
            <img
              src={`${import.meta.env.BASE_URL}assets/avaluator-original.jpg`}
              alt="Avaluator v2.0 Trip Planner d’Avalanche Canada: el nivell de perill a l’eix vertical i la complexitat del terreny a l’horitzontal delimiten tres zones, precaució, precaució extra i no recomanat."
              loading="lazy"
              width="1200"
              height="900"
            />
            <figcaption>
              Avaluator v2.0 Trip Planner, © 2010{" "}
              <a
                href="https://www.avalanche.ca"
                target="_blank"
                rel="noreferrer"
              >
                Avalanche Canada
              </a>
              . La nostra taula n’és una adaptació pròpia i no és una eina
              d’Avalanche Canada.
            </figcaption>
          </figure>
        </details>
        <details>
          <summary>
            Com es valora la neu? <Icon name="chevron" size={18} />
          </summary>
          <p>
            Mirem el gruix de neu al <strong>punt més baix de la ruta</strong>,
            que és on n’hi ha menys. El butlletí dona el gruix a 1.500, 2.000 i
            2.500 m per sector i orientació; entre aquestes cotes, i entre el
            límit del mantell continu i els 1.500 m, l’interpolem i
            l’arrodonim a 5 cm.
          </p>
          <ul className="method-scale">
            {SNOW_SCALE.map(([key, title, detail]) => (
              <li key={key}>
                <span className={`method-word snow-${key}`}>{title}</span>
                <span>{detail}</span>
              </li>
            ))}
          </ul>
          <p>
            <strong>Criteri conservador.</strong> Si la ruta té algun vessant
            amb component sud, fem servir la taula de solana, que sol tenir
            menys neu; si no, la d’obaga. Sense neu contínua a la sortida o al
            cim, la ruta té zero estrelles.
          </p>
        </details>
        <details>
          <summary>
            Com es valora la qualitat de la neu?{" "}
            <Icon name="chevron" size={18} />
          </summary>
          <p>
            La qualitat surt del text del butlletí, que està escrit amb un
            catàleg tancat de frases. Reconeixem cada frase amb regles fixes,
            sense intel·ligència artificial, i en traiem el tipus de neu i on
            s’aplica: sector, orientació i altitud.
          </p>
          <ul className="method-scale">
            {QUALITY_SCALE.map(([key, title, detail]) => (
              <li key={key}>
                <span className={`method-word quality-${key}`}>{title}</span>
                <span>{detail}</span>
              </li>
            ))}
          </ul>
          <p>
            Una condició compta per a una ruta quan cobreix almenys la meitat
            del seu desnivell; si n’hi ha de contràries, mana la pitjor. Les
            previsions de nevada no compten com a neu recent. Si el butlletí no
            diu res aplicable, la fitxa ho indica i les estrelles no canvien.
          </p>
          <p>
            <strong>Només ordena.</strong> La qualitat suma o resta una estrella
            però mai canvia el nivell de seguretat: la millor neu pols sol
            coincidir amb més perill. És una lectura d’un text breu i general, i
            molts dies és la mateixa per a tot un sector.
          </p>
        </details>
        <details>
          <summary>
            Què fa la intel·ligència artificial?{" "}
            <Icon name="chevron" size={18} />
          </summary>
          <p>
            Només redacta el resum de la secció «Quina neu hi trobaràs?» a
            partir del text del butlletí, i hi conserva fragments literals de la
            font. Pot contenir errors. No intervé en les estrelles, ni en la
            seguretat, ni en la qualitat de cada ruta.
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
