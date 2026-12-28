# Dados Mercado

App do **Report Mercado** da Diretoria de Regulação: entrada dos dados de mercado, receita tarifária, clima e produção industrial; cálculo automático dos desvios e da assertividade; relatório final com gráficos e texto; PDF; e histórico dos envios.

Feito em **React Native com Expo** (roda na web, Android e iOS), com **Firebase** (login Google e banco Firestore).

## O que o app faz

| Aba | Conteúdo |
| --- | --- |
| **Painel** (página inicial) | Painel da Diretoria com os números do último report enviado (ou de outro, escolhido na lista): indicadores da semana (mercado do ano comparado ao V0, mercado do ano seguinte comparado ao do ano e receita), o que mudou, contratação, receita tarifária e clima (um embaixo do outro, com os meses alinhados), realizado x projetado, mercado livre, GD, economia e o quadro em relação ao orçamento aprovado, cada um com uma explicação curta. Botão para baixar o PDF do relatório completo sempre visível. |
| **Relatórios** (aba do menu) | Cards dos **modelos** de relatório (hoje, o Report Mercado semanal; os próximos entram ao lado), aviso do report da semana com o prazo de emissão e uma tabela com todos os relatórios: status, quem criou, quem modificou por último e data. Filtros por status, modelo e “criados por mim”, busca e paginação. **+ Novo relatório** pede título, data dd/mm/aaaa, mês da receita realizada e de onde vêm os dados (último report enviado ou planilha Excel no layout do modelo). |
| **Relatório › Relatório** | O report final (o mesmo HTML do PDF) com resumo e pendências ao lado. Botões conforme o perfil e o status: **Baixar PDF**, **Salvar versão**, **Enviar para aprovação**, **Devolver**, **Aprovar e enviar** e **Excluir**. |
| **Relatório › Dados** | Uma etapa por seção do report (cabeçalho, o que mudou, premissas, realizado x projetado, clima, economia, GD, mercado livre, contratação, Parcela B e nota), cada uma marcada quando mudou desde o report anterior. Baixar e importar a planilha Excel de layout fixo. |
| **Relatório › Versões** | Todas as versões salvas (v1, v2…), com autor, data, nota e indicadores. Ver, baixar PDF ou restaurar qualquer uma (restaurar cria uma versão nova). |
| **Premissas V0** | Um V0 por ano (V0-2026, V0-2027…) com as premissas do orçamento, nos mesmos campos do relatório: mercado, receita orçada mês a mês, clima, economia, GD, mercado livre, contratação, Parcela B e premissas em texto. Aprovador e master criam (em branco ou copiando outro V0), salvam versões, **aprovam** (fica travado) e **reabrem** com motivo; tudo fica no histórico. Editor vê sem editar. Todo relatório com ano de referência X usa o V0-X aprovado: a coluna **Orçamento** da receita vem dele e os **desvios** (mercado, receita, clima, economia, GD, ACL, contratação, premissas alteradas) são calculados automaticamente na aba Dados › O que mudou, no painel e no relatório/PDF. O relatório guarda uma cópia do V0 usado; ao reabrir um relatório editável, ele passa para o V0 aprovado mais recente. |
| **Curva de Sensibilidade** | Simulador aberto a todos os perfis (inclusive visualizador): informa uma variação de receita em reais (redução ou aumento, por digitação, atalhos, barra deslizante ou arrastando o ponto na curva) e mostra o impacto na Parcela B = variação × percentual da Parcela B sobre a receita (padrão 16%). Gráfico interativo, cenários de referência e a conta explícita. O percentual fica em `config/sensibilidade`: aprovador e master alteram, e vale para todos. |
| **Usuários** | Master e aprovador. O aprovador vê só os cadastros pendentes e aprova (como visualizador) ou recusa. O master também **cadastra usuários com senha temporária** (entram já aprovados, com o perfil escolhido, sem confirmar e-mail; trocam a senha no primeiro acesso), bloqueia e reativa contas, define o perfil de cada pessoa e convida por e-mail. |
| **Meu perfil** (clique no seu nome) | Nome, cargo/área e telefone, dados da conta (e-mail, forma de entrar, perfil, quem cadastrou/aprovou) e troca de senha (para quem entra com e-mail e senha). Quem recebeu senha temporária do master fica nesta página até trocá-la. |

### Fluxo e perfis

`Rascunho` → **Enviar para aprovação** → `Em aprovação` → **Aprovar e enviar** → `Enviado` (travado). Em aprovação, o aprovador pode **Devolver** para rascunho.

| Perfil | Pode |
| --- | --- |
| **Visualizador** | Ver e baixar os relatórios enviados. |
| **Editor** | O anterior + criar relatórios e editar os próprios e os abertos automaticamente (report da semana), em rascunho ou em aprovação; excluir os próprios. |
| **Aprovador** | O anterior + editar relatórios de outros em rascunho ou em aprovação e aprovar para envio. |
| **Master** | O anterior + gerenciar usuários e reabrir para correção ou excluir relatórios já enviados. |

Relatórios enviados ficam travados. Só o master pode **Reabrir para correção**, com motivo: o relatório volta para rascunho, precisa ser aprovado de novo e a versão enviada continua no histórico. As alterações ficam numa área de trabalho pessoal (salva sozinha) até a pessoa clicar em **Salvar versão**; se outra pessoa salvou uma versão nesse meio-tempo, o app avisa e a nova versão entra depois da dela. As mesmas regras valem no servidor (`firestore.rules`). Contas do formato anterior com perfil `membro` valem como editor; relatórios com status `elaboracao` valem como rascunho.

