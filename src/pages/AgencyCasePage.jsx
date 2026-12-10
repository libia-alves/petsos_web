import { useEffect, useRef, useState } from 'react';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import { Link, useParams } from 'react-router-dom';
import { TypeBadge } from '@/components/complaints/Badges';
import { ForwardingStatusBadge, UrgencyBadge } from '@/components/forwarding/ForwardingBadges';
import ForwardingTimeline from '@/components/forwarding/ForwardingTimeline';
import SimilarCases from '@/components/forwarding/SimilarCases';
import { getComplaintIcon } from '@/components/map/markerIcons';
import OfficialUpdateForm from '@/components/forwarding/OfficialUpdateForm';
import { AGENCY_NAMES, TRIAGE_QUESTIONS } from '@/constants/agencies.constants';
import { ANIMAL_EMOJI, ANIMAL_TYPES } from '@/constants/complaints.constants';
import { FOCUS_ZOOM, TILE_ATTRIBUTION, TILE_URL } from '@/constants/map.constants';
import { useAddress } from '@/hooks/useAddress';
import { resolveUploadUrl } from '@/services/api';
import { getInboxItem } from '@/services/forwardings.service';
import { hasValidLocation } from '@/utils/complaint.utils';
import { formatFullDate } from '@/utils/date.utils';

const getAnimalLabel = (value) => ANIMAL_TYPES.find((animal) => animal.value === value)?.label ?? 'Outro';

export default function AgencyCasePage() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [status, setStatus] = useState('loading');
  const [justPublished, setJustPublished] = useState(false);
  const historyRef = useRef(null);

  const complaint = item?.complaint;
  const location = hasValidLocation(complaint)
    ? { latitude: Number(complaint.location.latitude), longitude: Number(complaint.location.longitude) }
    : null;
  const { address, loadingAddress } = useAddress(location);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    getInboxItem(id, controller.signal)
      .then((data) => {
        setItem(data);
        setStatus('ready');
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setStatus([403, 404].includes(error.status) ? 'not-found' : 'error');
      });
    return () => controller.abort();
  }, [id]);

  if (status === 'loading') return <p className="page-loading">Carregando caso...</p>;

  if (status !== 'ready') {
    return (
      <div className="page">
        <div className="empty-state card">
          <span aria-hidden="true">📭</span>
          <p>
            {status === 'not-found'
              ? 'Caso não encontrado na caixa do seu órgão.'
              : 'Não foi possível carregar o caso.'}
          </p>
          <Link to="/orgao" className="btn">
            Voltar à caixa
          </Link>
        </div>
      </div>
    );
  }

  const photos = (complaint?.photos ?? []).map(resolveUploadUrl).filter(Boolean);
  const answeredYes = TRIAGE_QUESTIONS.filter(({ key }) => item.triage?.[key]);

  return (
    <div className="page page--narrow">
      <Link to="/orgao" className="back-link">
        ← Caixa institucional
      </Link>

      <article className="card detail">
        <div className="detail-header">
          <div className="complaint-card-badges">
            <UrgencyBadge urgency={item.urgency} />
            <ForwardingStatusBadge status={item.status} />
            {complaint && <TypeBadge type={complaint.type} />}
          </div>
          <h1>{complaint?.title ?? 'Denúncia removida'}</h1>
          <p className="detail-meta">
            Protocolo <strong>{item.protocol}</strong>
            {item.locationLabel && <> · {item.locationLabel}</>} · encaminhada em {formatFullDate(item.createdAt)}
          </p>
          {!item.followedSuggestion && (
            <p className="form-hint">
              O denunciante escolheu este órgão; a sugestão automática era {AGENCY_NAMES[item.suggestedAgencyId]}.
            </p>
          )}
          <div className="case-actions">
            <Link to={`/orgao/casos/${item.id}/dossie`} className="btn btn-ghost btn-sm">
              📄 Gerar dossiê
            </Link>
          </div>
        </div>

        <section className="detail-section">
          <h2>Casos parecidos</h2>
          <SimilarCases similar={item.similarCases} baseDate={complaint?.createdAt} />
        </section>

        <section className="detail-section">
          <h2>Atualização oficial</h2>
          {item.complementPending && (
            <p className="timeline-flag">Aguardando o complemento pedido ao denunciante.</p>
          )}
          {justPublished && <div className="notice notice--success">Atualização publicada. O denunciante foi avisado.</div>}
          {item.status === 'encerrado' ? (
            <p className="form-hint">Este caso foi encerrado. Não há mais atualizações possíveis.</p>
          ) : (
            <OfficialUpdateForm
              item={item}
              onPublished={(updated) => {
                setItem(updated);
                setJustPublished(true);
                historyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />
          )}
        </section>

        <section className="detail-section">
          <h2>Triagem</h2>
          {answeredYes.length > 0 ? (
            <ul className="triage-answers">
              {answeredYes.map(({ key, label }) => (
                <li key={key}>✔ {label}</li>
              ))}
            </ul>
          ) : (
            <p className="form-hint">O denunciante respondeu "não" a todas as perguntas da triagem.</p>
          )}
        </section>

        {complaint?.description && (
          <section className="detail-section">
            <h2>Relato</h2>
            <p className="detail-description">{complaint.description}</p>
          </section>
        )}

        {photos.length > 0 && (
          <section className="detail-section">
            <h2>Evidências ({photos.length})</h2>
            <div className="case-photos">
              {photos.map((url, index) => (
                <a key={url} href={url} target="_blank" rel="noreferrer">
                  <img src={url} alt={`Evidência ${index + 1}`} />
                </a>
              ))}
            </div>
          </section>
        )}

        {complaint && (
          <section className="detail-section">
            <h2>Informações</h2>
            <dl className="detail-info">
              <div>
                <dt>Animal</dt>
                <dd>
                  {ANIMAL_EMOJI[complaint.animal] ?? '🐾'} {getAnimalLabel(complaint.animal)}
                </dd>
              </div>
              <div>
                <dt>Registrada em</dt>
                <dd>{formatFullDate(complaint.createdAt)}</dd>
              </div>
            </dl>
          </section>
        )}

        {location && (
          <section className="detail-section">
            <h2>Localização</h2>
            <p>{loadingAddress ? 'Buscando endereço...' : address}</p>
            <div className="detail-map">
              <MapContainer center={[location.latitude, location.longitude]} zoom={FOCUS_ZOOM} scrollWheelZoom={false}>
                <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
                <Marker position={[location.latitude, location.longitude]} icon={getComplaintIcon(complaint)} />
              </MapContainer>
            </div>
            <a
              className="btn btn-ghost"
              href={`https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`}
              target="_blank"
              rel="noreferrer"
            >
              Abrir no Google Maps
            </a>
          </section>
        )}

        <section className="detail-section" ref={historyRef}>
          <h2>Histórico</h2>
          <ForwardingTimeline history={item.history} />
        </section>
      </article>
    </div>
  );
}
