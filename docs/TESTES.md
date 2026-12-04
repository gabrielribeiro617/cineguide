# Resultados dos testes (executados em 04/12/2026)

## Automatizados (`npm test`, Node 22, sem dependências) —  pass 29 de  tests 29 passando
- **Parser**: filmes, metadados, sessões (data/hora/idioma), deduplicação, links de compra, página sem sessões, pré-vendas nacionais.
- **Anti-spoiler**: 10 textos de enredo rejeitados, 3 premissas seguras aceitas, só a 1ª frase, `toSafeFilm` descarta campos livres, **vazamento por n-gramas de 4 palavras** (catálogo e textos gerados) contra as sinopses reais do fixture. Esse teste achou um vazamento real durante o desenvolvimento (premissa longa de *Psicopata Vitoriana*), corrigido com limite de 150 caracteres.
- **Questionário**: perguntas adaptativas por resposta; “não sei/tanto faz/prefiro não responder” nunca viram preferência.
- **Recomendação**: ranking coerente, tetos por gênero evitado/classificação, sem recomendação artificial, nota pública não altera a compatibilidade, faixas.
- **Catálogo**: modos “todos” e “por data”, sessões passadas ocultas, três categorias de pré-venda sem mistura.
- **PWA/Capacitor**: arquivos do Service Worker existem, manifest instalável, sem recursos externos, sem catálogo fictício no pacote, workflows coerentes, nenhuma chave no código.

## Manuais automatizados em navegador (Playwright + Chromium, catálogo de teste em pasta temporária)
Cartaz com cartões e pôster de reserva, modo por data, quiz adaptativo até o resultado, ficha do filme, aba Em breve, Perfil, **recarga offline** com Service Worker ativo.

## Não executados
APK/Gradle, workflow no GitHub, instalação em Android, coleta contra as fontes reais (sem internet no terminal). Veja `LIMITACOES.md`.
