import { useState, useEffect, useRef, useCallback } from "react";
import { getAllData } from "./utils/dataLoader";
import { fetchAllWeather } from "./utils/weatherService";
import { bulletinStatus } from "./utils/bulletinStatus";
import { getUniqueZones } from "./utils/routeRanking";
import {
  isRecommended,
  readSavedRoutes,
  selectRoutes,
  sortExplorerRoutes,
} from "./utils/explorer";
import FilterPanel from "./components/FilterPanel";
import Legend from "./components/Legend";
import ConsentBanner from "./components/ConsentBanner";
import {
  readConsent,
  saveConsent,
  startAnalytics,
  stopAnalytics,
} from "./utils/consent";
import RouteList from "./components/RouteList";
import SnowQuality from "./components/SnowQuality";
import ConditionsOverview from "./components/ConditionsOverview";
import Icon from "./components/Icon";
import RouteDialog from "./components/RouteDialog";
import heroImage from "./assets/hero.webp";

// Franja de condol: visible fins diumenge 27/12/2026 inclòs (hora d'Andorra).
// Passada la data, es pot esborrar juntament amb .condol d'index.css.
const MOSTRA_CONDOL = Date.now() < Date.parse("2026-12-28T00:00:00+01:00");

function App() {
  const [data, setData] = useState({
    butlleti: null,
    routes: [],
    weatherData: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [filters, setFilters] = useState({});
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState("all");
  const [sortBy, setSortBy] = useState("final");
  const [saved, setSaved] = useState(() => {
    try {
      return readSavedRoutes(globalThis.localStorage);
    } catch {
      return [];
    }
  });
  const [storageError, setStorageError] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [selectedId, setSelectedId] = useState(
    () => window.location.hash.match(/^#ruta-(\d+)$/)?.[1] || null,
  );
  useEffect(() => {
    const sync = () =>
      setSelectedId(window.location.hash.match(/^#ruta-(\d+)$/)?.[1] || null);
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);
  const openRoute = (route) => {
    const id = String(route.route_index_global);
    history.pushState(null, "", `#ruta-${id}`);
    setSelectedId(id);
  };
  const closeRoute = () => {
    history.replaceState(null, "", "#rutes");
    setSelectedId(null);
  };

  useEffect(() => {
    let active = true;
    getAllData({ includeWeather: false })
      .then((result) => {
        if (!active) return;
        setData((previous) => ({
          ...result,
          weatherData: previous.weatherData,
        }));
        setError(!result.routes);
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setError(true);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  // The forecast comes from a third party (Open-Meteo): ask for it only when
  // a visitor opens a route's details, never on page load.
  const weatherRequested = useRef(false);
  const requestWeather = useCallback(() => {
    if (weatherRequested.current) return;
    weatherRequested.current = true;
    setWeatherLoading(true);
    fetchAllWeather()
      .then((weather) =>
        setData((previous) => ({ ...previous, weatherData: weather })),
      )
      .catch(() => {})
      .finally(() => setWeatherLoading(false));
  }, []);
  const [consent, setConsent] = useState(() => readConsent());
  const [askConsent, setAskConsent] = useState(false);
  useEffect(() => {
    if (consent === true) startAnalytics();
  }, [consent]);
  const chooseConsent = (analytics) => {
    saveConsent(analytics);
    setConsent(analytics);
    setAskConsent(false);
    if (!analytics) stopAnalytics();
  };
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const toggleSaved = (id) => {
    const next = saved.includes(id)
      ? saved.filter((value) => value !== id)
      : [...saved, id];
    setSaved(next);
    setSaveMessage(
      next.includes(id)
        ? "Ruta afegida a les teves desades."
        : "Ruta retirada de les desades.",
    );
    try {
      localStorage.setItem("skimo-saved-routes", JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };
  const current = bulletinStatus(data.butlleti, now).current;
  const routes = (data.routes || []).map((route) =>
    current ? route : { ...route, ratings_available: false },
  );
  const recommendations = routes.filter(isRecommended).length;
  const results = sortExplorerRoutes(
    selectRoutes(routes, filters, view, saved),
    sortBy,
  );
  const metadata = data.butlleti?.metadata;
  const savedCount = routes.filter((route) =>
    saved.includes(String(route.route_index_global)),
  ).length;
  const reset = () => {
    setFilters({});
    setView("all");
  };
  const exploreSector = (sector) => {
    setFilters({ sector });
    setView("all");
    document.getElementById("rutes")?.scrollIntoView({ behavior: "smooth" });
  };
  const openSaved = () => {
    setView("saved");
    setFilters({});
    document.getElementById("rutes")?.scrollIntoView({ behavior: "smooth" });
  };
  const retry = () => {
    setLoading(true);
    setError(false);
    setAttempt((value) => value + 1);
  };

  return (
    <>
      <a className="skip-link" href="#rutes">
        Salta a les rutes
      </a>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#inici" aria-label="Skimo Andorra, inici">
            <span className="brand-mark">
              <Icon name="mountain" size={28} />
            </span>
            <span>
              skimo<span className="brand-place">ANDORRA</span>
            </span>
          </a>
          <nav aria-label="Navegació principal">
            <a href="#condicions">Condicions</a>
            <a href="#rutes">Rutes</a>
            <a href="#metodologia">Com funciona</a>
          </nav>
          <button className="saved-nav" onClick={openSaved}>
            <Icon name="bookmark" size={18} />
            <span>Desades</span>
            <span className="saved-count">{savedCount}</span>
          </button>
        </div>
      </header>
      {MOSTRA_CONDOL && (
        <p className="condol">
          El nostre condol a les famílies i companys de les tres persones
          mortes el 23 de desembre a la Bonaigua mentre treballaven per fer la
          muntanya més segura per a tothom.
        </p>
      )}
      <main id="inici">
        <section className="hero page-width" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="tiny-cross">+</span> BUTLLETÍ D’ALLAUS I ITINERARIS
            </div>
            <h1 id="hero-title">
              Esquí de muntanya
              <br />a <em>Andorra</em>
            </h1>
            <p>
              Perill d’allaus, neu i itineraris, a partir del butlletí oficial
              de meteo.ad i de les dades d’AR+I.
            </p>
            <a className="button button-dark" href="#rutes">
              Veure els itineraris <Icon name="arrow" size={19} />
            </a>
            <span className="hero-footnote">
              {loading ? "Carregant el catàleg" : `${routes.length} itineraris`}
              <span />3 sectors meteorològics
            </span>
          </div>
          <figure className="hero-photo">
            <img
              src={heroImage}
              alt="Grup d’esquiadors de muntanya avançant per un paisatge nevat"
              fetchPriority="high"
            />
            <div className="photo-label">
              <Icon name="compass" size={18} /> ESQUÍ DE MUNTANYA
            </div>
          </figure>
        </section>
        <div className="page-width">
          <div
            className={`bulletin-strip ${!current && !loading ? "outdated" : ""}`}
          >
            <div className="bulletin-state">
              <span className={`status-dot ${current ? "current" : ""}`} />
              {loading
                ? "Consultant el butlletí…"
                : current
                  ? "Butlletí vigent"
                  : "Butlletí no vigent"}
            </div>
            <span>
              Elaborat <strong>{metadata?.data_elaboracio || "—"}</strong>
            </span>
            <span>
              Vàlid fins al <strong>{metadata?.valid_fins || "—"}</strong>
            </span>
            <a
              href="https://meteo.ad/estatneu"
              target="_blank"
              rel="noreferrer"
            >
              Consulta l’original <Icon name="external" size={14} />
            </a>
          </div>
          {!loading && !current && (
            <div className="notice" role="alert">
              <Icon name="alert" />
              <p>
                <strong>Les condicions poden haver canviat.</strong> Les
                valoracions actuals estan desactivades. Consulta un butlletí
                vigent abans de planificar la sortida.
              </p>
            </div>
          )}
          <ConditionsOverview
            bulletin={data.butlleti}
            current={current}
            loading={loading}
            onSector={exploreSector}
          />
          {!loading && <SnowQuality bulletin={data.butlleti} now={now} />}
          <section
            id="rutes"
            className="explorer"
            aria-labelledby="explorer-title"
          >
            <div className="section-heading">
              <div>
                <span className="section-number">03 / RUTES</span>
                <h2 id="explorer-title">Itineraris</h2>
                <p>
                  Explora el terreny. Compara les dades. Desa les teves rutes.
                </p>
              </div>
              <span className="catalogue-count">
                {routes.length}
                <small>RUTES AL CATÀLEG</small>
              </span>
            </div>
            <div
              className="explorer-tabs"
              role="group"
              aria-label="Vista de rutes"
            >
              {[
                ["all", "Totes les rutes", routes.length],
                ["recommended", "Selecció del dia", recommendations],
                ["saved", "Desades", savedCount],
              ].map(([key, label, count]) => (
                <button
                  key={key}
                  className={view === key ? "active" : ""}
                  aria-pressed={view === key}
                  onClick={() => {
                    setView(key);
                    if (key === "recommended") setSortBy("final");
                  }}
                >
                  {key === "saved" && <Icon name="bookmark" size={16} />}
                  {label}
                  <span>{count}</span>
                </button>
              ))}
            </div>
            <FilterPanel
              filters={filters}
              onFiltersChange={setFilters}
              zones={getUniqueZones(routes)}
              isOpen={showFilters}
              onToggle={() => setShowFilters((value) => !value)}
              ratingsAvailable={routes.some((route) => route.ratings_available)}
            />
            {storageError && (
              <p className="notice" role="status">
                Aquest navegador no permet guardar preferències. Les desades es
                mantindran només mentre tinguis aquesta pàgina oberta.
              </p>
            )}
            <p className="sr-only" role="status">
              {saveMessage}
            </p>
            {view === "all" && !loading && !recommendations && (
              <p className="catalogue-notice">
                <Icon name="info" size={17} /> Catàleg per explorar: avui no hi
                ha prou dades o valoracions per oferir una selecció de rutes.
              </p>
            )}
            <div className="results-bar">
              <p role="status">
                {loading
                  ? "Carregant les rutes…"
                  : `${results.length} ${results.length === 1 ? "ruta" : "rutes"}`}
                {view === "saved" && (
                  <span> · Guardades en aquest navegador</span>
                )}
              </p>
              <label>
                Ordena per{" "}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="final">Més estrelles</option>
                  <option value="snow">Més neu</option>
                  <option value="name">Nom de la ruta</option>
                  <option value="distance">Distància més curta</option>
                  <option value="elevation">Menys desnivell</option>
                </select>
              </label>
            </div>
            {error ? (
              <div className="empty-state" role="alert">
                <Icon name="alert" size={28} />
                <h3>No hem pogut carregar les rutes.</h3>
                <p>Comprova la connexió i torna-ho a provar.</p>
                <button className="button button-dark" onClick={retry}>
                  Torna-ho a provar
                </button>
              </div>
            ) : loading ? (
              <div className="route-grid" aria-busy="true">
                {[1, 2, 3].map((i) => (
                  <div className="route-skeleton" key={i}>
                    <div />
                    <div />
                    <div />
                  </div>
                ))}
              </div>
            ) : (
              <RouteList
                key={JSON.stringify([filters, view, sortBy])}
                routes={results}
                weatherData={data.weatherData}
                weatherLoading={weatherLoading}
                onNeedWeather={requestWeather}
                saved={saved}
                onSave={toggleSaved}
                onOpen={openRoute}
                view={view}
                onReset={reset}
              />
            )}
          </section>
          <Legend />
        </div>
      </main>
      {selectedId !== null &&
        routes.some(
          (route) => String(route.route_index_global) === selectedId,
        ) && (
          <RouteDialog
            key={selectedId}
            route={routes.find(
              (route) => String(route.route_index_global) === selectedId,
            )}
            onClose={closeRoute}
          />
        )}
      <footer className="site-footer">
        <div className="page-width">
          <div className="footer-top">
            <a className="brand" href="#inici">
              <span className="brand-mark">
                <Icon name="mountain" size={28} />
              </span>
              <span>
                skimo<span className="brand-place">ANDORRA</span>
              </span>
            </a>
            <p>La muntanya, amb perspectiva.</p>
            <a className="light-link" href="#inici">
              Torna amunt ↑
            </a>
          </div>
          <div className="footer-bottom">
            <p>
              Andorra Skimo Bulletin · Eina informativa independent.
              <br />
              Fonts:{" "}
              <a
                href="https://meteo.ad/estatneu"
                target="_blank"
                rel="noreferrer"
              >
                meteo.ad
              </a>{" "}
              ·{" "}
              <a
                href="https://visor.allaus.ad"
                target="_blank"
                rel="noreferrer"
              >
                ARI / Visor Allaus
              </a>{" "}
              ·{" "}
              <a href="https://open-meteo.com" target="_blank" rel="noreferrer">
                Open-Meteo
              </a>{" "}
              ·{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
              >
                © OpenStreetMap
              </a>
            </p>
            <p>
              No substitueix el butlletí oficial ni la valoració sobre el
              terreny.
              <br />
              CC BY-NC-SA 4.0
              <span className="footer-links">
                <a href="privacitat.html">Privacitat</a>
                <button onClick={() => setAskConsent(true)}>
                  Preferències d’analítica
                </button>
              </span>
            </p>
          </div>
        </div>
      </footer>
      {(consent === null || askConsent) && (
        <ConsentBanner onChoose={chooseConsent} />
      )}
    </>
  );
}
export default App;
