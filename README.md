<p><img src="assets/logo/logo-horizontal.svg" alt="janelAI" width="300"></p>

> Graduate program calls, scholarships, internships, selection processes and public-service exams (concursos), gathered daily with AI, with the deadline always in sight.

**Live site:** https://wesleymsqt.github.io/project-janelAI/

![janelAI landing page](assets/preview-desktop.jpg)

The name blends **janela** (Portuguese for *window*, as in *janela de inscrição*, the window of time in which you can still apply) with **AI**, the AI-assisted search that fills the spreadsheets every day. The project has two pages:

- **Landing page** (`index.html`): an interactive 3D hero built with Three.js, scroll-driven animations with GSAP ScrollTrigger and Lenis, and live numbers read from the same spreadsheets as the dashboard.
- **Dashboard** (`painel.html`): reads the monitoring spreadsheets and shows only what matters: what is open, what closes soon and what is new since your last visit.

No build step, no backend. The site copy is in Brazilian Portuguese.

## Landing page

| | |
|---|---|
| **3D metaphor** | The arched window from the logo, with the top-right pane lit in green and the four-point AI spark. Loose call-for-applications sheets tumble in from the background, pass through the window and come out aligned on the other side, which is what the search does with the calls. |
| **Interaction** | The window follows the pointer (or finger). Scrolling past the hero flies the camera into the lit pane. |
| **Sections** | Hero with value proposition and CTA · live numbers · how it works · features · "closing first" (the 3 nearest deadlines, live) · monitored institutions marquee · final CTA · footer. |
| **Palette** | Cream paper `#f5ecdc`, brown ink `#3b2a1e`, "lit window" green `#3a6b3a` / `#5cbf8a`, terracotta `#a3301d` only for urgency. Dark theme: night green `#0e1411` with mint `#74d2a3`. |
| **Type** | Fraunces (display) + IBM Plex Sans (text). |

Social proof is real data, not testimonials: open calls right now, calls closing within 7 days, institutions in the search and items found in the last 7 days, all counted from the spreadsheets when the page loads (or from the last copy saved in the browser when offline).

### Stack

