# PetSOS Web

Canal web para denunciar maus-tratos contra animais pelo navegador, sem instalar aplicativo. As denúncias são registradas com fotos e localização e encaminhadas aos órgãos parceiros, **BEA**, **DEMA** e **Polícia Civil**, que as recebem numa caixa institucional própria.

> Projeto de extensão, IFMT, 9º semestre.

**Sprint 1 ✅ · Sprint 2 ✅ · Sprint 3 ✅** (deploy preparado, falta publicar) · a versão entregue da Sprint 1 fica na [`main`](../../tree/main)

---

## Visão do produto

> Para **cidadãos que precisam denunciar maus-tratos contra animais** de forma rápida, sem instalar um aplicativo, o **PetSOS Web** é uma **plataforma colaborativa de proteção animal** que permite registrar e acompanhar denúncias com evidências e localização direto do navegador.
>
> Diferente da versão mobile do PetSOS, feita para uso contínuo e engajamento da comunidade, o nosso produto é um **canal de acesso rápido e simplificado**. Ele amplia o alcance da causa ao **encaminhar os casos registrados diretamente aos órgãos parceiros (BEA, DEMA e Polícia Civil)**, agilizando a resposta institucional.

### Diferencial: Denúncia em 60 segundos

Quem vê um animal sofrendo na rua não vai instalar um app nem criar conta. Em `/denunciar` a denúncia sai **sem cadastro**, em 3 passos:

1. **Foto e local:** a câmera do celular e o GPS, pedido automaticamente.
2. **O que aconteceu:** um toque no tipo e no animal e uma descrição curta. O título é gerado sozinho.
3. **Encaminhar:** triagem e órgão sugerido, email opcional para avisos.

A pessoa recebe na hora o **protocolo**, um **código de acesso** (para responder se o órgão pedir complemento) e um botão para **compartilhar no WhatsApp**. Um cronômetro mostra o tempo de registro, e a API guarda essa medida (`registrationMs`) para a avaliação do TCC.

Proteção contra abuso: captcha invisível (Cloudflare Turnstile), campo isca para robôs, limite de 5 envios por hora por IP e **moderação**. A denúncia sem cadastro chega ao órgão na hora, mas só aparece no mapa público depois que um admin aprova.

### PetSOS mobile x PetSOS Web

| | PetSOS (app mobile) | PetSOS Web |
| --- | --- | --- |
| **Uso** | Contínuo, engajamento da comunidade | Rápido e pontual |
| **Acesso** | Instalar o aplicativo e criar conta | Direto pelo navegador, sem cadastro |
| **Foco** | Comunidade: seguir, voluntariar, comentar | Registrar a denúncia e fazê-la chegar a quem pode agir |
| **Diferencial** | Rede colaborativa | Encaminhamento aos órgãos parceiros |

Os dois usam a mesma API e o mesmo banco. Uma denúncia registrada no site também aparece no app, e vice-versa.

### Fluxo da denúncia

Fluxo implementado na Sprint 2:

```mermaid
flowchart LR
    A[Cidadão registra<br/>a denúncia] --> B[Triagem: urgência<br/>e órgão sugerido]
    B --> C{Cidadão confirma<br/>ou troca o órgão}
    C --> D[BEA]
    C --> E[DEMA]
    C --> F[Polícia Civil]
    D & E & F --> G[Caixa institucional<br/>do órgão]
    G --> H[Órgão atualiza o status<br/>e registra o parecer]
    H --> I[Cidadão acompanha<br/>o andamento]
```

