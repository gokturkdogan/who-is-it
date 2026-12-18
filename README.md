<p align="center">
  <img src="docs/media/banner.svg" alt="Kim Saklı? — Who's hiding? A face-to-face 3D guessing game" width="100%">
</p>

<p align="center">
  <a href="https://who-is-it-seven.vercel.app"><img alt="Live" src="https://img.shields.io/badge/play-live%20on%20Vercel-F16C50?style=for-the-badge&logo=vercel&logoColor=white"></a>
  <img alt="Nuxt 4" src="https://img.shields.io/badge/Nuxt-4.7-00DC82?style=for-the-badge&logo=nuxt&logoColor=white">
  <img alt="Vue 3" src="https://img.shields.io/badge/Vue-3.5-4FC08D?style=for-the-badge&logo=vuedotjs&logoColor=white">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-r187-000000?style=for-the-badge&logo=threedotjs&logoColor=white">
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
  <img alt="Neon Postgres" src="https://img.shields.io/badge/Neon-Postgres%2018-00E599?style=for-the-badge&logo=postgresql&logoColor=white">
  <br>
  <a href="https://github.com/gokturkdogan"><img alt="Developer: Göktürk Doğan" src="https://img.shields.io/badge/developer-G%C3%B6kt%C3%BCrk%20Do%C4%9Fan-103D40?style=for-the-badge&logo=github&logoColor=white"></a>
  <a href="#-built-with-claude"><img alt="Built with Claude" src="https://img.shields.io/badge/built%20with-Claude%20Code-D97757?style=for-the-badge&logo=claude&logoColor=white"></a>
  <img alt="Languages" src="https://img.shields.io/badge/languages-TR%20%C2%B7%20RU-FFCA64?style=for-the-badge">
</p>

<p align="center">
  <b>Two friends. Two phones. One table between them.</b><br>
  Each of you hides a character. Ask questions out loud, flip down the faces that don't fit,<br>
  and be the first to name the person your friend is hiding.
</p>

---

## ✨ At a glance

<table>
<tr>
<td width="320" valign="top" align="center">
  <img src="docs/media/gameplay.gif" alt="Gameplay: create a room, flip cards, inspect a 3D bust, peek at your secret, switch language, make a guess" width="300">
  <br><sub>Recorded from the real production build</sub>
</td>
<td valign="top">

**What you are looking at**

1. 🏠 Create a room. The invite is a one-time link and a QR code, generated on the device.
2. 🃏 Each player gets **20 real 3D busts** on a tabletop. The cards fold down with a hinge animation.
3. 🔍 Long-press a card to **inspect the bust in 3D** and rotate it by dragging.
4. 🙈 Hold **"My character"** to peek at your secret face. It hides again when you let go, switch tabs or lose focus.
5. 🌍 Switch between **Turkish and Russian** at any moment, including in the middle of a hand.
6. 🎯 Make your guess. The server decides who wins, then you can play a rematch.

**Highlights**

- 🧑‍🤝‍🧑 **500 original adult characters**, each a different face geometry
- 🎲 Server-authoritative referee: the target is **never** sent to the client
- 📱 Mobile-first. Portrait 4×5, landscape 5×4 or 10×2, safe areas, ≥ 44 px targets
- 🎙️ No microphone. Questions are asked face to face
- ⚡ ~100 draw calls for 20 busts, ~3.6 MB for the first table, 0 bytes on revisit

</td>
</tr>
</table>

---

## 🎲 How a hand is dealt

Every hand starts from the full approved catalog. Neither the catalog nor the 200-candidate shortlist ever reaches the phone.

```mermaid
flowchart LR
    C["📚 Catalog<br/><b>500</b> approved characters"] -->|"crypto RNG,<br/>no repeats"| P["🎯 Hand pool<br/><b>200</b> candidates"]
    P --> A["📱 Player A<br/><b>20</b> cards"]
    P --> B["📱 Player B<br/><b>20</b> cards"]
    A -. "B's secret is<br/>somewhere here" .- SB(("🙈 B's secret"))
    B -. "A's secret is<br/>somewhere here" .- SA(("🙈 A's secret"))
    classDef cat fill:#103D40,stroke:#FFCA64,color:#FFF5E1;
    classDef pool fill:#122C30,stroke:#F16C50,color:#FFF5E1;
    classDef phone fill:#FFF5E1,stroke:#103D40,color:#122C30;
    class C cat; class P pool; class A,B phone;
```

