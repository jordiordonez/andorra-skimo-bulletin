import Icon from "./Icon";
const value = (number, unit) =>
  Number.isFinite(number) ? `${number}${unit}` : "—";

export default function WeatherDisplay({ weather, loading }) {
  if (!weather && loading)
    return (
      <p className="weather-unavailable" role="status">
        <Icon name="wind" size={16} /> Carregant la previsió del sector…
      </p>
    );
  if (!weather)
    return (
      <p className="weather-unavailable">
        <Icon name="wind" size={16} /> Previsió meteorològica no disponible.
      </p>
    );
  return (
    <div className="weather-detail">
      <div className="detail-label">Previsió del sector · 2.000 m</div>
      <div className="weather-values">
        <span>
          <strong>{value(weather.current?.temperature, "°")}</strong>{" "}
          temperatura
        </span>
        <span>
          <strong>{value(weather.current?.windSpeed, " km/h")}</strong> vent{" "}
          {weather.current?.windDirection}
        </span>
        <span>
          <strong>{value(weather.tomorrow?.snowfall, " cm")}</strong> neu
          prevista demà
        </span>
      </div>
      <p className="fine-print">
        Open-Meteo · Punt de referència del sector, no mesura de la ruta.
      </p>
    </div>
  );
}
