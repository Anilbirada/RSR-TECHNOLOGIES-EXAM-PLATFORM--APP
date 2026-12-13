import React, { useEffect, useState } from 'react';
import { apiRequest } from '../services/api';

export default function AuditSettingsPage() {
  const [logs, setLogs] = useState([]);
  const [settings, setSettings] = useState({});
  const [msg, setMsg] = useState('');

  useEffect(() => {
    Promise.all([apiRequest('/audit-logs'), apiRequest('/settings')]).then(([l, s]) => {
      setLogs(l.audit_logs || []);
      const map = {};
      (s.settings || []).forEach((row) => { map[row.setting_key] = row.setting_value; });
      setSettings(map);
    });
  }, []);

  async function saveSettings(e) {
    e.preventDefault();
    await apiRequest('/settings', { method: 'PUT', body: settings });
    setMsg('Platform settings saved.');
  }

  return (
    <div>
      <h1 style={{ margin: '0 0 18px', fontSize: 24, fontWeight: 800 }}>Security Audit Logs & Platform Settings</h1>
      {msg && <div className="badge badge-green" style={{ marginBottom: 14, padding: '8px 14px' }}>{msg}</div>}

      <form className="card" style={{ marginBottom: 20 }} onSubmit={saveSettings}>
        <h3 className="card-title" style={{ marginBottom: 14 }}>Global Examination Settings</h3>
        <div className="form-grid">
          {Object.entries(settings).map(([k, v]) => (
            <div className="field" key={k}>
              <label>{k}</label>
              <input className="input" value={v} onChange={(e) => setSettings({ ...settings, [k]: e.target.value })} />
            </div>
          ))}
        </div>
        <button className="btn btn-primary btn-sm">Save Settings</button>
      </form>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}>Recent Security & Activity Audit Trail</h3>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>ID</th><th>Action</th><th>Entity</th><th>Actor</th><th>IP</th><th>Timestamp</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>#{l.id}</td>
                  <td><span className="badge badge-purple">{l.action}</span></td>
                  <td>{l.entity_type} {l.entity_id ? `#${l.entity_id}` : ''}</td>
                  <td>{l.actor_name || l.actor_email || 'Guest/System'}</td>
                  <td>{l.ip_address || '-'}</td>
                  <td>{new Date(l.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
