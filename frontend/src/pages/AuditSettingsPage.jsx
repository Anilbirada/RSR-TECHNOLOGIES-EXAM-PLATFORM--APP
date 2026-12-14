import React, { useEffect, useState } from 'react';
import { Save, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../services/api';
import {
  GradientButton,
  PageHeader,
  PremiumTable,
  SectionHeader,
  StatusBadge,
} from '../components/EnterpriseUI';

export default function AuditSettingsPage() {
  const [logs, setLogs] = useState([]);
  const [settings, setSettings] = useState({});
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([apiRequest('/audit-logs'), apiRequest('/settings')]).then(([l, s]) => {
      setLogs(l.audit_logs || []);
      const map = {};
      (s.settings || []).forEach((row) => {
        map[row.setting_key] = row.setting_value;
      });
      setSettings(map);
    });
  }, []);

  async function saveSettings(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/settings', { method: 'PUT', body: settings });
      setMsg('Platform settings saved successfully.');
    } finally {
      setSaving(false);
    }
  }

  const logColumns = [
    { key: 'id', label: 'ID', render: (l) => `#${l.id}` },
    {
      key: 'action',
      label: 'Action',
      render: (l) => <StatusBadge variant="purple">{l.action}</StatusBadge>,
    },
    {
      key: 'entity_type',
      label: 'Entity',
      render: (l) => `${l.entity_type} ${l.entity_id ? `#${l.entity_id}` : ''}`,
    },
    {
      key: 'actor_name',
      label: 'Actor',
      render: (l) => l.actor_name || l.actor_email || 'Guest/System',
    },
    { key: 'ip_address', label: 'IP Address', render: (l) => l.ip_address || '—' },
    {
      key: 'created_at',
      label: 'Timestamp',
      render: (l) => new Date(l.created_at).toLocaleString(),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="SUPER ADMIN GOVERNANCE"
        title="Security Audit Logs & Platform Settings"
        subtitle="Configure global examination parameters and inspect immutable platform security audit trails."
        actions={<ShieldAlert size={24} color="var(--primary)" />}
      />

      {msg && <div className="alert alert-success">{msg}</div>}

      <form className="card" onSubmit={saveSettings}>
        <SectionHeader
          title="Global Examination Settings"
          subtitle="Changes apply to newly created assessments and platform-wide security policies."
        />
        <div className="form-grid" style={{ marginBottom: 18 }}>
          {Object.entries(settings).map(([k, v]) => (
            <div className="field" key={k}>
              <label htmlFor={`setting-${k}`}>{k}</label>
              <input
                id={`setting-${k}`}
                className="input"
                value={v}
                onChange={(e) => setSettings({ ...settings, [k]: e.target.value })}
              />
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <GradientButton type="submit" size="sm" loading={saving}>
            <Save size={16} /> Save Settings
          </GradientButton>
        </div>
      </form>

      <section className="card">
        <SectionHeader
          title="Recent Security & Activity Audit Trail"
          subtitle="Chronological record of authentication, examination, and administrative events."
        />
        <PremiumTable
          columns={logColumns}
          data={logs}
          pageSize={12}
          searchPlaceholder="Search audit logs..."
          emptyTitle="No audit logs recorded"
        />
      </section>
    </>
  );
}
