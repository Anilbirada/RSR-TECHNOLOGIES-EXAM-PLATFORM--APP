import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Building2, Users, BookOpen, FileCheck2, BarChart3,
  Award, Bell, LogOut, Menu, X, ShieldCheck, Settings, ClipboardList, FileSpreadsheet
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import RSRBrandLogo from '../components/RSRBrandLogo';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  async function loadNotifications() {
    try {
      const data = await apiRequest('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch {
      // ignore transient errors
    }
  }

  useEffect(() => {
    loadNotifications();
  }, []);

  async function markAllRead() {
    await apiRequest('/notifications/read-all', { method: 'PUT' });
    loadNotifications();
  }

  const navByRole = {
    super_admin: [
      { to: '/admin', label: 'Platform Overview', icon: LayoutDashboard, end: true },
      { to: '/admin/institutions', label: 'Institutions & Depts', icon: Building2 },
      { to: '/admin/users', label: 'Users & Mentors', icon: Users },
      { to: '/questions', label: 'Question Bank', icon: BookOpen },
      { to: '/excel-import', label: 'Excel Import & Review', icon: FileSpreadsheet },
      { to: '/exams', label: 'Examinations', icon: FileCheck2 },
      { to: '/admin/control-room', label: 'Live Control Room', icon: ShieldCheck },
      { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
      { to: '/admin/audit', label: 'Audit Logs & Settings', icon: ShieldCheck },
    ],
    institution_admin: [
      { to: '/admin', label: 'Institution Overview', icon: LayoutDashboard, end: true },
      { to: '/admin/institutions', label: 'Depts & Batches', icon: Building2 },
      { to: '/admin/users', label: 'Students & Mentors', icon: Users },
      { to: '/questions', label: 'Question Bank', icon: BookOpen },
      { to: '/excel-import', label: 'Excel Import & Review', icon: FileSpreadsheet },
      { to: '/exams', label: 'Examinations', icon: FileCheck2 },
      { to: '/admin/control-room', label: 'Live Control Room', icon: ShieldCheck },
      { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
    ],
    mentor: [
      { to: '/mentor', label: 'Mentor Overview', icon: LayoutDashboard, end: true },
      { to: '/questions', label: 'Question Bank', icon: BookOpen },
      { to: '/excel-import', label: 'Excel Import & Review', icon: FileSpreadsheet },
      { to: '/exams', label: 'Examinations', icon: FileCheck2 },
      { to: '/admin/control-room', label: 'Live Control Room', icon: ShieldCheck },
      { to: '/admin/users', label: 'Assigned Students', icon: Users },
      { to: '/analytics', label: 'Performance & Reports', icon: BarChart3 },
    ],
    student: [
      { to: '/student', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/student/exams', label: 'My Examinations', icon: ClipboardList },
      { to: '/student/history', label: 'History & Results', icon: FileCheck2 },
      { to: '/student/analytics', label: 'Performance Analytics', icon: BarChart3 },
      { to: '/student/certificates', label: 'Certificates', icon: Award },
      { to: '/student/profile', label: 'My Profile', icon: Settings },
    ],
  };

  const navItems = navByRole[user?.role] || [];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Main Navigation">
        <div className="brand-box" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <RSRBrandLogo height={30} maxWidth={168} />
            <button
              className="btn btn-secondary btn-sm mobile-menu-btn"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation"
            >
              <X size={16} />
            </button>
          </div>
          <div>
            <div className="brand-title">RSR TECH EXAM</div>
            <div className="brand-sub">{user?.role?.replace('_', ' ')}</div>
          </div>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 14, marginTop: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700 }}>{user?.full_name}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>{user?.email}</div>
          <button
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
            onClick={() => { logout(); navigate('/login'); }}
          >
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              className="btn btn-secondary btn-sm mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <RSRBrandLogo variant="compact" height={28} />
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {user?.institution_name || 'RSR Technologies • DSATM Assessment Platform'}
            </span>
          </div>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12 }}>
            <NavLink to="/verify-certificate" className="btn btn-secondary btn-sm">
              <Award size={15} /> Verify Certificate
            </NavLink>

            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notifications"
            >
              <Bell size={16} />
              {unreadCount > 0 && <span className="badge badge-purple">{unreadCount}</span>}
            </button>

            {notifOpen && (
              <div
                className="card"
                style={{
                  position: 'absolute', right: 0, top: 48, width: 340, maxHeight: 400,
                  overflowY: 'auto', zIndex: 50, boxShadow: 'var(--shadow-lg)', padding: 16,
                }}
              >
                <div className="card-header" style={{ marginBottom: 10 }}>
                  <h4 className="card-title">Notifications</h4>
                  <button className="btn btn-secondary btn-sm" onClick={markAllRead}>Mark all read</button>
                </div>
                {notifications.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      style={{
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border-light)',
                        background: n.is_read ? 'transparent' : '#eff6ff',
                        borderRadius: 8,
                        marginBottom: 4,
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{n.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{n.message}</div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>

        <footer style={{ padding: '14px 28px', borderTop: '1px solid var(--border-light)', background: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, fontSize: 12.5, color: 'var(--text-muted)' }}>
          <RSRBrandLogo height={24} maxWidth={135} />
          <span>RSR TECH EXAM &bull; Powered by RSR Technologies &bull; Dayananda Sagar Academy of Technology and Management</span>
        </footer>
      </div>
    </div>
  );
}
