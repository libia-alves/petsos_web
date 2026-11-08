import { ENTRY_KIND, getForwardingStatusConfig } from '@/constants/agencies.constants';
import { resolveUploadUrl } from '@/services/api';
import { formatFullDate } from '@/utils/date.utils';

const KIND_TITLES = {
  [ENTRY_KIND.FORWARDED]: 'Denúncia encaminhada',
  [ENTRY_KIND.OFFICIAL_UPDATE]: 'Atualização oficial',
  [ENTRY_KIND.AUTHOR_COMPLEMENT]: 'Complemento do denunciante',
};

function Attachment({ attachment }) {
  if (!attachment) return null;
  const isPdf = attachment.mimeType === 'application/pdf';
  return (
    <a className="timeline-attachment" href={resolveUploadUrl(attachment.url)} target="_blank" rel="noreferrer">
      <span aria-hidden="true">{isPdf ? '📄' : '🖼️'}</span> {attachment.name}
    </a>
  );
}

// Histórico do encaminhamento, do mais recente para o mais antigo
export default function ForwardingTimeline({ history = [] }) {
  const entries = [...history].reverse();

  if (entries.length === 0) return null;

  return (
    <ol className="timeline">
      {entries.map((entry, index) => {
        const config = getForwardingStatusConfig(entry.status);
        const isAuthor = entry.kind === ENTRY_KIND.AUTHOR_COMPLEMENT;
        return (
          <li key={`${entry.kind}-${entry.at}`} className={index === 0 ? 'is-current' : ''}>
            <span
              className="timeline-dot"
              style={{ '--badge-color': isAuthor ? 'var(--primary)' : config.color }}
            />
            <div>
              <strong>
                {KIND_TITLES[entry.kind] ?? 'Atualização'}
                {entry.statusChanged && <span className="timeline-status"> → {config.label}</span>}
              </strong>
              <time dateTime={entry.at}>{formatFullDate(entry.at)}</time>

              {entry.message && <p>{entry.message}</p>}
              {entry.actionTaken && (
                <p>
                  <b>Providência tomada:</b> {entry.actionTaken}
                </p>
              )}
              {entry.closingReason && (
                <p>
                  <b>Motivo do encerramento:</b> {entry.closingReason}
                </p>
              )}
              {entry.result && (
                <p>
                  <b>Resultado:</b> {entry.result}
                </p>
              )}
              <Attachment attachment={entry.attachment} />
              {entry.complementRequested && (
                <span className="timeline-flag">O órgão pediu mais informações ao denunciante</span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