1. **Registro:** o cidadão descreve o caso, anexa fotos e marca o local no mapa.
2. **Triagem:** o cidadão responde a 5 perguntas de sim/não (perigo agora, ferido, sem água ou comida, reincidente, silvestre). Junto com o tipo e o animal, as respostas definem a **urgência** (alta, média ou baixa) e o **órgão sugerido**, com o motivo da sugestão.
3. **Encaminhamento:** o cidadão vê o que cada órgão atende, confirma a sugestão ou escolhe outro órgão e recebe um **protocolo** (`PSOS-2026-00001`).
4. **Caixa institucional:** cada órgão vê **somente** as denúncias encaminhadas a ele, com as mais urgentes primeiro. A API faz esse filtro, então um órgão nunca recebe casos de outro.
5. **Atualização oficial:** no mesmo modelo da caixa do app mobile, o órgão publica a providência tomada, com anexo opcional (JPG, PNG ou PDF), e escolhe o estado público: manter, em andamento ou encerrado (com motivo e resultado). O status da denúncia muda junto (`em_andamento` ou `fechado`), então app e site mostram o mesmo.
6. **Complemento:** o órgão pode pedir mais informações ao denunciante, que responde pelo detalhe da denúncia.
7. **Acompanhamento:** o cidadão vê tudo pelo detalhe da denúncia ou pelo protocolo, sem login.

As regras de triagem ficam num único arquivo da API (`src/modules/agencies/agency-routing.js`). A divisão de competências entre os órgãos ainda precisa ser validada com eles.

---

## Backlog

**6 épicos, 20 histórias, 3 sprints.** O plano mudou de 4 para 3 sprints: o encaminhamento e o painel institucional, antes previstos para as sprints 3 e 4, entraram na Sprint 2.

Legenda: ✅ concluída · 🚧 em desenvolvimento · 📋 planejada

### Épico 1: Registro de denúncias

| Story | Descrição | Sprint | Prioridade | Status |
| --- | --- | :---: | :---: | :---: |
| Criar denúncia de maus-tratos | Como usuário, quero registrar uma denúncia rapidamente pelo navegador, sem precisar instalar um aplicativo. | 1 | Alta | ✅ |
| Anexar evidência da denúncia | Como usuário, quero anexar fotos como evidência. | 1 | Alta | ✅ |
| Informar localização da denúncia | Como usuário, quero indicar no mapa ou por endereço onde o caso ocorreu. | 1 | Alta | ✅ |

### Épico 2: Visualização de denúncias

| Story | Descrição | Sprint | Prioridade | Status |
| --- | --- | :---: | :---: | :---: |
| Visualizar denúncias no mapa | Como usuário, quero ver as denúncias registradas em um mapa para entender onde os casos acontecem. | 1 | Alta | ✅ |
| Abrir detalhes de uma denúncia | Como usuário, quero visualizar todos os detalhes de uma denúncia. | 2 | Alta | ✅ |
| Filtrar denúncias | Como usuário, quero filtrar denúncias por status ou localização. | 2 | Média | ✅ |

### Épico 3: Encaminhamento a órgãos parceiros

| Story | Descrição | Sprint | Prioridade | Status |
| --- | --- | :---: | :---: | :---: |
| Triagem de urgência | Como usuário, quero responder perguntas rápidas sobre o caso para que os mais graves sejam atendidos primeiro. | 2 | Alta | ✅ |
| Selecionar órgão responsável | Como usuário, quero indicar para qual órgão (BEA, DEMA ou Polícia Civil) a denúncia deve ser encaminhada, com uma sugestão do sistema. | 2 | Alta | ✅ |
| Visualizar status do encaminhamento | Como usuário, quero saber se a denúncia já foi enviada ao órgão responsável e qual o andamento. | 2 | Média | ✅ |
| Acompanhar por protocolo | Como usuário, quero consultar o andamento pelo número do protocolo, sem precisar entrar na conta. | 2 | Média | ✅ |
| Registrar retorno do órgão | Como usuário, quero visualizar o parecer ou retorno oficial do órgão responsável sobre a denúncia. | 2 | Média | ✅ |

### Épico 4: Acompanhamento e resolução de casos

| Story | Descrição | Sprint | Prioridade | Status |
| --- | --- | :---: | :---: | :---: |
| Atualizar status da denúncia | Como responsável pelo caso, quero atualizar o status da denúncia para informar o andamento da resolução. | 2 | Alta | ✅ |
| Visualizar histórico de atualizações da denúncia | Como usuário, quero ver o histórico de atualizações da denúncia para acompanhar o que já foi feito no caso. | 2 | Média | ✅ |
| Detectar denúncia duplicada ou reincidente | Como órgão parceiro, quero saber quando já existe denúncia no mesmo local para não abrir casos repetidos e priorizar reincidências. | 3 | Média | ✅ |
| Garantir a integridade das evidências | Como órgão parceiro, quero um dossiê da denúncia com o hash das fotos para usar como evidência. | 3 | Média | ✅ |

