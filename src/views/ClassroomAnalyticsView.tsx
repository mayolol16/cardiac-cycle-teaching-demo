import React from 'react';
import { buildAnalyticsCsv, RoomSnapshot } from '../classroom/roomSession';

interface ClassroomAnalyticsViewProps {
  snapshot: RoomSnapshot;
}

function formatTimeAgo(ts: number): string {
  if (!ts) return '—';
  const diff = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ClassroomAnalyticsView: React.FC<ClassroomAnalyticsViewProps> = ({ snapshot }) => {
  const records = Object.values(snapshot.analytics || {}).sort(
    (a, b) => (b.lastActiveAt || 0) - (a.lastActiveAt || 0)
  );
  const now = Date.now();
  const activeRecent = records.filter((r) => now - (r.lastActiveAt || 0) < 5 * 60 * 1000).length;

  let totalVotes = 0;
  let totalCorrect = 0;
  let totalReasonings = 0;
  records.forEach((r) => {
    Object.values(r.votes || {}).forEach((v) => {
      totalVotes++;
      if (v.isCorrect) totalCorrect++;
      if (v.hasReasoning) totalReasonings++;
    });
  });

  const accPct = totalVotes > 0 ? Math.round((totalCorrect / totalVotes) * 100) : 0;

  return (
    <div className="module-stack">
      <section className="card">
        <div className="module-top-row">
          <div>
            <span className="badge badge-blue">Live Classroom Telemetry</span>
            <h3>Student Progress &amp; Participation ({snapshot.roomCode || '—'})</h3>
            <p className="muted-text">
              Tracks connected students, case vote accuracy, and clinical reasoning submissions in real time.
            </p>
          </div>
          <div className="toolbar-actions">
            <button
              type="button"
              className="btn btn-sm btn-teal"
              disabled={records.length === 0}
              onClick={() =>
                triggerDownload(
                  `cardiac-classroom-${snapshot.roomCode || 'session'}.csv`,
                  buildAnalyticsCsv(records),
                  'text/csv;charset=utf-8'
                )
              }
            >
              Export CSV
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              disabled={records.length === 0}
              onClick={() =>
                triggerDownload(
                  `cardiac-classroom-${snapshot.roomCode || 'session'}.json`,
                  JSON.stringify(records, null, 2),
                  'application/json'
                )
              }
            >
              Export JSON
            </button>
          </div>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Students Tracked</span>
            <strong className="kpi-val">{records.length}</strong>
            <small className="muted-text">{activeRecent} active in last 5 min</small>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Live Poll Accuracy</span>
            <strong className="kpi-val">{totalVotes > 0 ? `${accPct}%` : '—'}</strong>
            <small className="muted-text">
              {totalCorrect}/{totalVotes} case votes correct
            </small>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Reasoning Notes</span>
            <strong className="kpi-val">{totalReasonings}</strong>
            <small className="muted-text">Written justifications</small>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Connected Now</span>
            <strong className="kpi-val">{snapshot.studentCount}</strong>
            <small className="muted-text">
              {snapshot.transport === 'firebase' ? 'Firebase Live' : 'Local Multi-Tab'}
            </small>
          </div>
        </div>

        {records.length === 0 ? (
          <div className="empty-state-box">
            <strong>No students have joined this room yet.</strong>
            <p className="muted-text">
              Click <strong>QR Code</strong> or <strong>Open Student Tab ↗</strong> to test or invite students into Room{' '}
              <code>{snapshot.roomCode}</code>.
            </p>
          </div>
        ) : (
          <div className="wave-table-wrap">
            <table className="leaderboard-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Device</th>
                  <th>Cases Voted</th>
                  <th>Accuracy</th>
                  <th>Reasoning</th>
                  <th>Last Active</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => {
                  const votes = Object.values(r.votes || {});
                  const vTotal = votes.length;
                  const vCorrect = votes.filter((v) => v.isCorrect).length;
                  const vReasons = votes.filter((v) => v.hasReasoning).length;
                  const rAcc = vTotal > 0 ? `${Math.round((vCorrect / vTotal) * 100)}%` : '—';
                  return (
                    <tr key={r.clientId}>
                      <td><strong>{r.name}</strong></td>
                      <td>{r.device}</td>
                      <td className="mono-cell">{vTotal}</td>
                      <td className="mono-cell">{rAcc}</td>
                      <td className="mono-cell">{vReasons}</td>
                      <td className="mono-cell">{formatTimeAgo(r.lastActiveAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