- The two tables are **disjoint**, so 40 different faces are on screen per hand.
- The deal enforces visual-feature quotas per table: glasses, beards, hats, hair, collars, colours. This keeps every table playable, so a question like *"Is the person wearing glasses?"* always splits it.
- Two people in the same table **never** share a name, in either language.

## 🔁 A turn, end to end

```mermaid
sequenceDiagram
    autonumber
    participant A as 📱 Player A
    participant S as ☁️ Referee (Nitro on Vercel)
    participant DB as 🐘 Neon Postgres
    participant B as 📱 Player B
    Note over A,B: "Is your person wearing a hat?" — asked out loud 🗣️
    A->>A: tap cards → local draft (survives reload)
    A->>S: POST /actions {handId, revision, closed[], requestId}
    S->>DB: lock room · check turn, revision, idempotency key
    DB-->>S: ✔ committed (revision + 1)
    S-->>A: safe view (no secrets)
    B->>S: GET /state (polling, paused in hidden tabs)
    S-->>B: "Your turn" — A's closed cards are not revealed
    B->>S: POST /actions {tur: "tahmin", aday}
    S->>DB: compare with A's hidden character
    S-->>A: result + both characters revealed
    S-->>B: result + both characters revealed
```

---

## 🧑‍🎨 500 faces, built offline

<p align="center">
  <img src="docs/media/faces.jpg" alt="A sample of 60 of the 500 characters" width="100%">
  <br><sub>60 of the 500 characters, rendered with the real in-game materials</sub>
</p>

```mermaid
flowchart LR
    R["📋 Recipe<br/>500 deterministic<br/>character specs"] --> BL["🧊 Blender 5.3<br/>+ MPFB 2 (CC0 assets)"]
    BL --> CU["✂️ Custom parts<br/>beards · curly hair<br/>turtlenecks · glasses"]
    CU --> GT["🗜️ glTF-Transform<br/>meshopt + quantize<br/>2 LODs"]
    GT --> TX["🖼️ Shared WebP textures<br/>content-hashed names"]
    TX --> V["✅ Verify<br/>integrity · licences<br/>face uniqueness ≥ 2 mm"]
    V --> RV["👀 Visual review<br/>25 sheets · similarity<br/>124,750 pairs"]
    RV --> PUB["🚀 models:publish<br/>SHA-256 checked<br/>immutable URLs"]
    classDef s fill:#FFF5E1,stroke:#103D40,color:#122C30;
    class R,BL,CU,GT,TX,V,RV,PUB s;
```

| | |
|---|---|
| Characters | 500 approved, 240 unique names, Cyrillic spellings for all |
| Levels of detail | **Table** LOD (~65 KB, ~4.8 k triangles) and **close-up** LOD for inspection |
| Payload | 1,000 GLBs + 512 shared textures = 126 MB in total; a single table downloads ≈ 3 MB |
| Uniqueness | Every pair of faces differs by ≥ 2 mm somewhere; costume and visibility rules keep each pair distinguishable |
| Licences | CC0 MakeHuman system assets + project-made parts, licence recorded per part in the manifest |

> The pipeline never runs on Vercel. Busts are produced on a developer machine, verified, visually reviewed and then published as static, content-hashed files.

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph Phone["📱 Phone browser"]
        UI["Nuxt 4 · Vue 3 UI<br/>TR / RU dictionaries"]
        GL["Three.js · single WebGL2 renderer<br/>BatchedMesh · shared textures & materials"]
        UI --- GL
    end

    subgraph Vercel["▲ Vercel · fra1"]
        CDN["Edge CDN<br/>/_nuxt · /modeller (immutable)"]
        FN["Nitro server function<br/>SSR · referee · API"]
        CRON["Daily cron<br/>expired-room cleanup"]
    end

    subgraph Neon["🐘 Neon · eu-central-1"]
        PG[("rooms · room_players<br/>room_invites · processed_commands<br/>rate_limits")]
    end

    subgraph Offline["💻 Offline (developer machine)"]
        PIPE["Blender + MPFB → glTF → verify → review"]
    end

    UI -- "HTTPS · __Host- cookie · CSRF header" --> FN
    GL -- "GLB / WebP (cached forever)" --> CDN
    FN -- "pooled connection · transactions" --> PG
    CRON --> FN
    PIPE -- "models:publish (SHA-256)" --> CDN
