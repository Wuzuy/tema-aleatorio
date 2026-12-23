# 🎲 Tema Aleatório

Gerador de temas aleatórios gratuito, em português e inglês: **2.520 temas originais** em **21 categorias** para conversa, redação, debate, oratória, quebra-gelo e diversão — 20 temas por categoria em cada um dos 6 modos. Sem cadastro, sem anúncios e sem dependências de build.

**Site publicado:** https://wuzuy.github.io/tema-aleatorio/

## Funcionalidades

- **Filtros combináveis:** modo (conversa, redação, debate, oratória, quebra-gelo, diversão), categorias em grade alinhada de chips com seleção múltipla (21, agrupadas em Brasil e Geral e mundo, incluindo História do Brasil e Cultura Brasileira), profundidade (leve, médio, profundo) e quantidade (1 a 10).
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
  data/*.js           banco de 2.520 temas (8 arquivos, [modo, profundidade, pt, en]; extra.js traz a expansão)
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
  "historia-br": [
    ["conv", "leve", "Texto em português", "English text"]
  ]
});
```

Modos: `conv`, `red`, `deb`, `orat`, `gelo`, `fun`. Profundidades: `leve`, `medio`, `profundo`.

`assets/data/extra.js` concentra a expansão do banco e usa `concat` por categoria: ele precisa ser carregado (e validado) depois dos arquivos base. No `index.html`, fica por último antes de `assets/app.js`. Depois de editar, rode `node tools/validate.js`.

## Publicação

Site estático publicado no GitHub Pages a partir da branch `main` (raiz do repositório). Para atualizar, basta commitar e enviar para `main`.

## Licença

Conteúdo e código originais criados para este projeto.
