import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Captcha from '@/components/Captcha';
import { isCaptchaEnabled } from '@/config/captcha';
import PhotoPicker from '@/components/complaints/PhotoPicker';
import ForwardingStep from '@/components/forwarding/ForwardingStep';
import LocationPicker from '@/components/map/LocationPicker';
import { AGENCY_NAMES, EMPTY_TRIAGE } from '@/constants/agencies.constants';
import { ANIMAL_EMOJI, ANIMAL_TYPES, COMPLAINT_TYPES } from '@/constants/complaints.constants';
import { useAuth } from '@/context/AuthContext';
import { createComplaint } from '@/services/complaints.service';
import { createForwarding } from '@/services/forwardings.service';
import { getAreaLabel } from '@/services/geocoding.service';
import { createGuestComplaint } from '@/services/guestComplaints.service';

const STEPS = ['Foto e local', 'O que aconteceu', 'Encaminhar'];

const INITIAL_FORM = {
  photos: [],
  location: null,
  type: '',
  animal: '',
  description: '',
  triage: EMPTY_TRIAGE,
  agencyId: null,
  contactEmail: '',
  website: '',
};

const labelOf = (list, value) => list.find((item) => item.value === value)?.label ?? '';

// Título gerado a partir das escolhas: um campo a menos para preencher
const buildTitle = (form) =>
  `${labelOf(COMPLAINT_TYPES, form.type)} · ${labelOf(ANIMAL_TYPES, form.animal)}`;

function validateStep(step, form, captchaToken) {
  const errors = {};
  if (step === 0 && !form.location) errors.location = 'Marque onde o caso aconteceu.';
  if (step === 1) {
    if (!form.type) errors.type = 'Escolha o que está acontecendo.';
    if (!form.animal) errors.animal = 'Escolha o animal.';
    if (!form.description.trim() && form.photos.length === 0) {
      errors.description = 'Conte o que viu ou volte e tire uma foto.';
    }
  }
  if (step === 2) {
    if (!form.agencyId) errors.agencyId = 'Escolha o órgão.';
    if (form.contactEmail && !/^\S+@\S+\.\S+$/.test(form.contactEmail.trim())) {
      errors.contactEmail = 'Email inválido. Deixe em branco se preferir.';
    }
    if (isCaptchaEnabled && !captchaToken) errors.captcha = 'Aguarde a verificação de segurança.';
  }
  return errors;
}

const formatElapsed = (ms) => {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

function Stopwatch({ startedAt, stoppedMs }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (stoppedMs !== null) return undefined;
    const interval = setInterval(() => setNow(performance.now()), 1000);
    return () => clearInterval(interval);
  }, [stoppedMs]);
  return (
    <span className="stopwatch" aria-label="Tempo de registro">
      ⏱ {formatElapsed(stoppedMs ?? now - startedAt)}
    </span>
  );
}

function CopyButton({ text, label }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // sem permissão de clipboard
        }
      }}
    >
      {copied ? 'Copiado!' : label}
    </button>
  );
}

