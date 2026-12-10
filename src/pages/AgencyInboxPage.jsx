import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AgencyStats from '@/components/forwarding/AgencyStats';
import { ForwardingStatusBadge, UrgencyBadge } from '@/components/forwarding/ForwardingBadges';
import { SimilarityBadge } from '@/components/forwarding/SimilarCases';
import { AGENCY_EMOJI, FORWARDING_STATUS_CONFIG } from '@/constants/agencies.constants';
import { ANIMAL_EMOJI } from '@/constants/complaints.constants';
import { resolveUploadUrl } from '@/services/api';
import { getInbox } from '@/services/forwardings.service';
import { formatRelativeDate } from '@/utils/date.utils';

const TABS = [
  { value: null, label: 'Todos' },
  ...Object.entries(FORWARDING_STATUS_CONFIG).map(([value, config]) => ({ value, label: config.tab })),
];

const normalize = (text) =>
  (text ?? '')
    .toString()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

function InboxItem({ item }) {
  const complaint = item.complaint;
  const thumb = resolveUploadUrl(complaint?.thumbnailPhotos?.[0] ?? complaint?.photos?.[0]);
  const [photoFailed, setPhotoFailed] = useState(false);

  return (
    <li>
      <Link to={`/orgao/casos/${item.id}`} className="inbox-row">
        <div className="inbox-row-photo">
          {thumb && !photoFailed ? (
            <img src={thumb} alt="" onError={() => setPhotoFailed(true)} />
          ) : (
            <span aria-hidden="true">{ANIMAL_EMOJI[complaint?.animal] ?? '🐾'}</span>
          )}
        </div>
        <div className="inbox-row-body">
          <strong>
            <span className="inbox-row-protocol">{item.protocol}</span> · {complaint?.title ?? 'Denúncia removida'}
          </strong>
          {item.locationLabel && <small>{item.locationLabel}</small>}
          <div className="inbox-row-meta">
            <ForwardingStatusBadge status={item.status} />
            {item.status !== 'encerrado' && <UrgencyBadge urgency={item.urgency} short />}
            {item.status !== 'encerrado' && <SimilarityBadge similarity={item.similarity} />}
            {item.complementPending && <span className="badge badge-soft">Aguardando autor</span>}
            <small>{formatRelativeDate(item.updatedAt ?? item.createdAt)}</small>
          </div>
        </div>
        <span className="inbox-row-chevron" aria-hidden="true">
          ›
        </span>
      </Link>
    </li>
  );
}

// Caixa institucional: só as denúncias encaminhadas ao órgão logado.
// Abertas primeiro, mais urgentes e mais antigas no topo
export default function AgencyInboxPage() {
  const [tab, setTab] = useState(null);
  const [search, setSearch] = useState('');
  const [inbox, setInbox] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    getInbox({ status: tab }, controller.signal)
      .then((data) => {
        setInbox(data);
        setStatus('ready');
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [tab]);

  const items = useMemo(() => {
    const query = normalize(search.trim());
    if (!inbox || !query) return inbox?.items ?? [];
    return inbox.items.filter((item) =>
      [item.protocol, item.complaint?.title, item.complaint?.description, item.locationLabel].some((field) =>
        normalize(field).includes(query),
      ),
    );
  }, [inbox, search]);

  const agency = inbox?.agency;
  const counts = inbox?.countsByStatus ?? {};
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);

  return (
    <div className="page page--narrow">
      <header className="page-header">
        <h1>Caixa institucional</h1>
        <p>{agency ? `${AGENCY_EMOJI[agency.id]} ${agency.name} · ${agency.fullName}` : 'Denúncias encaminhadas ao seu órgão.'}</p>
      </header>

      <AgencyStats />

      <input
        type="search"
        className="input inbox-search"
        placeholder="🔍 Buscar caso por protocolo, título ou bairro"
        aria-label="Buscar caso"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      <div className="chips inbox-tabs" role="tablist" aria-label="Situação">
        {TABS.map(({ value, label }) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={`chip${tab === value ? ' is-active' : ''}`}
            onClick={() => setTab(value)}
          >
            {label}
            <span className="chip-count">{value ? (counts[value] ?? 0) : total}</span>
          </button>
        ))}
      </div>

      <h2 className="inbox-title">Casos recebidos</h2>

      {status === 'loading' && <p className="page-loading">Carregando casos...</p>}
      {status === 'error' && <div className="alert-error">Não foi possível carregar a caixa. Tente novamente.</div>}

      {status === 'ready' && items.length === 0 && (
        <div className="empty-state card">
          <span aria-hidden="true">📭</span>
          <p>
            {search || tab ? 'Nenhum caso encontrado com esse filtro.' : 'Nenhuma denúncia foi encaminhada ao seu órgão ainda.'}
          </p>
        </div>
      )}

      {status === 'ready' && items.length > 0 && (
        <ul className="card inbox-rows">
          {items.map((item) => (
            <InboxItem key={item.id} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}
