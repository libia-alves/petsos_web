import { apiFetch, unwrapData } from './api';

/**
 * Denúncia em 60 segundos, sem conta: cria a denúncia e já encaminha ao órgão
 * @returns {Promise<{ protocol: string, accessCode: string, forwarding: object }>}
 */
export async function createGuestComplaint(data) {
  const formData = new FormData();

  formData.append('title', data.title);
  formData.append('description', data.description);
  formData.append('type', data.type);
  formData.append('animal', data.animal);
  formData.append('location', JSON.stringify(data.location));
  formData.append('agencyId', data.agencyId);
  formData.append('triage', JSON.stringify(data.triage));
  if (data.locationLabel) formData.append('locationLabel', data.locationLabel);
  if (data.contactEmail) formData.append('contactEmail', data.contactEmail);
  if (data.captchaToken) formData.append('captchaToken', data.captchaToken);
  if (data.registrationMs) formData.append('registrationMs', String(Math.round(data.registrationMs)));
  // Campo invisível: pessoas deixam vazio, robôs costumam preencher
  formData.append('website', data.website ?? '');

  data.photos.forEach((photo) => formData.append('photos', photo, photo.name));

  const response = await apiFetch('/guest-complaints', { method: 'POST', body: formData });
  return unwrapData(response);
}

/** Quem denunciou sem conta responde ao pedido de complemento */
export async function sendGuestComplement(protocol, { accessCode, message, attachment }) {
  const formData = new FormData();
  formData.append('accessCode', accessCode);
  formData.append('message', message);
  if (attachment) formData.append('attachment', attachment, attachment.name);

  const response = await apiFetch(`/guest-complaints/${encodeURIComponent(protocol)}/complement`, {
    method: 'POST',
    body: formData,
  });
  return unwrapData(response);
}
