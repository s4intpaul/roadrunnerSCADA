# Fleet Intelligence & Resilience Console

Phase 1 foundation for a standalone fleet-monitoring console. It runs a local React/TypeScript frontend and FastAPI backend, with a five-robot simulation publishing typed telemetry over REST and WebSocket.

## Phase 1 structure

```text
contracts/telemetry.v1.schema.json   Shared JSON Schema boundary
backend/app/schemas.py               Pydantic telemetry models
backend/app/simulation.py            Synthetic five-robot telemetry source
backend/app/connections.py           Common source and stream manager
backend/app/main.py                  FastAPI health, snapshot and stream routes
frontend/src/types.ts                Matching TypeScript interfaces
frontend/src/App.tsx                 Overview, robot telemetry, map and connectivity
```

## Interfaces and telemetry

- `GET /api/v1/health` reports service readiness.
- `GET /api/v1/status` reports the active source and stream state.
- `GET /api/v1/telemetry` returns one current `TelemetryEnvelope` snapshot.
- `WS /api/v1/stream` publishes the same envelope once per second.

The v1 envelope contains `schema_version`, `source`, `generated_at`, fleet summary counts and robot records. Robot records include stable IDs, capabilities, operating/trust states, local position and velocity, battery, sensor confidence/health, drive/gripper health, communication latency and task progress. `contracts/telemetry.v1.schema.json` is the transport contract; Python validates it through Pydantic and the frontend mirrors it in TypeScript. `source` is `simulation` today; `ros2` is reserved for the later adapter.

## Requirements

- Python 3.11 or newer
- Node.js 20 or newer and npm

## Phase 1 dependencies

- Frontend: React 19, TypeScript, Vite 6, Tailwind CSS 4 and Lucide React.
- Backend: FastAPI, Uvicorn and Pydantic 2.
- No database, ROS 2 client or Foxglove package is included yet; these belong to later persistence and integration milestones.

## Run locally

In one PowerShell terminal:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://127.0.0.1:5173. Backend readiness is at http://127.0.0.1:8000/api/v1/health. Set `VITE_API_BASE_URL` before starting Vite to use a different backend origin; it defaults to `http://127.0.0.1:8000`.

For example, if port 8000 is unavailable, run Uvicorn on port 8765 and set `$env:VITE_API_BASE_URL = 'http://127.0.0.1:8765'` in the frontend terminal before `npm run dev`.

The frontend reconnects to `/api/v1/stream` automatically every two seconds after a disconnect. The `Reconnect stream` control recreates that browser connection. Simulation values are synthetic and are not validated failure probabilities or real robot readings.

## Implemented and deferred

Implemented: evolving synthetic positions, battery and task readings for five distinct robot profiles; REST snapshots; a one-second WebSocket stream; Pydantic validation; connection status and reconnection UI; robot telemetry table; relative simulated map.

Not implemented: live ROS 2/Foxglove connections, topic configuration, persistence, anomaly or prediction logic, failure isolation, quarantine, task reassignment, authentication, or robot command transmission. The app has no robot command endpoint. Intelligence and intervention modules are visibly marked planned.

## Remaining milestones

1. **Phase 2 — Fleet monitoring:** richer robot history, telemetry processing, map layers, configurable sites and persistent overview metrics.
2. **Phase 3 — Intelligence:** deterministic anomaly detection, contextual risk assessment, evidence-backed predictions, confidence/uncertainty and recommendations distinguished from validated probabilities.
3. **Phase 4 — Resilience:** subsystem isolation, trust-state transitions, capability/safety-aware unfinished-task reassignment, recovery monitoring and objective verification.
4. **Phase 5 — Integration:** configurable Foxglove WebSocket bridge, ROS 2 topic mappings and availability diagnostics, live transforms/odometry, reconnect health and private-bridge deployment guidance.
5. **Phase 6 — Security:** authenticated identities, least-privilege authorization, suspicious/unauthorized behavior monitoring, audited safety controls and explicit approval for high-risk actions.
6. **Hardening across phases:** SQLite history, structured logs, schema compatibility tests, operational metrics, fleet-size/load tests (1, 10, 50, 100), and false-isolation/calibration evaluation.