// Teste das telas (Sprints 2 e 3) no Microsoft Edge, com login de verdade.
// Pré-requisitos: a API e o site rodando, e "npm run test:api" executado
// antes (ele cria as contas e os casos que este teste usa).
// Rodar: npm run test:ui
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import {
  ACCOUNTS,
  LAST_RUN_FILE,
  OUTPUT_DIR,
  TEST_PASSWORD,
  WEB_URL,
  createChecker,
  requireFromApi,
} from './config.mjs';

if (!fs.existsSync(LAST_RUN_FILE)) {
  console.error('Rode "npm run test:api" antes: ele cria os dados usados aqui.');
  process.exit(1);
}
const lastRun = JSON.parse(fs.readFileSync(LAST_RUN_FILE, 'utf8'));

const siteUp = await fetch(WEB_URL).catch(() => null);
if (!siteUp?.ok) {
  console.error(`O site não respondeu em ${WEB_URL}. Rode "npm run dev" (ou defina PETSOS_WEB_URL).`);
  process.exit(1);
}

const EDGE_CANDIDATES = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const EDGE = EDGE_CANDIDATES.find((candidate) => fs.existsSync(candidate));
if (!EDGE) {
  console.error('Microsoft Edge não encontrado. Defina EDGE_PATH com o caminho do msedge.exe.');
  process.exit(1);
}

// Foto de teste gerada na hora
const sharp = requireFromApi('sharp');
const PHOTO = path.join(OUTPUT_DIR, 'foto-teste.jpg');
await sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 120, g: 90, b: 60 } } })
  .jpeg()
  .toFile(PHOTO);

const DESKTOP = { width: 1280, height: 900 };
const MOBILE = { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
// No modo visível (HEADED=1) dá para assistir o robô clicando
const HEADED = process.env.HEADED === '1';

const { check, finish, fail } = createChecker();
const pageErrors = [];

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: !HEADED,
  slowMo: HEADED ? 60 : 0,
  args: ['--no-first-run'],
});

// Cada pessoa num contexto separado, como abas anônimas diferentes
async function newPage(viewport) {
  const context = await browser.createBrowserContext();
  await context.overridePermissions(WEB_URL, ['geolocation', 'clipboard-read', 'clipboard-write']);
  const page = await context.newPage();
  await page.setViewport(viewport);
  page.on('pageerror', (error) => pageErrors.push(`${page.url()}: ${error.message}`));
  return page;
}

async function clickText(page, selector, text) {
  const handle = await page.waitForFunction(
    (sel, txt) => [...document.querySelectorAll(sel)].find((el) => el.textContent.trim().includes(txt)),
    { timeout: 15000 },
    selector,
    text,
  );
  await handle.asElement().click();
}

