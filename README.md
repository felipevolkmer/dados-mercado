# Dados Mercado

App do **Report Mercado** da Diretoria de Regulação: entrada dos dados de mercado, receita tarifária, clima e produção industrial; cálculo automático dos desvios e da assertividade; relatório final com gráficos e texto; PDF; e histórico dos envios.

Feito em **React Native com Expo** (roda na web, Android e iOS), com **Firebase** (login Google e banco Firestore).

## O que o app faz

| Aba | Conteúdo |
| --- | --- |
| **Relatório** | O report final, com resumo dos indicadores ao lado. Toque em um parágrafo para ajustar a redação. Botões **Baixar PDF** e **Salvar no histórico**. |
| **Dados** | Sete etapas: parâmetros, mercado, receita, clima, indústria, anomalia climática e fechamento. Cada etapa mostra o gráfico ao vivo. Na web, aceita colar colunas do Excel. |
| **Histórico** | Envios salvos, agrupados por mês, com semana, indicadores, diferença em relação ao envio anterior e evolução do desvio. Ações: abrir, PDF, carregar nos dados, excluir. |

Os números que vêm preenchidos são **fictícios**, só para demonstração. Cálculos e textos automáticos ficam em `src/lib/model.ts`; gráficos em `src/lib/charts.ts`.

## Estrutura

```
src/
  app/             telas (Expo Router): _layout (login + abas), index (Relatório), dados, historico
  components/      componentes visuais
  lib/
    model.ts       tipos, dados de exemplo, cálculos e textos
    charts.ts      gráficos em SVG (usados na tela e no PDF)
    reportHtml.ts  HTML do PDF
    store.tsx      estado: usuário, rascunho (Firestore) e histórico
    firebase*.ts   inicialização do Firebase (web / nativo)
    googleAuth*.ts login Google (web / nativo)
    pdf*.ts        PDF (web: imprimir; nativo: compartilhar arquivo)
firestore.rules    regras de acesso ao banco
firebase.json      Firestore + Hosting
```

## Banco de dados (Firestore)

| Coleção | Uso |
| --- | --- |
| `members/{email}` | Lista de acesso. Só entra quem tiver um documento com o próprio e-mail (minúsculas) como ID. |
| `drafts/{uid}` | Rascunho de cada pessoa na aba Dados (salvo automaticamente). |
| `reports/{id}` | Envios salvos no histórico, com indicadores e o estado completo do report. |

As regras em `firestore.rules` exigem login Google com e-mail verificado e presença em `members`.

## Projeto Firebase já criado

O app aponta para o projeto **dados-mercado-781d5** (login Google ativo, Firestore em São Paulo, regras publicadas). Para liberar alguém, crie em **Firestore → members** um documento com o e-mail da pessoa como ID. Para rodar: `npm install` e `npm run web`.

Os passos abaixo servem para montar um projeto Firebase novo do zero.

## Como configurar

### 1. Firebase
1. Crie um projeto em <https://console.firebase.google.com>.
2. **Authentication → Sign-in method → Google → Ativar.**
3. **Firestore Database → Criar banco** (modo produção, região `southamerica-east1`).
4. **Configurações do projeto → Seus apps → Web (`</>`)**: registre um app e copie o `firebaseConfig`.
5. No Firestore, crie a coleção `members` e um documento com **ID = seu e-mail** (ex.: `fulano@empresa.com.br`) e qualquer campo (ex.: `nome`).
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
