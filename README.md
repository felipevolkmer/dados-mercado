# Dados Mercado

App do **Report Mercado** da Diretoria de Regulação: entrada dos dados de mercado, receita tarifária, clima e produção industrial; cálculo automático dos desvios e da assertividade; relatório final com gráficos e texto; PDF; e histórico dos envios.

Feito em **React Native com Expo** (roda na web, Android e iOS), com **Firebase** (login Google e banco Firestore).

## O que o app faz

| Aba | Conteúdo |
| --- | --- |
| **Relatórios** (página inicial) | **+ Novo relatório** (pede título, data dd/mm/aaaa, mês da receita realizada e de onde vêm os dados: o último report enviado ou uma planilha Excel no formato do modelo). Lista **Em elaboração**, com quem criou e quem modificou por último, e **Enviados**, agrupados por mês, com indicadores e evolução do desvio. |
| **Relatório › Relatório** | O report final com resumo ao lado. Toque num parágrafo para ajustar a redação. Botões **Baixar PDF**, **Salvar versão** e **Enviar** (enviar trava o relatório). |
| **Relatório › Dados** | Sete etapas: parâmetros, mercado, receita, clima, indústria, anomalia climática e fechamento. Na web, aceita colar colunas do Excel. |
| **Relatório › Versões** | Todas as versões salvas (v1, v2…), com autor, data, nota e indicadores. Ver, baixar PDF ou restaurar qualquer uma (restaurar cria uma versão nova). |
| **Usuários** | Só para o master. Aprova ou recusa cadastros, bloqueia e reativa contas, define quem é master e convida pessoas por e-mail. |

Todos os membros editam qualquer relatório em elaboração. As alterações ficam numa área de trabalho pessoal (salva sozinha) até a pessoa clicar em **Salvar versão**. Se outra pessoa salvou uma versão nesse meio-tempo, o app avisa e a nova versão entra depois da dela, sem apagar nada.

O app não traz dados prontos: um relatório novo parte do último enviado ou de uma planilha importada. A planilha modelo (abas Parâmetros, Mercado, Receita, Clima, Indústria e Textos) é gerada e lida em `src/lib/planilha.ts`. Cálculos e textos automáticos ficam em `src/lib/model.ts`; gráficos em `src/lib/charts.ts`.

## Estrutura

```
src/
  app/             telas (Expo Router): _layout (login + abas), index (Relatórios), relatorio/[id]/ (relatório, dados, versões)
  components/      componentes visuais
  lib/
    model.ts       tipos, cálculos e textos
    planilha.ts    modelo Excel: gerar e importar
    charts.ts      gráficos em SVG (usados na tela e no PDF)
    reportHtml.ts  HTML do PDF
    store.tsx      estado: usuário, relatórios, versões e área de trabalho
    firebase*.ts   inicialização do Firebase (web / nativo)
    googleAuth*.ts login Google (web / nativo)
    pdf*.ts        PDF (web: imprimir; nativo: compartilhar arquivo)
firestore.rules    regras de acesso ao banco
firebase.json      Firestore + Hosting
```

## Banco de dados (Firestore)

| Coleção | Uso |
| --- | --- |
| `users/{uid}` | Perfil de cada conta: nome, e-mail, método de login, status (`pendente`, `ativo`, `bloqueado`) e perfil (`membro`, `master`). |
| `invites/{email}` | Convites feitos pelo master. Quem tem convite entra ativo no primeiro login. |
| `relatorios/{id}` | Cada relatório: título, status (`elaboracao`, `enviado`), data, indicadores, versão atual, quem criou, quem modificou por último e quem enviou. |
| `relatorios/{id}/versoes/{n}` | Versões numeradas, com autor, data, nota e o estado completo. Nunca são alteradas nem apagadas. |
| `drafts/{uid}` | Área de trabalho de cada pessoa: alterações ainda não salvas como versão (salva sozinha). |
| `rascunhos/{id}`, `reports/{id}` | Coleções da versão anterior do app. Continuam visíveis na lista e podem ser convertidas em relatório. |

Login por **Google** ou **e-mail e senha** (com confirmação do e-mail). Quem se cadastra fica pendente até o master aprovar na página Usuários. As regras em `firestore.rules` garantem isso no servidor: só contas com e-mail verificado e status `ativo` leem ou gravam dados, e só o master altera outros usuários.

## Projeto Firebase já criado

O app aponta para o projeto **dados-mercado-781d5** (login Google e e-mail/senha ativos, Firestore em São Paulo, regras publicadas). Para liberar alguém, use a página **Usuários** do app (master). Para rodar: `npm install` e `npm run web`.

Os passos abaixo servem para montar um projeto Firebase novo do zero.

## Como configurar

### 1. Firebase
1. Crie um projeto em <https://console.firebase.google.com>.
2. **Authentication → Sign-in method → Google → Ativar.**
3. **Firestore Database → Criar banco** (modo produção, região `southamerica-east1`).
4. **Configurações do projeto → Seus apps → Web (`</>`)**: registre um app e copie o `firebaseConfig`.
5. Ative também **Authentication → Sign-in method → E-mail/senha**. No Firestore, crie a coleção `invites` com um documento de **ID = seu e-mail** e o campo `role` = `master`: no primeiro login você entra como master.
6. Publique as regras: `npm run deploy:rules` (com o [Firebase CLI](https://firebase.google.com/docs/cli) logado e `firebase use <id-do-projeto>`), ou cole o conteúdo de `firestore.rules` em **Firestore → Regras**.

### 2. Variáveis de ambiente
```bash
cp .env.example .env
# preencha EXPO_PUBLIC_FIREBASE_* com os valores do firebaseConfig
```

### 3. Rodar
```bash
npm install
npm run web        # abre no navegador
npm run typecheck  # checagem de tipos
```

### 4. Publicar a versão web (Firebase Hosting)
```bash
npm run deploy:web   # gera dist/ e publica no Hosting
```
Depois, adicione o domínio do Hosting em **Authentication → Settings → Authorized domains** (os domínios `*.web.app` e `*.firebaseapp.com` já vêm liberados).

### Publicar no GitHub Pages
A publicação é automática: depois que um pull request é aprovado e entra no `main`, o workflow **Publicar site** gera a versão web e atualiza o ramo `gh-pages`. Todo pull request passa antes pelo workflow **Checagens** (tipos, lint e build). Para gerar manualmente:

```bash
npm run build:pages   # gera dist/ com o caminho /dados-mercado
```
Depois envie o conteúdo de `dist/` para o ramo `gh-pages`. O endereço é https://felipevolkmer.github.io/dados-mercado (o domínio `felipevolkmer.github.io` já está autorizado no login do Firebase).

### 5. Android / iOS (opcional)
O login Google nativo usa `@react-native-google-signin/google-signin`, que precisa de build de desenvolvimento (não roda no Expo Go):
1. Preencha `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (cliente OAuth **Web** criado pelo Firebase ao ativar o Google) e, para iOS, `EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME`.
2. Registre os apps Android/iOS no Firebase (pacote `br.com.dadosmercado.app`) com a impressão digital SHA-1 do build.
3. `npx expo run:android` / `npx expo run:ios`, ou `npx eas-cli@latest build --profile development`.

## Observações
- A configuração web do Firebase não é secreta; a proteção dos dados está nas regras do Firestore.
- Imagens dos mapas de anomalia ficam dentro do documento (limite de 1 MB por documento no Firestore). O app recusa imagens muito grandes e, se um envio passar do limite, salva sem os mapas.
