# Fontes de dados

| Fonte | Uso | Acesso | Situação |
|---|---|---|---|
| **Ingresso.com (cinema)** — `ingresso.com/cinema/cinemark-plaza-shopping-niteroi` | **Fonte principal.** Sessões (data, hora, idioma, formato) e links de compra via JSON-LD (`ScreeningEvent`); metadados do filme via `Movie` em `/filme/{urlkey}` | Coleta no Actions e, no APK, direto | O site documenta esses dados em `ingresso.com/llms.txt`. `robots.txt` permite; não bloqueou o GitHub (diagnóstico de 04/12/2026: HTTP 200). Formato do `ScreeningEvent` observado; o `Movie` segue o schema.org e **precisa ser validado na 1ª coleta**. |
| **AdoroCinema** (reserva) — `adorocinema.com/programacao/cinema-F0183/` | Filmes em cartaz, sessões (data, hora, idioma), links de compra, direção, elenco, classificação, nota de usuários | Coleta no GitHub Actions (HTML público); no APK, também direto | Estrutura observada na página real em 03/12/2026. **Parser a validar na 1ª execução do workflow** (o script falha explicitamente se não reconhecer filmes/sessões). |
| **Ingresso.com** — `ingresso.com/` | Pré-vendas nacionais (“PRÉ VENDA / ESTREIA dd/mm”): título, gêneros, duração, classificação, data | Coleta no Actions | Estrutura observada em 03/12/2026. Fonte **nacional**, não é a página da Cinemark. |
| **TMDB** (opcional) | Pôster, duração, elenco, direção, trailer, nota | API oficial; chave do próprio usuário (secret do Actions e/ou campo no app) | Gratuito para uso não comercial com atribuição (incluída em Perfil → Sobre). Confira os termos atuais em themoviedb.org/api-terms-of-use. Só campos estruturados são lidos; a sinopse (`overview`) nunca é usada. |
| **Cinemark oficial** | — | — | **Não integrado**: sem endpoint público verificado; o site é um aplicativo dinâmico. Documentado como limitação. |

## Decisões
- **Sem proxies gratuitos.** O problema de CORS é resolvido publicando um arquivo JSON estático (mesma origem) gerado por uma tarefa agendada gratuita.
- **Datas futuras:** o script **descobre e verifica** em tempo de execução qual parâmetro de data a página aceita (a página devolvida precisa conter a data pedida). Se nenhum for verificado, só as datas presentes na página aparecem, e o app diz isso.
- **Volume de requisições:** ≈ 1 + até 3 (descoberta) + 6 (datas) + 1 por execução, com pausa de 1,5 s e User-Agent identificado. TMDB: ≤ 1 busca por filme com pausa.
- **Termos de uso:** não foram verificados programaticamente aqui. Antes de usar, leia os termos do AdoroCinema e do Ingresso.com; se proibirem esse acesso, desative o workflow e substitua a fonte (os parsers ficam isolados em `www/js/sources/`).
- Chaves: nenhuma chave no código. O que o usuário digitar no app fica só no `localStorage` dele.
