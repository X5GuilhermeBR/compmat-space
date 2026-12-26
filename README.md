# Mapa de Baias · COMPMAT Space

Planta da sala com as 21 baias livres e ocupadas por dia e turno (manhã 8–12h, tarde 12–18h, noite 18–22h) no semestre 2027/1. A página abre no momento atual; o discente liberado reserva e cancela a própria baia, e o admin gerencia a de qualquer usuário.

A página tem dois modos, escolhidos pela variável `VITE_MODO_DADOS`:

| Modo | Dados | Login |
|---|---|---|
| `mock` (padrão) | fictícios, no `localStorage` do navegador | seletor de contas de demonstração |
| `apps-script` | Google Planilha, via Apps Script | "Entrar com Google" de verdade |

## Demonstração (modo `mock`)

Tudo roda no navegador: login simulado, dados fictícios e reservas gravadas no `localStorage`. As regras são as mesmas que o Apps Script aplica.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # regras de turno, recorrência, conflito e permissão
npm run build      # gera dist/
```

### Contas de demonstração

| Conta | Perfil |
|---|---|
| `ana.souza@gmail.com` | discente com reserva (baia 1) |
| `julia.campos@gmail.com` | discente sem reserva |
| `coordenacao.ppg@gmail.com` | administrador |
| `novo.discente@gmail.com` | acesso pendente |

Qualquer outro `@gmail.com` entra como pendente. Outros domínios são recusados.

### Simular o horário

O semestre começa em 01/03/2027. Para ver o comportamento "agora", use `?agora=`:

- `?agora=2027-03-16T14:32`: terça à tarde
- `?agora=2027-03-16T23:10`: fora do horário, mostra a manhã seguinte

O menu do avatar tem esses atalhos e o "Restaurar dados fictícios".

## Onde mudar as coisas

| O quê | Arquivo |
|---|---|
| Datas do semestre, feriados, domínios aceitos | `src/config/app.ts` |
| Anexos (PDFs e links exibidos no menu do perfil) | aba `anexos` na planilha (e `src/config/documentos.ts` para o estado inicial) |
| Posição e numeração das baias | `src/config/planta.ts` |
| Regras de reserva e cancelamento | `src/domain/regras.ts` |
| Recorrência (dias da semana, dia sim dia não…) | `src/domain/reservas.ts` |
| Dados fictícios | `src/data/mock.ts` |
| API sobre a planilha | `apps-script/Code.gs` |
| Chamadas da página ao Apps Script | `src/data/appsScriptRepositorio.ts` |

As regras de `src/domain` estão replicadas em `apps-script/Code.gs`. Mudou uma, mude a outra: o teste `src/data/codeGs.spec.ts` roda o `Code.gs` com uma planilha simulada e ajuda a pegar diferenças.

## Dados reais (modo `apps-script`)

A Google Planilha guarda os dados e a coordenação edita direto nela. O Apps Script é a única API: valida o login do Google, aplica as regras e grava com trava (`LockService`), então duas reservas simultâneas para a mesma baia, data e turno nunca entram as duas.

Faça os passos na ordem. Use a mesma conta Google (a da coordenação) em todos.

### 1. Criar a planilha

1. Em [sheets.new](https://sheets.new), crie uma planilha, por exemplo "Mapa de Baias 2027/1".
2. Menu **Extensões → Apps Script**. Abre o editor já vinculado à planilha.

### 2. Colar o script e criar as abas

1. No editor, apague o conteúdo de `Código.gs` e cole todo o [`apps-script/Code.gs`](apps-script/Code.gs).
2. Em **Configurações do projeto** (engrenagem), marque **Mostrar o arquivo de manifesto "appsscript.json" no editor**. Volte ao editor e substitua o `appsscript.json` pelo [`apps-script/appsscript.json`](apps-script/appsscript.json) (fuso `America/Sao_Paulo`, runtime V8 e as permissões mínimas).
3. Escolha a função `setup` no menu ao lado de **Executar** e clique em **Executar**. Autorize o acesso quando o Google pedir (em "O Google não verificou este app", clique em **Avançado → Acessar**; o app é seu).
4. Confira as abas criadas:

| Aba | Colunas |
|---|---|
| `usuarios` | `email`, `nome_google`, `habilitado`, `admin`, `criado_em`, `ultimo_acesso` |
| `reservas` | `id`, `semestre`, `baia`, `nome_discente`, `nivel`, `orientador`, `email_discente`, `criado_por`, `turnos`, `modo`, `inicio`, `fim`, `dias_semana`, `intervalo`, `datas`, `excecoes`, `status`, `criado_em`, `atualizado_em` |
| `config` | `chave`, `valor`, `descricao` (semestre, início, fim, dias letivos, horários dos turnos, domínios aceitos) |
| `feriados` | `data`, `descricao` (já vem com 26/03, 21/04 e 27/05/2027) |

O `setup` não apaga nada: rodar de novo só cria as abas que faltarem.

A aba `avisos` guarda o **mural** da tela inicial (até 3 avisos de texto, até 280 caracteres). Ela é criada sozinha no primeiro uso, então planilhas antigas não precisam rodar o `setup` de novo. Quem é admin publica e apaga pelo app: menu da foto → **Mural de avisos** (ou o botão "Gerenciar" no próprio mural).

A aba `estoque` diz **o que tem na sala**, mostrado na segunda página do cartão de ocupação. Ela nasce com "Galões de água" e "Pacotes de café" zerados; quem é admin atualiza pelo **lápis** no próprio cartão (quantidades com − e +, nomes, observações, adicionar e remover itens) ou direto na planilha. Na água, um galão conta sempre como em uso: 5 aparece como "1 em uso + 4 em estoque". Zero aparece como "Acabou"; "Acabando" quando sobra só um (na água, só o galão em uso). A terceira página é o Pix: para trocar o QR code, substitua `src/assets/pix-qrcode.png`.

A aba `anexos` guarda os **PDFs e links** exibidos em menu da foto → **Anexos** (`id`, `titulo`, `descricao`, `url`, `categoria`, `atualizado_em`, `atualizado_por`). Ela também é criada sozinha no primeiro uso (já com a Deliberação UERJ nº12/2023). Todos os usuários liberados podem visualizar, abrir e baixar; só administradores criam, editam e apagam direto pelo app (ou na planilha).

### 3. Criar o OAuth Client ID

No [Google Cloud Console](https://console.cloud.google.com/):

1. Crie um projeto (ex.: "mapa-baias").
2. **APIs e serviços → Tela de consentimento OAuth** (ou **Google Auth Platform → Branding**):
   - Tipo de usuário **Externo**; nome do app, e-mail de suporte e e-mail do desenvolvedor.
   - Escopos: só os básicos `openid`, `email` e `profile` (não adicione outros).
   - Em **Público-alvo**, clique em **Publicar app** para passar de "Teste" para **"Em produção"**. Em "Teste", só os e-mails da lista de testadores entram (no máximo 100). Com só os escopos básicos, o Google não exige verificação.
3. **Credenciais → Criar credenciais → ID do cliente OAuth**:
   - Tipo **Aplicativo da Web**.
   - **Origens JavaScript autorizadas**: `http://localhost:5173`, `http://localhost` e o endereço do GitHub Pages, por exemplo `https://SEU-USUARIO.github.io` (só a origem, sem o caminho do repositório).
   - Não precisa de URI de redirecionamento.
