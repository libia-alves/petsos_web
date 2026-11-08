import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AGENCY_EMOJI, AGENCY_REQUEST_STATUS_CONFIG } from '@/constants/agencies.constants';
import { useAuth } from '@/context/AuthContext';
import { createAgencyRequest } from '@/services/agencyAccess.service';
import { getAgencies } from '@/services/forwardings.service';
import { formatFullDate } from '@/utils/date.utils';

const INITIAL_FORM = {
  agencyId: '',
  responsibleName: '',
  position: '',
  institutionalEmail: '',
  phone: '',
  justification: '',
};

function validate(form) {
  const errors = {};
  if (!form.agencyId) errors.agencyId = 'Selecione o órgão.';
  if (form.responsibleName.trim().length < 3) errors.responsibleName = 'Informe o nome do responsável.';
  if (form.position.trim().length < 2) errors.position = 'Informe o cargo.';
  if (!/^\S+@\S+\.\S+$/.test(form.institutionalEmail.trim())) {
    errors.institutionalEmail = 'Informe um email institucional válido.';
  }
  if (form.phone.replace(/\D/g, '').length < 8) errors.phone = 'Informe um telefone para contato.';
  return errors;
}

function RequestStatus({ request }) {
  const config = AGENCY_REQUEST_STATUS_CONFIG[request.status];
  return (
    <div className="card detail">
      <div className="detail-header">
        <span className="badge" style={{ '--badge-color': config.color }}>
          <span className="badge-dot" />
          {config.label}
        </span>
        <h1>
          {AGENCY_EMOJI[request.agencyId]} Pedido de acesso: {request.agency?.name}
        </h1>
        <p className="detail-meta">Enviado em {formatFullDate(request.createdAt)}</p>
      </div>
      {request.status === 'pendente' && (
        <p>
          Um administrador do PetSOS vai conferir os dados com o órgão. Quando o acesso for aprovado, a caixa
          institucional aparece no menu desta conta.
        </p>
      )}
      {request.status === 'rejeitado' && (
        <p>
          <strong>Motivo:</strong> {request.reviewReason}
        </p>
      )}
    </div>
  );
}

export default function AgencyAccessRequestPage() {
  const { access, isAgency, refreshAccess } = useAuth();
  const [agencies, setAgencies] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getAgencies(controller.signal)
      .then(setAgencies)
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const request = access?.request;

  if (isAgency) {
    return (
      <div className="page page--narrow">
        <div className="empty-state card">
          <span aria-hidden="true">{AGENCY_EMOJI[access.agencyId]}</span>
          <p>Esta conta já tem acesso como {access.agency?.name}.</p>
          <Link to="/orgao" className="btn">
            Abrir caixa institucional
          </Link>
        </div>
      </div>
    );
  }

  const updateField = (field) => (event) => {
    const value = event?.target ? event.target.value : event;
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setSubmitError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validate(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      await createAgencyRequest({
        agencyId: form.agencyId,
        responsibleName: form.responsibleName.trim(),
        position: form.position.trim(),
        institutionalEmail: form.institutionalEmail.trim(),
        phone: form.phone.trim(),
        justification: form.justification.trim() || undefined,
      });
      await refreshAccess();
      setShowForm(false);
    } catch (error) {
      setSubmitError(error.message || 'Não foi possível enviar o pedido. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const canSubmitNew = !request || request.status === 'rejeitado';

  return (
    <div className="page page--narrow">
      <header className="page-header">
        <h1>Acesso para órgãos parceiros</h1>
        <p>
          BEA, DEMA e Polícia Civil recebem as denúncias encaminhadas numa caixa institucional. Peça o acesso com
          esta conta; um administrador confere os dados antes de liberar.
        </p>
      </header>

      {request && <RequestStatus request={request} />}

      {canSubmitNew && !showForm && request && (
        <button type="button" className="btn" onClick={() => setShowForm(true)}>
          Enviar novo pedido
        </button>
      )}

      {canSubmitNew && (showForm || !request) && (
        <form className="card form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <span className="field-label">Órgão *</span>
            <div className="chips" role="radiogroup" aria-label="Órgão">
              {agencies.map((agency) => (
                <button
                  key={agency.id}
                  type="button"
                  role="radio"
                  aria-checked={form.agencyId === agency.id}
                  className={`chip${form.agencyId === agency.id ? ' is-active' : ''}`}
                  onClick={() => updateField('agencyId')(agency.id)}
                >
                  {AGENCY_EMOJI[agency.id]} {agency.name}
                </button>
              ))}
            </div>
            {errors.agencyId && <span className="field-error">{errors.agencyId}</span>}
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="responsibleName">Nome do responsável *</label>
              <input
                id="responsibleName"
                className="input"
                value={form.responsibleName}
                onChange={updateField('responsibleName')}
              />
              {errors.responsibleName && <span className="field-error">{errors.responsibleName}</span>}
            </div>
            <div className="field">
              <label htmlFor="position">Cargo *</label>
              <input
                id="position"
                className="input"
                placeholder="Ex.: Delegado(a), Coordenador(a)"
                value={form.position}
                onChange={updateField('position')}
              />
              {errors.position && <span className="field-error">{errors.position}</span>}
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="institutionalEmail">Email institucional *</label>
              <input
                id="institutionalEmail"
                type="email"
                className="input"
                placeholder="nome@orgao.gov.br"
                value={form.institutionalEmail}
                onChange={updateField('institutionalEmail')}
              />
              {errors.institutionalEmail && <span className="field-error">{errors.institutionalEmail}</span>}
            </div>
            <div className="field">
              <label htmlFor="phone">Telefone *</label>
              <input
                id="phone"
                type="tel"
                className="input"
                placeholder="(65) 3000-0000"
                value={form.phone}
                onChange={updateField('phone')}
              />
              {errors.phone && <span className="field-error">{errors.phone}</span>}
            </div>
          </div>

          <div className="field">
            <label htmlFor="justification">Observações</label>
            <textarea
              id="justification"
              className="input"
              rows={3}
              maxLength={1000}
              placeholder="Setor, unidade ou qualquer informação que ajude a confirmar o vínculo."
              value={form.justification}
              onChange={updateField('justification')}
            />
          </div>

          {submitError && <div className="alert-error">{submitError}</div>}

          <div className="form-actions">
            <button type="submit" className="btn" disabled={isSubmitting}>
              {isSubmitting ? 'Enviando...' : 'Solicitar acesso'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
