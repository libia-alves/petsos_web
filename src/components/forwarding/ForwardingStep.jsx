import { useEffect, useState } from 'react';
import { AGENCY_EMOJI, AGENCY_NAMES, TRIAGE_QUESTIONS } from '@/constants/agencies.constants';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { getAgencies, suggestAgency } from '@/services/forwardings.service';
import { UrgencyBadge } from './ForwardingBadges';

/**
 * Triagem + escolha do órgão no formulário de denúncia.
 *
 * A API sugere o órgão a partir do tipo, do animal e das respostas da
 * triagem. Enquanto o usuário não escolhe outro, a sugestão fica marcada;
 * se ele escolher manualmente, a escolha dele é mantida.
 */
export default function ForwardingStep({ type, animal, triage, onTriageChange, agencyId, onAgencyChange, error }) {
  const [agencies, setAgencies] = useState([]);
  const [agenciesError, setAgenciesError] = useState(false);
  const [suggestion, setSuggestion] = useState(null);
  const [pickedManually, setPickedManually] = useState(false);

  const debouncedTriage = useDebouncedValue(triage, 300);

  useEffect(() => {
    const controller = new AbortController();
    getAgencies(controller.signal)
      .then(setAgencies)
      .catch((err) => {
        if (err.name !== 'AbortError') setAgenciesError(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!type || !animal) {
      setSuggestion(null);
      return undefined;
    }

    const controller = new AbortController();
    suggestAgency({ type, animal, triage: debouncedTriage }, controller.signal)
      .then(setSuggestion)
      .catch(() => {
        // Sem sugestão o usuário ainda pode escolher manualmente
      });
    return () => controller.abort();
  }, [type, animal, debouncedTriage]);

  // Mantém a sugestão selecionada até o usuário escolher outro órgão
  useEffect(() => {
    if (suggestion && !pickedManually && suggestion.suggestedAgencyId !== agencyId) {
      onAgencyChange(suggestion.suggestedAgencyId);
    }
  }, [suggestion, pickedManually, agencyId, onAgencyChange]);

  const pickAgency = (id) => {
    setPickedManually(id !== suggestion?.suggestedAgencyId);
    onAgencyChange(id);
  };

  return (
    <>
      <div className="field">
        <span className="field-label">Responda rápido para priorizarmos o caso</span>
        <div className="triage">
          {TRIAGE_QUESTIONS.map(({ key, label }) => (
            <div key={key} className="triage-row">
              <span>{label}</span>
              <div className="segmented segmented--compact" role="radiogroup" aria-label={label}>
                {[
                  [true, 'Sim'],
                  [false, 'Não'],
                ].map(([value, text]) => (
                  <button
                    key={text}
                    type="button"
                    role="radio"
                    aria-checked={triage[key] === value}
                    className={triage[key] === value ? 'is-active' : ''}
                    onClick={() => onTriageChange({ ...triage, [key]: value })}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {suggestion ? (
        <div className="suggestion">
          <div className="suggestion-head">
            <span aria-hidden="true">💡</span>
            <p>
              Sugerimos <strong>{AGENCY_NAMES[suggestion.suggestedAgencyId]}</strong> porque{' '}
              {suggestion.suggestionReason}.
            </p>
          </div>
          <div className="suggestion-urgency">
            <UrgencyBadge urgency={suggestion.urgency} />
            {suggestion.urgencyReasons.length > 0 && <small>{suggestion.urgencyReasons.join(', ')}.</small>}
          </div>
        </div>
      ) : (
        <p className="form-hint">Escolha o tipo e o animal acima para receber uma sugestão de órgão.</p>
      )}

      <div className="field">
        <span className="field-label">Para qual órgão encaminhar? *</span>
        {agenciesError && (
          <div className="alert-error">Não foi possível carregar os órgãos parceiros. Recarregue a página.</div>
        )}
        <div className="agency-cards" role="radiogroup" aria-label="Órgão responsável">
          {agencies.map((agency) => {
            const isSelected = agency.id === agencyId;
            const isSuggested = agency.id === suggestion?.suggestedAgencyId;
            return (
              <button
                key={agency.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`agency-card${isSelected ? ' is-active' : ''}`}
                onClick={() => pickAgency(agency.id)}
              >
                <span className="agency-card-title">
                  <span aria-hidden="true">{AGENCY_EMOJI[agency.id]}</span>
                  <strong>{agency.name}</strong>
                  {isSuggested && <span className="agency-card-tag">Sugerido</span>}
                </span>
                <small>{agency.fullName}</small>
                <p>{agency.description}</p>
                <ul>
                  {agency.handles.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>
        {error && <span className="field-error">{error}</span>}
      </div>
    </>
  );
}
