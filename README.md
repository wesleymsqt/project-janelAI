# janelAI

O janelAI reúne editais de pós-graduação, vagas, seleções e concursos em uma página atualizada diariamente por inteligência artificial.

**Site:** https://wesleymsqt.github.io/project-janelAI/

<img src="assets/preview-desktop.jpg" alt="Prévia do janelAI" width="800">

## Como funciona

- Os dados ficam em arquivos CSV na pasta `dados/`.
- Uma GitHub Action atualiza os dados todos os dias usando a API do Google Gemini.
- O site é publicado pelo GitHub Pages e não exige banco de dados ou build.

## Configuração

No repositório do GitHub:

1. Em **Settings → Secrets and variables → Actions**, crie o segredo `GEMINI_API_KEY` com uma chave do [Google AI Studio](https://aistudio.google.com/apikey).
2. Em **Settings → Actions → General → Workflow permissions**, selecione **Read and write permissions**.
3. Em **Issues → Labels**, crie os rótulos `novo-site` e `aprovado`.
4. Execute manualmente o workflow **Coletar editais** em **Actions**.

Opcionalmente, configure a variável `JANELAI_MODELO` em **Actions → Variables** para escolher o modelo Gemini. O padrão é `gemini-flash-latest`.

## Executar localmente

É necessário usar um servidor HTTP:

```powershell
python -m http.server 5173
```

Acesse:

- http://localhost:5173
- http://localhost:5173/painel.html

Para testar a coleta sem modificar os dados:

```powershell
$env:GEMINI_API_KEY = "sua-chave"
node scripts/coletar.mjs --site "IFCE" --simular
```

É necessário usar Node.js 20 ou superior.
