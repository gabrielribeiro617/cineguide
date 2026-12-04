# CineGuide

Assistente pessoal de cinema para o **Cinemark Plaza Shopping Niterói**: mostra a programação, faz um questionário adaptativo e recomenda filmes em cartaz **sem spoilers**. Funciona como **PWA** (instalável) e **APK Android** (Capacitor), com **custo zero**: sem servidor, sem Firebase, sem hospedagem paga.

> Leia `docs/LIMITACOES.md` antes de publicar: ele diz com honestidade o que foi testado e o que só poderá ser validado na primeira execução no GitHub.

## Como funciona (arquitetura sem custo)

```
GitHub Actions (grátis, diário + quintas)        Seu celular
 ├─ coleta AdoroCinema (programação)       ──►   PWA / APK
 ├─ coleta Ingresso.com (pré-vendas)             ├─ lê data/schedule.json (mesma origem, sem CORS)
 ├─ (opcional) TMDB: pôster, trailer             ├─ cache em IndexedDB, funciona offline
 └─ publica www/ no GitHub Pages                 └─ perfil e preferências só no aparelho
```
- Código 100 % estático (HTML, CSS, JS em módulos ES, sem build e sem dependências no navegador).
- O APK usa o mesmo código (`www/`), empacotado pelo Capacitor; lê os dados publicados no GitHub Pages e, se falhar, tenta a fonte direta (HTTP nativo do Capacitor).

## Publicar o PWA (grátis)
1. Crie um repositório **público** no GitHub e envie esta pasta (`git init && git add . && git commit -m cineguide && git push`).
2. Em *Settings → Pages → Build and deployment → Source*, escolha **GitHub Actions**.
3. Em *Actions → Publicar PWA → Run workflow*. Ele roda os testes, coleta a programação e publica.
4. Abra `https://SEU-USUARIO.github.io/NOME-DO-REPO/` no Chrome do Android e use **Instalar app / Adicionar à tela inicial**.
5. (Opcional) Pôsteres em alta, duração, elenco e trailers: crie uma chave gratuita no TMDB e salve como *secret* `TMDB_API_KEY` (Settings → Secrets → Actions). A chave nunca vai para o código publicado.

A coleta roda sozinha todo dia às 06:00 e às quintas às 10:30 (horário de Brasília). Em repositório público o GitHub **desativa agendamentos após 60 dias sem atividade**: se isso acontecer, basta rodar o workflow manualmente.

## Gerar o APK (sem Android SDK local)
1. Publique o PWA primeiro (o APK aponta para os mesmos dados).
2. *Actions → Compilar APK → Run workflow* (ou crie uma tag `v1.0.0`).
3. Ao terminar, baixe o artefato **cineguide-apk** (`app-debug.apk`), copie para o celular e instale (permita “instalar de fontes desconhecidas”).
4. Para regenerar, rode o workflow de novo.

Localmente (com Android SDK + Java 21): `npm install && npx cap add android && npm run android:apk` → `android/app/build/outputs/apk/debug/app-debug.apk`.

## Rodar localmente
```
npm test                 # 29 testes automatizados (Node 22, sem dependências)
npm run data             # coleta real (precisa de internet) -> www/data/schedule.json
npm run serve            # http://localhost:8080
```
Sem rodar `npm run data` o app abre com um aviso de “sem programação”: o pacote **não traz catálogo de exemplo** de propósito (nada de dados fictícios passando por reais).

## Estrutura
```
www/                 app (PWA e Capacitor webDir)
  js/spoiler.js      camada anti-spoiler (allowlist + portão de premissa)
  js/questionnaire.js, recommend.js, traits.js   questionário adaptativo e pontuação
  js/sources/        parsers AdoroCinema e Ingresso.com
  js/catalog.js data.js store.js tmdb.js app.js  catálogo, cache/offline, UI
  sw.js manifest.webmanifest css/ icons/
scripts/fetch-data.mjs   coleta (GitHub Actions ou local)
config/sources.json      URLs e limites de requisição
tests/                   testes + fixtures (trechos reais, só para teste)
.github/workflows/       pages.yml (PWA) e android-apk.yml (APK)
docs/                    FONTES.md, LIMITACOES.md, RECOMENDACAO.md, TESTES.md
```