function SuccessScreen({ result, elapsedMs }) {
  const origin = window.location.origin;
  const publicLink = `${origin}/acompanhar?protocolo=${result.protocol}`;
  const privateLink = result.accessCode ? `${publicLink}&codigo=${result.accessCode}` : null;
  const whatsappLink = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;
  // Para a própria pessoa: leva o código, que permite responder ao órgão
  const saveText = privateLink
    ? `Minha denúncia no PetSOS
Protocolo: ${result.protocol}
Código de acesso: ${result.accessCode} (não compartilhe)
Acompanhar e responder ao órgão: ${privateLink}`
    : `Minha denúncia no PetSOS
Protocolo: ${result.protocol}
Acompanhar: ${publicLink}`;
  // Para outras pessoas: só o protocolo, que permite apenas ver o andamento
  const shareText = `Registrei uma denúncia de maus-tratos a animal pelo PetSOS. Acompanhe o caso: ${publicLink}`;

  return (
    <div className="page page--narrow">
      <div className="card quick-success">
        <span className="quick-success-icon" aria-hidden="true">
          ✅
        </span>
        <h1>Denúncia enviada para {AGENCY_NAMES[result.agencyId]}</h1>
        <p className="quick-success-time">
          Registrada em <strong>{Math.max(1, Math.round(elapsedMs / 1000))} segundos</strong>
        </p>

        <div className="quick-code">
          <span className="forwarding-label">Protocolo</span>
          <strong>{result.protocol}</strong>
          <CopyButton text={result.protocol} label="Copiar" />
        </div>

        {result.accessCode && (
          <div className="quick-code quick-code--secret">
            <span className="forwarding-label">Código de acesso</span>
            <strong>{result.accessCode}</strong>
            <CopyButton text={privateLink} label="Copiar meu link" />
            <small>
              Guarde este código: com ele você responde se o órgão pedir mais informações. Não compartilhe. Ele
              não aparece de novo.
            </small>
          </div>
        )}

        {result.isGuest && (
          <p className="form-hint">
            Sua denúncia já está com o órgão. Ela aparece no mapa público depois de uma revisão rápida da equipe
            PetSOS.
          </p>
        )}

        <div className="quick-success-actions">
          <a className="btn btn-whatsapp" href={whatsappLink(saveText)} target="_blank" rel="noreferrer">
            Salvar no meu WhatsApp
          </a>
          <a className="btn btn-ghost" href={whatsappLink(shareText)} target="_blank" rel="noreferrer">
            Compartilhar com amigos
          </a>
        </div>
        <p className="form-hint quick-share-hint">
          {privateLink
            ? '"Salvar" manda para você o protocolo e o código (escolha a conversa "Você" no WhatsApp). "Compartilhar" manda só o protocolo: quem recebe vê o andamento, mas não responde ao órgão.'
            : '"Salvar" manda o protocolo para você (escolha a conversa "Você" no WhatsApp). "Compartilhar" manda o link para quem você quiser acompanhar o caso.'}
        </p>
        <Link
          className="link-button"
          to={privateLink ? `/acompanhar?protocolo=${result.protocol}&codigo=${result.accessCode}` : `/acompanhar?protocolo=${result.protocol}`}
        >
          Acompanhar andamento →
        </Link>
      </div>
    </div>
  );
}

/**
 * Denúncia em 60 segundos: foto → local automático → toque no tipo → enviar.
 * Sem conta, a denúncia vai pela rota /guest-complaints; com conta e email
 * confirmado, usa o fluxo normal e fica ligada ao perfil.
 */
