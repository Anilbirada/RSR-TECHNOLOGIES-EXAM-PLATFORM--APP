import React, { useEffect, useState } from 'react';
import { Building2, UserPlus, Upload, Power } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function InstitutionsUsersPage() {
  const { user } = useAuth();
  const [institutions, setInstitutions] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [users, setUsers] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [newUser, setNewUser] = useState({ full_name: '', email: '', password: 'Password@123', role: 'student', batch_id: '', department_id: '' });
  const [newInst, setNewInst] = useState({ name: '', code: '', email: '', subscription_plan: 'professional' });
  const [newBatch, setNewBatch] = useState({ name: '', academic_year: '2026-2027', department_id: '' });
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
      setNewUser({ full_name: '', email: '', password: 'Password@123', role: 'student', batch_id: '', department_id: '' });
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
        body: { csv_content: csvStudents, batch_id: batches[0]?.id || null, department_id: departments[0]?.id || null },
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

  return (
    <div>
      <h1 style={{ margin: '0 0 18px', fontSize: 24, fontWeight: 800 }}>Organizations, Batches & Users</h1>
      {msg && <div className="badge badge-green" style={{ marginBottom: 14, padding: '8px 14px' }}>{msg}</div>}
      {err && <div className="badge badge-red" style={{ marginBottom: 14, padding: '8px 14px' }}>{err}</div>}

      {user.role === 'super_admin' && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3 className="card-title" style={{ marginBottom: 12 }}><Building2 size={17} /> Institutions & Subscriptions</h3>
          <form onSubmit={handleCreateInst} className="form-grid" style={{ marginBottom: 16 }}>
            <input className="input" placeholder="Institution Name" required value={newInst.name} onChange={(e) => setNewInst({ ...newInst, name: e.target.value })} />
            <input className="input" placeholder="Code (e.g. MIT)" required value={newInst.code} onChange={(e) => setNewInst({ ...newInst, code: e.target.value })} />
            <input className="input" type="email" placeholder="Admin Email" required value={newInst.email} onChange={(e) => setNewInst({ ...newInst, email: e.target.value })} />
            <select className="select" value={newInst.subscription_plan} onChange={(e) => setNewInst({ ...newInst, subscription_plan: e.target.value })}>
              <option value="starter">Starter</option>
              <option value="professional">Professional</option>
              <option value="enterprise">Enterprise</option>
            </select>
            <button className="btn btn-primary btn-sm">Add Institution</button>
          </form>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Name</th><th>Code</th><th>Plan</th><th>Students</th><th>Mentors</th></tr></thead>
              <tbody>
                {institutions.map((i) => (
                  <tr key={i.id}>
                    <td><strong>{i.name}</strong></td>
                    <td><span className="badge badge-blue">{i.code}</span></td>
                    <td><span className="badge badge-purple">{i.subscription_plan}</span></td>
                    <td>{i.student_count}</td>
                    <td>{i.mentor_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {user.role !== 'mentor' && (
        <div className="grid-2" style={{ marginBottom: 20 }}>
          <form className="card" onSubmit={handleCreateUser}>
            <h3 className="card-title" style={{ marginBottom: 12 }}><UserPlus size={17} /> Create User Account</h3>
            <div className="field"><label>Full Name</label><input className="input" required value={newUser.full_name} onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })} /></div>
            <div className="field"><label>Email</label><input className="input" type="email" required value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} /></div>
            <div className="form-grid">
              <div className="field">
                <label>Role</label>
                <select className="select" value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
                  <option value="student">Student</option>
                  <option value="mentor">Mentor</option>
                  <option value="institution_admin">Institution Admin</option>
                </select>
              </div>
              <div className="field">
                <label>Batch</label>
                <select className="select" value={newUser.batch_id} onChange={(e) => setNewUser({ ...newUser, batch_id: e.target.value })}>
                  <option value="">None</option>
                  {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            </div>
            <button className="btn btn-primary btn-sm">Create User</button>
          </form>

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 12 }}><Upload size={17} /> Bulk Student CSV Import (PHP)</h3>
            <form onSubmit={handleImportStudents}>
              <textarea className="textarea" rows={4} value={csvStudents} onChange={(e) => setCsvStudents(e.target.value)} />
              <button className="btn btn-secondary btn-sm" style={{ marginTop: 10 }}>Import Students via PHP</button>
            </form>
            <hr style={{ border: 0, borderTop: '1px solid var(--border-light)', margin: '16px 0' }} />
            <form onSubmit={handleCreateBatch} style={{ display: 'flex', gap: 8 }}>
              <input className="input" placeholder="New Batch Name (e.g. CSE-2027-A)" required value={newBatch.name} onChange={(e) => setNewBatch({ ...newBatch, name: e.target.value })} />
              <button className="btn btn-primary btn-sm">Add Batch</button>
            </form>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header"><h3 className="card-title">Directory ({users.length})</h3></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Institution / Batch</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.full_name}</strong></td>
                  <td>{u.email}</td>
                  <td><span className="badge badge-purple">{u.role}</span></td>
                  <td>{u.institution_name || 'Global'} {u.batch_name ? `• ${u.batch_name}` : ''}</td>
                  <td><span className={`badge ${u.is_active ? 'badge-green' : 'badge-red'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td>
                    {user.role !== 'mentor' && u.id !== user.id && (
                      <button className="btn btn-secondary btn-sm" onClick={() => toggleStatus(u.id)}><Power size={13} /> Toggle</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