### Report Mercado semanal

- **Nomes:** os semanais se chamam “Report Semana X de ANO - dd/mm/aaaa” (X = semana do ano, ISO 8601; data = emissão, na quinta). Os extraordinários, criados em “+ Relatório extraordinário”, se chamam “Relatório Extraordinário Y de ANO - dd/mm/aaaa”, com Y sequencial no ano: o próximo número é o maior vigente + 1, então o número de um extraordinário excluído no fim da fila volta a ser usado.
- **Report semanal à mão:** em Relatórios, “+ Report semanal” cria o report de uma semana sem report (por exemplo, depois de uma exclusão). Mostra as semanas recentes sem report e sugere a próxima da sequência; os dados podem vir do report da semana anterior, do último enviado, de uma planilha Excel ou em branco. O nome segue a mesma regra (semana do ano, emissão na quinta). Se um report semanal foi excluído, o histórico dele continua no banco; por isso o novo recebe um id diferente.
- **Nome próprio:** em Dados › Cabeçalho, o campo “Nome do relatório” troca o nome automático por outro (vale ao salvar a versão; “Voltar ao nome automático” desfaz). Fica em `state.cfg.nome` e em `relatorios/{id}.nomeProprio`.

- **Abertura automática:** toda segunda-feira, o primeiro editor, aprovador ou master que entra no app abre o report da semana (id `semanal-AAAA-MM-DD`, com a segunda-feira), copiando os dados do report anterior e guardando uma cópia dele para comparação. O id fixo impede dois reports na mesma semana. Editores podem editar esses reports abertos automaticamente.
- **Prazo:** emissão (aprovação) até quinta-feira, para estar disponível na sexta de manhã. O app avisa quando o prazo é hoje ou está atrasado.
- **Regra de ouro:** o report compara cada seção com o anterior. Só aparece o que tem dado: linha, coluna, gráfico ou seção vazios não saem e a numeração se ajusta. O que mudou fica destacado em amarelo e o que não mudou leva a marca “sem alteração”. A seção 1 (“O que mudou”) é montada sozinha com os indicadores que mudaram, e o editor escreve 2 ou 3 bullets de leitura.
- **Focus automático:** nos reports ainda não enviados, as linhas de Economia com “Focus”, indicador (PIB, IPCA, Selic, câmbio) e ano no nome são preenchidas pela API do Banco Central (`src/lib/focus.ts`). Os números mudam toda quinta-feira às 20h; report enviado fica congelado. Sem resposta do BCB, vale o que está salvo.
- **Estrutura:** 0. cabeçalho com mercado (comparado ao V0 do ano), receita e contratação; 1. o que mudou; 2. premissas vigentes (com “mudou na semana?”); 3. realizado x projetado; 4. vetores do mercado (clima, economia, GD, mercado livre); 5. contratação; 6. Parcela B + perdas; 7. nota metodológica.
- O modelo mensal anterior saiu do app. Os relatórios dele continuam guardados no banco, mas não aparecem mais.

### Modelos

Os modelos ficam em `src/modelos/index.ts`. Cada um declara nome, descrição, estado vazio, leitura e geração da planilha Excel (layout fixo) e o HTML do PDF. Para um novo modelo: criar os arquivos dele (estado, cálculos, gráficos, planilha, PDF e telas de dados) e registrá-lo em `MODELOS`; ele passa a aparecer nos cards da página inicial e em “Novo relatório”. Cada relatório guarda o `modelo` a que pertence.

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
    pdf*.ts        PDF (web: monta e baixa o arquivo, com pdfDesenho.ts e assets/fonts; nativo: compartilhar arquivo)
firestore.rules    regras de acesso ao banco
firebase.json      Firestore + Hosting
```

## Banco de dados (Firestore)

| Coleção | Uso |
| --- | --- |
| `users/{uid}` | Perfil de cada conta: nome, e-mail, método de login, status (`pendente`, `ativo`, `bloqueado`) e perfil (`visualizador`, `editor`, `aprovador`, `master`). |
| `invites/{email}` | Convites feitos pelo master. Quem tem convite entra ativo no primeiro login. |
| `relatorios/{id}` | Cada relatório: título, modelo, status (`rascunho`, `aprovacao`, `enviado`), data, indicadores, versão atual, quem criou, quem modificou por último e quem enviou. |
| `relatorios/{id}/versoes/{n}` | Versões numeradas, com autor, data, nota e o estado completo. Nunca são alteradas nem apagadas. |
| `drafts/{uid}` | Área de trabalho de cada pessoa: alterações ainda não salvas como versão (salva sozinha). |
| `rascunhos/{id}`, `reports/{id}` | Coleções da versão anterior do app. Continuam visíveis na lista e podem ser convertidas em relatório. |

Login por **Google** ou **e-mail e senha** (com confirmação do e-mail). Quem se cadastra fica pendente, como visualizador, sem ver nenhum relatório, até um aprovador ou master aprovar na página Usuários. As regras em `firestore.rules` garantem isso no servidor: só contas com e-mail verificado e status `ativo` leem dados, cada perfil só grava o que pode, só o master altera perfis de outros usuários e o aprovador só tira cadastros de pendente.

## Projeto Firebase já criado

O app aponta para o projeto **dados-mercado-781d5** (login Google e e-mail/senha ativos, Firestore em São Paulo, regras publicadas). Para liberar alguém, use a página **Usuários** do app (aprovador ou master). Para rodar: `npm install` e `npm run web`.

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
