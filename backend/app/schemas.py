from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class FleetSummary(StrictModel):
    robot_count: int = Field(ge=0)
    healthy_count: int = Field(ge=0)
    degraded_count: int = Field(ge=0)
    offline_count: int = Field(ge=0)
    average_battery_pct: float = Field(ge=0, le=100)
    tasks_completed: int = Field(ge=0)
    tasks_total: int = Field(ge=0)


class Position(StrictModel):
    x: float
    y: float
    heading_rad: float


class SensorHealth(StrictModel):
    health_pct: float = Field(ge=0, le=100)
    confidence_pct: float = Field(ge=0, le=100)


class ActuatorHealth(StrictModel):
    drive: Literal["nominal", "degraded", "offline"]
    gripper: Literal["nominal", "degraded", "offline"]


class Communication(StrictModel):
    connected: bool
    latency_ms: float | None = Field(default=None, ge=0)


class TaskProgress(StrictModel):
    task_id: str | None
    kind: Literal["collection", "sorting", "charging", "standby"]
    progress_pct: float = Field(ge=0, le=100)
    completed: int = Field(ge=0)
    total: int = Field(ge=0)


class RobotTelemetry(StrictModel):
    robot_id: str
    label: str
    capabilities: list[Literal["collection", "sorting", "transport", "charging"]]
    state: Literal["working", "idle", "charging", "degraded", "offline"]
    trust_state: Literal["healthy", "degraded", "quarantined", "offline"]
    position: Position
    velocity_mps: float = Field(ge=0)
    battery_pct: float = Field(ge=0, le=100)
    sensors: SensorHealth
    actuators: ActuatorHealth
    communication: Communication
    task: TaskProgress


class TelemetryEnvelope(StrictModel):
    schema_version: Literal["1.0"] = "1.0"
    source: Literal["simulation", "ros2"]
    generated_at: datetime
    fleet: FleetSummary
    robots: list[RobotTelemetry]


class ConnectionStatus(StrictModel):
    state: Literal["connected", "connecting", "disconnected", "error"]
    source: Literal["simulation", "ros2"]
    detail: str
    updated_at: datetime