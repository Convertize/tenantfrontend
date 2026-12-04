# Subprojeto 5: tema base convertizev2 (ledger)

Branch `v2` (worktree `~/Projects/tenantfrontend-v2`), a partir de `origin/master`. Teste de
renderização: `src/convertize/themes/tests/test_base_theme.py` na branch `feat/tema-v2-sub5` da v4.9.

## Rulings

- Ruling: a branch `v2` remove os arquivos do tema v1 (o `master` continua com eles) — custo: o primeiro commit da `v2` é um delete grande.
- Ruling (revisto 04/12, layout do sub4): a raiz do repositório é o tema (`manifest.json`, `layout/`, `pages/`, `sections/`, `snippets/`, `assets/`); o CLI mapeia para `templates/...` e `assets/` para `public/assets/` no servidor — custo: nenhum (antes era `templates/templates/`).
- Ruling: busca por formulário GET em `/busca/?q=` (o `url_for('search')` exige um termo) — custo: caminho fixo em pt-BR no tema.
- Ruling: sem menu de categorias no topo (o contrato não tem objeto de categorias); o topo tem a zona `header` — custo: o menu sai por section (HTML livre ou grade) até o contrato ganhar `menu`.
- Ruling: sections nativas autocontidas (a prateleira tem o próprio card e CSS com `var(--x, padrão)`), sem depender de `snippets/` do tema — custo: markup do card repetido entre `snippets/product-card.html` e a prateleira.
- Ruling: grade de categorias com imagem, nome e link digitados (blocos), não com setting `category` — custo: o lojista digita o link; evita uma consulta ao índice por bloco.
- Ruling: prateleira usa a primeira origem preenchida: produtos escolhidos > coleção > categoria > marca — custo: não mistura origens.
- Ruling: fontes = pilhas do sistema escolhidas por `select`, sem webfont (nada de CDN de terceiro) — custo: a fonte muda um pouco por sistema operacional.
- Ruling: o JS do banner rotativo lê `data-autoplay`/`data-interval` escritos pelo template (valores já com padrão), não o `data-settings` cru — custo: nenhum.
- Ruling: produto adiciona ao carrinho com POST `add_cart` + `quantity` + CSRF na URL do produto; variações viram links para `/<slug>/p/<sku>/` — custo: produto com opções de grade (`option_*`) ou kit não adiciona por este formulário (o contrato não expõe opções; fica para o contrato/sub6).
- Ruling: página do seller mostra o nome e a zona `seller` (o contrato não traz produtos do seller) — custo: lista de produtos do seller depende de section.
- Ruling: um único `pages/error.html` para 404/403/500 (ordem de busca `<status>` → `error`) — custo: nenhum.
- Ruling: banner com largura/altura opcionais nos settings — custo: sem preencher, a imagem pode deslocar o layout ao carregar.
- Ruling: o teste do tema na v4.9 pula sem `THEME_V2_ROOT` (o tema mora em outro repositório) — custo: não roda no CI sem o checkout do tema.

## Páginas e zonas

| Arquivo | Zonas |
|---|---|
| `layout/theme.html` | `nav` (barra de atalhos), `header` (abaixo do topo), `footer` (bloco de cor, uma section por coluna), `footer-bottom` (pagamentos e selos) |
| `pages/index.html` | `home` |
| `pages/collection.html` (busca, categoria, marca, coleção) | `collection-top` (banner, HTML, grade) |
| `pages/product.html` | `product-bottom` (prateleira, HTML, banner) |
| `pages/page.html` | `page-bottom` |
| `pages/seller.html` | `seller` |
| `pages/error.html` (404, 403, 500) | — |

Sections nativas (`sections/`): `convertize@banner`, `convertize@banner-carousel`,
`convertize@html`, `convertize@product-shelf`, `convertize@category-grid`, `convertize@nav-links`,
`convertize@benefits`, `convertize@promo-grid`, `convertize@brand-strip`, `convertize@app-download`.

## Validação

```
cd ~/Projects/convertize-tema-sub5
THEME_V2_ROOT=~/Projects/tenantfrontend-v2 CONVERTIZE_CONF=$HOME/.convertize49 \
  ~/Projects/convertize-fase3/.venv/bin/python -m pytest -q -p no:cacheprovider \
  src/convertize/themes/tests/test_base_theme.py
```

## Visual a partir do layout de referência (04/12)

