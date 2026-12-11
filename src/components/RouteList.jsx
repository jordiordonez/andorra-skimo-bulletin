import { useState } from "react";
import RouteCard from "./RouteCard";
import Icon from "./Icon";
import { routeId } from "../utils/explorer";

export default function RouteList({
  routes,
  weatherData,
  weatherLoading,
  onNeedWeather,
  saved,
  onSave,
  onOpen,
  view,
  onReset,
}) {
  const [limit, setLimit] = useState(12);
  if (!routes.length)
    return (
      <div className="empty-state">
        <span className="empty-icon">
          <Icon name={view === "saved" ? "bookmark" : "compass"} size={30} />
        </span>
        <h3>
          {view === "saved"
            ? "La teva propera sortida comença aquí."
            : view === "recommended"
              ? "Avui no hi ha una selecció disponible."
              : "Cap ruta amb aquests filtres."}
        </h3>
        <p>
          {view === "saved"
            ? "Toca el marcador d’una ruta per guardar-la i tornar-hi fàcilment des d’aquest navegador."
            : view === "recommended"
              ? "Calen dades vigents i suficients per ordenar les rutes. Pots continuar explorant el catàleg."
              : "Prova un altre sector o una cerca més curta."}
        </p>
        <button className="button button-dark" onClick={onReset}>
          Explora totes les rutes <Icon name="arrow" size={17} />
        </button>
      </div>
    );
  return (
    <>
      <div className="route-grid">
        {routes.slice(0, limit).map((route) => (
          <RouteCard
            key={routeId(route)}
            route={route}
            weather={weatherData?.[route.zona_meteo]}
            weatherLoading={weatherLoading}
            onNeedWeather={onNeedWeather}
            saved={saved.includes(routeId(route))}
            onSave={onSave}
            onOpen={onOpen}
          />
        ))}
      </div>
      {routes.length > limit && (
        <div className="load-more">
          <p>
            {limit} de {routes.length} rutes
          </p>
          <button
            className="button button-outline"
            onClick={() => setLimit((value) => value + 12)}
          >
            Mostra’n {Math.min(12, routes.length - limit)} més{" "}
            <Icon name="chevron" size={17} />
          </button>
        </div>
      )}
    </>
  );
}
