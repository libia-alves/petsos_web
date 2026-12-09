import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import SimilarCases from '@/components/forwarding/SimilarCases';
import { ForwardingStatusBadge, UrgencyBadge } from '@/components/forwarding/ForwardingBadges';
import ForwardingTimeline from '@/components/forwarding/ForwardingTimeline';
import {
  AGENCY_NAMES,
  EVIDENCE_BASELINE_SOURCE,
  TRIAGE_QUESTIONS,
  getEvidenceIntegrityConfig,
} from '@/constants/agencies.constants';
import { ANIMAL_TYPES, getTypeConfig } from '@/constants/complaints.constants';
import { resolveUploadUrl } from '@/services/api';
import { getDossier } from '@/services/forwardings.service';
import { formatFullDate } from '@/utils/date.utils';
import { shortHash } from '@/utils/format.utils';

const getAnimalLabel = (value) => ANIMAL_TYPES.find((animal) => animal.value === value)?.label ?? 'Outro';

function IntegrityBadge({ status }) {
  const { label, color } = getEvidenceIntegrityConfig(status);
  return (
    <span className="badge" style={{ '--badge-color': color }}>
      <span className="badge-dot" />
      {label}
    </span>
  );
}

function downloadJson(dossier) {
  const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `dossie-${dossier.protocol}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

// Dossiê do caso: pronto para imprimir (ou salvar em PDF) e anexar a um
// procedimento. Mostra o hash SHA-256 de cada foto, conferido na hora
export default function AgencyDossierPage() {
  const { id } = useParams();
  const [dossier, setDossier] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    getDossier(id, controller.signal)
      .then((data) => {
        setDossier(data);
        setStatus('ready');
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setStatus([403, 404].includes(error.status) ? 'not-found' : 'error');
      });
    return () => controller.abort();
  }, [id]);

  if (status === 'loading') return <p className="page-loading">Gerando dossiê e conferindo as evidências...</p>;

  if (status !== 'ready') {
    return (
      <div className="page">
        <div className="empty-state card">
          <span aria-hidden="true">📭</span>
          <p>
            {status === 'not-found'
              ? 'Caso não encontrado na caixa do seu órgão.'
              : 'Não foi possível gerar o dossiê. Tente novamente.'}
          </p>
          <Link to="/orgao" className="btn">
            Voltar à caixa
          </Link>
        </div>
      </div>
    );
  }

  const { complaint, evidence, attachments, triage } = dossier;
  const answeredYes = TRIAGE_QUESTIONS.filter(({ key }) => triage?.[key]);
  const typeConfig = getTypeConfig(complaint.type);
  const hasEvidence = evidence.items.length > 0;

  return (
    <div className="page page--narrow dossier">
      <div className="dossier-actions no-print">
        <Link to={`/orgao/casos/${id}`} className="back-link">
          ← Voltar ao caso
        </Link>
        <div className="dossier-buttons">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadJson(dossier)}>
            Baixar JSON
          </button>
          <button type="button" className="btn btn-sm" onClick={() => window.print()}>
            Imprimir / salvar PDF
          </button>
        </div>
      </div>

      <article className="card detail dossier-sheet">
        <header className="dossier-header">
          <p className="dossier-eyebrow">PetSOS · Dossiê do caso</p>
          <h1>{complaint.title}</h1>
          <p className="detail-meta">
            Protocolo <strong>{dossier.protocol}</strong> · {dossier.agency.name} · gerado em{' '}
            {formatFullDate(dossier.generatedAt)}
          </p>
          <div className="complaint-card-badges">
            <UrgencyBadge urgency={dossier.urgency} />
            <ForwardingStatusBadge status={dossier.status} />
            <span className="badge badge-soft" style={{ '--badge-color': typeConfig.color }}>
              {typeConfig.label}
            </span>
          </div>
        </header>

        <section className="detail-section">
          <h2>Resumo</h2>
          <dl className="detail-info">
            <div>
              <dt>Animal</dt>
              <dd>{getAnimalLabel(complaint.animal)}</dd>
            </div>
            <div>
              <dt>Denúncia registrada em</dt>
              <dd>{formatFullDate(complaint.createdAt)}</dd>
            </div>
            <div>
              <dt>Encaminhada em</dt>
              <dd>{formatFullDate(dossier.forwardedAt)}</dd>
            </div>
            <div>
              <dt>Região</dt>
              <dd>{dossier.locationLabel ?? '—'}</dd>
            </div>
            {complaint.location && (
              <div>
                <dt>Coordenadas</dt>
                <dd>
                  {Number(complaint.location.latitude).toFixed(5)}, {Number(complaint.location.longitude).toFixed(5)}
                </dd>
              </div>
            )}
          </dl>
          {!dossier.followedSuggestion && (
            <p className="form-hint">
              O denunciante escolheu este órgão; a sugestão automática era{' '}
              {AGENCY_NAMES[dossier.suggestedAgencyId]}.
            </p>
          )}
        </section>

        {complaint.description && (
          <section className="detail-section">
            <h2>Relato</h2>
            <p className="detail-description">{complaint.description}</p>
          </section>
        )}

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
          {dossier.urgencyReasons.length > 0 && (
            <p className="form-hint">Urgência {dossier.urgency}: {dossier.urgencyReasons.join('; ')}.</p>
          )}
        </section>

        <section className="detail-section">
          <h2>Integridade das evidências</h2>
          {hasEvidence ? (
            <>
              <div className={`notice ${evidence.allIntact ? 'notice--success' : 'notice--danger'}`}>
                <p>
                  <strong>
                    {evidence.allIntact
                      ? 'Todas as fotos estão íntegras.'
                      : 'Atenção: há evidência alterada, ausente ou sem registro.'}
                  </strong>{' '}
                  O hash SHA-256 de cada foto foi registrado {EVIDENCE_BASELINE_SOURCE[evidence.registeredOn]} (
                  {formatFullDate(evidence.registeredAt)}) e conferido de novo agora.
                </p>
              </div>

              <ul className="evidence-list">
                {evidence.items.map((item, index) => (
                  <li key={item.url} className="evidence-item">
                    {item.sha256Current && (
                      <a href={resolveUploadUrl(item.url)} target="_blank" rel="noreferrer" className="evidence-thumb">
                        <img src={resolveUploadUrl(item.url)} alt={`Evidência ${index + 1}`} />
                      </a>
                    )}
                    <div className="evidence-info">
                      <div className="evidence-head">
                        <strong>Foto {index + 1}</strong>
                        <IntegrityBadge status={item.status} />
                      </div>
                      <small>
                        {item.fileName}
                        {item.bytes !== null && ` · ${(item.bytes / 1024).toFixed(0)} KB`}
                      </small>
                      <code title={item.sha256Registered ?? ''}>Registrado: {item.sha256Registered ?? '—'}</code>
                      <code title={item.sha256Current ?? ''}>Agora: {item.sha256Current ?? '—'}</code>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="form-hint">Esta denúncia não tem fotos.</p>
          )}
        </section>

        {attachments.length > 0 && (
          <section className="detail-section">
            <h2>Anexos do histórico</h2>
            <ul className="evidence-list">
              {attachments.map((attachment) => (
                <li key={attachment.url} className="evidence-item">
                  <div className="evidence-info">
                    <div className="evidence-head">
                      <strong>{attachment.name}</strong>
                      <small>{formatFullDate(attachment.sentAt)}</small>
                    </div>
                    <code title={attachment.sha256Current ?? ''}>
                      SHA-256 agora: {attachment.sha256Current ?? 'arquivo ausente'}
                    </code>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="detail-section">
          <h2>Casos parecidos</h2>
          <SimilarCases similar={dossier.similarCases} baseDate={complaint.createdAt} />
        </section>

        <section className="detail-section">
          <h2>Histórico do caso</h2>
          <ForwardingTimeline history={dossier.history} />
        </section>

        <footer className="dossier-footer">
          <p>
            <strong>Hash do dossiê (SHA-256):</strong>
          </p>
          <code className="dossier-hash">{dossier.dossierHash}</code>
          <p className="form-hint">
            Resumo {shortHash(dossier.dossierHash)}. Para conferir, calcule o SHA-256 do arquivo JSON deste dossiê com
            as chaves em ordem alfabética e sem o campo <code>dossierHash</code>. Qualquer alteração no conteúdo muda o
            hash. Os dados de quem denunciou não fazem parte do dossiê.
          </p>
        </footer>
      </article>
    </div>
  );
}