async function login(page, email, expectedPath) {
  await page.goto(`${WEB_URL}/login`, { waitUntil: 'networkidle2' });
  await page.type('#identifier', email);
  await page.type('#password', TEST_PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForFunction((p) => location.pathname === p, { timeout: 20000 }, expectedPath);
}

const hasText = (page, text) => page.evaluate((t) => document.body.innerText.includes(t), text);

async function step(title, run) {
  console.log(`\n== ${title} ==`);
  try {
    await run();
  } catch (error) {
    console.log(`FAIL  etapa interrompida: ${error.message.split('\n')[0]}`);
    fail();
  }
}

// ---------------------------------------------------------------------------
await step('1. Denúncia em 60 segundos, sem conta, no celular', async () => {
  const page = await newPage(MOBILE);
  await page.setGeolocation({ latitude: -15.6014, longitude: -56.0979 });
  await page.goto(`${WEB_URL}/denunciar`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.location-picker-address strong', { timeout: 20000 });
  check('GPS preenchido sozinho ao abrir', await hasText(page, 'Local selecionado'));

  const fileInput = await page.$('.photo-picker input[type="file"]');
  await fileInput.uploadFile(PHOTO);
  await page.waitForSelector('.photo-thumb', { timeout: 15000 });
  check('foto anexada', true);

  await clickText(page, '.quick-actions .btn', 'Continuar');
  await clickText(page, '.chip', 'Maus-tratos');
  await clickText(page, '.chip', 'Cachorro');
  await page.type('#quick-description', 'Cachorro sendo agredido no quintal. [TESTE UI]');

  await clickText(page, '.quick-actions .btn', 'Continuar');
  await page.waitForSelector('.agency-card-tag', { timeout: 15000 });
  const suggested = await page.$eval('.agency-card.is-active strong', (el) => el.textContent);
  check('órgão sugerido já vem marcado', suggested === 'Polícia Civil', suggested);
  await clickText(page, '.triage-row:first-child button', 'Sim');

  await clickText(page, '.quick-actions .btn', 'Enviar denúncia');
  await page.waitForSelector('.quick-success', { timeout: 30000 });
  const [protocol, accessCode] = await page.$$eval('.quick-code strong', (els) => els.map((el) => el.textContent.trim()));
  check('tela de sucesso com protocolo e código', /^PSOS-/.test(protocol ?? '') && accessCode?.length === 10, protocol);
  check('mostra o tempo de registro', await hasText(page, 'segundos'));
  const whatsappLinks = await page.$$eval('.quick-success-actions a', (els) => els.map((el) => decodeURIComponent(el.href)));
  check('"Salvar no meu WhatsApp" leva o código de acesso', whatsappLinks[0]?.includes(accessCode));
  check('"Compartilhar com amigos" não leva o código', Boolean(whatsappLinks[1]) && !whatsappLinks[1].includes(accessCode));
});

await step('2. Órgão: caixa institucional e atualização oficial', async () => {
  const page = await newPage(DESKTOP);
  await login(page, ACCOUNTS.agency.email, '/orgao');
  check('login do órgão cai direto na caixa', true);
  await page.waitForSelector('.inbox-rows li', { timeout: 20000 });
  const rows = await page.$$eval('.inbox-rows li', (els) => els.length);
  check('caixa lista os casos', rows >= 2, `${rows} casos`);

  await page.type('.inbox-search', lastRun.guestProtocol);
  await page.waitForFunction(() => document.querySelectorAll('.inbox-rows li').length === 1, { timeout: 5000 });
  check('busca por protocolo filtra a lista', true);
  await page.click('.inbox-rows li a');
  await page.waitForSelector('.radio-cards', { timeout: 20000 });

  await page.type('#actionTaken', 'Vistoria agendada. Pode enviar uma foto da fachada? [TESTE UI]');
  await page.click('.switch');
  await clickText(page, 'button[type="submit"]', 'Publicar atualização');
  await page.waitForSelector('.notice--success', { timeout: 20000 });
  check('órgão publica atualização oficial pela tela', await hasText(page, 'Atualização publicada'));
});

await step('3. Quem denunciou sem conta responde o complemento', async () => {
  const page = await newPage(MOBILE);
  // Só com o protocolo (sem o link pessoal): digita o código na página
  await page.goto(`${WEB_URL}/acompanhar?protocolo=${lastRun.guestProtocol}`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.access-code-form', { timeout: 20000 });
  check('pede o código de acesso quando o órgão pediu complemento', true);
  await page.type('.access-code-form input', lastRun.accessCode.toLowerCase());
  await clickText(page, '.access-code-form button', 'Responder');
  await page.waitForSelector('.complement-form', { timeout: 20000 });
  check('formulário de complemento aparece depois de digitar o código', true);
  await page.type('.complement-form textarea', 'Casa de muro azul, número 120. [TESTE UI]');
  await clickText(page, '.complement-form button[type="submit"]', 'Enviar complemento');
  await page.waitForFunction(() => !document.querySelector('.complement-form'), { timeout: 20000 });
  check('complemento enviado pela tela', await hasText(page, 'Complemento do denunciante'));
});

await step('4. Admin', async () => {
  const page = await newPage(DESKTOP);
  await login(page, ACCOUNTS.admin.email, '/');
  check('menu do admin mostra "Órgãos"', await hasText(page, 'Órgãos'));
  await page.goto(`${WEB_URL}/admin/orgaos`, { waitUntil: 'networkidle2' });
  await clickText(page, '.segmented button', 'Aprovado');
  await page.waitForFunction(() => document.body.innerText.includes('Responsável Teste'), { timeout: 20000 });
  check('admin vê o pedido aprovado do BEA', true);
});

await step('5. Cidadão com conta vê o caso encerrado', async () => {
  const page = await newPage(DESKTOP);
  await login(page, ACCOUNTS.citizen.email, '/');
  await page.goto(`${WEB_URL}/denuncias/${lastRun.complaintId}`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.forwarding', { timeout: 20000 });
  check('detalhe mostra o encaminhamento', await hasText(page, lastRun.protocol));
  check(
    'mostra motivo do encerramento e resultado',
    (await hasText(page, 'Motivo do encerramento')) && (await hasText(page, 'Resultado')),
  );
});

await step('6. Caixa do órgão no celular', async () => {
  const page = await newPage(MOBILE);
  await login(page, ACCOUNTS.agency.email, '/orgao');
  await page.waitForSelector('.inbox-rows li', { timeout: 20000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check('sem rolagem lateral no celular', !overflow);
});

await step("7. Sprint 3: indicadores, casos parecidos e dossiê", async () => {
  const page = await newPage(DESKTOP);
  await login(page, ACCOUNTS.agency.email, "/orgao");
  await page.waitForSelector(".stats-panel", { timeout: 20000 });
  check("caixa mostra os indicadores do órgão", await hasText(page, "Tempo médio de resposta"));
  check("mostra casos por região", await hasText(page, "Casos por região"));
  check("lista traz o selo de possível duplicata", await hasText(page, "Possível duplicata"));
  await page.screenshot({ path: path.join(OUTPUT_DIR, "sprint3-caixa.png") });

  await page.goto(`${WEB_URL}/orgao/casos/${lastRun.complaintId}`, { waitUntil: "networkidle2" });
  await page.waitForFunction(() => document.body.innerText.includes("Casos parecidos"), { timeout: 20000 });
  check("caso mostra o aviso de possível duplicata", await hasText(page, "Possível duplicata."));
  const bodyText = await page.evaluate(() => document.body.innerText);
  check("mostra a distância até o caso parecido", /a \d+ m/.test(bodyText));
  check("não mostra quem denunciou", !bodyText.includes(ACCOUNTS.citizen.email));
  await page.screenshot({ path: path.join(OUTPUT_DIR, "sprint3-caso.png"), fullPage: true });

  await clickText(page, "a", "Gerar dossiê");
  await page.waitForSelector(".dossier-sheet", { timeout: 30000 });
  check("botão leva ao dossiê do caso", page.url().endsWith("/dossie"));
  check("dossiê mostra a integridade das evidências", await hasText(page, "Integridade das evidências"));
  check("todas as fotos aparecem como íntegras", await hasText(page, "Todas as fotos estão íntegras."));
  const hash = await page.$eval(".dossier-hash", (el) => el.textContent.trim());
  check("mostra o hash SHA-256 do dossiê", /^[0-9a-f]{64}$/.test(hash), hash.slice(0, 16));
  await page.screenshot({ path: path.join(OUTPUT_DIR, "sprint3-dossie.png"), fullPage: true });

  await page.emulateMediaType("print");
  const printHides = await page.evaluate(() => ["header.app-header", ".dossier-actions"].every((selector) => {
    const element = document.querySelector(selector);
    return !element || getComputedStyle(element).display === "none";
  }));
  check("na impressão some o menu e os botões", printHides);
  await page.emulateMediaType("screen");
});

await step("8. Sprint 3 no celular: dossiê sem rolagem lateral", async () => {
  const page = await newPage(MOBILE);
  await login(page, ACCOUNTS.agency.email, "/orgao");
  await page.waitForSelector(".stats-panel", { timeout: 20000 });
  check("caixa com indicadores sem rolagem lateral", !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
  await page.goto(`${WEB_URL}/orgao/casos/${lastRun.guestComplaintId}/dossie`, { waitUntil: "networkidle2" });
  await page.waitForSelector(".dossier-sheet", { timeout: 30000 });
  check("dossiê lista o anexo do parecer", await hasText(page, "oficio-teste.pdf"));
  check("dossiê sem rolagem lateral", !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
  await page.screenshot({ path: path.join(OUTPUT_DIR, "sprint3-dossie-celular.png"), fullPage: true });
});

await browser.close();

if (pageErrors.length) {
  console.log(`\nErros de JavaScript nas páginas:\n${pageErrors.join('\n')}`);
  fail();
} else {
  console.log('\nNenhum erro de JavaScript nas páginas.');
}
finish();
