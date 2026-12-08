# Tema base convertizev2

Tema inicial das lojas no motor `convertizev2`. A raiz deste repositório é o tema; o
`convertize-cli` envia cada pasta para o lugar dela no servidor:

| Aqui | No servidor | O que é |
|---|---|---|
| `manifest.json` | `templates/manifest.json` | motor, sections declaradas e configurações globais (cores, logo, fonte, faixa de aviso) |
| `layout/theme.html` | `templates/layout/theme.html` | topo e rodapé de todas as páginas (`content_for_layout`) |
| `pages/*.html` | `templates/pages/*.html` | páginas: `index`, `collection` (busca, categoria, marca, coleção), `product`, `page`, `seller`, `error` (404, 403, 500) |
| `sections/<vendor>@<nome>.html` | `templates/sections/...` | sections que o lojista põe nas zonas pelo console |
| `snippets/*.html` | `templates/snippets/*.html` | pedaços reaproveitados (`{% include "snippets/x.html" %}`) |
| `assets/*` | `public/assets/*` | CSS e arquivos estáticos (`{{ 'style.css' \| asset_url }}`) |

O contrato de cada página (objetos, filtros, zonas e formato das sections) está no `THEME.md`
gerado pela plataforma.

## Zonas

| Arquivo | Zonas |
|---|---|
| `layout/theme.html` | `nav`, `header`, `footer` (uma section por coluna), `footer-bottom` (pagamentos e selos) |
| `pages/index.html` | `home` |
| `pages/collection.html` | `collection-top` |
| `pages/product.html` | `product-bottom` |
| `pages/page.html` | `page-bottom` |
| `pages/seller.html` | `seller` |

## Sections nativas

`convertize@banner`, `convertize@banner-carousel`, `convertize@html`, `convertize@product-shelf`,
`convertize@category-grid` (cartões ou círculos), `convertize@nav-links`, `convertize@benefits`,
`convertize@promo-grid`, `convertize@brand-strip` (marcas, pagamentos, selos) e
`convertize@app-download`.

## Cores

Todas as cores são configurações do tema (`color_*` no `manifest.json`) e viram variáveis CSS
`--color-primary`, `--color-secondary`, `--color-offer`, `--color-header-bg`, `--color-footer-bg`,
`--color-text`, `--color-muted`, `--color-bg`, `--color-surface` e `--color-border`.

## Mecânicas (JavaScript)

`assets/theme.js` (núcleo, até 3 KB em gzip, `defer`) liga o tema ao SDK da plataforma (`cvz`) e
baixa cada mecânica só quando a página precisa dela (`assets/<nome>.js` + `assets/mechanics.css`).
Sem JavaScript a loja funciona: "Comprar" é um form POST, a busca é um form GET e os links navegam.

| Mecânica | Arquivo | Quando baixa | Marcação |
|---|---|---|---|
| "No carrinho" (quantidade no card e no produto; no 1, o − remove) | `cart.js` | depois da carga, se há carrinho (cookie `convertize_cart_id`), ou no 1º "Comprar" | `form[data-cvz-buy]` dentro de `[data-cvz-item]` (ou o produto da página, `#cvz-product`) |
| Mini-carrinho (itens, brindes, cupom, totais, "Finalizar pedido") | `minicart.js` | clique no carrinho do topo, no desktop | `<dialog id="mini-cart">` no layout e `data-cvz-load="minicart"` no link (`data-cvz-media` limita a telas largas); `data-recommendations` liga as recomendações |
| Recomendações | `recs.js` | perto de aparecer na tela | `[data-cvz-recommendations]` (`data-product`, `data-limit`, `data-intent`, `data-title`) |
| Favoritos e listas | `wishlist.js` | depois da carga, cliente logado | `[data-cvz-wishlist="<sku>"]` (`snippets/wishlist.html`); `data-cvz-customer` no `<body>` |
| Vídeo (galeria do produto, card e section "Vídeo") | `video.js` | perto de aparecer na tela; o vídeo só baixa ao tocar | `[data-cvz-video="click\|hover\|auto"]` (`snippets/video.html`); opções `card_video` e `video_sound` do tema |
| Busca com sugestão e últimas pesquisas | `search.js` | ao focar o campo | `form[data-cvz-load="search"]` com `data-media` (prefixo das imagens) |
| Desconto progressivo | `progressive.js` | depois da carga, na página do produto | `[data-cvz-progressive]` na área de compra |
| Frete na página do produto | `freight.js` | ao focar o CEP | `form[data-cvz-load="freight"]` |
| Avise-me (produto indisponível) | `notify.js` | ao focar o form | `form[data-cvz-load="notify"]` |

Estado compartilhado com as páginas do tema convertizev1: o carrinho da plataforma (cookie
`convertize_cart_id`), os favoritos (`localStorage` `cvz_favorites`) e as últimas pesquisas
(`localStorage` `cvz_last_search`).

Eventos para o GA4 (pelo plugin da plataforma ou direto no `dataLayer`): `view_item`,
`view_item_list`, `select_item`, `search`, `add_to_cart`, `remove_from_cart`, `view_cart` (ao abrir o
mini-carrinho), `begin_checkout` ("Finalizar pedido") e `add_to_wishlist`.

Testes: `node --test tests/*.test.js`.
