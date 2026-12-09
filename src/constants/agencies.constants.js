// Valores aceitos pela API (src/shared/types/forwarding.js e agencies.js)

export const ROLES = {
  ADMIN: 'admin',
  AGENCY: 'orgao',
  USER: 'user',
};

export const AGENCY_NAMES = {
  bea: 'BEA',
  dema: 'DEMA',
  policia_civil: 'Polícia Civil',
};

export const AGENCY_EMOJI = {
  bea: '🐾',
  dema: '🌿',
  policia_civil: '🚔',
};

// Mesmo modelo da caixa institucional do app mobile
export const FORWARDING_STATUS_CONFIG = {
  encaminhado: {
    label: 'Encaminhado',
    tab: 'Encaminhados',
    color: '#F59E0B',
    description: 'A denúncia chegou ao órgão e aguarda a primeira providência.',
  },
  em_andamento: {
    label: 'Em andamento',
    tab: 'Em andamento',
    color: '#3B82F6',
    description: 'O órgão está atuando no caso.',
  },
  encerrado: {
    label: 'Encerrado',
    tab: 'Encerrados',
    color: '#6B7280',
    description: 'O órgão encerrou o caso.',
  },
};

// "Estado público" da atualização oficial; muda também o status da denúncia
export const PUBLIC_STATUS_OPTIONS = [
  { value: 'manter', label: 'Manter estado atual' },
  { value: 'em_andamento', label: 'Em andamento' },
  { value: 'encerrado', label: 'Encerrado' },
];

export const ENTRY_KIND = {
  FORWARDED: 'encaminhamento',
  OFFICIAL_UPDATE: 'atualizacao_oficial',
  AUTHOR_COMPLEMENT: 'complemento_autor',
};

// Limites do anexo na API (attachment-upload.middleware.js)
export const ATTACHMENT_ACCEPT = 'image/jpeg,image/png,application/pdf';
export const ATTACHMENT_MAX_BYTES = 8 * 1024 * 1024;

export const URGENCY_CONFIG = {
  alta: { label: 'Urgência alta', short: 'Alta', color: '#E24B4A', emoji: '🔴' },
  media: { label: 'Urgência média', short: 'Média', color: '#F59E0B', emoji: '🟡' },
  baixa: { label: 'Urgência baixa', short: 'Baixa', color: '#10B981', emoji: '🟢' },
};

// Perguntas da triagem: a resposta "sim" de cada uma pesa na urgência
export const TRIAGE_QUESTIONS = [
  { key: 'immediateDanger', label: 'O animal corre perigo agora?' },
  { key: 'injured', label: 'O animal está ferido?' },
  { key: 'noFoodOrWater', label: 'Está sem água ou comida?' },
  { key: 'recurring', label: 'Isso já aconteceu antes?' },
  { key: 'wildAnimal', label: 'É um animal silvestre (não doméstico)?' },
];

export const EMPTY_TRIAGE = Object.fromEntries(TRIAGE_QUESTIONS.map(({ key }) => [key, false]));

// Casos parecidos (API: modules/agencies/case-similarity.js)
export const SIMILARITY_RELATION_CONFIG = {
  possivel_duplicata: {
    label: 'Possível duplicata',
    color: '#E24B4A',
    description: 'Mesmo animal, no mesmo local e na mesma época.',
  },
  reincidencia: {
    label: 'Reincidência',
    color: '#F59E0B',
    description: 'Já houve denúncia neste local.',
  },
  caso_posterior: {
    label: 'Caso posterior',
    color: '#6B7280',
    description: 'Denúncia mais recente no mesmo local.',
  },
};

// Integridade das evidências (API: shared/utils/evidence-hash.util.js)
export const EVIDENCE_INTEGRITY_CONFIG = {
  integra: { label: 'Íntegra', color: '#10B981' },
  alterada: { label: 'Alterada', color: '#E24B4A' },
  ausente: { label: 'Arquivo ausente', color: '#E24B4A' },
  sem_registro: { label: 'Sem registro', color: '#F59E0B' },
};

export const EVIDENCE_BASELINE_SOURCE = {
  encaminhamento: 'no encaminhamento da denúncia',
  dossie: 'na primeira geração do dossiê (caso encaminhado antes do registro automático)',
};

export const AGENCY_REQUEST_STATUS_CONFIG = {
  pendente: { label: 'Em análise', color: '#F59E0B' },
  aprovado: { label: 'Aprovado', color: '#10B981' },
  rejeitado: { label: 'Rejeitado', color: '#E24B4A' },
};

export const getForwardingStatusConfig = (status) =>
  FORWARDING_STATUS_CONFIG[status] ?? { label: status || '—', color: '#6B7280', description: '' };

export const getUrgencyConfig = (urgency) => URGENCY_CONFIG[urgency] ?? URGENCY_CONFIG.baixa;

export const getSimilarityConfig = (relation) =>
  SIMILARITY_RELATION_CONFIG[relation] ?? { label: relation || '—', color: '#6B7280', description: '' };

export const getEvidenceIntegrityConfig = (status) =>
  EVIDENCE_INTEGRITY_CONFIG[status] ?? { label: status || '—', color: '#6B7280' };
