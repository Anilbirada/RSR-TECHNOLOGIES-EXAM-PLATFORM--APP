import React, { useEffect, useState } from 'react';
import { Building2, Power, Upload, UserPlus } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  GradientButton,
  PageHeader,
  PremiumTable,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
} from '../components/EnterpriseUI';

export default function InstitutionsUsersPage() {
  const { user } = useAuth();
  const [institutions, setInstitutions] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [users, setUsers] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [newUser, setNewUser] = useState({
    full_name: '',
    email: '',
    password: 'Password@123',
    role: 'student',
    batch_id: '',
    department_id: '',
  });
  const [newInst, setNewInst] = useState({
    name: '',
    code: '',
    email: '',
    subscription_plan: 'professional',
  });
  const [newBatch, setNewBatch] = useState({
    name: '',
    academic_year: '2026-2027',
    department_id: '',
  });
  const [csvStudents, setCsvStudents] = useState(
    'full_name,email,registration_number,phone\nRohan Verma,rohan.verma@rsrit.edu,RSR26CSE010,9876543211'
  );

  async function loadAll() {
    try {
      const [deptRes, batRes, usrRes] = await Promise.all([
        apiRequest('/departments'),
        apiRequest('/batches'),
        apiRequest('/users'),
      ]);
      setDepartments(deptRes.departments || []);
      setBatches(batRes.batches || []);
      setUsers(usrRes.users || []);

      if (user.role === 'super_admin' || user.role === 'institution_admin') {
        const instRes = await apiRequest('/institutions');
        setInstitutions(instRes.institutions || []);
      }
    } catch (e) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreateUser(e) {
    e.preventDefault();
    setErr('');
    try {
      const res = await apiRequest('/users', { method: 'POST', body: newUser });
      setMsg(res.message);
      setNewUser({
        full_name: '',
        email: '',
        password: 'Password@123',
        role: 'student',
        batch_id: '',
        department_id: '',
      });
      loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function handleCreateInst(e) {
    e.preventDefault();
    setErr('');
    try {
      const res = await apiRequest('/institutions', { method: 'POST', body: newInst });
      setMsg(res.message);
      setNewInst({ name: '', code: '', email: '', subscription_plan: 'professional' });
      loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function handleCreateBatch(e) {
    e.preventDefault();
    setErr('');
    try {
      const res = await apiRequest('/batches', { method: 'POST', body: newBatch });
      setMsg(res.message);
      setNewBatch({ name: '', academic_year: '2026-2027', department_id: '' });
      loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function handleImportStudents(e) {
    e.preventDefault();
    setErr('');
    try {
      const res = await apiRequest('/students/import', {
        method: 'POST',
        body: {
          csv_content: csvStudents,
          batch_id: batches[0]?.id || null,
          department_id: departments[0]?.id || null,
        },
      });
      setMsg(res.message);
      loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function toggleStatus(id) {
    await apiRequest(`/users/${id}/toggle-status`, { method: 'PATCH' });
    loadAll();
  }

  const userColumns = [
    {
      key: 'full_name',
      label: 'Full Name',
      render: (u) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{u.full_name}</div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{u.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      render: (u) => <StatusBadge variant="purple">{u.role}</StatusBadge>,
    },
    { key: 'registration_number', label: 'Student ID' },
    {
      key: 'is_active',
      label: 'Status',
      render: (u) => (
        <StatusBadge variant={u.is_active ? 'success' : 'danger'} dot>
          {u.is_active ? 'Active' : 'Inactive'}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (u) => (
        <SecondaryButton size="sm" onClick={() => toggleStatus(u.id)}>
          <Power size={14} /> {u.is_active ? 'Deactivate' : 'Activate'}
        </SecondaryButton>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="INSTITUTIONAL GOVERNANCE"
        title="Organizations, Batches & Users"
        subtitle="Manage partner institutions, departments, student batches, mentor accounts, and bulk student onboarding."
      />

      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-danger">{err}</div>}

      {user.role === 'super_admin' && (
        <section className="card">
          <SectionHeader
            title="Institutions & Subscriptions"
            subtitle="Provision institutional workspaces and manage platform plans."
            actions={<Building2 size={20} color="var(--primary)" />}
          />
          <form onSubmit={handleCreateInst} className="form-grid" style={{ marginBottom: 18 }}>
            <div className="field">
              <label>Institution Name</label>
              <input
                className="input"
                placeholder="e.g. DSATM"
                required
                value={newInst.name}
                onChange={(e) => setNewInst({ ...newInst, name: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Code</label>
              <input
                className="input"
                placeholder="e.g. DSATM"
                required
                value={newInst.code}
                onChange={(e) => setNewInst({ ...newInst, code: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Admin Email</label>
              <input
                className="input"
                type="email"
                placeholder="admin@institution.edu"
                required
                value={newInst.email}
                onChange={(e) => setNewInst({ ...newInst, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Subscription Plan</label>
              <select
                className="select"
                value={newInst.subscription_plan}
                onChange={(e) => setNewInst({ ...newInst, subscription_plan: e.target.value })}
              >
                <option value="starter">Starter</option>
                <option value="professional">Professional</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <GradientButton type="submit" size="sm">
                Add Institution
              </GradientButton>
            </div>
          </form>

          <PremiumTable
            columns={[
              { key: 'name', label: 'Institution' },
              { key: 'code', label: 'Code', render: (i) => <StatusBadge variant="info">{i.code}</StatusBadge> },
              { key: 'email', label: 'Contact Email' },
              { key: 'subscription_plan', label: 'Plan', render: (i) => <StatusBadge variant="purple">{i.subscription_plan}</StatusBadge> },
            ]}
            data={institutions}
            pageSize={5}
            searchable={false}
          />
        </section>
      )}

      <div className="grid-2">
        <section className="card">
          <SectionHeader
            title="Create User Account"
            actions={<UserPlus size={19} color="var(--primary)" />}
          />
          <form onSubmit={handleCreateUser} className="form-grid">
            <div className="field">
              <label>Full Name</label>
              <input
                className="input"
                required
                value={newUser.full_name}
                onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Email</label>
              <input
                className="input"
                type="email"
                required
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Role</label>
              <select
                className="select"
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
              >
                <option value="student">Student</option>
                <option value="mentor">Mentor</option>
                {user.role === 'super_admin' && <option value="institution_admin">Institution Admin</option>}
              </select>
            </div>
            <div className="field">
              <label>Department</label>
              <select
                className="select"
                value={newUser.department_id}
                onChange={(e) => setNewUser({ ...newUser, department_id: e.target.value })}
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <GradientButton type="submit" size="sm">
                Create User
              </GradientButton>
            </div>
          </form>
        </section>

        <section className="card">
          <SectionHeader title="Create Batch & CSV Import" />
          <form onSubmit={handleCreateBatch} className="form-grid" style={{ marginBottom: 18 }}>
            <div className="field">
              <label>Batch Name</label>
              <input
                className="input"
                placeholder="e.g. CSE-2026-A"
                required
                value={newBatch.name}
                onChange={(e) => setNewBatch({ ...newBatch, name: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Academic Year</label>
              <input
                className="input"
                value={newBatch.academic_year}
                onChange={(e) => setNewBatch({ ...newBatch, academic_year: e.target.value })}
              />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <SecondaryButton type="submit" size="sm">
                Add Batch
              </SecondaryButton>
            </div>
          </form>

          <form onSubmit={handleImportStudents} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="field">
              <label>Quick Student CSV Import</label>
              <textarea
                className="textarea mono"
                rows={3}
                value={csvStudents}
                onChange={(e) => setCsvStudents(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <GradientButton type="submit" size="sm">
                <Upload size={15} /> Import CSV Students
              </GradientButton>
            </div>
          </form>
        </section>
      </div>

      <section className="card">
        <SectionHeader title="User Directory" subtitle="Manage active students, mentors, and administrators." />
        <PremiumTable
          columns={userColumns}
          data={users}
          pageSize={12}
          searchPlaceholder="Search users by name, email, or role..."
          emptyTitle="No users found"
        />
      </section>
    </>
  );
}
