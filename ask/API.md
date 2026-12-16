# Tripora chat · Offline and LLM editions

## Offline

Open [offline.html](../docs/offline.html) in a browser. Type a dollar sign, filter the metric list, then click a result or use the arrow keys and Enter or Tab. Escape dismisses the list. Try `$booking_conversion per bulan`. The browser pools synthetic Q1 2027 aggregates. It makes no provider requests. Each question is independent. Refreshing clears chat history.

For GitHub Pages publish the docs folder with index.html, offline.html, source.html and llm.html. [GitHub Pages instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). The LLM tab on static hosting explains how to open a local backend. Static hosting alone cannot run Python. Ensure every file in the publishing directory is intended to be public.

## LLM + KB on your computer

The [live page](../docs/llm.html) is served by [server.py](server.py) on loopback. Use the project root and the [warehouse environment](../warehouse/README.md). Choose a provider offering a Chat Completions endpoint that returns a JSON object in message content. The default endpoint is OpenAI. Use the exact model ID available in your account. In PowerShell 7:

~~~powershell
.venv/Scripts/python.exe warehouse/build.py --verify
$env:TRIPORA_MODEL = Read-Host "Model ID"
$env:TRIPORA_API_KEY = Read-Host "Provider key" -MaskInput
.venv/Scripts/python.exe ask/server.py
~~~

Visit [local LLM chat](http://127.0.0.1:8765/llm.html) while that terminal stays open. The status indicates configured credentials only. The first successful question confirms provider access. Try `$payment_success by method February`. Expect 441/495 for card and 299/479 for virtual account. Stop with Ctrl+C, then clear the process key with `Remove-Item Env:TRIPORA_API_KEY`. Never put credentials in HTML, repository files, prompts or GitHub Pages. [Key handling guidance](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety).

For another compatible provider, set TRIPORA_URL to its full trusted endpoint before starting the server. Use a matching key for that endpoint. A local provider without authentication can use a dummy value such as local for TRIPORA_API_KEY. Never send a real provider key to another endpoint.

## What reaches the model

Each request sends the current question, [Hotels knowledge](../knowledge_base/hotels.md) and metric names, definitions, time anchors and dimensions from the [catalog](../warehouse/semantic/metrics.yml). The entire small KB fits into the system prompt. No embeddings or vector service are needed. No records, API secrets in the prompt, prior chats or query results are sent. Provider usage may cost money.

The model chooses one metric, one period, an optional breakdown and optionally one month. The backend enforces these choices and checks explicitly pinned metric names. Only the semantic layer computes values in read-only DuckDB. No generated SQL runs. The model can still misunderstand an unpinned question. Check the displayed scope. Multi-turn reasoning, arbitrary filters and causal investigations are outside this release. The local backend has no public authentication or quota service. Do not expose it on a public interface.

## Maintenance

Run `.venv/Scripts/python.exe ask/build.py` after editing [chat styles](chat.css), [chat logic](chat.js), [picker](picker.js) or [template](chat.html). Run `.venv/Scripts/python.exe ask/test_agent.py` for the mock HTTP provider, KB and semantic validation tests. Restart the backend after editing the KB. Never treat mock tests as proof of provider connectivity.


