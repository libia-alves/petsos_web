import { useState } from 'react';
import { PUBLIC_STATUS_OPTIONS } from '@/constants/agencies.constants';
import { publishOfficialUpdate } from '@/services/forwardings.service';
import AttachmentPicker from './AttachmentPicker';

const INITIAL = {
  publicStatus: 'manter',
  actionTaken: '',
  closingReason: '',
  result: '',
  requestComplement: false,
  attachment: null,
};

// Mesmas regras do officialUpdateSchema da API
function validate(form) {
  const errors = {};
  if (form.actionTaken.trim().length < 3) errors.actionTaken = 'Descreva a providência tomada.';
  if (form.publicStatus === 'encerrado') {
    if (!form.closingReason.trim()) errors.closingReason = 'Informe o motivo do encerramento.';
    if (!form.result.trim()) errors.result = 'Informe o resultado.';
  }
  return errors;
}

function CountedTextarea({ id, label, value, max, rows = 4, placeholder, error, onChange }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        className="input"
        rows={rows}
        maxLength={max}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <span className="char-count">
        {value.length}/{max}
      </span>
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}

/** Tela "Atualização oficial": o órgão publica a providência e, se quiser, muda o estado público */
export default function OfficialUpdateForm({ item, onPublished }) {
  const [form, setForm] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const isClosing = form.publicStatus === 'encerrado';

  const update = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
      // Encerrar e pedir complemento não combinam
      ...(field === 'publicStatus' && value === 'encerrado' ? { requestComplement: false } : {}),
    }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setSubmitError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    const validationErrors = validate(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setIsSaving(true);
    try {
      const updated = await publishOfficialUpdate(item.id, {
        ...form,
        actionTaken: form.actionTaken.trim(),
        closingReason: isClosing ? form.closingReason.trim() : '',
        result: isClosing ? form.result.trim() : '',
      });
      setForm(INITIAL);
      onPublished(updated);
    } catch (error) {
      setSubmitError(error.message || 'Não foi possível publicar. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  // "Em andamento" não faz sentido se o caso já está em andamento
  const options = PUBLIC_STATUS_OPTIONS.filter(
    ({ value }) => !(value === 'em_andamento' && item.status === 'em_andamento'),
  );

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <span className="field-label">
          Estado público <small>· opcional</small>
        </span>
        <div className="radio-cards" role="radiogroup" aria-label="Estado público">
          {options.map(({ value, label }) => (
            <label key={value} className={`radio-card${form.publicStatus === value ? ' is-active' : ''}`}>
              <input
                type="radio"
                name="publicStatus"
                value={value}
                checked={form.publicStatus === value}
                onChange={() => update('publicStatus', value)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      <CountedTextarea
        id="actionTaken"
        label="Providência tomada"
        value={form.actionTaken}
        max={2000}
        placeholder="Ex.: Equipe designada para vistoria no local."
        error={errors.actionTaken}
        onChange={(value) => update('actionTaken', value)}
      />

      {isClosing && (
        <>
          <CountedTextarea
            id="closingReason"
            label="Motivo do encerramento"
            value={form.closingReason}
            max={1000}
            rows={3}
            placeholder="Ex.: Atendimento concluído."
            error={errors.closingReason}
            onChange={(value) => update('closingReason', value)}
          />
          <CountedTextarea
            id="result"
            label="Resultado"
            value={form.result}
            max={2000}
            placeholder="Ex.: Animal encaminhado para atendimento veterinário e protegido em local seguro."
            error={errors.result}
            onChange={(value) => update('result', value)}
          />
        </>
      )}

      <AttachmentPicker file={form.attachment} onChange={(file) => update('attachment', file)} disabled={isSaving} />

      {!isClosing && (
        <label className="switch-row">
          <span>
            Solicitar complemento ao autor
            <small>O denunciante é avisado e pode responder com texto e um anexo.</small>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={form.requestComplement}
            onChange={(event) => update('requestComplement', event.target.checked)}
          />
        </label>
      )}

      {submitError && <div className="alert-error">{submitError}</div>}

      <button type="submit" className="btn btn-block" disabled={isSaving}>
        {isSaving ? 'Publicando...' : 'Publicar atualização'}
      </button>
    </form>
  );
}
