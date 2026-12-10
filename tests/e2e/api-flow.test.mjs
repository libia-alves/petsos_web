// Teste de ponta a ponta (Sprints 2 e 3) direto na API (sem navegador).
// Pré-requisito: a petsos-api rodando (npm run dev na pasta dela).
// Rodar: npm run test:api
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ACCOUNTS,
  API_DIR,
  API_URL,
  LAST_RUN_FILE,
  TEST_PASSWORD,
  apiEnv,
  createChecker,
  requireFromApi,
  webEnv,
} from './config.mjs';

const admin = requireFromApi('firebase-admin');
const sharp = requireFromApi('sharp');
const PREFIX = apiEnv.FIREBASE_COLLECTION_PREFIX;

// Segurança: só roda contra as coleções de desenvolvimento
if (PREFIX !== 'dev_') {
  console.error(`FIREBASE_COLLECTION_PREFIX da API é "${PREFIX}", não "dev_". Abortando para não gravar em produção.`);
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert({
    projectId: apiEnv.FIREBASE_PROJECT_ID,
    privateKey: apiEnv.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    clientEmail: apiEnv.FIREBASE_CLIENT_EMAIL,
  }),
});
const db = admin.firestore();
const { check, finish } = createChecker();

const apiUp = await fetch(`${API_URL}/agencies`).catch(() => null);
if (!apiUp?.ok) {
  console.error(`A API não respondeu em ${API_URL}. Rode "npm run dev" na pasta da petsos-api antes.`);
  process.exit(1);
}

async function call(method, endpoint, { token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) body = form;
  const response = await fetch(`${API_URL}${endpoint}`, { method, headers, body });
  const data = await response.json().catch(() => null);
  return { status: response.status, data: data?.data, raw: data };
}

/** Cria (ou reaproveita) a conta, faz login e garante o perfil na API */
async function ensureUser({ email, name, username }) {
  let user;
  try {
    user = await admin.auth().getUserByEmail(email);
    await admin.auth().updateUser(user.uid, { password: TEST_PASSWORD, emailVerified: true });
  } catch {
    user = await admin.auth().createUser({ email, password: TEST_PASSWORD, emailVerified: true, displayName: name });
  }

  const signIn = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${webEnv.VITE_FIREBASE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: TEST_PASSWORD, returnSecureToken: true }),
    },
  ).then((response) => response.json());
  if (!signIn.idToken) throw new Error(`Login falhou para ${email}: ${JSON.stringify(signIn.error)}`);

  // A API recusa emails .test no cadastro (domínio não recebe email),
  // então o perfil é criado direto, no mesmo formato da API
  const userRef = db.collection(`${PREFIX}users`).doc(user.uid);
  if (!(await userRef.get()).data()?.username) {
    await userRef.set(
      {
        email,
        name,
        username,
        role: 'user',
        pushToken: null,
        notificationPreferences: { comments: true, updates: true, statusChanges: true },
        createdAt: new Date().toISOString(),
      },
      { merge: true },
    );
    await db.collection(`${PREFIX}usernames`).doc(username).set({ email, uid: user.uid });
  }

  return { uid: user.uid, token: signIn.idToken };
}

const png = await sharp({
  create: { width: 320, height: 240, channels: 3, background: { r: 255, g: 107, b: 53 } },
})
  .png()
  .toBuffer();
const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

const complaintForm = (fields) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    form.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
  }
  form.append('photos', new Blob([png], { type: 'image/png' }), 'evidencia.png');
  return form;
};

const plainForm = (fields, attachment) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, String(value));
  if (attachment) form.append('attachment', new Blob([attachment.data], { type: attachment.type }), attachment.name);
  return form;
};

// ---------------------------------------------------------------------------
console.log('\n== Contas de teste ==');
const citizen = await ensureUser(ACCOUNTS.citizen);
const agencyUser = await ensureUser(ACCOUNTS.agency);
const adminUser = await ensureUser(ACCOUNTS.admin);
await db.collection(`${PREFIX}users`).doc(adminUser.uid).set({ role: 'admin' }, { merge: true });
check('3 contas criadas e logadas', Boolean(citizen.token && agencyUser.token && adminUser.token));

