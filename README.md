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

## 🎲 How it plays

```mermaid
flowchart LR
    C["📚 <b>500</b><br/>characters"] -->|"🎲 crypto RNG"| P["🎯 <b>200</b><br/>candidates"]
    P --> A["📱 Player A<br/><b>20</b> cards"]
    P --> B["📱 Player B<br/><b>20</b> cards"]
    A <-.->|"🗣️ ask out loud"| B
    A -->|"🃏 close · pass turn"| R{{"⚖️ Server referee"}}
    B -->|"🎯 guess"| R
    R -->|"🏆 result · 🔁 rematch"| W(["🎉 Winner"])
    classDef dark fill:#103D40,stroke:#FFCA64,color:#FFF5E1;
    classDef ivory fill:#FFF5E1,stroke:#103D40,color:#122C30;
    classDef coral fill:#F16C50,stroke:#122C30,color:#122C30;
    class C,P dark; class A,B ivory; class R,W coral;
```

Two **disjoint** tables (40 faces per hand), feature quotas so a question like *"glasses?"* always splits the table, and no duplicate names. The catalog, the shortlist and the opponent's secret never reach the phone; every move is one row-locked, exactly-once transaction.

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

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph PH["📱 Phone"]
        direction TB
        UI["🖥️ Nuxt 4 · Vue 3<br/>TR · RU"]
        GL["🧊 Three.js<br/>WebGL2 · BatchedMesh"]
    end
    subgraph VC["▲ Vercel · fra1"]
        direction TB
        FN["⚙️ Nitro<br/>referee · API · SSR"]
        CDN["🌐 Edge CDN<br/>3D models · immutable"]
    end
    DB[("🐘 Neon<br/>Postgres")]
    OFF["💻 Blender + MPFB<br/>offline pipeline"]
    UI ==>|"HTTPS · __Host- cookie"| FN
    GL ==>|"GLB · WebP"| CDN
    FN ==>|"transactions"| DB
    OFF -.->|"publish · SHA-256"| CDN
    classDef node fill:#FFF5E1,stroke:#103D40,stroke-width:2px,color:#122C30;
    classDef data fill:#00E599,stroke:#103D40,stroke-width:2px,color:#122C30;
    classDef off fill:#FFCA64,stroke:#122C30,color:#122C30;
    class UI,GL,FN,CDN node; class DB data; class OFF off;
    style PH fill:#103D40,stroke:#FFCA64,color:#FFF5E1
    style VC fill:#122C30,stroke:#F16C50,color:#FFF5E1
```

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

📘 Commands, local setup and the phase workflow (Turkish): [`docs/GELISTIRICI.md`](docs/GELISTIRICI.md)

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

- 🧭 **Plan first:** 14 phases in [`oyun-plani/`](oyun-plani/), each run with one command (`/kim-sakli NN`).
- 🧾 **Evidence over claims:** every phase ends with a report in [`docs/ilerleme/`](docs/ilerleme/).
- 🛡️ **Guard rails:** [`CLAUDE.md`](CLAUDE.md) forbids committing, publishing or spending without permission, printing secrets or loosening tests.
- 👀 **Human in the loop:** design, database, deployment and every production push were the developer's decisions. Claude wrote the code, the 3D pipeline and the tests, and reviewed all 500 faces.

## 📜 Credits & licences

- **3D base assets:** [MakeHuman](http://www.makehumancommunity.org/) system assets via MPFB, **CC0**. Project-made parts (beards, curly hair, turtlenecks, glasses, earrings) are recorded per part in [`docs/varliklar.md`](docs/varliklar.md) and the model manifest.
- **Font:** Nunito Variable, **OFL-1.1**.
- **Dependencies:** MIT / ISC / Apache-2.0 / BSD family; see `pnpm licenses list --prod`.

<p align="center"><img src="docs/media/banner.svg" width="60%" alt=""></p>
<p align="center"><sub>Made with ☕, 🧊 Blender and 🤖 Claude · every claim above is backed by an evidence file in <code>docs/ilerleme/</code></sub></p>