4. Copie o **ID do cliente** (termina em `.apps.googleusercontent.com`).

### 4. Publicar o script como App da Web

1. No editor do Apps Script, **Configurações do projeto → Propriedades do script → Adicionar propriedade**:
   - `GOOGLE_CLIENT_ID` = o ID do cliente do passo 3.
   - Opcional: `PLANILHA_ID`, só se o script não estiver vinculado à planilha (o ID é o trecho da URL da planilha entre `/d/` e `/edit`).
2. **Implantar → Nova implantação → Tipo: App da Web**:
   - **Executar como:** Eu.
   - **Quem pode acessar:** Qualquer pessoa.
3. Copie a **URL do app da Web** (termina em `/exec`).

"Qualquer pessoa" é necessário para a página chamar o script; quem protege os dados é o próprio script, que recusa toda chamada sem um ID token do Google válido (assinatura e validade conferidas pelo Google, `aud` igual ao seu Client ID, `email_verified` e domínio aceito).

**Ao mudar o `Code.gs`:** cole a nova versão e use **Implantar → Gerenciar implantações → editar (lápis) → Versão: Nova versão → Implantar**. Assim a URL continua a mesma. "Nova implantação" gera outra URL.

### 5. Configurar as variáveis de ambiente

Crie um arquivo `.env.local` na raiz do projeto (ele não vai para o Git):