```

### Design principles

| Principle | How it shows up |
|---|---|
| **Server is the referee** | All rules run on the server inside one row-locked transaction. The client never sends the winner, the turn or a seat. |
| **Secrets stay secret** | The opponent's target, the deal seed and the closed cards of the other player are never in any response. A test changes only the opponent's secret and checks that the player's HTTP responses, SSR HTML, accessibility tree, model URLs, request order and error bodies stay **byte-identical**. |
| **Exactly-once moves** | Every action carries a `requestId` and an expected `revision`. Retries after lost responses are safe; the same id with a different body is rejected. |
| **Polite polling** | ~2 s while waiting, ~10 s on your own turn, stopped in hidden tabs, slowed down then stopped in silent rooms. |
| **Private by default** | Invites live in the URL fragment (never sent to the server). Logs contain only error codes. Hash-based CSP with no `unsafe-inline` scripts. |

---

## ⚡ Rendering & performance

One WebGL2 context, one tabletop and 20 busts. The table only draws when something changes.

| Metric (20-card table) | Before | After |
|---|---:|---:|
| Draw calls | 223–232 | **95–105** |
| Texture requests (first open) | 142 | **74** |
| First playable scene | ~5.2 MB | **~3.6 MB** |
| Revisit transfer for models | 4.8 MB | **0 B** (immutable + `?v=hash`) |
| Slow 4G: first face visible | 17.2 s (all at once) | **3.7 s** (progressive) |

**Techniques**

- **Drawing:** shared texture and material pools, plus one `BatchedMesh` per material and instanced cards.
- **Loading:** at most 6 parallel loads, in table order. Requests are identical for every card, so loading behaviour reveals nothing about the target.
- **Recovery:** limited retries with a *Reload* button, and recovery after WebGL context loss.
- **Memory:** a small LRU cache for close-up models.

---

## 🌍 Turkish & Russian

<p align="center">
  <img src="docs/media/tr-ru.jpg" alt="The same table in Turkish and in Russian" width="70%">
</p>

- **Coverage:** every visible string, page title and screen-reader label is translated. So are all **240 character names**, in established Cyrillic spellings (Barış → Барыш, Can → Джан, Ece → Эдже, Gül → Гюль).
- **Switcher:** a fixed corner switch on every screen. The choice is stored in a cookie, so the server renders the right language from the first byte.
- **Invites:** an invite link carries the host's language.
- **Tests:** an end-to-end test walks every screen in Russian on Chromium and WebKit and fails if a single Latin letter remains.

---

## ✅ Quality gate — `pnpm verify:release`

One command runs **13 automated steps**. A missing precondition never counts as a pass.

```mermaid
flowchart LR
    s1["Rules · types · lint<br/>unit tests"] --> s2["Catalog &<br/>10k-hand deal"] --> s3["3D integrity<br/>& licences"] --> s4["Publish models<br/>(SHA-256)"] --> s5["DB races<br/>& idempotency"]
    s5 --> s6["Production build"] --> s7["Bundle scan<br/>no debug · no secrets"] --> s8["Log scan<br/>no invite · cookie · target"] --> s9["Maintenance mode<br/>& cron cleanup"]
    s9 --> s10["Chromium + WebKit<br/>× 4 screen sizes"] --> s11["Lab: GPU budget,<br/>context loss, bad GLB"] --> s12["Dependency audit"]
    classDef g fill:#103D40,stroke:#FFCA64,color:#FFF5E1;
    class s1,s2,s3,s4,s5,s6,s7,s8,s9,s10,s11,s12 g;
