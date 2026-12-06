# Limitações conhecidas e o que ainda precisa de validação externa

## Não validado neste ambiente (precisa da 1ª execução no GitHub / num celular)
0. **Fonte principal trocada:** o AdoroCinema recusa (403) os servidores do GitHub; a programação agora vem do Ingresso.com. Sem nota de público (o Ingresso.com não informa; TMDB opcional adiciona).
1. **Parser de HTML real.** O ambiente de desenvolvimento não tinha acesso à internet no terminal. A estrutura das páginas foi lida a partir da renderização em texto de 03/12/2026 e os testes usam fixtures reconstruídas desse conteúdo. Na 1ª execução do workflow “Publicar PWA” o script **falha com mensagem clara** se não reconhecer filmes/sessões; nesse caso, ajuste `www/js/sources/adorocinema.js` (arquivo isolado e testado).
2. **Parâmetro de data da fonte.** Não foi presumido. O script testa `date`, `d` e `day` e só aceita se a página devolvida contiver a data pedida. Se nenhum funcionar, só o(s) dia(s) presentes na página aparecem (o app informa isso). A coleta diária acumula a cada dia, mas o app mostra os dados do último snapshot, não histórico.
3. **APK.** Não havia Android SDK/Gradle: o APK **não foi compilado aqui** e o workflow `android-apk.yml` não foi executado. A configuração (Capacitor 7, Java 21, `assembleDebug`) segue o fluxo padrão; se o Gradle reclamar de versão, o log do Actions indica. O APK é de depuração (assinado com a chave debug) e instala direto.
4. **Instalação do PWA e execução no Android real** não foram testadas em aparelho. Testado em Chromium (Playwright): carregamento, navegação, quiz, ficha, Service Worker e recarga **offline** com dados em cache.
5. **Termos de uso** das fontes (AdoroCinema, Ingresso.com, TMDB) não foram verificados juridicamente. Leia-os; veja `docs/FONTES.md`.

## Limitações de projeto
- **Cinemark oficial não integrado** (sem endpoint público verificado). A “pré-venda nacional” vem do **Ingresso.com** e é rotulada assim. “Pré-venda no Plaza” só aparece quando a fonte lista sessões confirmadas para filme ainda não lançado.
- **Formato (2D/3D/XD/D-BOX) e sala**: só são exibidos se a fonte informar; nos dados observados não informava, então ficam vazios (nada é inventado).
- **Duração, trailer, pôster em alta, elenco extra** dependem de chave TMDB. Sem ela: pôster em baixa resolução da fonte, trailer como busca no YouTube.
- **Análise cinematográfica é estimada por gênero e classificação**, não do roteiro nem da direção. Por isso não há comentários sobre “características da direção”: seriam invenção. Final aberto/conclusivo e temas específicos não são inferíveis sem ler o conteúdo e foram deixados de fora.
- **Anti-spoiler é conservador, não infalível.** A interface só recebe campos estruturados; a única frase livre é a “premissa” (1ª frase da sinopse), aprovada por 3 camadas e **omitida na dúvida**, então muitos filmes ficam sem premissa. Um portão automático não consegue provar ausência total de spoiler em texto livre: se quiser risco zero, remova a premissa em `spoiler.js` (`premise: null`); a regra não pode ser desligada por configuração do app.
- **Atualização em segundo plano (WorkManager) não implementada.** Não há plugin oficial do Capacitor para isso e não seria possível testá-lo aqui. O APK e o PWA atualizam ao abrir, ao voltar ao app e ao reconectar, com TTL de 6 h e revalidação às quintas após 06:00. Os dados em si são renovados no servidor gratuito (Actions) diariamente.
- Agendamentos do GitHub Actions podem atrasar minutos/horas e são desativados após 60 dias sem atividade em repositório público.
- Pôsteres da fonte são carregados do CDN dela (hotlink); offline aparecem só os já vistos (cache) ou a inicial do título.
- Perfil é local; **sem sincronização** entre aparelhos (como pedido).
