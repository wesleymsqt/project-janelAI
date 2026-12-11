<p><img src="assets/logo/logo-horizontal.svg" alt="janelAI" width="300"></p>

> Graduate program calls, scholarships, internships, selection processes and public-service exams (concursos), gathered daily with AI, with the deadline always in sight.

**Live site:** https://wesleymsqt.github.io/project-janelAI/

![janelAI landing page](assets/preview-desktop.jpg)

The name blends **janela** (Portuguese for *window*, as in *janela de inscrição*, the window of time in which you can still apply) with **AI**, the AI-assisted search that updates the data every day. The project has two pages:

- **Landing page** (`index.html`): an interactive 3D hero built with Three.js, scroll-driven animations with GSAP ScrollTrigger and Lenis, and live numbers read from the same data as the dashboard.
- **Dashboard** (`painel.html`): reads the monitoring data and shows only what matters: what is open, what closes soon and what is new since your last visit.

No build step, no server, no database. The data lives in this repository as CSV files under `dados/`,
and two GitHub Actions keep it fresh: a daily collection that asks an AI model (Google Gemini, free tier) to read each monitored site,
and an issue form that adds new sites. The site copy is in Brazilian Portuguese.

```
dados/sites.csv ──► Action "Coletar editais" (daily, Gemini) ──► dados/pos.csv · vagas.csv · concursos.csv ──► GitHub Pages
      ▲                                                                                                         │
      └──── Action "Adicionar site" ◄── issue form ◄── "Adicionar site" button on the dashboard ◄────────────────┘
```

## Landing page

| | |
|---|---|
| **3D metaphor** | The arched window from the logo, with the top-right pane lit in green and the four-point AI spark. Loose call-for-applications sheets tumble in from the background, pass through the window and come out aligned on the other side, which is what the search does with the calls. |
| **Interaction** | The window follows the pointer (or finger). Scrolling past the hero flies the camera into the lit pane. |
| **Sections** | Hero with value proposition and CTA · live numbers · how it works · features · "closing first" (the 3 nearest deadlines, live) · monitored institutions marquee · final CTA · footer. |
| **Palette** | Cream paper `#f5ecdc`, brown ink `#3b2a1e`, "lit window" green `#3a6b3a` / `#5cbf8a`, terracotta `#a3301d` only for urgency. Dark theme: night green `#0e1411` with mint `#74d2a3`. |
| **Type** | Fraunces (display) + IBM Plex Sans (text). |

Social proof is real data, not testimonials: open calls right now, calls closing within 7 days, institutions in the search and items found in the last 7 days, all counted from the data files when the page loads (or from the last copy saved in the browser when offline).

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
├── config.js           data paths, repository name, area filter
├── favicon.svg
├── dados/
│   ├── pos.csv         graduate programs (Doutorado, Mestrado, Pós/Especialização tabs)
│   ├── vagas.csv       openings and selection processes (Vagas tab)
│   ├── concursos.csv   public-service exams (Concursos tab)
│   ├── sites.csv       sites the daily collection visits
│   ├── paginas.json    page fingerprints (written by the collection, skips unchanged pages)
│   └── exemplo-*.csv   sample data, used only if a "url" in config.js is empty
├── scripts/
│   ├── coletar.mjs     daily collection with AI (Gemini by default, Claude optional)
│   ├── adicionar-site.mjs  turns an "Adicionar site" issue into a row in sites.csv
│   ├── planilhas.mjs   CSV read/write shared by both scripts
│   └── package.json
├── .github/
│   ├── workflows/coletar.yml         scheduled collection
│   ├── workflows/adicionar-site.yml  issue → sites.csv
│   └── ISSUE_TEMPLATE/adicionar-site.yml
└── assets/
    ├── cena.js         Three.js hero scene
    ├── landing.js      landing: Lenis + GSAP, live numbers
    ├── landing.css     landing styles
    ├── app.js          dashboard UI: tabs, filters, cards, summary, sharing, sites list
    ├── tema.js         theme picker (Auto/Light/Dark) shared by both pages
    ├── dados.js        CSV parsing and "Situação" column interpretation (shared with the scripts)
    ├── estilos.css     dashboard styles (light/dark, mobile-first)
    ├── logo/           symbol and horizontal logo (light and dark backgrounds)
    ├── og-image.jpg    social preview
    └── preview-*.jpg   screenshots