```bash
VITE_MODO_DADOS=apps-script
VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/COLE_O_ID_DA_IMPLANTACAO/exec
VITE_GOOGLE_CLIENT_ID=000000000000-xxxxxxxxxxxxxxxx.apps.googleusercontent.com
```

Rode `yarn dev` (ou `npm run dev`) e abra `http://localhost:5173`. Para voltar à demonstração, apague o arquivo ou troque para `VITE_MODO_DADOS=mock`.

### 6. Liberar o primeiro acesso

1. Entre na página com a sua conta `@gmail.com`. Você vai ver "Seu acesso ainda não foi liberado": o script criou sua linha em `usuarios` com `habilitado = não`.
2. Na planilha, troque `habilitado` e `admin` para `sim` na sua linha e clique em **Verificar novamente**.
3. A partir daí, cada discente que entrar aparece como pendente. Quem é admin libera pelo app: menu da foto → **Gerenciar usuários**, com um interruptor por pessoa (pendentes primeiro, e uma bolinha na foto mostra quantos esperam). Ninguém muda o próprio acesso. Também dá para trocar `habilitado` para `sim` direto na planilha.

Na planilha, `habilitado` e `admin` aceitam `sim`/`não` (também `TRUE`/`FALSE` de caixa de seleção). Datas digitadas à mão, como em `feriados`, podem ser `2027-03-26` ou `26/03/2027`.

### Como a página fala com o script

- Toda chamada é um `POST` com `Content-Type: text/plain` e corpo JSON `{ "acao", "token", ... }`, para o navegador não fazer o preflight de CORS (o Apps Script não responde a `OPTIONS`).
- Ações: `eu` (perfil; cria o usuário pendente no primeiro acesso), `ocupacao`, `usuarios` (só admin), `reservar` e `cancelar { id, datas? }`.
- O ID token do Google vale 1 hora. A página guarda o token no navegador; quando ele vence, volta ao login e o Google entra de novo sozinho (One Tap), a não ser que a pessoa tenha clicado em "Sair".
- Quem não é admin nunca recebe o e-mail de outro discente.
- O semestre e os feriados que a página mostra vêm de `src/config/app.ts`; os que o servidor usa para validar vêm das abas `config` e `feriados`. Ao mudar um, mude o outro.

## Publicar no GitHub Pages

1. Crie um repositório **público** no GitHub e envie este código para a `main`.
2. Em **Settings → Pages → Build and deployment**, escolha **GitHub Actions**.
3. Em **Settings → Secrets and variables → Actions → aba Variables**, crie as variáveis `VITE_MODO_DADOS` (`apps-script`), `VITE_APPS_SCRIPT_URL` e `VITE_GOOGLE_CLIENT_ID`. Use **Variables**, não Secrets: os dois valores ficam visíveis no JavaScript publicado de qualquer forma, e nenhum deles é segredo.
4. Confira que `https://SEU-USUARIO.github.io` está nas origens autorizadas do OAuth Client ID (passo 3 acima).
5. Crie o arquivo `.github/workflows/deploy.yml`:

```yaml
name: Publicar no GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx vitest run
      - run: npm run build
        env:
          VITE_MODO_DADOS: ${{ vars.VITE_MODO_DADOS }}
          VITE_APPS_SCRIPT_URL: ${{ vars.VITE_APPS_SCRIPT_URL }}
          VITE_GOOGLE_CLIENT_ID: ${{ vars.VITE_GOOGLE_CLIENT_ID }}
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

Cada push na `main` roda os testes, gera o build com as variáveis e publica. Sem as variáveis, o site sai no modo demonstração.