### Épico 5: Gerenciamento de usuário

| Story | Descrição | Sprint | Prioridade | Status |
| --- | --- | :---: | :---: | :---: |
| Fazer login no sistema web | Como usuário, quero entrar no sistema web com meu email ou username para registrar denúncias. | 1 ¹ | Alta | ✅ |
| Criar conta | Como usuário, quero criar uma conta pelo navegador para poder registrar denúncias. | 1 ¹ | Alta | ✅ |
| Recuperar senha | Como usuário, quero recuperar minha senha por email caso eu a esqueça. | 2 | Baixa | ✅ |

> ¹ **Login e cadastro foram adiantados para a Sprint 1.** A API só aceita denúncias de usuários autenticados e com email confirmado. Sem eles, a história "Criar denúncia" não poderia ser entregue.

### Épico 6: Painel institucional

| Story | Descrição | Sprint | Prioridade | Status |
| --- | --- | :---: | :---: | :---: |
| Solicitar acesso de órgão parceiro | Como responsável por BEA, DEMA ou Polícia Civil, quero pedir acesso à caixa institucional do meu órgão. | 2 | Alta | ✅ |
| Aprovar acesso de órgão | Como administrador, quero conferir e aprovar ou rejeitar os pedidos de acesso, para que só órgãos reais vejam as denúncias. | 2 | Alta | ✅ |
| Login de órgão parceiro | Como órgão parceiro, quero entrar e cair direto no painel com as denúncias encaminhadas ao meu órgão. | 2 | Alta | ✅ |
| Visualizar denúncias encaminhadas | Como órgão parceiro, quero ver a lista de denúncias direcionadas a mim, com evidências, localização e urgência. | 2 | Alta | ✅ |
| Atualizar status pelo órgão parceiro | Como órgão parceiro, quero atualizar o status de uma denúncia após tomar alguma ação. | 2 | Alta | ✅ |
| Indicadores do órgão | Como órgão parceiro, quero ver tempo médio de resposta e casos por região. | 3 | Baixa | ✅ |

### Resumo por sprint

| Sprint | Objetivo | Histórias | Status |
| :---: | --- | --- | :---: |
| **1** | Registrar e visualizar denúncias | Criar denúncia · Anexar fotos · Localização · Mapa · Login · Criar conta | ✅ |
| **2** | Fluxo completo: explorar, encaminhar e responder | Detalhes · Filtros · Recuperar senha · Triagem · Selecionar órgão · Protocolo · Status e histórico · Pedido e aprovação de acesso · Caixa institucional · Atualizar status pelo órgão · Parecer | ✅ |
| **3** | Qualidade da evidência e indicadores | Duplicadas e reincidência · Integridade das evidências e dossiê · Indicadores do órgão · Deploy | ✅ (deploy 📋) |

> **A Sprint 2 exigiu mudanças no backend**, feitas na branch `feature/web-encaminhamento-orgaos` do `petsos-api`. O encaminhamento fica numa coleção própria (`complaint_forwardings`), então o app mobile não é afetado.

---

## Sprint 1: o que foi entregue

| Tela | Rota | O que faz |
| --- | --- | --- |
| Mapa | `/` | Denúncias da área visível, com marcadores coloridos por status, lista lateral, busca de endereço e "minha localização". Aberto a visitantes. |
| Nova denúncia | `/denuncias/nova` | Título, tipo, animal, descrição, até 5 fotos, local (clique no mapa, busca por endereço ou GPS) e opção de denúncia anônima. |
| Login | `/login` | Entrada por email ou username. |
| Cadastro | `/cadastro` | Criação de conta, com envio de email de confirmação. |

## Sprint 2: o que foi entregue

