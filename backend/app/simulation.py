import math
import time
from datetime import datetime, timezone

from app.schemas import (
    ActuatorHealth,
    Communication,
    FleetSummary,
    Position,
    RobotTelemetry,
    SensorHealth,
    TaskProgress,
    TelemetryEnvelope,
)


class SimulationEngine:
    """Produces deterministic, evolving demo telemetry; it does not control robots."""

    def __init__(self) -> None:
        self.started_at = time.monotonic()
        self.profiles = [
            ("AMR-01", "North route", ["collection", "transport"], 83.0, 0.12, 0.15, 8, 18),
            ("AMR-02", "Sorting loop", ["sorting", "transport"], 67.0, 0.40, 0.30, 13, 18),
            ("AMR-03", "Collection zone C", ["collection"], 54.0, 0.70, 0.20, 5, 16),
            ("AMR-04", "South route", ["collection", "sorting"], 92.0, 0.22, 0.72, 16, 20),
            ("AMR-05", "Charging standby", ["charging", "transport"], 38.0, 0.58, 0.78, 3, 14),
        ]

    def snapshot(self) -> TelemetryEnvelope:
        elapsed = time.monotonic() - self.started_at
        robots: list[RobotTelemetry] = []

        for index, (robot_id, label, capabilities, initial_battery, center_x, center_y, done, total) in enumerate(self.profiles):
            phase = elapsed * (0.12 + index * 0.015) + index * 1.25
            x = max(0.04, min(0.96, center_x + math.sin(phase) * 0.065))
            y = max(0.06, min(0.94, center_y + math.cos(phase * 0.8) * 0.06))
            battery = max(10.0, initial_battery - elapsed * (0.012 + index * 0.001))
            is_charging = index == 4
            progress = min(99.0, done / total * 100 + (elapsed * 0.22 if index != 4 else 0))
            task_done = 0 if is_charging else min(total, int(progress * total / 100))
            robots.append(
                RobotTelemetry(
                    robot_id=robot_id,
                    label=label,
                    capabilities=capabilities,
                    state="charging" if is_charging else ("working" if index != 4 else "idle"),
                    trust_state="healthy",
                    position=Position(x=x, y=y, heading_rad=(phase % (2 * math.pi))),
                    velocity_mps=0.0 if is_charging else round(0.35 + (index % 3) * 0.12, 2),
                    battery_pct=round(battery, 1),
                    sensors=SensorHealth(health_pct=98.0 - (index % 2), confidence_pct=96.0 - index),
                    actuators=ActuatorHealth(drive="nominal", gripper="nominal"),
                    communication=Communication(connected=True, latency_ms=round(18 + (index * 7) + math.sin(phase) * 2, 1)),
                    task=TaskProgress(
                        task_id=None if is_charging else f"COL-{index + 21:03d}",
                        kind="charging" if is_charging else "collection",
                        progress_pct=0.0 if is_charging else round(progress, 1),
                        completed=task_done,
                        total=0 if is_charging else total,
                    ),
                )
            )

        tasks_completed = sum(robot.task.completed for robot in robots)
        tasks_total = sum(robot.task.total for robot in robots)
        summary = FleetSummary(
            robot_count=len(robots),
            healthy_count=len(robots),
            degraded_count=0,
            offline_count=0,
            average_battery_pct=round(sum(robot.battery_pct for robot in robots) / len(robots), 1),
            tasks_completed=tasks_completed,
            tasks_total=tasks_total,
        )
        return TelemetryEnvelope(
            source="simulation",
            generated_at=datetime.now(timezone.utc),
            fleet=summary,
            robots=robots,
        )