export default function QuickComplaintPage() {
  const { isAuthenticated, emailVerified } = useAuth();
  const useAccount = isAuthenticated && emailVerified;

  const startedAt = useRef(performance.now());
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const [result, setResult] = useState(null);
  const [elapsedMs, setElapsedMs] = useState(null);

  const updateField = useCallback((field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setSubmitError('');
  }, []);

  const handleAgencyChange = useCallback((agencyId) => updateField('agencyId', agencyId), [updateField]);

  const goNext = () => {
    const stepErrors = validateStep(step, form, captchaToken);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length === 0) {
      setStep((current) => current + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmit = async () => {
    const stepErrors = validateStep(2, form, captchaToken);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0 || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const registrationMs = performance.now() - startedAt.current;
      const locationLabel = await Promise.race([
        getAreaLabel(form.location.latitude, form.location.longitude),
        new Promise((resolve) => setTimeout(() => resolve(null), 2500)),
      ]);
      const payload = {
        ...form,
        title: buildTitle(form),
        description: form.description.trim(),
        contactEmail: form.contactEmail.trim(),
        locationLabel,
      };

      let created;
      if (useAccount) {
        const complaint = await createComplaint({ ...payload, isAnonymous: false });
        const forwarding = await createForwarding({
          complaintId: complaint.id,
          agencyId: form.agencyId,
          triage: form.triage,
          locationLabel,
        });
        created = { protocol: forwarding.protocol, agencyId: form.agencyId, isGuest: false };
      } else {
        const response = await createGuestComplaint({ ...payload, captchaToken, registrationMs });
        created = {
          protocol: response.protocol,
          accessCode: response.accessCode,
          agencyId: form.agencyId,
          isGuest: true,
        };
      }

      setElapsedMs(performance.now() - startedAt.current);
      setResult(created);
      window.scrollTo({ top: 0 });
    } catch (error) {
      if (error.status === 429) {
        setSubmitError('Muitas denúncias enviadas deste aparelho. Tente de novo mais tarde.');
      } else {
        setSubmitError(error.message || 'Não foi possível enviar. Tente novamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (result) return <SuccessScreen result={result} elapsedMs={elapsedMs} />;

  return (
    <div className="page page--narrow quick">
      <header className="quick-header">
        <div>
          <h1>Denunciar agora</h1>
          <p>{useAccount ? 'Sua denúncia fica ligada à sua conta.' : 'Sem cadastro. Você recebe um protocolo para acompanhar.'}</p>
        </div>
        <Stopwatch startedAt={startedAt.current} stoppedMs={elapsedMs} />
      </header>

      <ol className="quick-steps" aria-label="Etapas">
        {STEPS.map((label, index) => (
          <li key={label} className={index === step ? 'is-current' : index < step ? 'is-done' : ''}>
            <span>{index < step ? '✓' : index + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      <div className="card form">
        {step === 0 && (
          <>
            <div className="field">
              <span className="field-label">📷 Foto do que está acontecendo</span>
              <p className="form-hint">Opcional, mas ajuda muito o órgão. Pelo celular, dá para tirar na hora.</p>
              <PhotoPicker photos={form.photos} onChange={(photos) => updateField('photos', photos)} />
            </div>
            <div className="field">
              <span className="field-label">📍 Onde é?</span>
              <LocationPicker value={form.location} onChange={(location) => updateField('location', location)} autoLocate />
              {errors.location && <span className="field-error">{errors.location}</span>}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="field">
              <span className="field-label">O que está acontecendo?</span>
              <div className="chips chips--large" role="radiogroup" aria-label="Tipo">
                {COMPLAINT_TYPES.map(({ label, value }) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={form.type === value}
                    className={`chip${form.type === value ? ' is-active' : ''}`}
                    onClick={() => updateField('type', value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {errors.type && <span className="field-error">{errors.type}</span>}
            </div>

            <div className="field">
              <span className="field-label">Qual animal?</span>
              <div className="chips chips--large" role="radiogroup" aria-label="Animal">
                {ANIMAL_TYPES.map(({ label, value }) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={form.animal === value}
                    className={`chip${form.animal === value ? ' is-active' : ''}`}
                    onClick={() => updateField('animal', value)}
                  >
                    {ANIMAL_EMOJI[value]} {label}
                  </button>
                ))}
              </div>
              {errors.animal && <span className="field-error">{errors.animal}</span>}
            </div>

            <div className="field">
              <label htmlFor="quick-description">Conte em poucas palavras {form.photos.length > 0 && '(opcional)'}</label>
              <textarea
                id="quick-description"
                className="input"
                rows={4}
                maxLength={2000}
                placeholder="Ex.: Cachorro amarrado no sol, sem água, latindo muito."
                value={form.description}
                onChange={(event) => updateField('description', event.target.value)}
              />
              {errors.description && <span className="field-error">{errors.description}</span>}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <ForwardingStep
              type={form.type}
              animal={form.animal}
              triage={form.triage}
              onTriageChange={(triage) => updateField('triage', triage)}
              agencyId={form.agencyId}
              onAgencyChange={handleAgencyChange}
              error={errors.agencyId}
            />

            {!useAccount && (
              <div className="field">
                <label htmlFor="quick-email">Email para avisos (opcional)</label>
                <input
                  id="quick-email"
                  type="email"
                  className="input"
                  placeholder="voce@email.com"
                  value={form.contactEmail}
                  onChange={(event) => updateField('contactEmail', event.target.value)}
                />
                {errors.contactEmail && <span className="field-error">{errors.contactEmail}</span>}
              </div>
            )}

            {/* Campo isca para robôs: invisível para pessoas */}
            <input
              className="honeypot"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              name="website"
              value={form.website}
              onChange={(event) => updateField('website', event.target.value)}
            />

            {!useAccount && <Captcha onToken={setCaptchaToken} />}
            {errors.captcha && <span className="field-error">{errors.captcha}</span>}
          </>
        )}

        {submitError && <div className="alert-error">{submitError}</div>}

        <div className="quick-actions">
          {step > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => setStep((current) => current - 1)} disabled={isSubmitting}>
              Voltar
            </button>
          )}
          {step < STEPS.length - 1 ? (
            <button type="button" className="btn" onClick={goNext}>
              Continuar
            </button>
          ) : (
            <button type="button" className="btn" onClick={handleSubmit} disabled={isSubmitting}>
              {isSubmitting ? 'Enviando...' : 'Enviar denúncia'}
            </button>
          )}
        </div>
      </div>

      {!useAccount && (
        <p className="form-hint quick-footnote">
          Quer acompanhar pelo app ou pelo seu perfil? <Link to="/login">Entre na sua conta</Link> antes de enviar.
        </p>
      )}
    </div>
  );
}