```

**End-to-end scenarios**

- Full games up to a double rematch: correct and wrong guesses, one card left, all cards closed, reopen, cancel a guess, cancelled tap, focus loss and screen lock.
- Abuse and failure cases: third visitor, simultaneous joins, used invites, foreign rooms, wrong-turn moves, malformed bodies, conflicting idempotency keys, expired rooms, catalog version changes, and a tab closed mid-handoff.

**Still manual**

These are tracked separately and never counted as passes:

- real-phone checks,
- human visual sign-off,
- the live smoke test (`tools/yayin/canli-duman.mjs`).

---

## 🧰 Tech stack

<p align="center">
  <img src="https://skillicons.dev/icons?i=nuxtjs,vue,ts,threejs,vite,nodejs,pnpm,postgres,vercel,blender,docker&perline=11" alt="Nuxt, Vue, TypeScript, Three.js, Vite, Node.js, pnpm, PostgreSQL, Vercel, Blender, Docker">
</p>

| Layer | Technology |
|---|---|
| **App** | <img src="https://img.shields.io/badge/Nuxt-4.7-00DC82?logo=nuxt&logoColor=white" alt="Nuxt"> <img src="https://img.shields.io/badge/Vue-3.5-4FC08D?logo=vuedotjs&logoColor=white" alt="Vue"> <img src="https://img.shields.io/badge/TypeScript-6%20strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript"> <img src="https://img.shields.io/badge/Nitro-2.14-F15A24" alt="Nitro"> <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite"> |
| **3D** | <img src="https://img.shields.io/badge/Three.js-r187-000000?logo=threedotjs&logoColor=white" alt="Three.js"> <img src="https://img.shields.io/badge/WebGL-2-990000?logo=webgl&logoColor=white" alt="WebGL2"> <img src="https://img.shields.io/badge/glTF-meshopt-87C540?logo=khronosgroup&logoColor=white" alt="glTF"> GLTFLoader, Meshopt decoder, BatchedMesh, PMREM room environment |
| **Data** | <img src="https://img.shields.io/badge/Neon-Postgres%2018-00E599?logo=postgresql&logoColor=white" alt="Neon"> <img src="https://img.shields.io/badge/Drizzle-0.45-C5F74F?logo=drizzle&logoColor=black" alt="Drizzle"> `pg` 8: pooled connections, row-level locking, idempotent commands |
| **Hosting** | <img src="https://img.shields.io/badge/Vercel-fra1-000000?logo=vercel&logoColor=white" alt="Vercel"> serverless function, edge CDN, daily cron |
| **Asset pipeline** | <img src="https://img.shields.io/badge/Blender-5.3-E87D0D?logo=blender&logoColor=white" alt="Blender"> <img src="https://img.shields.io/badge/MPFB-2.0.18-5A6E7F" alt="MPFB"> <img src="https://img.shields.io/badge/glTF--Transform-4.5-2B7A78" alt="glTF-Transform"> meshoptimizer 1.3, WebP |
| **Testing** | <img src="https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white" alt="Vitest"> <img src="https://img.shields.io/badge/Playwright-1.66-2EAD33" alt="Playwright"> <img src="https://img.shields.io/badge/Docker-Postgres-2496ED?logo=docker&logoColor=white" alt="Docker"> Chromium + WebKit, 4 screen sizes |
| **Tooling** | <img src="https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white" alt="Node"> <img src="https://img.shields.io/badge/pnpm-10-F69220?logo=pnpm&logoColor=white" alt="pnpm"> <img src="https://img.shields.io/badge/ESLint-10-4B32C3?logo=eslint&logoColor=white" alt="ESLint"> `uqr` (on-device QR), Nunito Variable (OFL) |
| **AI pair programming** | <img src="https://img.shields.io/badge/Claude%20Code-Opus%205.5-D97757?logo=claude&logoColor=white" alt="Claude Code"> see [Built with Claude](#-built-with-claude) |

## 🗂️ Repository map

```text
app/            Nuxt app: pages, game screen, 3D scene (game3d/), i18n dictionaries (dil/)
server/         API routes, referee (game/), DB layer (db/), security (guvenlik/), catalog
shared/         Types shared by client & server, Cyrillic name map
tools/          Character pipeline, release verification, performance & live smoke tools
tests/          unit · db · e2e (production build) · lab (dev scenes)
public/modeller Published, content-hashed 3D models (v1)
docs/           Progress reports, decisions, operations, release checklist, media
oyun-plani/     The phased product plan (Turkish)
```

## 🚀 Run it locally

**Prerequisites:** Node 24 (`.nvmrc`), pnpm 10.28 (`corepack enable`). For the database tests you also need Docker (a throw-away Postgres) or any local PostgreSQL.

```bash
git clone https://github.com/gokturkdogan/who-is-it.git
cd who-is-it
pnpm install --frozen-lockfile

cp .env.example .env.local   # fill in your own values (never commit this file)
pnpm db:migrate              # applies the schema to DATABASE_URL_DIRECT

pnpm dev                     # http://localhost:3000  · dev-only lab screens under /lab
```

**Common commands**

| Command | What it does |
|---|---|
| `pnpm dev` | Dev server with hot reload. `/lab/yerel` plays a full local hand with an in-memory referee. |
| `pnpm build && node .output/server/index.mjs` | Production build and server |
| `pnpm check` | Lint + typecheck + unit tests |
| `pnpm test:db` | Postgres race and idempotency tests (`DATABASE_URL_TEST`, local only) |
| `pnpm test:e2e` | Production-build E2E on Chromium + WebKit, four screen sizes |
| `pnpm test:lab` | 3D scene scenarios: GPU budget, context loss, broken GLB |
| `pnpm verify:release` | The full automated release gate (13 steps) |
| `pnpm models:publish -- --hedef public` | Re-publishes the 1,000 GLBs + 512 textures, SHA-256 checked against the manifest |
| `node tools/yayin/canli-duman.mjs https://…` | Live smoke test against a deployed URL (cleans up its own rooms) |