console.log('\n== Triagem ==');
const suggestion = await call('POST', '/agencies/suggest', {
  json: { type: 'negligencia', animal: 'cachorro', triage: { noFoodOrWater: true, recurring: true } },
});
check('sugere BEA para negligência com cachorro', suggestion.data?.suggestedAgencyId === 'bea', suggestion.data?.suggestionReason);
check('urgência média', suggestion.data?.urgency === 'media');

console.log('\n== Cidadão com conta: denúncia + encaminhamento ==');
const created = await call('POST', '/complaints', {
  token: citizen.token,
  form: complaintForm({
    title: 'Cachorro sem água no quintal',
    description: 'Cachorro amarrado no sol, sem água, há dias. [TESTE]',
    type: 'negligencia',
    animal: 'cachorro',
    isAnonymous: false,
    location: { latitude: -15.6014, longitude: -56.0979 },
  }),
});
check('denúncia criada', created.status === 201, `status ${created.status} ${created.raw?.message ?? ''}`);
const complaintId = created.data?.id;

const forwarded = await call('POST', '/forwardings', {
  token: citizen.token,
  json: {
    complaintId,
    agencyId: 'bea',
    triage: { noFoodOrWater: true, recurring: true },
    locationLabel: 'Centro Norte · Cuiabá',
  },
});
check(
  'encaminhada ao BEA com protocolo',
  forwarded.status === 201 && /^PSOS-\d{4}-\d{5}$/.test(forwarded.data?.protocol ?? ''),
  forwarded.data?.protocol ?? forwarded.raw?.message,
);
check('status inicial encaminhado', forwarded.data?.status === 'encaminhado');
const again = await call('POST', '/forwardings', { token: citizen.token, json: { complaintId, agencyId: 'bea', triage: {} } });
check('não encaminha a mesma denúncia duas vezes', again.status === 409);
const byOther = await call('POST', '/forwardings', { token: agencyUser.token, json: { complaintId, agencyId: 'dema', triage: {} } });
check('outra pessoa não encaminha a denúncia alheia', [403, 409].includes(byOther.status), `status ${byOther.status}`);

console.log('\n== Denúncia sem cadastro ==');
const guest = await call('POST', '/guest-complaints', {
  form: complaintForm({
    title: 'Maus-tratos · Gato',
    description: 'Gato preso em caixa na calçada. [TESTE]',
    type: 'abandono',
    animal: 'gato',
    location: { latitude: -15.596, longitude: -56.092 },
    agencyId: 'bea',
    triage: { immediateDanger: true, injured: true },
    locationLabel: 'Porto · Cuiabá',
    contactEmail: 'contato@petsos.test',
    registrationMs: 47000,
    website: '',
  }),
});
check('denúncia sem cadastro criada', guest.status === 201, `status ${guest.status} ${guest.raw?.message ?? ''}`);
const guestProtocol = guest.data?.protocol;
const accessCode = guest.data?.accessCode;
check('recebeu protocolo e código de acesso', Boolean(guestProtocol && accessCode?.length === 10), guestProtocol);
check('urgência alta', guest.data?.forwarding?.urgency === 'alta');
const guestJson = JSON.stringify(guest.raw);
check(
  'resposta pública não expõe hash nem contato',
  !guestJson.includes('accessCodeHash') && !guestJson.includes('contato@petsos.test'),
);
const guestComplaintId = guest.data?.forwarding?.complaintId;
const hiddenDetail = await call('GET', `/complaints/${guestComplaintId}`);
check('fica fora do mapa público até a moderação', hiddenDetail.status === 404, `status ${hiddenDetail.status}`);
const moderation = await db.collection(`${PREFIX}complaint_moderations`).doc(guestComplaintId).get();
check('entrou na fila de moderação', moderation.exists && moderation.data().moderationStatus === 'pending');
const savedForwarding = await db.collection(`${PREFIX}complaint_forwardings`).doc(guestComplaintId).get();
check('tempo de registro salvo (47 s)', savedForwarding.data()?.registrationMs === 47000);

