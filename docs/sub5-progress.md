# Subprojeto 5: tema base convertizev2 (ledger)

Branch `v2` (worktree `~/Projects/tenantfrontend-v2`), a partir de `origin/master`. Teste de
renderização: `src/convertize/themes/tests/test_base_theme.py` na branch `feat/tema-v2-sub5` da v4.9.

## Rulings

- Ruling: a branch `v2` remove os arquivos do tema v1 (o `master` continua com eles) — custo: o primeiro commit da `v2` é um delete grande.
- Ruling: o repositório segue o layout do workspace: `templates/` = raiz do tema (`manifest.json`, `layout/`, `templates/`, `sections/`, `snippets/`) e `public/assets/style.css` (o `asset_url` serve de `public/<schema>/assets/`) — custo: difere do desenho D5, que mostra `assets/` na raiz; o CLI (sub4) mapeia.
- Ruling: busca por formulário GET em `/busca/?q=` (o `url_for('search')` exige um termo) — custo: caminho fixo em pt-BR no tema.
- Ruling: sem menu de categorias no topo (o contrato não tem objeto de categorias); o topo tem a zona `header` — custo: o menu sai por section (HTML livre ou grade) até o contrato ganhar `menu`.
- Ruling: sections nativas autocontidas (a prateleira tem o próprio card e CSS com `var(--x, padrão)`), sem depender de `snippets/` do tema — custo: markup do card repetido entre `snippets/product-card.html` e a prateleira.
- Ruling: grade de categorias com imagem, nome e link digitados (blocos), não com setting `category` — custo: o lojista digita o link; evita uma consulta ao índice por bloco.
- Ruling: prateleira usa a primeira origem preenchida: produtos escolhidos > coleção > categoria > marca — custo: não mistura origens.
- Ruling: fontes = pilhas do sistema escolhidas por `select`, sem webfont (nada de CDN de terceiro) — custo: a fonte muda um pouco por sistema operacional.
- Ruling: o JS do banner rotativo lê `data-autoplay`/`data-interval` escritos pelo template (valores já com padrão), não o `data-settings` cru — custo: nenhum.
- Ruling: produto adiciona ao carrinho com POST `add_cart` + `quantity` + CSRF na URL do produto; variações viram links para `/<slug>/p/<sku>/` — custo: produto com opções de grade (`option_*`) ou kit não adiciona por este formulário (o contrato não expõe opções; fica para o contrato/sub6).
- Ruling: página do seller mostra o nome e a zona `seller` (o contrato não traz produtos do seller) — custo: lista de produtos do seller depende de section.
- Ruling: um único `templates/error.html` para 404/403/500 (ordem de busca `<status>` → `error`) — custo: nenhum.
- Ruling: banner com largura/altura opcionais nos settings — custo: sem preencher, a imagem pode deslocar o layout ao carregar.
- Ruling: o teste do tema na v4.9 pula sem `THEME_V2_ROOT` (o tema mora em outro repositório) — custo: não roda no CI sem o checkout do tema.

## Páginas e zonas

| Arquivo | Zonas |
|---|---|
| `layout/theme.html` | `header` (abaixo do topo), `footer` |
| `templates/index.html` | `home` |
| `templates/collection.html` (busca, categoria, marca, coleção) | `collection-top` (banner, HTML, grade) |
| `templates/product.html` | `product-bottom` (prateleira, HTML, banner) |
| `templates/page.html` | — |
| `templates/seller.html` | `seller` |
| `templates/error.html` (404, 403, 500) | — |

Sections nativas (`templates/sections/`): `convertize@banner`, `convertize@banner-carousel`,
`convertize@html`, `convertize@product-shelf`, `convertize@category-grid`.

## Validação

```
cd ~/Projects/convertize-tema-sub5
THEME_V2_ROOT=~/Projects/tenantfrontend-v2/templates CONVERTIZE_CONF=$HOME/.convertize49 \
  ~/Projects/convertize-fase3/.venv/bin/python -m pytest -q -p no:cacheprovider \
  src/convertize/themes/tests/test_base_theme.py
```
