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