const honeypot = await call('POST', '/guest-complaints', {
  form: plainForm({ agencyId: 'bea', triage: '{}', website: 'http://spam' }),
});
check('robô que preenche o campo isca é recusado', honeypot.status === 400, `status ${honeypot.status}`);

console.log('\n== Órgão: pedido de acesso e aprovação ==');
const accessBefore = await call('GET', '/agency-requests/me', { token: agencyUser.token });
if (accessBefore.data?.role !== 'orgao') {
  const noInbox = await call('GET', '/forwardings/inbox', { token: agencyUser.token });
  check('sem aprovação, a caixa é bloqueada', noInbox.status === 403, `status ${noInbox.status}`);
  const requested = await call('POST', '/agency-requests', {
    token: agencyUser.token,
    json: {
      agencyId: 'bea',
      responsibleName: 'Responsável Teste',
      position: 'Coordenação',
      institutionalEmail: 'bea@petsos.test',
      phone: '(65) 3000-0000',
      justification: 'Conta de teste da Sprint 2',
    },
  });
  check('pedido de acesso enviado', requested.status === 201, requested.raw?.message);
  const pending = await call('GET', '/agency-requests?status=pendente', { token: adminUser.token });
  check('admin vê o pedido pendente', pending.data?.some((item) => item.userId === agencyUser.uid));
  const approved = await call('PATCH', `/agency-requests/${agencyUser.uid}`, {
    token: adminUser.token,
    json: { decision: 'aprovado' },
  });
  check('admin aprova', approved.status === 200, approved.raw?.message);
} else {
  console.log('  (a conta do órgão já foi aprovada numa execução anterior; pulando esta parte)');
}
const notAdmin = await call('GET', '/agency-requests', { token: citizen.token });
check('cidadão não vê os pedidos (só admin)', notAdmin.status === 403);
const accessAfter = await call('GET', '/agency-requests/me', { token: agencyUser.token });
check('conta é órgão BEA', accessAfter.data?.role === 'orgao' && accessAfter.data?.agencyId === 'bea');

console.log('\n== Caixa institucional ==');
const inbox = await call('GET', '/forwardings/inbox', { token: agencyUser.token });
const inboxIds = inbox.data?.items?.map((item) => item.complaintId) ?? [];
check(
  'caixa traz as denúncias novas',
  inboxIds.includes(complaintId) && inboxIds.includes(guestComplaintId),
  `${inboxIds.length} itens`,
);
check('caso aberto mais urgente vem primeiro', inbox.data?.items?.[0]?.urgency === 'alta');
check('lista traz bairro', inbox.data?.items?.some((item) => item.locationLabel === 'Porto · Cuiabá'));
const citizenInbox = await call('GET', '/forwardings/inbox', { token: citizen.token });
check('cidadão não acessa a caixa', citizenInbox.status === 403);

console.log('\n== Atualização oficial + complemento (sem cadastro) ==');
const update1 = await call('POST', `/forwardings/${guestComplaintId}/updates`, {
  token: agencyUser.token,
  form: plainForm(
    { publicStatus: 'manter', actionTaken: 'Precisamos do número da casa para a vistoria.', requestComplement: true },
    { data: pdf, type: 'application/pdf', name: 'oficio-teste.pdf' },
  ),
});
check(
  'publica atualização mantendo o estado, com anexo PDF',
  update1.status === 201 && update1.data?.status === 'encaminhado',
  update1.raw?.message,
);
check('pedido de complemento registrado', update1.data?.complementPending === true);
const attachmentUrl = update1.data?.history?.at(-1)?.attachment?.url;
const attachmentRes = attachmentUrl ? await fetch(new URL(attachmentUrl, API_URL)) : null;
check('anexo pode ser baixado', attachmentRes?.status === 200, attachmentUrl);

