# Publishing Tripora

## Two release targets

Use a public repository named tripora-analytics for the full portfolio. Its root should contain README.md, docs, ask, warehouse, knowledge_base, eda, the generator and tests. Use the repository to review the pipeline and reproduce the synthetic baseline. Use GitHub Pages for the interactive demo. The standalone HTML files include only aggregated snapshots and run in the browser.

To prepare both archives, run the following from the project root with the existing environment.

~~~powershell
.venv/Scripts/python.exe warehouse/build.py --verify
.venv/Scripts/python.exe ask/build.py
node ask/evaluate.js
.venv/Scripts/python.exe publish_source.py
.venv/Scripts/python.exe package_release.py
~~~

- dist/tripora-source.zip contains the portfolio files and generated public pages. Extract before uploading. Check the file list and inspect changes before publishing.
- dist/tripora-pages.zip contains index.html, offline.html, source.html, llm.html and .nojekyll. Use it for a separate demo repository or static host. The chat links use relative paths.
- Local databases, diagnostic rows, scratch runs, environment files, credentials, generated dbt targets and logs stay local. The code, KB, synthetic aggregates and published EDA findings are public. Keep the benchmark prompts private separately if a future evaluation requires blind tests.

## Publish on GitHub

1. Create an empty repository. Extract the source archive into a clean folder. Open it in GitHub Desktop, initialize a repository and review the changed files. Commit and publish it to the intended account. Alternatively use the commands below with the actual owner.
2. In repository Settings → Pages, choose Deploy from a branch, main and /docs. Save. For the separate Pages-only archive, extract it at the root of its repository and select /(root). GitHub publishes the selected folder including its subdirectories. [Publishing source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
3. Check the URL displayed by GitHub, typically https://OWNER.github.io/tripora-analytics/. Test the weekly example, the platform selector, the metric picker and CSV download. Link that verified URL in the README and repository About section. GitHub's file preview displays HTML source.
4. Tag a reviewed release and attach the two archives if standalone downloads are useful. Refresh the generated pages when data or chat code changes.

~~~powershell
git init -b main
git add .
git status --short
git diff --cached --stat
git commit -m "Publish Tripora Hotels analytics portfolio and offline demo"
git remote add origin https://github.com/OWNER/tripora-analytics.git
git push -u origin main
~~~

## Reproduce the pipeline from the source release

Use Node 24.24.0 and Python 3.13.7 on Windows for the recorded baseline. Start with no data directory. The generator refuses to overwrite existing data. The published EDA narrative checks a specific database hash.

~~~powershell
node build.mjs data 271828 baseline
node verify.mjs data
node --test scenarios.test.mjs
py -3.13 -m venv .venv
.venv/Scripts/python.exe -m pip install -r warehouse/requirements.txt
.venv/Scripts/python.exe eda/explore.py
.venv/Scripts/python.exe eda/investigate.py
.venv/Scripts/python.exe eda/figures.py
.venv/Scripts/python.exe -m unittest discover -s eda
.venv/Scripts/python.exe warehouse/build.py
.venv/Scripts/python.exe ask/build.py
node ask/evaluate.js
.venv/Scripts/python.exe publish_source.py
.venv/Scripts/python.exe ask/test_agent.py
~~~

## Live assistant boundary

GitHub Pages serves static files. The LLM page on Pages explains local setup. Follow [the backend guide](ask/API.md) for a local end-to-end run with a provider. A public live assistant would require separate HTTPS hosting, authentication, request limits, secret storage, budget controls and a revised client endpoint and content security policy. Do not expose the current loopback server publicly. [GitHub Pages overview](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).

