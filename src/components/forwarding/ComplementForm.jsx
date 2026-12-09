import { useState } from 'react';
import { sendAuthorComplement } from '@/services/forwardings.service';
import AttachmentPicker from './AttachmentPicker';

/**
 * O denunciante responde ao pedido de complemento do órgão.
 * `submit(message, attachment)` permite usar o mesmo formulário para quem
 * tem conta e para quem denunciou sem cadastro (protocolo + código).
 */
export default function ComplementForm({ complaintId, agencyName, onSent, submit }) {
  const [message, setMessage] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (message.trim().length < 3) {
      setError('Escreva o complemento pedido pelo órgão.');
      return;
    }
    setIsSending(true);
    setError('');
    try {
      const send = submit ?? ((text, file) => sendAuthorComplement(complaintId, { message: text, attachment: file }));
      onSent(await send(message.trim(), attachment));
    } catch (err) {
      setError(err.message || 'Não foi possível enviar. Tente novamente.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <form className="notice form complement-form" onSubmit={handleSubmit} noValidate>
      <strong>{agencyName} pediu mais informações sobre a sua denúncia</strong>
      <p>Veja o pedido na última atualização oficial e responda aqui.</p>
      <textarea
        className="input"
        rows={3}
        maxLength={2000}
        aria-label="Complemento"
        placeholder="Ex.: O animal fica no quintal dos fundos, casa de muro azul, número 120."
        value={message}
        onChange={(event) => {
          setMessage(event.target.value);
          setError('');
        }}
      />
      <AttachmentPicker file={attachment} onChange={setAttachment} disabled={isSending} />
      {error && <div className="alert-error">{error}</div>}
      <div className="form-actions">
        <button type="submit" className="btn" disabled={isSending}>
          {isSending ? 'Enviando...' : 'Enviar complemento'}
        </button>
      </div>
    </form>
  );
}
