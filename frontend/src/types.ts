export type RobotState = 'working' | 'idle' | 'charging' | 'degraded' | 'offline'
export type TrustState = 'healthy' | 'degraded' | 'quarantined' | 'offline'

export interface RobotTelemetry {
  robot_id: string
  label: string
  capabilities: ('collection' | 'sorting' | 'transport' | 'charging')[]
  state: RobotState
  trust_state: TrustState
  position: { x: number; y: number; heading_rad: number }
  velocity_mps: number
  battery_pct: number
  sensors: { health_pct: number; confidence_pct: number }
  actuators: { drive: 'nominal' | 'degraded' | 'offline'; gripper: 'nominal' | 'degraded' | 'offline' }
  communication: { connected: boolean; latency_ms: number | null }
  task: {
    task_id: string | null
    kind: 'collection' | 'sorting' | 'charging' | 'standby'
    progress_pct: number
    completed: number
    total: number
  }
}

export interface TelemetryEnvelope {
  schema_version: '1.0'
  source: 'simulation' | 'ros2'
  generated_at: string
  fleet: {
    robot_count: number
    healthy_count: number
    degraded_count: number
    offline_count: number
    average_battery_pct: number
    tasks_completed: number
    tasks_total: number
  }
  robots: RobotTelemetry[]
}

export interface ConnectionStatus {
  state: 'connected' | 'connecting' | 'disconnected' | 'error'
  source: 'simulation' | 'ros2'
  detail: string
  updated_at: string
}