| Tela | Rota | O que faz |
| --- | --- | --- |
| Lista de denúncias | `/denuncias` | Mais recentes, com paginação, ou por localização (endereço ou "perto de mim", raio de 1 a 50 km). |
| Filtros | `/` e `/denuncias` | Por tipo, status e texto, tanto no mapa quanto na lista. |
| Detalhe da denúncia | `/denuncias/:id` | Galeria de fotos, descrição, informações, mapa com endereço, link para o Google Maps e botão de copiar link. |
| Recuperar senha | `/recuperar-senha` | Envia o email de redefinição de senha do Firebase. |
| Encaminhamento | `/denuncias/nova` (passo 4) | Triagem com 5 perguntas, sugestão de órgão com o motivo, cartões explicando o que cada órgão atende. Ao enviar, gera o protocolo. |
| Andamento no detalhe | `/denuncias/:id` | Protocolo, órgão, urgência, status e linha do tempo com os pareceres do órgão. |
| Acompanhar protocolo | `/acompanhar` | Consulta do andamento pelo protocolo, sem login. |
| Solicitar acesso | `/orgaos/solicitar-acesso` | Formulário para o órgão pedir acesso (órgão, responsável, cargo, email institucional, telefone) e acompanhar o pedido. |
| Aprovar órgãos | `/admin/orgaos` | Só admin: pedidos pendentes, aprovados e rejeitados. Aprovar transforma a conta em `orgao`. |
| Denunciar agora | `/denunciar` | Denúncia em 60 segundos, sem cadastro: foto, GPS, protocolo, código de acesso e WhatsApp. Com conta, usa o fluxo normal. |
| Caixa institucional | `/orgao` | Só órgão: busca, abas Todos / Encaminhados / Em andamento / Encerrados, bairro, status e urgência. Casos abertos primeiro, os mais urgentes no topo. |
| Caso no órgão | `/orgao/casos/:id` | Atualização oficial (estado público, providência, motivo e resultado ao encerrar, anexo, pedir complemento), relato, fotos, triagem, mapa e histórico. |
| Complemento | `/denuncias/:id` | Quando o órgão pede, o denunciante responde com texto e anexo. |

## Deploy (Firebase Hosting)

O site é estático: o build vira a pasta `dist/`, publicada no Firebase Hosting do projeto `petsos-3f257` (configurado em `firebase.json` e `.firebaserc`). A regra de rotas devolve o `index.html` para qualquer endereço, então `/orgao` e `/acompanhar` funcionam ao abrir ou recarregar a página.

1. **Uma vez só**, instale a ferramenta e entre na conta que tem acesso ao projeto:
   ```bash
   npm install -g firebase-tools
   firebase login
   ```
2. Crie o `.env.production` (não vai para o GitHub). Ele é igual ao `.env`, mas aponta para a API publicada:
   ```
   VITE_API_URL=https://petsos.brazilsouth.cloudapp.azure.com/api
   VITE_UPLOAD_URL=https://petsos.brazilsouth.cloudapp.azure.com
   ```
   O build embute esses valores. Sem esse arquivo, o site publicado tentaria falar com o `localhost`.
3. Publique:
   ```bash
   npm run deploy           # endereço definitivo: https://petsos-3f257.web.app
   npm run deploy:preview   # endereço de teste temporário, sem mexer no definitivo
   ```
4. Na API, inclua o endereço do site em `CORS_ORIGIN` (ex.: `https://petsos-3f257.web.app`), senão o navegador bloqueia as chamadas.
5. No Firebase Console, em **Authentication > Configurações > Domínios autorizados**, adicione o endereço do site, para o login funcionar.

## Sprint 3: o que foi entregue

| Tela | Rota | O que faz |
| --- | --- | --- |
| Indicadores | `/orgao` | No topo da caixa: casos recebidos, quantos aguardam a 1ª resposta (e há quanto tempo o mais antigo espera), **tempo médio e mediana de resposta**, tempo médio até encerrar e **casos por região** (bairro), com barras. |
| Casos parecidos | `/orgao/casos/:id` | Lista as denúncias num raio de 150 m, de todos os órgãos, dos últimos 12 meses. Marca **possível duplicata** (mesmo animal, até 14 dias de diferença) e **reincidência** (já houve denúncia no local). A caixa mostra o selo nos casos abertos. |
| Dossiê do caso | `/orgao/casos/:id/dossie` | Folha pronta para **imprimir ou salvar em PDF** (e baixar em JSON) com o resumo, o relato, a triagem, as evidências, os anexos, os casos parecidos e o histórico. |

