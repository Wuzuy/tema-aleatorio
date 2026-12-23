# 🎲 Tema Aleatório

Gerador de temas aleatórios gratuito, em português e inglês: **2.520 temas originais** em **20 categorias** para conversa, redação, debate, oratória, quebra-gelo e diversão — 20 temas por categoria em cada um dos 6 modos (História reúne Brasil e mundo, com 40 por modo). Sem cadastro, sem anúncios e sem dependências de build.

**Site publicado:** https://wuzuy.github.io/tema-aleatorio/

## Funcionalidades

- **Filtros combináveis:** modo (conversa, redação, debate, oratória, quebra-gelo, diversão), categorias em grade alinhada de chips com seleção múltipla (20, agrupadas em Brasil — com Cultura Brasileira — e Geral e mundo — com História misturando Brasil e mundo), profundidade (leve, médio, profundo) e quantidade (1 a 10).
- **Oratória só com o tema:** no modo Oratória o sorteio entrega apenas o assunto (ex.: "Getúlio Vargas", "Semana de Arte Moderna"), sem roteiro, tempo de fala ou recorte de pesquisa pronto — quem apresenta decide como abordar.
- **Sorteio independente:** cada sorteio é aleatório entre todos os temas que combinam com os filtros, sem rodadas nem temas guardados. O contador mostra quantos temas disponíveis existem e avisa quando a combinação de filtros está vazia.
- **Ações por tema:** salvar na biblioteca, copiar, compartilhar (Web Share API com fallback para copiar link + tema) e trocar por outro tema da mesma seleção.
- **Sua biblioteca:** painel lateral com salvos e sorteios recentes, tudo guardado no `localStorage` do navegador.
- **Tema do dia:** um tema determinístico por data, igual para todo mundo, com ações de salvar, copiar e compartilhar.
- **Roleta de temas:** SVG com 6 temas do filtro atual, textos legíveis e sempre na vertical, animação de giro, resultado com ações e reconstrução ao mudar filtros ou idioma.
- **Cronômetro de oratória:** presets de 1, 2, 3 e 5 minutos, anel de progresso, iniciar/pausar/continuar/zerar, aviso sonoro (Web Audio) e toast ao terminar.
- **Acessibilidade e UX:** atalho `Enter` para sortear, foco visível, `aria-pressed`/`aria-live`, armadilha de foco e fechamento com `Esc` no painel lateral, suporte a `prefers-reduced-motion`, contraste adequado nos temas escuro e claro e layout responsivo até telas pequenas.
- **Idiomas:** PT-BR e EN com detecção automática pelo idioma do navegador e preferência persistida. O HTML estático já vem em português para SEO.
- **Tema claro/escuro:** alternável e persistido, com `theme-color` sincronizado.

## Estrutura

```
index.html            página única (marcação e textos estáticos em PT)
assets/
  i18n.js             metadados de categorias/modos/profundidades e textos PT/EN
  app.js              toda a lógica da aplicação
  styles.css          estilos (visual editorial quente inspirado no Em Pauta, temas escuro e claro, responsivo)
  favicon.svg         ícone
  data/*.js           banco de 2.520 temas (10 arquivos, [modo, profundidade, pt, en]; extra.js traz a expansão, historia.js une História do Brasil e do mundo e oratoria.js deixa o modo Oratória só com o tema)
tools/
  validate.js         valida contagem, modos, profundidades e duplicatas
  serve.js            servidor estático local para desenvolvimento
```

## Rodar localmente

```bash
node tools/serve.js 8123
# abra http://127.0.0.1:8123
```

Qualquer servidor estático funciona (`python -m http.server`, extensão Live Server etc.). O site não tem etapa de build.

## Validar o banco de temas

```bash
node tools/validate.js
```

Saída esperada: `TOTAL 2520 DUPLICATES 0 BAD 0`.

## Adicionar temas

Cada arquivo em `assets/data/` registra temas por categoria:

```js
window.TOPIC_BANK = Object.assign(window.TOPIC_BANK || {}, {
  "historia": [
    ["conv", "leve", "Texto em português", "English text"]
  ]
});
```

Modos: `conv`, `red`, `deb`, `orat`, `gelo`, `fun`. Profundidades: `leve`, `medio`, `profundo`.

`assets/data/extra.js` concentra a expansão do banco e usa `concat` por categoria; `assets/data/historia.js` é carregado logo depois e monta a categoria `historia` juntando os temas de História do Brasil e História do Mundo (as chaves antigas `historia-br` e `historia-mundo` continuam no banco só para migrar filtros, salvos e recentes de quem já usava o site); `assets/data/oratoria.js` é carregado por último e troca os textos do modo `orat` pela versão "só o tema", mantendo modo e profundidade de cada linha (e aplicando as mesmas fatias às chaves legadas de História). No `index.html`, os três ficam por último, nesta ordem, antes de `assets/app.js`. Depois de editar, rode `node tools/validate.js`.

## Publicação

Site estático publicado no GitHub Pages a partir da branch `main` (raiz do repositório). Para atualizar, basta commitar e enviar para `main`.

## Licença

Conteúdo e código originais criados para este projeto.
