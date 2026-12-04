# Como a compatibilidade é calculada

1. O questionário gera um **perfil**: gêneros curtidos/evitados, ritmo, tipo de narrativa, atmosfera, foco em personagens, realismo, tom e classificação máxima. Respostas “não sei / tanto faz / prefiro não responder” **não viram preferência**.
2. Cada filme recebe características **estimadas por gênero e classificação indicativa** (`traits.js`). Isso não é uma análise do roteiro: a interface avisa.
3. A nota é uma **média ponderada só dos critérios respondidos** (pesos: gêneros 3, atmosfera 2, ritmo 1,5, narrativa 1,2, realismo 1, personagens 1, tom 1). Resultado exibido como estimativa (de 5 em 5) com faixa: ≥80 muito compatível, ≥65 boa, ≥50 moderada.
4. **Tetos:** gênero evitado → máx. 35; classificação acima do limite → máx. 30.
5. **Sem recomendação artificial:** a “recomendação principal” só existe se o melhor filme tiver ≥ 65 e estiver dentro do limite de classificação.
6. **Nota pública (AdoroCinema/TMDB) nunca entra na conta**; é exibida à parte com a fonte (testado).
7. Cada resultado traz justificativas, ressalvas e a tabela “Como calculamos”.
