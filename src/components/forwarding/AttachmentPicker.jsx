import { useRef, useState } from 'react';
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES } from '@/constants/agencies.constants';

const ALLOWED = ATTACHMENT_ACCEPT.split(',');

/** Um anexo opcional: JPG, PNG ou PDF de até 8 MB */
export default function AttachmentPicker({ file, onChange, disabled = false }) {
  const inputRef = useRef(null);
  const [error, setError] = useState('');

  const handleChange = (event) => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;

    if (!ALLOWED.includes(selected.type)) {
      setError('Use um arquivo JPG, PNG ou PDF.');
      return;
    }
    if (selected.size > ATTACHMENT_MAX_BYTES) {
      setError('O arquivo deve ter no máximo 8 MB.');
      return;
    }
    setError('');
    onChange(selected);
  };

  return (
    <div className="attachment-picker">
      <input
        ref={inputRef}
        type="file"
        accept={ATTACHMENT_ACCEPT}
        hidden
        onChange={handleChange}
        disabled={disabled}
      />
      {file ? (
        <div className="attachment-box is-filled">
          <span aria-hidden="true">{file.type === 'application/pdf' ? '📄' : '🖼️'}</span>
          <div>
            <strong>{file.name}</strong>
            <small>{(file.size / 1024 / 1024).toFixed(1)} MB</small>
          </div>
          <button type="button" className="link-button" onClick={() => onChange(null)} disabled={disabled}>
            Remover
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="attachment-box"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
        >
          <span aria-hidden="true">📎</span>
          <div>
            <strong>Anexar documento ou evidência</strong>
            <small>Um JPG, PNG ou PDF · até 8 MB · opcional</small>
          </div>
        </button>
      )}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
