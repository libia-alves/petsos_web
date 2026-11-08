import { useEffect, useState } from 'react';
import { AGENCY_EMOJI, AGENCY_REQUEST_STATUS_CONFIG } from '@/constants/agencies.constants';
import { listAgencyRequests, reviewAgencyRequest } from '@/services/agencyAccess.service';
import { formatFullDate } from '@/utils/date.utils';

const TABS = Object.entries(AGENCY_REQUEST_STATUS_CONFIG);

function RequestCard({ request, onReviewed }) {
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(null);
  const [error, setError] = useState('');

  const review = async (decision) => {
    if (decision === 'rejeitado' && !reason.trim()) {
      setError('Informe o motivo da rejeição.');
      return;
    }
    setIsSaving(decision);
    setError('');
    try {
      await reviewAgencyRequest(request.userId, { decision, reason: reason.trim() });
      onReviewed(request.userId);
    } catch (err) {
      setError(err.message || 'Não foi possível salvar a decisão.');
    } finally {
      setIsSaving(null);
    }
  };

  return (
    <li className="card detail">
      <div className="detail-header">
        <h2>
          {AGENCY_EMOJI[request.agencyId]} {request.agency?.name} · {request.responsibleName}
        </h2>
        <p className="detail-meta">Pedido enviado em {formatFullDate(request.createdAt)}</p>
      </div>
      <dl className="detail-info">
        <div>
          <dt>Cargo</dt>
          <dd>{request.position}</dd>
        </div>
        <div>
          <dt>Email institucional</dt>
          <dd>{request.institutionalEmail}</dd>
        </div>
        <div>
          <dt>Telefone</dt>
          <dd>{request.phone}</dd>
        </div>
        <div>
          <dt>Conta no PetSOS</dt>
          <dd>
            {request.accountUsername ? `@${request.accountUsername}` : '—'} ({request.accountEmail ?? 'sem email'})
          </dd>
        </div>
      </dl>
      {request.justification && <p className="detail-description">{request.justification}</p>}

      {request.status === 'pendente' ? (
        <div className="form">
          <div className="field">
            <label htmlFor={`reason-${request.userId}`}>Motivo (obrigatório para rejeitar)</label>
            <input
              id={`reason-${request.userId}`}
              className="input"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setError('');
              }}
            />
          </div>
          {error && <div className="alert-error">{error}</div>}
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={Boolean(isSaving)}
              onClick={() => review('rejeitado')}
            >
              {isSaving === 'rejeitado' ? 'Salvando...' : 'Rejeitar'}
            </button>
            <button type="button" className="btn" disabled={Boolean(isSaving)} onClick={() => review('aprovado')}>
              {isSaving === 'aprovado' ? 'Salvando...' : 'Aprovar acesso'}
            </button>
          </div>
        </div>
      ) : (
        request.reviewReason && (
          <p className="form-hint">
            Motivo: {request.reviewReason} · analisado em {formatFullDate(request.reviewedAt)}
          </p>
        )
      )}
    </li>
  );
}

// Admin confere o vínculo com o órgão antes de liberar a caixa institucional
export default function AdminAgencyRequestsPage() {
  const [tab, setTab] = useState('pendente');
  const [requests, setRequests] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    listAgencyRequests(tab, controller.signal)
      .then((data) => {
        setRequests(data);
        setStatus('ready');
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [tab]);

  return (
    <div className="page page--narrow">
      <header className="page-header">
        <h1>Pedidos de acesso de órgãos</h1>
        <p>Aprove só depois de confirmar o vínculo da pessoa com o órgão.</p>
      </header>

      <div className="segmented" role="tablist">
        {TABS.map(([value, config]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={tab === value ? 'is-active' : ''}
            onClick={() => setTab(value)}
          >
            {config.label}
          </button>
        ))}
      </div>

      {status === 'loading' && <p className="page-loading">Carregando pedidos...</p>}
      {status === 'error' && <div className="alert-error">Não foi possível carregar os pedidos.</div>}
      {status === 'ready' && requests.length === 0 && (
        <div className="empty-state card">
          <span aria-hidden="true">📭</span>
          <p>Nenhum pedido nesta situação.</p>
        </div>
      )}
      {status === 'ready' && requests.length > 0 && (
        <ul className="request-list">
          {requests.map((request) => (
            <RequestCard
              key={request.userId}
              request={request}
              onReviewed={(userId) => setRequests((prev) => prev.filter((item) => item.userId !== userId))}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