> 🧊 Rebuilding the 500 characters needs Blender 5.3 and MPFB; see [`docs/isletim.md`](docs/isletim.md).
> 📘 The full command list and the phase workflow (in Turkish) are in [`docs/GELISTIRICI.md`](docs/GELISTIRICI.md).

## 📍 Project status

| | Area | State |
|---|---|---|
| 🟢 | **Live** | **[who-is-it-seven.vercel.app](https://who-is-it-seven.vercel.app)**. Live smoke test 6/6 on Chromium + WebKit, 0 missing models, 0 CSP violations. |
| 🟢 | **Release gate** | `pnpm verify:release`: 13/13 automated steps |
| 🟢 | **Gameplay** | Rooms, QR invites, 3D table, inspect, secret peek, guess, rematch, reconnect and reload safety |
| 🟢 | **Languages** | Turkish and Russian, with all 240 names in Cyrillic |
| 🟢 | **Operations** | Maintenance mode, daily cleanup cron, instant rollback, read-only metrics |
| 🟡 | **Real devices** | Hands-on test with two phones (iOS Safari + Android Chrome) pending |
| 🟡 | **Review** | Native-speaker review of the Russian text; human visual sign-off of all 500 faces |
| ⚪ | **Ideas** | KTX2 texture compression, more languages, a least-privilege DB role |

**Roadmap of the build (phases 00 → 13):** foundations → 3D portrait lab → catalog & dealer → referee & privacy → touch 3D table & local play → Neon Postgres & concurrency → invites & player API → two-phone reliability → 500 characters → face distinctness & art review → mobile performance → integrity & release gate → preview → **Russian (12.2)** → production.

## 👤 Developer

<table>
<tr>
<td width="96"><a href="https://github.com/gokturkdogan"><img src="https://github.com/gokturkdogan.png" width="88" alt="Göktürk Doğan"></a></td>
<td>

**Göktürk Doğan**: product idea, game design, direction and every release decision.<br>
<a href="https://github.com/gokturkdogan"><img alt="GitHub" src="https://img.shields.io/badge/GitHub-gokturkdogan-181717?logo=github&logoColor=white"></a>

</td>
</tr>
</table>

## 🤖 Built with Claude

<p>
  <img alt="Claude Code" src="https://img.shields.io/badge/Claude%20Code-AI%20pair%20programmer-D97757?style=for-the-badge&logo=claude&logoColor=white">
  <img alt="Anthropic" src="https://img.shields.io/badge/by-Anthropic-191919?style=for-the-badge&logo=anthropic&logoColor=white">
</p>

This project was built **phase by phase together with [Claude Code](https://claude.com/claude-code)** (Claude Opus 5.5) as an AI pair programmer, under the developer's direction.

**How the work was split**

- 🧭 **Plan first.** The product contract and 14 phases live in [`oyun-plani/`](oyun-plani/). Each phase was run with a single command (`/kim-sakli NN`) and implemented only that phase.
- 🧾 **Evidence over claims.** Every phase ends with a report in [`docs/ilerleme/`](docs/ilerleme/): results, evidence files, and what is still missing. Simulated, lab and real-device results are reported separately and never counted as one another.
- 🛡️ **Guard rails.** The project instructions ([`CLAUDE.md`](CLAUDE.md), [`.claude/rules/`](.claude/rules/)) forbid committing, pushing, publishing or spending without explicit permission, printing secrets, or loosening tests.
- 👀 **Human in the loop.** Design choices, the database setup, the Vercel deployment and every push to production were decided by the developer.

**What Claude did**

- Wrote the application code, the Blender character pipeline and the test suites.
- Visually reviewed all 500 faces on 25 sheets.
- Ran the measurements and wrote the documentation, including this README.

## 📜 Credits & licences

- **3D base assets:** [MakeHuman](http://www.makehumancommunity.org/) system assets via MPFB, **CC0**. Project-made parts (beards, curly hair, turtlenecks, glasses, earrings) are recorded per part in [`docs/varliklar.md`](docs/varliklar.md) and the model manifest.
- **Font:** Nunito Variable, **OFL-1.1**.
- **Dependencies:** MIT / ISC / Apache-2.0 / BSD family; see `pnpm licenses list --prod`.

<p align="center"><img src="docs/media/banner.svg" width="60%" alt=""></p>
<p align="center"><sub>Made with ☕, 🧊 Blender and 🤖 Claude · every claim above is backed by an evidence file in <code>docs/ilerleme/</code></sub></p>
