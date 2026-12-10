import { useEffect, useState } from 'react';
import { getInboxStats } from '@/services/forwardings.service';
import { formatHours } from '@/utils/format.utils';

function Kpi({ label, value, hint, tone }) {
  return (
    <div className={`kpi${tone ? ` kpi--${tone}` : ''}`}>
      <span className="kpi-label">{label}</span>
      <strong className="kpi-value">{value}</strong>
      {hint && <small className="kpi-hint">{hint}</small>}
    </div>
  );
}

function RegionBars({ regions }) {
  const max = Math.max(...regions.map((region) => region.total), 1);

  return (
    <ul className="region-bars">
      {regions.map((region) => (
        <li key={region.region}>
          <div className="region-bars-head">
            <span>{region.region}</span>
            <strong>
              {region.total} {region.total === 1 ? 'caso' : 'casos'}
            </strong>
          </div>
          <div
            className="region-bars-track"
            role="img"
            aria-label={`${region.region}: ${region.total} casos, ${region.open} em aberto`}
          >
            <span className="region-bars-fill" style={{ width: `${(region.total / max) * 100}%` }} />
          </div>
          <small>
            {region.open} em aberto
            {region.highUrgency > 0 && ` · ${region.highUrgency} de urgência alta`}
          </small>
        </li>
      ))}
    </ul>
  );
}

// Indicadores do órgão: tempo médio de resposta e casos por região
export default function AgencyStats() {
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    getInboxStats(controller.signal)
      .then((data) => {
        setStats(data);
        setStatus('ready');
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, []);

  if (status === 'loading') return <p className="page-loading stats-loading">Carregando indicadores...</p>;
  if (status === 'error') {
    return <div className="alert-error stats-error">Não foi possível carregar os indicadores do órgão.</div>;
  }
  if (!stats || stats.total === 0) return null;

  const { response } = stats;

  return (
    <section className="card stats-panel" aria-label="Indicadores do órgão">
      <h2 className="stats-title">Indicadores</h2>

      <div className="kpi-grid">
        <Kpi
          label="Casos recebidos"
          value={stats.total}
          hint={`${stats.receivedLast30Days} nos últimos 30 dias · ${stats.open} em aberto`}
        />
        <Kpi
          label="Aguardando 1ª resposta"
          value={response.waitingCount}
          tone={response.waitingCount > 0 ? 'warn' : undefined}
          hint={
            response.longestWaitingHours === null
              ? 'Nenhum caso esperando'
              : `O mais antigo espera há ${formatHours(response.longestWaitingHours)}`
          }
        />
        <Kpi
          label="Tempo médio de resposta"
          value={formatHours(response.averageFirstResponseHours)}
          hint={
            response.answeredCount === 0
              ? 'Ainda sem respostas'
              : `Mediana ${formatHours(response.medianFirstResponseHours)} · ${response.answeredCount} ${response.answeredCount === 1 ? 'caso respondido' : 'casos respondidos'}`
          }
        />
        <Kpi
          label="Tempo médio até encerrar"
          value={formatHours(response.averageResolutionHours)}
          hint={
            response.closedCount === 0
              ? 'Nenhum caso encerrado'
              : `${response.closedCount} ${response.closedCount === 1 ? 'caso encerrado' : 'casos encerrados'}`
          }
        />
      </div>

      {stats.byRegion.length > 0 && (
        <div className="stats-regions">
          <h3>Casos por região</h3>
          <RegionBars regions={stats.byRegion} />
        </div>
      )}
    </section>
  );
}
