import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ForwardingSummary from '@/components/forwarding/ForwardingSummary';
import { getForwardingByProtocol } from '@/services/forwardings.service';

const PROTOCOL_PATTERN = /^PSOS-\d{4}-\d{5,}$/;

// Acompanhamento sem login, só com o número do protocolo
export default function TrackProtocolPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const protocolParam = (searchParams.get('protocolo') ?? '').toUpperCase();

  const [input, setInput] = useState(protocolParam);
  const [forwarding, setForwarding] = useState(null);
  const [status, setStatus] = useState('idle');

  useEffect(() => {
    if (!PROTOCOL_PATTERN.test(protocolParam)) {
      setForwarding(null);
      setStatus(protocolParam ? 'invalid' : 'idle');
      return undefined;
    }

    const controller = new AbortController();
    setStatus('loading');
    getForwardingByProtocol(protocolParam, controller.signal)
      .then((data) => {
        setForwarding(data);
        setStatus('ready');
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setForwarding(null);
        setStatus(error.status === 404 ? 'not-found' : 'error');
      });

    return () => controller.abort();
  }, [protocolParam]);

  const handleSubmit = (event) => {
    event.preventDefault();
    setSearchParams({ protocolo: input.trim().toUpperCase() });
  };

  return (
    <div className="page page--narrow">
      <header className="page-header">
        <h1>Acompanhar protocolo</h1>
        <p>Digite o protocolo que você recebeu ao registrar a denúncia para ver o andamento no órgão.</p>
      </header>

      <form className="card form protocol-search" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="protocol">Protocolo</label>
          <input
            id="protocol"
            className="input"
            placeholder="PSOS-2026-00001"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            autoComplete="off"
          />
          {status === 'invalid' && (
            <span className="field-error">O protocolo tem o formato PSOS-AAAA-NNNNN.</span>
          )}
        </div>
        <button type="submit" className="btn">
          Consultar
        </button>
      </form>

      {status === 'loading' && <p className="page-loading">Consultando...</p>}
      {status === 'not-found' && (
        <div className="empty-state card">
          <span aria-hidden="true">🔎</span>
          <p>Nenhuma denúncia encontrada com esse protocolo.</p>
        </div>
      )}
      {status === 'error' && <div className="alert-error">Não foi possível consultar agora. Tente novamente.</div>}

      {status === 'ready' && forwarding && (
        <section className="card detail">
          <ForwardingSummary forwarding={forwarding} />
          <div className="detail-actions">
            <Link to={`/denuncias/${forwarding.complaintId}`} className="btn btn-ghost">
              Ver denúncia
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
