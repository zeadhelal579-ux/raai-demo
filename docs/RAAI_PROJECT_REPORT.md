# Raa'i (راعي) — Project Report & Frontend Brief

> **Purpose of this file:** a self-contained briefing. If you (human or AI) only ever read this one file, you should walk away understanding what Raa'i is, how the whole system fits together, what the frontend web layer specifically does, what's still unresolved, and what to do next. For full technical depth, this file points to `RAAI_FRONTEND_WEB_ARCHITECTURE.md` and the original team docs (`01`–`09`) it was built from.

> **Status update (Phase P9, after the UI/UX overhaul).** The three web apps described below were merged into **one application, `apps/web`**, with four workspaces — Vet, Farm, Research, Admin — chosen from a top navigation bar, rebuilt on a dark design system, and verified with a Playwright + axe gate. Sections 4 and 6 are rewritten accordingly. Section 5's open items still stand, and the overhaul added many more `⚠ PROPOSED` backend endpoints that Mahmoud and Ahmed must confirm (see `RAAI_FRONTEND_WEB_ARCHITECTURE.md` §5). What each phase did, with the commands run, is in `IMPLEMENTATION_NOTES.md`.

---

## 1. Project Brief & Core Idea

**Raa'i** (Arabic: راعي, "shepherd/herder") is an AI-driven livestock monitoring platform being built for farms — initially targeting College of Agriculture research farms, with an eye toward production use on commercial farms later.

**What it does:**
- Watches livestock via farm cameras and automatically estimates each animal's **weight** without a scale.
- Detects early signs of **disease** (lameness, skin lesions, eye/nose discharge, bloat, poor body condition) and routes moderate/severe cases to a vet.
- Gives farm staff, vets, and researchers dashboards to monitor herd health and productivity over time.
- Collects and labels the video/image data it captures to keep retraining and improving its own models.

**Why edge-first matters:** farms often have unreliable or no internet. So the heavy AI work (detecting animals, estimating pose/weight, spotting disease) happens locally on a small computer at the farm ("the edge node"), and only lightweight results sync to the cloud when a connection is available. The system needs to keep working for days if the internet drops.

