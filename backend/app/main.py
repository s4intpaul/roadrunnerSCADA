import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.connections import ConnectionManager
from app.simulation import SimulationEngine

logging.basicConfig(level=logging.INFO)
simulation = SimulationEngine()
connections = ConnectionManager(simulation)


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield


app = FastAPI(title="Fleet Intelligence Console API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/api/v1/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "fleet-api", "phase": "1"}


@app.get("/api/v1/status")
async def connection_status():
    return connections.status()


@app.get("/api/v1/telemetry")
async def telemetry_snapshot():
    return simulation.snapshot()


@app.websocket("/api/v1/stream")
async def telemetry_stream(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        async for snapshot in connections.stream():
            await websocket.send_json(snapshot.model_dump(mode="json"))
    except WebSocketDisconnect:
        logging.info("Telemetry client disconnected")