**Como funciona a integridade das evidências**

1. Quando a denúncia é encaminhada, a API calcula o **hash SHA-256** de cada foto e guarda no encaminhamento. Esse é o registro de referência e nunca é sobrescrito.
2. Quando o órgão gera o dossiê, as fotos são lidas de novo e comparadas com o hash registrado. Cada foto sai como **íntegra**, **alterada** (mudou um byte), **ausente** (arquivo sumiu) ou **sem registro**. Casos encaminhados antes desta função usam o primeiro dossiê como referência, e o dossiê diz isso.
3. O dossiê tem o próprio hash (`dossierHash`): o SHA-256 do JSON com as chaves em ordem alfabética, sem o campo `dossierHash`. Qualquer alteração no conteúdo muda o hash, então quem recebe o arquivo consegue conferir.
4. Os dados de quem denunciou (conta, contato e código de acesso) nunca entram no dossiê nem na lista de casos parecidos.

As regras de casos parecidos ficam em `src/modules/agencies/case-similarity.js` e os indicadores em `agency-stats.js`, ambos na API, em funções simples que podem ser ajustadas e têm testes automáticos.

**Limites conhecidos:** a caixa compara cada caso só com os casos do próprio órgão (a tela do caso compara com todos); o hash prova que a foto não mudou **depois do encaminhamento**, não que ela era autêntica quando foi tirada; e o **deploy** ainda não foi feito.

**Regras da denúncia**, as mesmas da API: título com no mínimo 3 caracteres; tipo, animal e localização obrigatórios; pelo menos uma descrição **ou** uma foto; até 5 fotos JPG/PNG de até 8 MB. Antes do envio, as fotos são reduzidas para no máximo 1280 px e convertidas para JPEG.

---

## Tecnologias