const wrongCode = await call('POST', `/guest-complaints/${guestProtocol}/complement`, {
  form: plainForm({ accessCode: 'ERRADO2345', message: 'tentativa com código errado' }),
});
check('código de acesso errado é recusado', wrongCode.status === 403);
const complement = await call('POST', `/guest-complaints/${guestProtocol}/complement`, {
  form: plainForm({ accessCode, message: 'Casa 120, muro azul, portão de ferro. [TESTE]' }),
});
check('complemento com o código certo', complement.status === 201 && complement.data?.complementPending === false, complement.raw?.message);
const byProtocol = await call('GET', `/forwardings/protocol/${guestProtocol}`);
check('protocolo mostra o histórico (3 registros)', byProtocol.data?.history?.length === 3, `${byProtocol.data?.history?.length}`);

console.log('\n== Complemento de quem tem conta ==');
await call('POST', `/forwardings/${complaintId}/updates`, {
  token: agencyUser.token,
  form: plainForm({ publicStatus: 'manter', actionTaken: 'Qual o melhor horário para a vistoria?', requestComplement: true }),
});
const otherUser = await call('POST', `/forwardings/complaint/${complaintId}/complement`, {
  token: agencyUser.token,
  form: plainForm({ message: 'não sou o autor' }),
});
check('só o autor responde o complemento', otherUser.status === 403);
const ownerComplement = await call('POST', `/forwardings/complaint/${complaintId}/complement`, {
  token: citizen.token,
  form: plainForm({ message: 'Pela manhã, depois das 8h. [TESTE]' }),
});
check('autor com conta responde o complemento', ownerComplement.status === 201, ownerComplement.raw?.message);

console.log("\n== Sprint 3: casos parecidos ==");
// Mesmo animal, a ~25 m da denúncia do cachorro e registrada agora: possível duplicata
const duplicate = await call("POST", "/guest-complaints", {
  form: complaintForm({
    title: "Maus-tratos · Cachorro",
    description: "Cachorro sem água na mesma rua. [TESTE]",
    type: "negligencia",
    animal: "cachorro",
    location: { latitude: -15.60162, longitude: -56.0979 },
    agencyId: "bea",
    triage: {},
    locationLabel: "Centro Norte · Cuiabá",
    website: "",
  }),
});
check("segunda denúncia no mesmo local criada", duplicate.status === 201, "status " + duplicate.status + " " + (duplicate.raw?.message ?? ""));
const duplicateComplaintId = duplicate.data?.forwarding?.complaintId;

const similarView = await call("GET", "/forwardings/inbox/" + complaintId, { token: agencyUser.token });
const similar = similarView.data?.similarCases;
check("caso mostra casos parecidos", similarView.status === 200 && Array.isArray(similar?.cases), "status " + similarView.status);
check("a nova denúncia aparece como possível duplicata", similar?.cases?.some((item) => item.complaintId === duplicateComplaintId && item.relation === "possivel_duplicata" && item.distanceM < 100), JSON.stringify(similar?.cases?.[0] ?? null));
check("resumo marca possível duplicata", similar?.summary?.hasPossibleDuplicate === true);
check("a denúncia não aparece parecida consigo mesma", !similar?.cases?.some((item) => item.complaintId === complaintId));
check("casos parecidos não expõem quem denunciou", !JSON.stringify(similarView.raw).includes(citizen.uid));
check("a denúncia sem cadastro oculta do mapa entra na comparação", similar?.cases?.some((item) => item.complaintId === duplicateComplaintId));
const inboxSimilar = await call("GET", "/forwardings/inbox", { token: agencyUser.token });
check("a lista da caixa traz o selo de duplicata", inboxSimilar.data?.items?.find((item) => item.complaintId === complaintId)?.similarity?.hasPossibleDuplicate === true);
const farView = await call("GET", "/forwardings/inbox/" + guestComplaintId, { token: agencyUser.token });
check("denúncia a centenas de metros não é parecida", !farView.data?.similarCases?.cases?.some((item) => item.complaintId === complaintId));

