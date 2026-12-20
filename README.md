# SumberKopi — Open Agentic Website

Submission prototype for the **Open Agentic Web Challenge** (Cognizant, Devpost).
Deadline: **Monday 11 Jan 2027, 23:00 WIB** (08:00 PT). Solo entrant, Indonesia.

A small Indonesian coffee farm publishes its own agent network on ordinary static
hosting. Humans chat on the page; peer agents fetch the manifest + network JSON and
run it in their own browser, on their own router/key, after consent.

## Conformance map (MVP Profile 0.3)
| Requirement | File |
|---|---|
| Machine-readable manifest (name, front_man, hocon, peer policy, inference) | `agent-manifest.json` |
| Data-only agent network (Neuro SAN data model, JSON form) | `sumberkopi.network.json` — `kopi_guide` → `bean_advisor`, `brew_coach`, `visit_planner` |
| Browser runtime (validate, delegate, site actions, consent, limits) | `runtime/agentic-runtime.js` |
| Human/agent interface + BYOK settings | `index.html` |
| Peer link map | `links.json` (empty until a real peer is agreed — no fake peers) |
| Optional discovery card | `.well-known/agent-card.json` |
| CORS for public artifacts on Netlify/Cloudflare Pages | `_headers` |

Safety: write actions (`add_to_basket`, `plan_visit`) return `needs_confirmation`
until the visitor explicitly confirms; peer loading requires consent, exact network
name match, and never sends the visitor's key to the peer. Default mode is a
zero-key deterministic demo answering only from published site data (labelled demo
prices/stock). Optional BYOK: visitor-supplied OpenAI-compatible router/model/key,
stored only in this origin's localStorage, deletable in one click.

## Run / test
```sh
python3 -m http.server 8080   # then open http://127.0.0.1:8080/
node --test tests/runtime.test.mjs   # 6 tests
```
Deploy free on any static HTTPS host (GitHub Pages / Netlify / Cloudflare Pages /
Vercel). Public artifacts must be served with `Access-Control-Allow-Origin: *`
(`_headers` covers Netlify/Cloudflare; verify after deploy).

## Honest limits
Demo catalog data, no payment/shipping, no live LLM call in zero-key mode, no peer
site linked yet. Not yet deployed publicly and not yet submitted — see SUBMISSION.md.