```

## Data files

Every data file is a plain CSV (UTF-8, comma separated) that you can also edit by hand on GitHub.

| File | Columns |
|---|---|
| `dados/pos.csv`, `dados/vagas.csv`, `dados/concursos.csv` | Data encontrada · Site · Título · Situação / detalhe · Link |
| `dados/sites.csv` | Adicionado em · Nome · Endereço · Tipo · Observação · Origem |

`Tipo` in `sites.csv` decides where a site's findings go: **Pós-graduação** → `pos.csv`,
**Vagas e seleções** → `vagas.csv`, **Concursos** → `concursos.csv`. `Observação` works as a filter
for the AI (e.g. "só mestrado em computação"). To stop monitoring a site, delete its row.

The data was migrated on 2026-12-03 from the Google Sheets "Monitor de editais de pós-graduação" and
"Monitor de vagas e seleções", which are no longer read by the site.

## Setup (once)

1. **Add a free Gemini key.** Create a key at [Google AI Studio](https://aistudio.google.com/apikey)
   (free, no credit card; do **not** enable billing on that Google Cloud project, or it leaves the free tier).
   Then in the repository: **Settings → Secrets and variables → Actions → New repository secret**,
   name `GEMINI_API_KEY`, value = the key.
2. **Let Actions write.** **Settings → Actions → General → Workflow permissions** → *Read and write permissions* → Save.
3. **Create two labels** (**Issues → Labels → New label**): `novo-site` and `aprovado`.
   The issue form applies `novo-site`; `aprovado` is how you approve a site suggested by someone else.
4. *(Optional)* **Choose the model.** Same screen as step 1, tab **Variables** → `JANELAI_MODELO`.
   Default: `gemini-flash-latest` (Google's alias for its current free Flash model). If the job log says
   the model was not found (404) or has no free quota (`limit: 0`), set this to a model that
   [AI Studio](https://aistudio.google.com/rate-limit) lists as free for your project.
5. **Run it once by hand.** **Actions → Coletar editais → Run workflow**. When it finishes, the commit
   "dados: coleta de dd/mm/aaaa" shows up and GitHub Pages republishes the site in about a minute.

After that it runs every day at 09:00 UTC (06:00 in Brasília).

### Daily collection (`coletar.yml`)

For each row of `sites.csv`, `scripts/coletar.mjs`:

1. downloads the page and turns it into text, keeping link targets;
2. skips the site if the page did not change since the last run (fingerprint in `dados/paginas.json`);
3. sends the text to the AI with the rows already recorded for that site, asking for the calls/openings/exams
   the page lists, as structured JSON (one request per changed site, 8 seconds apart to respect the free per-minute limit);
4. updates the status of rows it already has and appends new ones with today's date;
5. commits `dados/` only if something changed.

Run it for a single site, or force a new reading of unchanged pages, from **Run workflow**
(fields *site* and *forcar*). Pages that need JavaScript to show their list, or that block bots,
come back empty; the job log shows one line per site (`✓` updated, `=` unchanged, `✗` error).

**Cost: free.** The Gemini API free tier needs no billing. It has per-minute and per-day request limits
(shown for your project at [aistudio.google.com/rate-limit](https://aistudio.google.com/rate-limit)), and a run
uses at most one request per site whose page changed, so ~20 sites fit comfortably. If the daily quota runs out,
the job stops, keeps what it already collected, and starts from the skipped sites the next day.
Keep in mind that on the free tier Google may use prompts and responses to improve its products; here they are
only the text of public pages.

**Optional: Claude (paid).** If you add an `ANTHROPIC_API_KEY` secret and *no* `GEMINI_API_KEY`, the job uses
Claude instead (default model `claude-opus-5-5`, $4 / $20 per million input/output tokens, roughly $2–4 for a
first full run). Run `npm install --prefix scripts` locally to use it outside Actions.

### "Adicionar site" (issue form)

The **Adicionar site** button on the dashboard opens a pre-filled GitHub issue (a GitHub account is needed).
When the issue is created, the `adicionar-site.yml` Action validates the address, rejects duplicates,
appends the row to `dados/sites.csv`, comments and closes the issue. You can also open the form directly:
**Issues → New issue → Adicionar site**.

Issues from the repository owner and collaborators are applied right away. Issues from anyone else wait
until you add the `aprovado` label, so strangers can't add pages to a search that runs on your API key.

## Run locally

JavaScript modules don't work when opening the HTML straight from disk (`file://`). Use a simple server:

```powershell
python -m http.server 5173
```

and open `http://localhost:5173` (landing) or `http://localhost:5173/painel.html` (dashboard).

To try the collection on your machine (Node 20+):

```powershell
$env:GEMINI_API_KEY = "your-key"
node scripts/coletar.mjs --site "IFCE" --simular   # shows what would change, writes nothing
```

> Seeing an old version (for example, a missing tab) after an update? The browser cached the
> previous files: press **Ctrl+Shift+R** (or **Cmd+Shift+R** on Mac) to reload.

## Dashboard tabs

| Tab | Source | Rule |
|---|---|---|
| **Doutorado** (PhD) | `pos.csv` | title contains "doutorado" |
| **Mestrado** (Master's) | `pos.csv` | title contains "mestrado" (includes professional master's) |
| **Pós/Especialização** | `pos.csv` | everything else: specialization, MBA, residency… |
| **Vagas** (Openings) | `vagas.csv` | everything: internships, scholarships, selections |
| **Concursos** (Public exams) | `concursos.csv` | everything: public-service exams and public selections |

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

Every successful load is saved in the browser. If a data file fails to load later,
the site shows the last saved version with a notice and a "Tentar de novo" (retry) button. If nothing
is saved, a message explains the error (no internet, wrong link, not a CSV,
timeout) with the same button. The landing page reads the same cache.

## Theme and sharing

- **Theme:** on the dashboard, the first header button chooses *Automatic* (follows the system),
  *Light*, in cream and brown tones, softer than black and white, and *Dark*. The landing page has a
  light/dark toggle that uses the same saved choice.
- **Sharing:** every card has a share button. On mobile it opens the system share sheet
  (WhatsApp, email…); on desktop it copies the link. The "Compartilhar" button at the top does the same with the dashboard address.

## Marking items as seen

- Every card has an eye button. Click it to mark the item as seen: the card fades out a little and gets a
  "Visto em dd/mm" tag. Click again to unmark.
- The **"Esconder os que já vi"** toggle (under the filters; on mobile, inside "Mais filtros") hides every
  seen item in all tabs. The list counter says how many are hidden, and right after you mark one there is an
  "Desfazer" (undo) button.
- Marks are stored only in your browser (`localStorage`, key `janela:vistos`), so there is no server and nothing
  is committed to the repo. They do not sync between devices or browsers and are lost if you clear the site data.
  Use **Exportar vistos** / **Importar vistos** below the list to move them (a small JSON file; importing merges).
- Items are identified by link + title + source site, so a mark survives the daily data updates as long as
  those three stay the same.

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
