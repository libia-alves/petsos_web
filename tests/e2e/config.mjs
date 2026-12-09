// Configuração compartilhada dos testes de ponta a ponta.
// Tudo pode ser trocado por variável de ambiente; os padrões batem com
// a estrutura de pastas do projeto no computador da Libia.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const WEB_DIR = path.resolve(TESTS_DIR, '..', '..');

// petsos-api fica em "8 semestre/extensao1", o site em "9 semestre/extensao2"
export const API_DIR = path.resolve(
  process.env.PETSOS_API_DIR ?? path.join(WEB_DIR, '..', '..', '..', '8 semestre', 'extensao1', 'petsos-api'),
);

export const API_URL = process.env.PETSOS_API_URL ?? 'http://localhost:3030/api';
export const WEB_URL = process.env.PETSOS_WEB_URL ?? 'http://localhost:5173';

// Contas criadas pelo teste da API e usadas pelo teste das telas
export const TEST_PASSWORD = 'PetSOS-teste-2026!';
export const ACCOUNTS = {
  citizen: { email: 'cidadao@petsos.test', name: 'Cidadão Teste', username: 'teste_cidadao' },
  agency: { email: 'bea@petsos.test', name: 'BEA Teste', username: 'teste_bea' },
  admin: { email: 'admin@petsos.test', name: 'Admin Teste', username: 'teste_admin' },
};

// Arquivos gerados pelos testes (ficam fora do git)
export const OUTPUT_DIR = path.join(TESTS_DIR, 'output');
export const LAST_RUN_FILE = path.join(OUTPUT_DIR, 'ultima-execucao.json');
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

if (!fs.existsSync(path.join(API_DIR, 'package.json'))) {
  console.error(`Não encontrei a petsos-api em:\n  ${API_DIR}\nDefina PETSOS_API_DIR com o caminho certo.`);
  process.exit(1);
}

// firebase-admin, dotenv e sharp já estão instalados na API; reaproveitamos de lá
export const requireFromApi = createRequire(path.join(API_DIR, 'package.json'));

const dotenv = requireFromApi('dotenv');
export const apiEnv = dotenv.parse(fs.readFileSync(path.join(API_DIR, '.env')));
export const webEnv = dotenv.parse(fs.readFileSync(path.join(WEB_DIR, '.env')));

/** Imprime PASS/FAIL e conta as falhas */
export function createChecker() {
  let failures = 0;
  const check = (label, condition, detail = '') => {
    console.log(`${condition ? 'PASS' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`);
    if (!condition) failures += 1;
  };
  const finish = () => {
    console.log(`\n${failures === 0 ? 'TUDO OK' : `${failures} FALHA(S)`}`);
    process.exit(failures === 0 ? 0 : 1);
  };
  return { check, finish, fail: () => (failures += 1) };
}
