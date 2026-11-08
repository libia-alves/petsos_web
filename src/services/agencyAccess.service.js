import { apiFetch, unwrapData } from './api';

const jsonRequest = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

/**
 * Papel da conta logada e o pedido de acesso de órgão (se houver)
 * @returns {Promise<{ role: string, agencyId: string|null, agency: object|null, request: object|null }>}
 */
export async function getMyAccess() {
  const response = await apiFetch('/agency-requests/me');
  return unwrapData(response);
}

export async function createAgencyRequest(data) {
  const response = await apiFetch('/agency-requests', jsonRequest('POST', data));
  return unwrapData(response);
}

// --- Admin ---

export async function listAgencyRequests(status = 'pendente', signal) {
  const response = await apiFetch(`/agency-requests?status=${encodeURIComponent(status)}`, { signal });
  return unwrapData(response) ?? [];
}

export async function reviewAgencyRequest(userId, { decision, reason }) {
  const response = await apiFetch(
    `/agency-requests/${encodeURIComponent(userId)}`,
    jsonRequest('PATCH', { decision, reason: reason || undefined }),
  );
  return unwrapData(response);
}
