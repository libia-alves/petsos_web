// Cria uma conta de órgão de teste já aprovada, no Firebase de desenvolvimento.
// Uso: npm run conta:orgao -- dema      (ou bea, policia_civil)
//      npm run conta:orgao -- policia_civil --pendente   (pedido fica para o admin aprovar)
import { TEST_PASSWORD, apiEnv, requireFromApi } from './config.mjs';

const AGENCIES = {
  bea: { email: 'bea@petsos.test', name: 'BEA Teste', username: 'teste_bea' },
  dema: { email: 'dema@petsos.test', name: 'DEMA Teste', username: 'teste_dema' },
  policia_civil: { email: 'policia@petsos.test', name: 'Polícia Civil Teste', username: 'teste_policia' },
};

const agencyId = process.argv[2];
const account = AGENCIES[agencyId];
const pending = process.argv.includes('--pendente');
if (!account) {
  console.error(`Informe o órgão: ${Object.keys(AGENCIES).join(', ')}`);
  process.exit(1);
}

const PREFIX = apiEnv.FIREBASE_COLLECTION_PREFIX;
if (PREFIX !== 'dev_') {
  console.error(`A API não está usando as coleções dev_ (prefixo "${PREFIX}"). Abortando.`);
  process.exit(1);
}

const admin = requireFromApi('firebase-admin');
admin.initializeApp({
  credential: admin.credential.cert({
    projectId: apiEnv.FIREBASE_PROJECT_ID,
    privateKey: apiEnv.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    clientEmail: apiEnv.FIREBASE_CLIENT_EMAIL,
  }),
});
const db = admin.firestore();

let user;
try {
  user = await admin.auth().getUserByEmail(account.email);
  await admin.auth().updateUser(user.uid, { password: TEST_PASSWORD, emailVerified: true });
} catch {
  user = await admin.auth().createUser({
    email: account.email,
    password: TEST_PASSWORD,
    emailVerified: true,
    displayName: account.name,
  });
}

const now = new Date();
// Perfil no mesmo formato da API, já com o papel de órgão
await db.collection(`${PREFIX}users`).doc(user.uid).set(
  {
    email: account.email,
    name: account.name,
    username: account.username,
    // Pendente: a conta só vira órgão quando o admin aprovar pela tela
    role: pending ? 'user' : 'orgao',
    agencyId: pending ? null : agencyId,
    pushToken: null,
    notificationPreferences: { comments: true, updates: true, statusChanges: true },
    createdAt: now.toISOString(),
  },
  { merge: true },
);
await db.collection(`${PREFIX}usernames`).doc(account.username).set({ email: account.email, uid: user.uid });

// Pedido de acesso já aprovado, para aparecer na tela de Órgãos do admin
await db.collection(`${PREFIX}agency_access_requests`).doc(user.uid).set({
  userId: user.uid,
  agencyId,
  responsibleName: `Responsável ${account.name}`,
  position: 'Coordenação',
  institutionalEmail: account.email,
  phone: '(65) 3000-0000',
  justification: 'Conta de teste criada por script',
  accountEmail: account.email,
  accountUsername: account.username,
  status: pending ? 'pendente' : 'aprovado',
  reviewedAt: pending ? null : now,
  reviewedById: pending ? null : 'script',
  reviewReason: null,
  createdAt: now,
  updatedAt: now,
});

console.log(
  `Conta pronta: ${account.email}  senha: ${TEST_PASSWORD}  (órgão: ${agencyId}, ${pending ? 'pedido PENDENTE: aprove como admin' : 'já aprovada'})`,
);
process.exit(0);