**Core design principles** (from the team's system overview):
1. Edge-first & offline-capable — the edge node runs autonomously for days.
2. Minimal footprint — AI inference is optimized in C++/ONNX to run on modest hardware (Raspberry Pi 5 up to a mini PC).
3. Language optimization — C++ for inference, C# (.NET 8) for all backend logic (edge and cloud), Python narrowed to just ML training and LLM serving.
4. Veterinary-grade auditing — every label change, vet note, and LLM suggestion is versioned and traceable.
5. Secure by design — zero-trust: edge devices authenticate with API keys/mTLS, users with JWT, everything encrypted in transit.

---

## 2. The Whole System, in One Picture

```
FARM (Edge Node)                                    CLOUD
─────────────────                                   ─────
IP Cameras                                          Load Balancer
   │ RTSP                                               │
   ▼                                                    ▼
C++ Inference Engine (ONNX)          HTTPS/TLS     Cloud API (ASP.NET Core 8, x2)
  YOLOv8 detect → pose/seg/depth  ───(sync)────▶       │
  → feature fusion → XGBoost weight                    ├── PostgreSQL 16 (primary + replica)
   │ IPC                                                ├── S3 / MinIO (images)
   ▼                                                    ├── Redis (cache)
C# .NET 8 Edge Core + Minimal API                       └── RabbitMQ → C# Workers → Python LLM Service (Gemma)
   │                    │
   ▼                    ▼
SQLite (local)     Sync Agent ──uploads──▶ S3, POSTs JSON ──▶ Cloud API
   │
   ▼
Local Web UI (React) + Mobile App (React Native, local or cloud mode)

CLOUD CLIENT: one React app (apps/web) with Vet · Farm · Research · Admin workspaces — talks to the Cloud API only
```

**Team ownership:**

| Person | Owns |
|---|---|
| **Farouq** — AI/ML Lead | Model training, ONNX export, LLM labeling service, disease detection R&D, feature-engineering spec |
| **Ahmed** — Backend Lead | C++ inference engine, Docker/CI-CD, co-owns Cloud API sync/device endpoints |
| **Mahmoud** — .NET Developer | Edge API, Sync Agent, database layer (SQLite + PostgreSQL via EF Core), JWT/RBAC auth |
| **Ziad** — Frontend Lead | React Native mobile app, web dashboards (original spec), UI/UX design |
| **Zead (you)** | Architectural coordination across all of the above; currently deep-diving the **frontend web** layer specifically |

---

## 3. How It Works, End to End

1. A camera on the farm streams video (RTSP) to the edge node.
2. The C++ inference engine detects each animal (YOLOv8), then branches into pose estimation (9 keypoints), segmentation (body mask/area), and depth estimation — fuses these into a feature vector (with a PCA-reduced embedding), and only predicts weight when the animal is standing in a clean side-view; otherwise it's rejected with a reason.
3. In parallel, a disease-detection module scores body condition, gait (lameness), skin, eyes/nose, and bloat risk on the same frame; an LLM cross-checks ambiguous cases and moderate/severe findings get flagged for a vet.
4. Results are written to local SQLite; a **Smart Capture Agent** decides which raw frames are worth keeping for future training (health anomalies and edge cases are prioritized over routine frames).
5. A background **Sync Agent** periodically batches unsynced records, uploads any new images to S3, and POSTs a JSON payload to the Cloud API, which inserts everything into PostgreSQL and — for newly captured images — kicks off a labeling job on RabbitMQ.
6. In the cloud, an LLM pre-assessment pipeline scores each new image's quality and plausibility and auto-routes it: auto-reject, auto-label, or send to a human labeler. Vets do a final health-verification pass; approved records join a "gold dataset" that eventually triggers model retraining.
7. Vets, farm managers, and researchers see all of this through one web app with four workspaces (Vet, Farm, Research, Admin) and a mobile app — the subject of the next section.

---

## 4. Frontend Web — Scope of This Work

This report's focus (and the companion `RAAI_FRONTEND_WEB_ARCHITECTURE.md`) is the **web** side only: **one application, `apps/web`**, with four workspaces selected from a top navigation bar — **Vet**, **Farm** (the Vet herd pages, read-only for everyone), **Research** and **Admin** (pages proposed by the frontend, still without a formal owner or backend). The mobile app is a separate, already-documented piece (`06_ZIAD_ARCHITECTURE.md`).

**Key facts about the web layer:**
- The app talks **only to the Cloud API** (never directly to an edge device) — confirmed by the master system diagram.
- Stack: React 18 + TypeScript + Vite, Zustand (client state) + React Query (server state), Tailwind CSS 4 with one dark token file, Radix primitives, i18next for Arabic/English + RTL with Latin digits.
- Monorepo: `apps/web` plus `packages/ui`, `api-client`, `types`, `i18n`, `mocks`, `config`.
- Auth: JWT bearer tokens; workspace and action access follow the role (ADMIN / VET / RESEARCHER / FARMER) through one `useCapabilities()` hook.
- The Vet workspace is the herd-health product: Dashboard (herd health and today's vitals), Screen (camera view with per-cow overlay, live or recorded), Health alerts (the vet-confirmation queue), Cows (registry and profiles), Predictions (the per-cow daily vitals log), Reports (every report and alert: print, PDF, CSV, share, save), Farms and Devices.
- The only annotation tool is the Research workspace's **Labeling tool**, which implements the human-review stage of the data-collection pipeline.
- Everything runs with no backend through an MSW mock API; `?mockError=<resource>` shows every error state.

Page-level detail and the verification gate are in `RAAI_FRONTEND_WEB_ARCHITECTURE.md` and `RAAI_UI_OVERHAUL_SPEC.md`.

---

## 5. Current Status: What's Decided vs. What's Open

| Decided ✅ | Open / needs a decision ⚠ |
|---|---|
| Overall edge-cloud topology and tech stack per layer | JSON casing convention (snake_case vs camelCase) isn't consistent across backend example payloads |
| Web apps talk only to Cloud API, mobile talks to both | RBAC role naming mismatch: `FARMER` vs `farm_operator` across two docs |
| React + Vite + Zustand + React Query for all web/mobile frontends | Admin Panel has no formal owner, page spec, or backend endpoints beyond device registration |
| RBAC matrix (who can do what) | Research Portal's Model Registry/Experiments/Analytics pages have no backend routes defined yet |
| Data-collection → LLM pre-label → human review → retrain pipeline | No real-time (WebSocket/SignalR) channel is specified for the cloud-side dashboards, only implied by diagrams |
| Disease-detection priority order (P1 Body Condition → P5 Bloat) | Three different LLM services produce three slightly different JSON shapes for what look like equivalent health/weight checks |
| Design tokens (colors, type, spacing) for the UI | PCA embedding dimensionality disagrees between the ML spec (2048→64) and the pipeline diagram (128→32) |
| Auth model: API keys for edge devices, JWT for users | Two farm personas (Worker/Manager) exist in the UX doc but map to a single `FARMER` backend role |

---

## 6. Next Steps

**Frontend:**
1. Choose the hosting target (CloudFront or Vercel) and wire the deploy: `cd-web-deploy.yml` already builds and verifies the single app, but its publish steps only run once `WEB_DEPLOY_S3_BUCKET` is set and have never been run against a real account.
2. A human pass that automation cannot do: video playback, print preview, touch dragging in the Labeling tool, Safari, and a native review of the Arabic copy.

**Cross-team:**
3. Align with Ahmed/Mahmoud on JSON casing and the `FARMER`/`farm_operator` naming, and confirm the real-time protocol (a SignalR hub is assumed).
4. Confirm the proposed endpoints the overhaul added (cows, vitals, alert decisions, cameras and servers, screen clips and overlays, reports, `me`, labeling, analytics, admin) — Mahmoud and Ahmed.
5. Farouq: separate behavior classes (eating, drinking, standing, walking, lying, sleeping), health levels with alert reasons, per-frame detections with named keypoints and mask polygons, and one canonical LLM output schema. The PCA dimensionality mismatch does not block the UI.
6. Keep this report and the architecture doc updated as each open item gets resolved.

---

## 7. How to Use These Two Documents

- **This file (`RAAI_PROJECT_REPORT.md`)** — read first. Gives the full project context and the current state of frontend work without requiring the original 9 team docs.
- **`RAAI_FRONTEND_WEB_ARCHITECTURE.md`** — read second, for implementation detail: exact API routes per page, TypeScript interfaces, design-token CSS, component list, and the full cross-team compatibility checklist.
- Together, these two files plus the original `01`–`09` docs and the 8 Eraser.io diagrams are the complete picture of Raa'i as of this writing. Anyone picking up frontend web work — human or AI — should be able to start from just these two files.
