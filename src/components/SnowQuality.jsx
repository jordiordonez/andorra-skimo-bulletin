import { bulletinStatus } from '../utils/bulletinStatus';

const unavailable = {
  disabled: 'Anàlisi IA no activada. Pots consultar el text oficial a continuació.',
  insufficient_text: 'El butlletí no aporta prou text sobre la qualitat de la neu per interpretar-la.',
  unavailable: 'L’anàlisi IA no està disponible per a aquest butlletí.',
  source_too_long: 'El text necessita revisió abans de generar una anàlisi.',
};

export default function SnowQuality({ bulletin }) {
  const status = bulletinStatus(bulletin);
  const quality = bulletin?.snow_quality;
  const analysis = status.current && quality?.status === 'ok'
    && quality.source_date === bulletin?.metadata?.data_elaboracio ? quality.analysis : null;
  return (
    <section className="mb-6 rounded-2xl bg-white p-6 shadow-xl" aria-labelledby="snow-quality-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="snow-quality-title" className="text-2xl font-bold text-slate-800">Qualitat de la neu</h2>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700">
          {analysis ? 'Interpretació amb IA' : 'Butlletí oficial'}
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-500">Butlletí: {bulletin?.metadata?.data_elaboracio || 'No disponible'}</p>
      {!status.current && <p role="alert" className="mt-3 rounded-lg bg-amber-100 p-3 text-amber-950">
        Butlletí caducat o sense vigència verificable. No es mostren recomanacions actuals.
      </p>}
      {analysis ? <>
        <p className="mt-4 text-slate-800">{analysis.summary}</p>
        <p className="mt-2 text-sm text-slate-600">Suport del text: {analysis.confidence}</p>
        <ul className="mt-4 space-y-3">
          {analysis.conditions.map((condition, index) => <li key={index} className="rounded-xl bg-blue-50 p-4">
            <p className="font-semibold text-blue-950">Neu {condition.snow_type}</p>
            <p className="text-slate-700">{condition.context}</p>
            <blockquote className="mt-2 border-l-2 border-blue-300 pl-3 text-sm text-slate-600">{condition.evidence}</blockquote>
          </li>)}
        </ul>
      </> : <p className="mt-4 text-slate-700">{unavailable[quality?.status] || 'Consulta el text original del butlletí.'}</p>}
      <p className="mt-4 text-sm text-slate-600">La textura de la neu i el perill d’allaus són aspectes diferents. Aquesta interpretació no avalua la seguretat d’una ruta.</p>
      <details className="mt-4 border-t border-slate-200 pt-4">
        <summary className="cursor-pointer font-semibold text-blue-800">Llegir el text oficial</summary>
        <h3 className="mt-3 font-semibold">Qualitat de la neu</h3>
        <p className="mt-1 whitespace-pre-line text-slate-700">{bulletin?.qualitat_neu_text || 'Secció sense text.'}</p>
        <h3 className="mt-3 font-semibold">Estabilitat del mantell</h3>
        <p className="mt-1 whitespace-pre-line text-slate-700">{bulletin?.estabilitat_text || 'Secció sense text.'}</p>
      </details>
      <a href="https://meteo.ad/estatneu" target="_blank" rel="noreferrer" className="mt-4 inline-block font-semibold text-blue-700 underline">Consultar meteo.ad →</a>
    </section>
  );
}
