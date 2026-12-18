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

| Layer | Technology |
|---|---|
| App | **Nuxt 4.7** · **Vue 3.5** · **TypeScript 6** (strict) · Nitro 2.14 |
| 3D | **Three.js r187**: GLTFLoader, Meshopt decoder, BatchedMesh, PMREM room environment |
| Data | **Neon Postgres 18** · Drizzle ORM 0.45 · `pg` 8 (pooled, row-level locking) |
| Hosting | **Vercel** (`fra1`): serverless function, edge CDN, daily cron |
| Asset pipeline | **Blender 5.3** + **MPFB 2.0.18** · glTF-Transform 4.5 · meshoptimizer 1.3 · WebP |
| Testing | **Vitest 5** · **Playwright 1.66** (Chromium + WebKit) · Docker Postgres for isolated DB tests |
| Misc | `uqr` (on-device QR) · Nunito Variable (OFL) · pnpm 10 · Node 24 |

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

```bash
pnpm install
pnpm dev                     # http://localhost:3000  (lab screens under /lab)
pnpm check                   # lint + typecheck + unit tests
pnpm verify:release          # the full automated release gate (needs local Postgres)
```

Rebuilding the 500 characters needs Blender 5.3 and MPFB; see [`docs/isletim.md`](docs/isletim.md).

## 📍 Status

| | |
|---|---|
| 🟢 Live | **[who-is-it-seven.vercel.app](https://who-is-it-seven.vercel.app)**. The live smoke test passes 6/6 on Chromium and WebKit, with 0 missing models. |
| 🟢 Automated gate | `verify:release` 13/13 |
| 🟡 Pending | Hands-on test with two real phones (iOS Safari + Android Chrome), native-speaker review of the Russian text, human visual sign-off of all 500 faces |

<p align="center"><sub>Built phase by phase (00 → 13). Every claim above is backed by an evidence file in <code>docs/ilerleme/</code>.</sub></p>