console.log("\n== Sprint 3: indicadores do órgão ==");
const stats = await call("GET", "/forwardings/inbox/stats", { token: agencyUser.token });
check("indicadores respondem (e não são confundidos com um caso)", stats.status === 200 && typeof stats.data?.total === "number", "status " + stats.status);
check("conta os casos do órgão", stats.data?.total >= 3, String(stats.data?.total));
check("soma por status bate com o total", Object.values(stats.data?.byStatus ?? {}).reduce((sum, value) => sum + value, 0) === stats.data?.total);
check("tempo médio de resposta calculado", typeof stats.data?.response?.averageFirstResponseHours === "number" && stats.data.response.averageFirstResponseHours >= 0, String(stats.data?.response?.averageFirstResponseHours));
check("há casos aguardando a primeira resposta", stats.data?.response?.waitingCount >= 1, String(stats.data?.response?.waitingCount));
const regions = stats.data?.byRegion ?? [];
check("casos por região incluem os bairros do teste", regions.some((item) => item.region === "Porto · Cuiabá") && regions.some((item) => item.region === "Centro Norte · Cuiabá"));
check("regiões vêm da maior para a menor", regions.every((item, index) => index === 0 || regions[index - 1].total >= item.total));
check("cidadão não vê os indicadores", (await call("GET", "/forwardings/inbox/stats", { token: citizen.token })).status === 403);

console.log("\n== Sprint 3: dossiê e integridade das evidências ==");
const canonicalJson = (value) => {
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).filter((key) => value[key] !== undefined).sort().map((key) => JSON.stringify(key) + ":" + canonicalJson(value[key])).join(",") + "}";
  }
  return JSON.stringify(value) ?? "null";
};
const sha256 = (data) => crypto.createHash("sha256").update(data).digest("hex");

const dossierRes = await call("GET", "/forwardings/inbox/" + guestComplaintId + "/dossier", { token: agencyUser.token });
const dossier = dossierRes.data;
check("órgão gera o dossiê", dossierRes.status === 200 && dossier?.protocol === guestProtocol, "status " + dossierRes.status + " " + (dossierRes.raw?.message ?? ""));
const photo = dossier?.evidence?.items?.[0];
check("dossiê lista a foto com hash SHA-256", /^[0-9a-f]{64}$/.test(photo?.sha256Registered ?? ""), photo?.sha256Registered);
check("hash registrado no encaminhamento", dossier?.evidence?.registeredOn === "encaminhamento");
check("foto íntegra e hash atual igual ao registrado", photo?.status === "integra" && photo.sha256Current === photo.sha256Registered && dossier.evidence.allIntact === true);
check("hash da foto confere com o arquivo no disco", fs.existsSync(path.join(API_DIR, "uploads", path.basename(photo?.url ?? ""))) && sha256(fs.readFileSync(path.join(API_DIR, "uploads", path.basename(photo.url)))) === photo.sha256Registered);
check("anexo do parecer entra no dossiê com hash", dossier?.attachments?.some((item) => item.name === "oficio-teste.pdf" && /^[0-9a-f]{64}$/.test(item.sha256Current ?? "")));
const { dossierHash, ...dossierContent } = dossier ?? {};
check("hash do dossiê pode ser conferido por quem recebe", dossierHash === sha256(canonicalJson(dossierContent)), dossierHash);
const dossierJson = JSON.stringify(dossierRes.raw);
check("dossiê não expõe o denunciante nem o código de acesso", !dossierJson.includes("contato@petsos.test") && !dossierJson.includes("accessCodeHash") && !dossierJson.includes(accessCode));
check("cidadão não gera dossiê", (await call("GET", "/forwardings/inbox/" + guestComplaintId + "/dossier", { token: citizen.token })).status === 403);

