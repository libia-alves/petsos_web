# Testes do PetSOS Web

Há três tipos de teste: os **automáticos da API**, os de **ponta a ponta** (API e telas) e um **roteiro manual** para conferir com os próprios olhos.

> ⚠️ Os testes de ponta a ponta **gravam dados de teste** no Firebase de desenvolvimento: contas `@petsos.test` e denúncias marcadas com `[TESTE]`. O teste da API se recusa a rodar se a API não estiver usando as coleções `dev_`.

---

## 1. Testes automáticos da API (regras isoladas)

Na pasta da `petsos-api`:

```bash
npm test
```

Verifica, sem banco e sem internet:
- a triagem: urgência e órgão sugerido para cada tipo de caso;
- as regras da atualização oficial: encerrar exige motivo e resultado, não pede complemento ao encerrar;
- a denúncia sem cadastro: campo isca contra robôs, email inválido, código de acesso.

Esperado: `# fail 0`.

---

## 2. Testes de ponta a ponta

### Antes de rodar

Abra **dois terminais**:

```bash
# Terminal 1, na pasta da petsos-api
npm run dev

# Terminal 2, na pasta do site
npm run dev
```

Na primeira vez, rode `npm install` no site, para instalar o `puppeteer-core`, que controla o navegador.

### 2a. Fluxo completo pela API

Num terceiro terminal, na pasta do site:

```bash
npm run test:api
```

Cria (ou reaproveita) as contas de teste e percorre o fluxo inteiro:

| Etapa | O que confere |
|---|---|
| Triagem | Sugere o órgão certo e calcula a urgência |
| Denúncia com conta | Cria, encaminha, gera protocolo; não encaminha duas vezes nem denúncia de outra pessoa |
| Denúncia sem cadastro | Protocolo e código de acesso; fica fora do mapa até a moderação; salva o tempo de registro; recusa robôs |
| Pedido de acesso | Órgão sem aprovação é barrado; admin aprova; a conta vira órgão |
| Caixa institucional | Traz os casos, o mais urgente primeiro, com bairro; cidadão não entra |
| Atualização oficial | Anexo PDF, pedido de complemento, código errado recusado, complemento com código certo |
| Complemento com conta | Só o autor responde |
| Estado público | "Em andamento" e "Encerrado" mudam o status da denúncia; encerrar exige motivo e resultado; caso encerrado não aceita mais nada |

Esperado: `TUDO OK` no final.

### 2b. Telas no navegador

Depois do `test:api`, porque ele prepara os dados:

```bash
npm run test:ui
```

Abre o Microsoft Edge invisível e usa o site como uma pessoa usaria, no computador e no celular:

1. denúncia em 60 segundos sem conta (GPS automático, foto, envio, protocolo);
2. órgão faz login, busca o caso e publica uma atualização oficial;
3. quem denunciou sem conta responde o complemento pelo link;
4. admin vê o pedido aprovado;
5. cidadão vê o caso encerrado com motivo e resultado;
6. caixa do órgão no celular sem rolagem lateral.

Esperado: `TUDO OK`.

**Para assistir o robô clicando**, use o modo visível:

```bash
# PowerShell
$env:HEADED="1"; npm run test:ui
```

### Os dois de uma vez

```bash
npm run test:e2e
```

### Se algo não bater

| Variável | Para quê | Padrão |
|---|---|---|
| `PETSOS_API_DIR` | Pasta da petsos-api | `../../../8 semestre/extensao1/petsos-api` |
| `PETSOS_API_URL` | Endereço da API | `http://localhost:3030/api` |
| `PETSOS_WEB_URL` | Endereço do site | `http://localhost:5173` |
| `EDGE_PATH` | Caminho do `msedge.exe` | procura nas pastas padrão do Windows |

---

## 3. Criar conta de órgão de teste já aprovada

```bash
npm run conta:orgao -- dema           # ou bea, policia_civil
npm run conta:orgao -- policia_civil --pendente   # pedido fica para o admin aprovar
```

Cria `dema@petsos.test` (ou `bea@`, `policia@`) com a senha `PetSOS-teste-2026!`, já como órgão.

## 3. Roteiro manual (5 minutos)

Contas de teste (criadas pelo `test:api`), todas com a senha `PetSOS-teste-2026!`:

| Conta | Papel |
|---|---|
| `cidadao@petsos.test` | Cidadão |
| `bea@petsos.test` | Órgão BEA (já aprovado) |
| `dema@petsos.test` | Órgão DEMA (já aprovado) |
| `admin@petsos.test` | Administrador |

1. **Sem login**, abra `http://localhost:5173/denunciar`:
   - permita a localização e confira que o mapa marca o local sozinho;
   - anexe uma foto e clique em **Continuar**;
   - escolha **Maus-tratos** e **Cachorro**, escreva uma frase curta e clique em **Continuar**;
   - em **Encaminhar**, confira a sugestão (Polícia Civil) e envie;
   - anote o **protocolo** e clique em **Acompanhar andamento**.
2. Numa **janela anônima**, entre com `bea@petsos.test`:
   - você cai direto na **Caixa institucional**;
   - abra um caso, escreva a providência, ligue **Solicitar complemento** e publique.
3. Volte à aba do protocolo e **recarregue**: aparece o pedido do órgão. Responda.
4. Na aba do órgão, recarregue o caso: o complemento aparece no histórico. Escolha **Encerrado**, preencha motivo e resultado e publique.
5. No protocolo, confira o histórico completo.
6. Entre com `admin@petsos.test` e abra **Órgãos** no menu: o pedido do BEA aparece em **Aprovado**.