- [Three.js](https://threejs.org/) 0.170 (ES module via import map): procedural scene, no GLB. The window frame is an extruded arch shape, the panes are `ShapeGeometry`, and the flying sheets are a single `InstancedMesh` with a canvas texture.
- [GSAP](https://gsap.com/) 3.12 + ScrollTrigger: intro, scroll-scrubbed camera, batch reveals, step line, counters.
- [Lenis](https://lenis.darkroom.engineering/) 1.1: smooth scroll, synced with ScrollTrigger and driven by the GSAP ticker (a single render loop).

### Performance and accessibility

- Pixel ratio capped at 2 (1.5 on mobile / low-power devices); fewer sheets and no antialiasing on the light profile.
- Rendering pauses when the hero is off screen (IntersectionObserver) or the tab is hidden.
- `prefers-reduced-motion`: no smooth scroll, no camera flight or long animations; the scene is rendered on demand as a still image and the marquee becomes a static list.
- WebGL failure falls back to a static gradient; all content is real HTML (SEO), with AA contrast in both themes.
- Full cleanup on `pagehide`: ScrollTriggers killed, Lenis destroyed, listeners removed, geometries/materials/textures disposed and the renderer released.
- The light/dark choice is shared with the dashboard (`localStorage` key `janela:tema`).

## Structure

```
.
├── index.html          landing page
├── painel.html         dashboard
├── config.js           ← CSV links (the only file you need to edit)
├── favicon.svg
├── apps-script/
│   └── Codigo.gs       Google Apps Script: monitored sites list and "Add site" form
├── assets/
│   ├── cena.js         Three.js hero scene
│   ├── landing.js      landing: Lenis + GSAP, live numbers
│   ├── landing.css     landing styles
│   ├── app.js          dashboard UI: tabs, filters, cards, summary, sharing
│   ├── tema.js         theme picker (Auto/Light/Dark) shared by both pages
│   ├── dados.js        CSV parsing and "Situação" column interpretation (shared)
│   ├── estilos.css     dashboard styles (light/dark, mobile-first)
│   ├── logo/           symbol and horizontal logo (light and dark backgrounds)
│   ├── og-image.jpg    social preview
│   └── preview-*.jpg   screenshots
└── dados/
    ├── exemplo-pos.csv     used while config.js has no links
    ├── exemplo-vagas.csv
    └── exemplo-concursos.csv
```

## Concursos tab

The **Concursos** tab reads its own CSV, with the same columns as the others
(Data encontrada | Site | Título | Situação / detalhe | Link). Suggested setup:

1. In the **Monitor de vagas e seleções** spreadsheet, add a tab named **Concursos** with that header.
2. Publish that tab as CSV (step 1 below) and paste the link into `fontes.concursos.url` in `config.js`.
3. Add the exam boards you want to follow to **Sites monitorados** with Tipo **Concursos**
   (or use the "Adicionar site" form, which now has that option), and update the automated
   task instruction (section 3).

While `fontes.concursos.url` is empty the tab shows sample data with a notice, and the landing page
leaves it out of the live numbers. To hide the tab entirely, delete the `concursos` block from `config.js`.

## 1. Publish the spreadsheets as CSV

Do this for each spreadsheet:

1. Open the spreadsheet in Google Sheets.
2. **File → Share → Publish to web**.
3. Under "Link", pick **the right tab** ("Editais de pós", "Vagas e seleções" or "Concursos"), not "Entire document".
4. As the format, choose **Comma-separated values (.csv)**.
5. Click **Publish** and copy the link. It ends with `output=csv`.

## 2. Paste the links

Open `config.js` and paste each link into its `url` field:

```js
fontes: {
  pos:   { url: 'https://docs.google.com/spreadsheets/d/e/…/pub?gid=0&single=true&output=csv', … },
  vagas: { url: 'https://docs.google.com/spreadsheets/d/e/…/pub?gid=123&single=true&output=csv', … },
  concursos: { url: 'https://docs.google.com/spreadsheets/d/e/…/pub?gid=456&single=true&output=csv', … },
},
```

While a `url` is empty, the site shows that section's sample data, with a notice at the top.
In the same file you can also set how many days count as "urgent" (`diasUrgente`, default 3)
and the summary window (`diasEmBreve`, default 7).

> Google can take up to about 5 minutes to reflect spreadsheet changes in the published CSV.

After editing `config.js` (you can do it straight on GitHub with the pencil icon), commit:
GitHub Pages updates the site in about a minute.

> Note: the "Publish to web" link is public to anyone with the address, and it is visible
> in `config.js`. Do not publish tabs with data you don't want to expose.

## 3. Monitored sites and "Add site"

The **Monitor de editais de pós-graduação** spreadsheet has a **Sites monitorados** tab
(Adicionado em | Nome | Endereço | Tipo | Observação | Origem) listing the sites the search visits.
The dashboard shows this list at the bottom of the page, and the **Adicionar site** button appends a new row to it.
To make that work, deploy the script once:

1. Open the **Monitor de editais de pós-graduação** spreadsheet → **Extensions → Apps Script**.
2. Delete the content of `Código.gs` and paste the content of [`apps-script/Codigo.gs`](apps-script/Codigo.gs). Save.
3. **Deploy → New deployment** → type **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Authorize access to the spreadsheet when Google asks, and copy the **Web app URL** (ends with `/exec`).
5. Paste it into `scriptUrl` in `config.js` and commit.

> Updating the script later (e.g. the new "Concursos" type): paste the new `Codigo.gs`, then
> **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. The `/exec` URL stays the same.

Without `scriptUrl`, the section still appears, built from the sites found in the spreadsheets,
but the form is disabled.

> The script URL is public in `config.js`: anyone with the site link can add a row.
> The script accepts at most 20 submissions per day, rejects duplicate addresses,
> ignores bots (hidden honeypot field) and prevents text from turning into a formula. If something odd shows up,
> just delete the row in the spreadsheet.

### Instruction for the automated task

The task that fills the spreadsheets needs to read this tab to find new sites.
Paste this (in Portuguese, as the task runs in Portuguese) at the end of its instructions:

```text
Antes de buscar, leia a aba "Sites monitorados" da planilha "Monitor de editais de pós-graduação".
Visite todos os endereços da coluna "Endereço", inclusive os que foram adicionados depois.
- Tipo "Pós-graduação": registre na aba "Editais de pós" da planilha "Monitor de editais de pós-graduação".
- Tipo "Vagas e seleções": registre na aba "Vagas e seleções" da planilha "Monitor de vagas e seleções".
- Tipo "Concursos": registre na aba "Concursos" da planilha "Monitor de vagas e seleções"
  (concursos públicos e seleções públicas com prova: editais abertos, previstos e em andamento).
Use o valor da coluna "Nome" na coluna "Site". Se houver "Observação", siga-a como filtro
(ex.: "só mestrado em computação"). Para um site sem nenhuma linha ainda, registre tudo o que
estiver aberto e depois grave a linha de corte, como já faz com os outros.
Não altere a aba "Sites monitorados".
```

## Run locally

JavaScript modules don't work when opening the HTML straight from disk (`file://`). Use a simple server:

```powershell
python -m http.server 5173
```

and open `http://localhost:5173` (landing) or `http://localhost:5173/painel.html` (dashboard).

## Dashboard tabs

| Tab | Source | Rule |
|---|---|---|
| **Doutorado** (PhD) | graduate spreadsheet | title contains "doutorado" |
| **Mestrado** (Master's) | graduate spreadsheet | title contains "mestrado" (includes professional master's) |
| **Pós/Especialização** | graduate spreadsheet | everything else: specialization, MBA, residency… |
| **Vagas** (Openings) | openings spreadsheet | everything: internships, scholarships, selections |
| **Concursos** (Public exams) | "Concursos" tab | everything: public-service exams and public selections |

A title like "Mestrado e Doutorado em X" shows up in both tabs. Each tab keeps its own
filters, and the number next to its name is the count of open applications.

## Area filter

The **Área** filter ("Mais filtros" on mobile) searches for words in the title and status.
Areas and words live in `config.js`, in the `areas` list: you can create a new area
or add words without touching the rest of the code.

```js
{ id: 'eletrica', nome: 'Elétrica e eletrônica', palavras: ['eletric', 'eletronic', 'automacao', 'telecomunica'] },
```

- Each word matches as a **word prefix**, accent-insensitive: `eletric` matches elétrica, elétrico, eletricista.
- Words of up to 3 letters (`ti`, `ia`, `mba`) only match whole words, so `ti` doesn't match "tipo".
- An item can belong to more than one area. Items that match none appear under
  "Sem área identificada": if one should have matched, add the missing word.

## How the data is interpreted

| "Situação" column starts with… | Badge | Notes |
|---|---|---|
| `Inscrições abertas até dd/mm/aaaa`, `Inscrições abertas 18/11/2026 a 18/01/2027`, `Inscrições 03/11 a 13/12/2026`, `Aberto` | Open | the deadline is the date after "até" or the end of the range; if it has passed, it becomes **Closed** ("Prazo encerrado em…") |
| `Vaga aberta (…)` | Open | no date, shows "Prazo não informado" |
| `Em andamento (…)`, `Matrícula …`, `2ª chamada para matrícula`, `"Em breve"` | In progress | |
| `Encerrado`, `Inscrições encerradas`, `Sem vagas abertas` | Closed | goes to the collapsed group at the end of the list |
| `Atualização: …` and any other text | Update | if the text has "até dd/mm/aaaa", it becomes the deadline |

- Any row containing **"linha de corte"** (cut-off line) in any column is ignored.
- Extra text beyond the pattern (e.g. "Exige projeto de pesquisa") shows as a detail on the card.
- **Mode** (graduate only) is detected from title and status: "EaD", "a distância",
  "ensino remoto" → online; "semipresencial", "híbrido" → hybrid; "presencial" → on-site.
- If the "Site" column is a URL, the card shows only the domain.
- Columns are found by header name; with no header, the order is
  Data | Site | Título | Situação | Link.

### "New since your last visit"

The date of your last visit is stored in the browser's `localStorage` (`janela:ultimaVisita`).
An item is "new" when its **Data encontrada** is later than the day of your previous visit.
Reloading the page in the same session doesn't clear the new items. On the first visit there is no
baseline, so the counter shows "—" and the "Só novidades" filter is hidden.
The landing page never touches this key, so visiting it doesn't reset your "new" items.

### Offline

Every successful load is saved in the browser. If a spreadsheet fails later,
the site shows the last saved version with a notice and a "Tentar de novo" (retry) button. If nothing
is saved, a message explains the error (no internet, wrong link, not a CSV,
timeout) with the same button. The landing page reads the same cache.

## Theme and sharing

- **Theme:** on the dashboard, the first header button chooses *Automatic* (follows the system),
  *Light*, in cream and brown tones, softer than black and white, and *Dark*. The landing page has a
  light/dark toggle that uses the same saved choice.
- **Sharing:** every card has a share button. On mobile it opens the system share sheet
  (WhatsApp, email…); on desktop it copies the link. The "Compartilhar" button at the top does the same with the dashboard address.

## Logo

- `favicon.svg` / `assets/logo/simbolo.svg`: symbol on a dark block, works on any background.
- `assets/logo/logo-horizontal.svg` and `logo-horizontal-escuro.svg`: symbol + name.

The symbol is an arched window with four panes: the top-right pane is lit in green (the same color
as "open applications" on the site) and holds the four-point AI spark. On the site, the header logo is
inline SVG and follows the light/dark theme. The 3D hero is built from the same proportions.

## Accessibility

- AA contrast in both themes (text ≥ 5.6:1 on the dashboard; control borders ≥ 3:1).
- Status badges always have an icon **and** text; urgency is stated in text ("Vence amanhã") as well as color.
- Full keyboard navigation: tabs with arrows/Home/End, visible focus, skip links,
  `/` shortcut for search.
- 44 px touch targets; respects `prefers-reduced-motion` and high-contrast mode.

## Credits

Designed & developed by **wm** · [portfolio](https://wesleymsqt.github.io/my-portfolio/)
