import asyncio
import logging
from collections.abc import AsyncIterator

from app.schemas import ConnectionStatus, TelemetryEnvelope
from app.simulation import SimulationEngine

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Owns the active telemetry source and streams its common data contract."""

    def __init__(self, simulation: SimulationEngine, interval_seconds: float = 1.0) -> None:
        self.simulation = simulation
        self.interval_seconds = interval_seconds
        self._active_streams = 0

    def status(self) -> ConnectionStatus:
        from datetime import datetime, timezone

        return ConnectionStatus(
            state="connected" if self._active_streams else "disconnected",
            source="simulation",
            detail="Synthetic fleet stream active" if self._active_streams else "Waiting for a telemetry client",
            updated_at=datetime.now(timezone.utc),
        )

    async def stream(self) -> AsyncIterator[TelemetryEnvelope]:
        self._active_streams += 1
        try:
            while True:
                yield self.simulation.snapshot()
                await asyncio.sleep(self.interval_seconds)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Telemetry stream failed")
            raise
        finally:
            self._active_streams -= 1