- [React 19](https://react.dev) + [Vite 6](https://vite.dev), em JavaScript
- [React Router](https://reactrouter.com) para as rotas
- [Firebase Auth](https://firebase.google.com/docs/auth) para login, cadastro e recuperação de senha
- [Leaflet](https://leafletjs.com) + [React Leaflet](https://react-leaflet.js.org) com mapas do OpenStreetMap
- [Nominatim](https://nominatim.org) para buscar endereços e converter coordenadas em endereço

## Como rodar

**Pré-requisitos:** Node.js 20 ou mais recente, a [API](#api) rodando e as credenciais web do Firebase do projeto (as mesmas `EXPO_PUBLIC_FIREBASE_*` do app mobile).

```bash
npm install
cp .env.example .env   # e preencha com os dados do Firebase e a URL da API
npm run dev
```

Depois abra http://localhost:5173.

| Variável | Descrição |
| --- | --- |
| `VITE_API_URL` | URL base da API, ex.: `http://localhost:3030/api` |
| `VITE_UPLOAD_URL` | Servidor das fotos enviadas, ex.: `http://localhost:3030` |
| `VITE_FIREBASE_*` | Configuração web do Firebase |
| `VITE_TURNSTILE_SITE_KEY` | Chave pública do captcha. Vazia = captcha desligado. Na API, a chave secreta vai em `TURNSTILE_SECRET_KEY` |

O `.env` não vai para o repositório. Use o `.env.example` como modelo.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Gera a versão de produção em `dist/` |
| `npm run preview` | Serve localmente a versão de produção |
| `npm run lint` | Verifica o código com ESLint |

## API

O backend é o `petsos-api` (Node.js, Express e Firestore), o mesmo do app mobile. Os endpoints da Sprint 2 estão na branch `feature/web-encaminhamento-orgaos`. Para rodar localmente, dentro da pasta dele:

```bash
npm install
npm run dev   # porta 3030
```

A API grava os logs em `src/logger/logs/`, então o terminal fica em silêncio mesmo quando ela está funcionando. A documentação dos endpoints fica em `http://localhost:3030/api/docs`.

Endpoints usados:

| Método | Rota | Uso |
| --- | --- | --- |
| `GET` | `/complaints/map` | Denúncias da área visível do mapa |
| `POST` | `/complaints` | Criar denúncia (multipart, com fotos) |
| `GET` | `/complaints` | Lista paginada *(Sprint 2)* |
| `GET` | `/complaints/nearest` | Denúncias num raio de até 50 km *(Sprint 2)* |
| `GET` | `/complaints/:id` | Detalhe da denúncia *(Sprint 2)* |
| `GET` | `/auth/check-username/:username` | Verificar se o username está livre |
| `GET` | `/auth/resolve-username/:username` | Login por username |
| `POST` | `/auth/complete-profile` | Concluir o cadastro |
| `GET` | `/agencies` | Órgãos e o que cada um atende *(Sprint 2)* |
| `POST` | `/agencies/suggest` | Triagem: urgência e órgão sugerido *(Sprint 2)* |
| `POST` | `/forwardings` | Encaminhar denúncia e gerar protocolo *(Sprint 2)* |
| `GET` | `/forwardings/complaint/:id` | Andamento de uma denúncia *(Sprint 2)* |
| `GET` | `/forwardings/protocol/:protocol` | Andamento pelo protocolo *(Sprint 2)* |
| `GET` | `/forwardings/inbox` | Caixa institucional, só papel `orgao` *(Sprint 2)* |
| `GET` | `/forwardings/inbox/:id` | Caso da caixa, com os casos parecidos *(Sprint 2, casos parecidos na Sprint 3)* |
| `POST` | `/forwardings/:id/updates` | Atualização oficial do órgão, multipart com anexo *(Sprint 2)* |
| `POST` | `/forwardings/complaint/:id/complement` | Denunciante envia complemento *(Sprint 2)* |
| `POST` | `/agency-requests` | Pedir acesso de órgão *(Sprint 2)* |
| `GET` | `/agency-requests/me` | Papel da conta e situação do pedido *(Sprint 2)* |
| `GET` / `PATCH` | `/agency-requests` · `/agency-requests/:userId` | Admin lista e analisa pedidos *(Sprint 2)* |
| `POST` | `/guest-complaints` | Denúncia sem cadastro, já encaminhada (multipart) *(Sprint 2)* |
| `POST` | `/guest-complaints/:protocol/complement` | Complemento de quem denunciou sem cadastro, com código de acesso *(Sprint 2)* |
| `GET` | `/forwardings/inbox/stats` | Indicadores do órgão: tempo de resposta e casos por região, só papel `orgao` *(Sprint 3)* |
| `GET` | `/forwardings/inbox/:id/dossier` | Dossiê do caso com o hash das evidências conferido na hora, só papel `orgao` *(Sprint 3)* |

## Estrutura

```
src/
  assets/        imagens (logo e ilustrações do app)
  components/    componentes reutilizáveis
    auth/        moldura das telas de login e cadastro
    complaints/  card, filtros, badges, fotos
    forwarding/  triagem, escolha do órgão, status e linha do tempo
    map/         busca de endereço, seletor de local, marcadores
  config/        inicialização do Firebase
  constants/     tipos, status, animais e configurações do mapa
  context/       AuthContext (sessão do usuário)
  hooks/         geolocalização, endereço, denúncias do mapa
  layouts/       cabeçalho e estrutura das páginas
  pages/         uma tela por rota
  services/      chamadas à API, ao Firebase e ao Nominatim
  styles/        CSS global com tema claro e escuro
  utils/         datas, imagens, fotos e filtros
  validators/    validação dos formulários
```

## Observações

- **Fotos em desenvolvimento:** a API local usa o mesmo Firestore de desenvolvimento, mas as fotos antigas ficam salvas só no servidor de produção. No lugar delas o site mostra o emoji do animal.
- **Área do mapa:** a API não aceita consultas de áreas muito grandes. Com o mapa muito afastado, o site pede para aproximar.
- **Primeiro admin:** a aprovação de órgãos exige uma conta com `role: "admin"` no documento do usuário no Firestore. Esse papel é definido direto no console do Firebase.
- **Email confirmado:** para registrar denúncias é preciso confirmar o email. O formulário mostra um aviso com as opções de reenviar o link e de verificar de novo.
