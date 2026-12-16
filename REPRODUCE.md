# Reproducing Tripora Analytics

## Local setup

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
