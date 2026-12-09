import { useState } from 'react';
import { AGENCY_EMOJI, AGENCY_NAMES, getForwardingStatusConfig } from '@/constants/agencies.constants';
import ComplementForm from './ComplementForm';
import { ForwardingStatusBadge, UrgencyBadge } from './ForwardingBadges';
import ForwardingTimeline from './ForwardingTimeline';

/**
 * Cartão de encaminhamento visto pelo cidadão (detalhe e página de protocolo).
 * `canRespond`: a pessoa logada é quem fez a denúncia e pode enviar complemento.
 */
export default function ForwardingSummary({ forwarding, canRespond = false, onChange, submitComplement }) {
  const [copied, setCopied] = useState(false);
  const statusConfig = getForwardingStatusConfig(forwarding.status);

  const copyProtocol = async () => {
    try {
      await navigator.clipboard.writeText(forwarding.protocol);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // navegador sem permissão de clipboard
    }
  };

  return (
    <div className="forwarding">
      <div className="forwarding-head">
        <div>
          <span className="forwarding-label">Protocolo</span>
          <button type="button" className="protocol" onClick={copyProtocol} title="Copiar protocolo">
            {forwarding.protocol}
            <small>{copied ? 'copiado!' : 'copiar'}</small>
          </button>
        </div>
        <div className="forwarding-badges">
          <ForwardingStatusBadge status={forwarding.status} />
          <UrgencyBadge urgency={forwarding.urgency} />
        </div>
      </div>

      <p className="forwarding-agency">
        <span aria-hidden="true">{AGENCY_EMOJI[forwarding.agencyId]}</span> Encaminhada para{' '}
        <strong>{AGENCY_NAMES[forwarding.agencyId] ?? forwarding.agencyId}</strong>
        {!forwarding.followedSuggestion && (
          <small> (escolha do denunciante; a sugestão era {AGENCY_NAMES[forwarding.suggestedAgencyId]})</small>
        )}
      </p>
      <p className="form-hint">{statusConfig.description}</p>

      {forwarding.complementPending &&
        (canRespond ? (
          <ComplementForm
            complaintId={forwarding.complaintId}
            agencyName={AGENCY_NAMES[forwarding.agencyId]}
            onSent={onChange}
            submit={submitComplement}
          />
        ) : (
          <p className="timeline-flag">O órgão aguarda mais informações do denunciante.</p>
        ))}

      <ForwardingTimeline history={forwarding.history} />
    </div>
  );
}