Referência: arquivo do Figma "Morifarma-V2" (node 236-6569), frames Home2 (desktop), Home — mobile,
Produto — desktop. O tema não leva nada da marca (logo, nome, fotos, textos, cores); só o layout.

Paleta padrão do tema (todas configuráveis no `manifest.json`; contraste AA conferido):

| Token | Padrão | Uso | Contraste |
|---|---|---|---|
| `--color-primary` | `#0d6e78` | botões, links, ícones, busca | 5,97:1 com branco |
| `--color-secondary` | `#17324d` | faixa de aviso | 13,1:1 com branco |
| `--color-offer` | `#c2371f` | selo de desconto, atalho em destaque, contador do carrinho | 5,44:1 com branco |
| `--color-header-bg` | `#ffffff` | fundo do topo | — |
| `--color-footer-bg` | `#17324d` | bloco do rodapé (texto branco) | 13,1:1 |
| `--color-text` | `#1c2830` | texto | 15,1:1 no branco, 13,9:1 no fundo |
| `--color-muted` | `#5b6770` | texto secundário | 5,8:1 no branco, 5,35:1 no fundo |
| `--color-bg` | `#f4f6f7` | fundo da página | — |
| `--color-surface` | `#ffffff` | cartões | — |
| `--color-border` | `#dde3e6` | bordas | — |

Paleta da referência (amostrada a olho no Figma; exemplo de configuração para a loja aplicar):
`color_primary` / `color_secondary` / `color_footer_bg` = `#2c3e8f` (azul-marinho), `color_offer` = `#e3262b`
(vermelho) ou `#1e8a3e` (verde do selo de desconto), `color_bg` = `#f5f6f8`; amarelo `#ffd400` só como
destaque de texto na faixa (o tema não tem esse token).

- Ruling: categorias em círculo e faixa de marcas cobertas por `convertize@category-grid` (formato cartões/círculos) e `convertize@brand-strip` (círculos/logos pequenos, também usado para pagamentos e selos), sem `convertize@category-circles` à parte — custo: um select a mais no editor.
- Ruling: rodapé = zona `footer` em grade (cada section `convertize@html` vira uma coluna de links) + zona `footer-bottom` (pagamentos e selos) + texto legal (`legal_text`) — custo: o lojista monta as colunas como HTML.
- Ruling: sem newsletter no rodapé: o cadastro (`plugin_newsletters:add`) tem prefixo variável e responde com template do convertizev1 — custo: bloco da referência fica de fora até o contrato ter a rota.
- Ruling: botão "+" do card e "Comprar" do produto = POST `add_cart` na URL do produto (sem JS) — custo: recarrega a página; produto com opções de grade/kit não entra por ele.
- Ruling: menu do topo é a barra de atalhos (section) que rola para o lado no celular, sem menu sanfona — custo: sem árvore de categorias (fora do contrato).
- Ruling: lojas de app como botões de texto (sem logos de terceiros nem imagens embutidas) — custo: menos parecido com os selos oficiais; o lojista pode trocar por imagem via `convertize@html`.
- Ruling: banners em mosaico (`convertize@promo-grid`) têm alturas fixas (150px) — custo: imagem cortada (`object-fit: cover`) se a proporção for muito diferente.

Fora (dados fora do contrato ou da plataforma): "compre pelo vídeo"; benefício/desconto do
laboratório por CPF e overlays de CPF; CEP no topo e cálculo de frete na página do produto;
contador de "oferta relâmpago"; selo "Leve 2, pague menos" e preço por unidade; aviso de
venda sob prescrição e ficha técnica (princípio ativo, registro MS); bloco da marca e tamanho do
texto na descrição; carrinho com valor no topo (o contrato só traz `item_count`); redes sociais
com ícones; páginas "Institucional" (LP com etapas e FAQ) montam-se com sections no CMS.

## Reorganização e mosaico (04/12)

- Ruling: o `convertize@promo-grid` usa `object-fit: contain` (desktop: célula com altura fixa; celular: proporção natural, no máximo 240px) em vez de `cover`, e o rótulo da imagem informa o tamanho de cada posição — custo: se a proporção da arte for diferente da célula, sobra uma faixa com a cor `--color-surface`, mas o texto da arte nunca é cortado.
- Ruling: `.card` e `.cz-shelf__item` ganham `position: relative` (o rótulo `.sr` do preço vazava para fora das prateleiras com rolagem e alargava a página no celular) — custo: nenhum.