// Adultera a foto no disco (só a deste teste) e confere que o dossiê acusa; depois restaura
const photoFile = path.join(API_DIR, "uploads", path.basename(photo.url));
const originalBytes = fs.readFileSync(photoFile);
try {
  fs.writeFileSync(photoFile, Buffer.concat([originalBytes, Buffer.from([0])]));
  const tampered = (await call("GET", "/forwardings/inbox/" + guestComplaintId + "/dossier", { token: agencyUser.token })).data;
  check("foto alterada é detectada", tampered?.evidence?.items?.[0]?.status === "alterada" && tampered.evidence.allIntact === false, tampered?.evidence?.items?.[0]?.status);
  check("o hash registrado continua o original", tampered?.evidence?.items?.[0]?.sha256Registered === photo.sha256Registered);
  fs.rmSync(photoFile);
  const missing = (await call("GET", "/forwardings/inbox/" + guestComplaintId + "/dossier", { token: agencyUser.token })).data;
  check("foto removida aparece como ausente", missing?.evidence?.items?.[0]?.status === "ausente", missing?.evidence?.items?.[0]?.status);
} finally {
  fs.writeFileSync(photoFile, originalBytes);
}
const restored = (await call("GET", "/forwardings/inbox/" + guestComplaintId + "/dossier", { token: agencyUser.token })).data;
check("arquivo restaurado volta a ser íntegro", restored?.evidence?.items?.[0]?.status === "integra" && restored.evidence.allIntact === true);

console.log('\n== Mudança de estado público ==');
const update2 = await call('POST', `/forwardings/${complaintId}/updates`, {
  token: agencyUser.token,
  form: plainForm({ publicStatus: 'em_andamento', actionTaken: 'Equipe designada para vistoria no local.' }),
});
check('caso em andamento', update2.data?.status === 'em_andamento', update2.raw?.message);
const detail1 = await call('GET', `/complaints/${complaintId}`);
check('status da denúncia (o mesmo do app) = em_andamento', detail1.data?.status === 'em_andamento', detail1.data?.status);

const closeNoReason = await call('POST', `/forwardings/${complaintId}/updates`, {
  token: agencyUser.token,
  form: plainForm({ publicStatus: 'encerrado', actionTaken: 'Vistoria feita.' }),
});
check('encerrar sem motivo e resultado é recusado', closeNoReason.status === 400);

const update3 = await call('POST', `/forwardings/${complaintId}/updates`, {
  token: agencyUser.token,
  form: plainForm({
    publicStatus: 'encerrado',
    actionTaken: 'Vistoria realizada.',
    closingReason: 'Atendimento concluído.',
    result: 'Animal encaminhado para atendimento veterinário e protegido em local seguro.',
  }),
});
check('caso encerrado', update3.data?.status === 'encerrado', update3.raw?.message);
const detail2 = await call('GET', `/complaints/${complaintId}`);
check('status da denúncia = fechado', detail2.data?.status === 'fechado', detail2.data?.status);
const afterClose = await call('POST', `/forwardings/${complaintId}/updates`, {
  token: agencyUser.token,
  form: plainForm({ publicStatus: 'manter', actionTaken: 'Depois de encerrar' }),
});
check('caso encerrado não aceita nova atualização', afterClose.status === 409);

const citizenView = await call('GET', `/forwardings/complaint/${complaintId}`);
const lastEntry = citizenView.data?.history?.at(-1);
check('cidadão vê motivo e resultado', Boolean(lastEntry?.closingReason && lastEntry?.result));
check('histórico público sem ids internos', !JSON.stringify(citizenView.raw).includes('actorUserId'));

// O teste das telas usa estes dados
fs.writeFileSync(
  LAST_RUN_FILE,
  JSON.stringify(
    { complaintId, protocol: forwarded.data?.protocol, guestComplaintId, guestProtocol, accessCode },
    null,
    2,
  ),
);

finish();
