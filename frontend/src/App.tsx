import { useEffect, useState, type ReactNode } from 'react'
import {
  Activity, AlertTriangle, BatteryCharging, Check, ChevronRight, Clock3,
  Crosshair, Gauge, Map as MapIcon, Radio, RefreshCw, Router, ShieldCheck,
  Sparkles, Truck, Wifi, WifiOff,
} from 'lucide-react'
import type { RobotTelemetry, TelemetryEnvelope } from './types'

type View = 'overview' | 'robots' | 'map' | 'connection'
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000').replace(/\/$/, '')
const WS_BASE = API_BASE.replace(/^http/, 'ws')
const navigation: { id: View; label: string; icon: typeof Gauge }[] = [
  { id: 'overview', label: 'Overview', icon: Gauge },
  { id: 'robots', label: 'Robot telemetry', icon: Truck },
  { id: 'map', label: 'Fleet map', icon: MapIcon },
  { id: 'connection', label: 'Connection', icon: Router },
]

function clock(value: string | null) {
  return value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '--:--:--'
}

function App() {
  const [view, setView] = useState<View>('overview')
  const [snapshot, setSnapshot] = useState<TelemetryEnvelope | null>(null)
  const [state, setState] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('connecting')
  const [lastMessageAt, setLastMessageAt] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [reconnectKey, setReconnectKey] = useState(0)

  useEffect(() => {
    let disposed = false
    let retryTimer: number | undefined
    let socket: WebSocket
    const connect = () => {
      if (disposed) return
      setState('connecting')
      setError('')
      socket = new WebSocket(`${WS_BASE}/api/v1/stream`)
      socket.onopen = () => setState('connected')
      socket.onmessage = ({ data }) => {
        try {
          setSnapshot(JSON.parse(data) as TelemetryEnvelope)
          setLastMessageAt(new Date().toISOString())
          setError('')
        } catch {
          setError('Received telemetry could not be read.')
        }
      }
      socket.onerror = () => {
        setState('error')
        setError('Cannot reach the telemetry stream. Retrying automatically.')
      }
      socket.onclose = () => {
        if (!disposed) {
          setState((current) => current === 'error' ? 'error' : 'disconnected')
          retryTimer = window.setTimeout(connect, 2000)
        }
      }
    }
    connect()
    return () => {
      disposed = true
      window.clearTimeout(retryTimer)
      socket?.close()
    }
  }, [reconnectKey])

  const fleet = snapshot?.fleet
  const robots = snapshot?.robots ?? []
  const title = navigation.find((item) => item.id === view)?.label ?? 'Overview'
  const completion = fleet?.tasks_total ? Math.round(fleet.tasks_completed / fleet.tasks_total * 100) : 0

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Crosshair size={19} /></div><div><strong>FIELD<span>/</span>OPS</strong><small>FLEET INTELLIGENCE</small></div></div>
      <div className="site-select"><MapIcon size={16} /><span><small>ACTIVE SITE</small><strong>North Transfer Hub</strong></span><ChevronRight size={14} /></div>
      <nav aria-label="Primary navigation">
        <div className="nav-caption">OPERATIONS</div>
        {navigation.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${view === id ? 'selected' : ''}`} onClick={() => setView(id)}><Icon size={16} /><span>{label}</span></button>)}
        <div className="nav-caption intelligence-caption">INTELLIGENCE</div>
        <div className="planned-nav"><Sparkles size={16} /><span>Intuition engine</span><em>PLANNED</em></div>
        <div className="planned-nav"><ShieldCheck size={16} /><span>Resilience centre</span><em>PLANNED</em></div>
        <div className="planned-nav"><AlertTriangle size={16} /><span>Security &amp; safety</span><em>PLANNED</em></div>
      </nav>
      <div className="sidebar-bottom">
        <div className="phase-card"><span><i />PHASE 1 FOUNDATION</span><p>Telemetry is active. Intelligence and intervention workflows are not enabled.</p></div>
        <div className="operator"><b>OP</b><span><strong>Local operator</strong><small>Simulation workspace</small></span></div>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="breadcrumb"><span>FLEET CONSOLE</span><ChevronRight size={13} /><strong>{title}</strong></div>
        <div className="top-actions"><span className="simulation-tag"><i />SIMULATION</span><button className="connection-chip" onClick={() => setView('connection')} title="Open connection details">{state === 'connected' ? <Wifi size={14} /> : <WifiOff size={14} />}<span>{state === 'connected' ? 'Stream connected' : state === 'connecting' ? 'Connecting' : 'Stream offline'}</span><i className={`led led-${state}`} /></button><button className="icon-button" aria-label="Reconnect telemetry stream" title="Reconnect telemetry stream" onClick={() => setReconnectKey((key) => key + 1)}><RefreshCw size={15} /></button></div>
      </header>

      <div className="page-content">
        {view === 'overview' && <Overview fleet={fleet} robots={robots} snapshot={snapshot} completion={completion} updated={lastMessageAt} openMap={() => setView('map')} openRobots={() => setView('robots')} />}
        {view === 'robots' && <RobotPage robots={robots} snapshot={snapshot} />}
        {view === 'map' && <MapPage robots={robots} snapshot={snapshot} />}
        {view === 'connection' && <ConnectionPage state={state} error={error} updated={lastMessageAt} reconnect={() => setReconnectKey((key) => key + 1)} />}
      </div>
      <footer className="app-footer"><span>FIELD/OPS CONSOLE <i>/</i> PHASE 1</span><span>Simulation data only <b /></span></footer>
    </main>
  </div>
}

function PageHeading({ eyebrow, title, description, aside }: { eyebrow: string; title: string; description: string; aside?: ReactNode }) {
  return <section className="page-heading"><div><div className="eyebrow"><i />{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{aside}</section>
}

function PanelTitle({ kicker, title, action }: { kicker: string; title: string; action?: ReactNode }) {
  return <div className="panel-heading"><div><div className="panel-kicker">{kicker}</div><h2>{title}</h2></div>{action}</div>
}

function Metric({ label, value, unit, detail, icon, tone }: { label: string; value: string; unit: string; detail: string; icon: ReactNode; tone: string }) {
  return <div className={`metric-card tone-${tone}`}><div className="metric-top"><span>{label}</span><i>{icon}</i></div><div className="metric-value">{value}<small>{unit}</small></div><div className="metric-detail"><b />{detail}</div></div>
}

function Overview({ fleet, robots, snapshot, completion, updated, openMap, openRobots }: { fleet: TelemetryEnvelope['fleet'] | undefined; robots: RobotTelemetry[]; snapshot: TelemetryEnvelope | null; completion: number; updated: string | null; openMap: () => void; openRobots: () => void }) {
  return <>
    <PageHeading eyebrow="MONITORING / SIMULATION" title="Operational overview" description="Fleet activity and telemetry at a glance." aside={<div className="timestamp"><Clock3 size={14} /><span>LAST TELEMETRY</span><strong>{clock(updated)}</strong></div>} />
    <section className="metric-grid" aria-label="Fleet summary">
      <Metric label="Robots online" value={fleet ? `${fleet.robot_count}` : '—'} unit="UNITS" detail={fleet ? `${fleet.healthy_count} reporting normally` : 'Waiting for first snapshot'} icon={<Truck size={16} />} tone="blue" />
      <Metric label="Fleet health" value={fleet ? `${fleet.healthy_count}/${fleet.robot_count}` : '—'} unit="HEALTHY" detail={fleet?.degraded_count ? `${fleet.degraded_count} degraded` : 'No simulated degradation'} icon={<Activity size={16} />} tone="green" />
      <Metric label="Average battery" value={fleet ? `${fleet.average_battery_pct}` : '—'} unit="%" detail="Across connected units" icon={<BatteryCharging size={16} />} tone="amber" />
      <Metric label="Collection progress" value={fleet ? `${completion}` : '—'} unit="%" detail={fleet ? `${fleet.tasks_completed} of ${fleet.tasks_total} items` : 'Task data pending'} icon={<Check size={16} />} tone="slate" />
    </section>
    <div className="overview-grid">
      <section className="panel map-panel"><PanelTitle kicker="SITE VIEW · SYNTHETIC" title="Fleet positions" action={<button className="text-action" onClick={openMap}>Open map <ChevronRight size={14} /></button>} /><FleetMap robots={robots} snapshot={snapshot} /></section>
      <section className="panel readiness-panel"><PanelTitle kicker="FLEET STATUS" title="Readiness" /><div className="readiness-score"><strong>{fleet?.robot_count ? '100' : '—'}</strong><span>%</span><small>nominal units</small></div><div className="readiness-track"><i style={{ width: fleet?.robot_count ? '100%' : '0%' }} /></div><div className="readiness-rows"><div><i className="good-dot" />Healthy <b>{fleet?.healthy_count ?? '—'}</b></div><div><i className="warn-dot" />Degraded <b>{fleet?.degraded_count ?? '—'}</b></div><div><i className="offline-dot" />Offline <b>{fleet?.offline_count ?? '—'}</b></div></div><div className="readiness-note"><Check size={13} /> Simulation reports all units nominal</div></section>
    </div>
    <section className="panel robot-panel"><PanelTitle kicker="LIVE TELEMETRY" title={`Robot fleet · ${String(robots.length).padStart(2, '0')}`} action={<button className="text-action" onClick={openRobots}>View telemetry <ChevronRight size={14} /></button>} /><RobotTable robots={robots} /></section>
    <div className="phase-note"><AlertTriangle size={14} /><span><strong>Foundation build:</strong> Monitoring and synthetic telemetry are active. Anomaly detection, quarantine, and task reassignment arrive in later phases.</span></div>
  </>
}

function RobotTable({ robots }: { robots: RobotTelemetry[] }) {
  if (!robots.length) return <div className="empty-state">Waiting for telemetry from the simulation service…</div>
  return <div className="table-wrap"><table><thead><tr><th>ROBOT</th><th>STATE</th><th>BATTERY</th><th>POSITION <small>X / Y</small></th><th>LINK</th><th>TASK PROGRESS</th></tr></thead><tbody>{robots.map((robot) => <tr key={robot.robot_id}>
    <td><div className="robot-name"><i><Truck size={14} /></i><span><strong>{robot.robot_id}</strong><small>{robot.label}</small></span></div></td>
    <td><StatePill state={robot.state} /></td>
    <td><div className="battery-cell"><strong className={batteryTone(robot.battery_pct)}>{robot.battery_pct.toFixed(0)}%</strong><span><i className={batteryTone(robot.battery_pct)} style={{ width: `${robot.battery_pct}%` }} /></span></div></td>
    <td className="coordinates">{robot.position.x.toFixed(2)} <i>/</i> {robot.position.y.toFixed(2)}</td>
    <td><span className="link-cell"><i />{robot.communication.latency_ms?.toFixed(0) ?? '—'} <small>ms</small></span></td>
    <td><div className="task-cell"><span>{robot.task.task_id ?? 'No active task'}</span><i><b style={{ width: `${robot.task.progress_pct}%` }} /></i><small>{robot.task.progress_pct.toFixed(0)}%</small></div></td>
  </tr>)}</tbody></table></div>
}

function StatePill({ state }: { state: string }) {
  return <span className={`state-pill state-${state}`}>{state}</span>
}

function batteryTone(value: number) {
  return value < 30 ? 'critical' : value < 55 ? 'warning' : 'good'
}

function RobotPage({ robots, snapshot }: { robots: RobotTelemetry[]; snapshot: TelemetryEnvelope | null }) {
  return <>
    <PageHeading eyebrow="FLEET / TELEMETRY" title="Robot telemetry" description="Current simulated readings for each fleet unit." aside={<div className="unit-count"><strong>{String(robots.length).padStart(2, '0')}</strong> UNITS REPORTING</div>} />
    <section className="panel robot-panel full-table"><PanelTitle kicker={`SNAPSHOT · ${snapshot?.source.toUpperCase() ?? 'WAITING'}`} title="Unit status" action={<span className="updates"><Radio size={14} /> Updates every second</span>} /><RobotTable robots={robots} /></section>
    <section className="detail-grid">{robots.map((robot) => <div className="detail-card" key={robot.robot_id}><div className="detail-head"><i><Truck size={14} /></i><span><strong>{robot.robot_id}</strong><small>{robot.label}</small></span><StatePill state={robot.trust_state} /></div><div className="capability-list">{robot.capabilities.map((capability) => <span key={capability}>{capability}</span>)}</div><div className="subsystem-row"><span>SENSOR CONFIDENCE</span><b>{robot.sensors.confidence_pct.toFixed(0)}%</b></div><div className="subsystem-track"><i style={{ width: `${robot.sensors.confidence_pct}%` }} /></div><div className="subsystem-row"><span>DRIVE / GRIPPER</span><b className="nominal">{robot.actuators.drive} / {robot.actuators.gripper}</b></div><div className="detail-foot"><span>VELOCITY</span><b>{robot.velocity_mps.toFixed(2)} m/s</b><span>COMMS</span><b>{robot.communication.connected ? 'Connected' : 'Offline'}</b></div></div>)}</section>
  </>
}

function FleetMap({ robots, snapshot, expanded = false }: { robots: RobotTelemetry[]; snapshot: TelemetryEnvelope | null; expanded?: boolean }) {
  return <div className={`map-canvas ${expanded ? 'expanded-map' : ''}`}>
    <div className="map-toolbar"><div><span><i className="good-dot" />Robot</span><span><i className="zone-swatch" />Collection zone</span></div><small>LOCAL GRID / SIM</small></div>
    <div className="floor-map" aria-label="Simulated robot positions on a facility map"><div className="map-grid" /><div className="zone zone-a">ZONE A<small>COLLECTION</small></div><div className="zone zone-b">ZONE B<small>SORTING</small></div><div className="zone zone-c">ZONE C<small>COLLECTION</small></div><div className="station sort-station"><b>S</b>SORTING</div><div className="station charge-station"><b><BatteryCharging size={12} /></b>CHARGE</div><div className="route route-a" /><div className="route route-b" />
      {robots.map((robot) => <div className={`map-robot ${robot.trust_state !== 'healthy' ? 'map-warning' : ''}`} key={robot.robot_id} style={{ left: `${robot.position.x * 100}%`, top: `${robot.position.y * 100}%` }} title={`${robot.robot_id} · ${robot.state}`}><Truck size={12} /><small>{robot.robot_id.replace('AMR-', 'R')}</small><i /></div>)}
      {!snapshot && <div className="map-loading">Waiting for simulation coordinates</div>}<span className="map-scale">20 m</span>
    </div>
    <div className="map-footer"><span><i />{robots.length} units positioned</span><span>Simulated coordinates · not georeferenced</span></div>
  </div>
}

function MapPage({ robots, snapshot }: { robots: RobotTelemetry[]; snapshot: TelemetryEnvelope | null }) {
  return <><PageHeading eyebrow="OPERATIONS / SIMULATED SITE" title="Fleet map" description="Relative positions from the synthetic simulation grid." aside={<div className="map-summary"><span><i className="good-dot" />{robots.length} <b>POSITIONED</b></span><span><Crosshair size={13} />LOCAL GRID</span></div>} /><section className="panel map-expanded-panel"><PanelTitle kicker="NORTH TRANSFER HUB · SYNTHETIC" title="Robot locations" action={<span className="map-axis">X / Y NORMALIZED</span>} /><FleetMap robots={robots} snapshot={snapshot} expanded /><div className="map-disclaimer">Zones and stations are illustrative, not site-accurate. Coordinate frame: simulation-local.</div></section></>
}

function ConnectionPage({ state, error, updated, reconnect }: { state: string; error: string; updated: string | null; reconnect: () => void }) {
  const connected = state === 'connected'
  const rows = [['Data source', 'Synthetic simulation'], ['Stream endpoint', `${WS_BASE}/api/v1/stream`], ['Snapshot endpoint', `${API_BASE}/api/v1/telemetry`], ['Update interval', '1 second'], ['Telemetry schema', 'v1.0']]
  return <>
    <PageHeading eyebrow="SYSTEM / CONNECTIVITY" title="Connection" description="Telemetry source and stream diagnostics." aside={<button className="primary-action" onClick={reconnect}><RefreshCw size={14} />Reconnect stream</button>} />
    <section className={`connection-banner ${connected ? 'connected' : ''}`}><i>{connected ? <Wifi size={20} /> : <WifiOff size={20} />}</i><div><small>WEBSOCKET TELEMETRY</small><h2>{connected ? 'Stream connected' : state === 'connecting' ? 'Connecting to stream' : 'Stream unavailable'}</h2><p>{error || (connected ? 'Receiving synthetic fleet snapshots from the local FastAPI service.' : 'The client retries automatically while the backend is unavailable.')}</p></div><b className="connection-state"><i />{state.toUpperCase()}</b></section>
    <div className="connection-grid"><section className="panel connection-panel"><PanelTitle kicker="ACTIVE SOURCE" title="Simulation adapter" /><p className="section-copy">The backend generates five synthetic robot profiles and publishes them over the common telemetry interface. No ROS 2 bridge or physical robot is connected.</p><div className="config-list">{rows.map(([label, value]) => <div className="config-row" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><div className="config-note"><Check size={13} />Configuration is read-only in Phase 1.</div></section>
      <section className="panel connection-panel"><PanelTitle kicker="HEALTH CHECK" title="Stream diagnostics" /><div className="diagnostic-row"><span>Browser connection</span><b className={connected ? 'nominal' : 'warning-text'}><i />{connected ? 'Connected' : 'Not connected'}</b></div><div className="diagnostic-row"><span>Last telemetry received</span><b>{clock(updated)}</b></div><div className="diagnostic-row"><span>Payload version</span><b>1.0</b></div><div className="diagnostic-row"><span>Reconnect policy</span><b>Automatic · 2 sec</b></div><div className="integration-note"><Router size={16} /><span><strong>Live ROS 2 source</strong><small>Foxglove Bridge adapter and topic mapping are planned for Phase 5.</small></span><em>PLANNED</em></div></section></div>
    <div className="phase-note"><AlertTriangle size={14} /><span>Only simulated telemetry is available. This application does not send commands to robots or expose a ROS bridge.</span></div>
  </>
}

export default App