import { apiFetch, unwrapData } from './api';

const jsonRequest = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

/** Órgãos parceiros e o que cada um atende */
export async function getAgencies(signal) {
  const response = await apiFetch('/agencies', { signal });
  return unwrapData(response) ?? [];
}

/**
 * Triagem sem gravar nada: urgência e órgão sugerido
 * @param {{ type: string, animal: string, triage: Record<string, boolean> }} data
 */
export async function suggestAgency(data, signal) {
  const response = await apiFetch('/agencies/suggest', { ...jsonRequest('POST', data), signal });
  return unwrapData(response);
}

/** Encaminha uma denúncia já criada; a API gera o protocolo */
export async function createForwarding({ complaintId, agencyId, triage, locationLabel }) {
  const response = await apiFetch(
    '/forwardings',
    jsonRequest('POST', { complaintId, agencyId, triage, locationLabel: locationLabel || undefined }),
  );
  return unwrapData(response);
}

/** Encaminhamento de uma denúncia, ou null se ela ainda não foi encaminhada */
export async function getForwardingByComplaint(complaintId, signal) {
  try {
    const response = await apiFetch(`/forwardings/complaint/${encodeURIComponent(complaintId)}`, { signal });
    return unwrapData(response);
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

export async function getForwardingByProtocol(protocol, signal) {
  const response = await apiFetch(`/forwardings/protocol/${encodeURIComponent(protocol)}`, { signal });
  return unwrapData(response);
}

// --- Caixa institucional ---

/** @returns {Promise<{ agency: object, countsByStatus: Record<string, number>, items: object[] }>} */
export async function getInbox({ status, urgency } = {}, signal) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (urgency) params.set('urgency', urgency);

  const query = params.toString();
  const response = await apiFetch(`/forwardings/inbox${query ? `?${query}` : ''}`, { signal });
  return unwrapData(response);
}

export async function getInboxItem(id, signal) {
  const response = await apiFetch(`/forwardings/inbox/${encodeURIComponent(id)}`, { signal });
  return unwrapData(response);
}

/** Indicadores do órgão: tempo de resposta e casos por região */
export async function getInboxStats(signal) {
  const response = await apiFetch('/forwardings/inbox/stats', { signal });
  return unwrapData(response);
}

/** Dossiê do caso, com o hash das evidências conferido na hora */
export async function getDossier(id, signal) {
  const response = await apiFetch(`/forwardings/inbox/${encodeURIComponent(id)}/dossier`, { signal });
  return unwrapData(response);
}

/**
 * Atualização oficial do órgão (multipart, por causa do anexo)
 * @param {{ publicStatus: string, actionTaken: string, closingReason?: string, result?: string,
 *   requestComplement: boolean, attachment?: File|null }} data
 */
export async function publishOfficialUpdate(id, data) {
  const formData = new FormData();
  formData.append('publicStatus', data.publicStatus);
  formData.append('actionTaken', data.actionTaken);
  if (data.closingReason) formData.append('closingReason', data.closingReason);
  if (data.result) formData.append('result', data.result);
  formData.append('requestComplement', String(Boolean(data.requestComplement)));
  if (data.attachment) formData.append('attachment', data.attachment, data.attachment.name);

  const response = await apiFetch(`/forwardings/${encodeURIComponent(id)}/updates`, {
    method: 'POST',
    body: formData,
  });
  return unwrapData(response);
}

/** Resposta do denunciante ao pedido de complemento do órgão */
export async function sendAuthorComplement(complaintId, { message, attachment }) {
  const formData = new FormData();
  formData.append('message', message);
  if (attachment) formData.append('attachment', attachment, attachment.name);

  const response = await apiFetch(`/forwardings/complaint/${encodeURIComponent(complaintId)}/complement`, {
    method: 'POST',
    body: formData,
  });
  return unwrapData(response);
}
