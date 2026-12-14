import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import RSRBrandLogo from '../components/RSRBrandLogo';
import { NotificationCard, StatusBadge } from '../components/EnterpriseUI';

function buildNavGroups(role) {
  if (role === 'student') {
    return [
      {
        id: 'student-core',
        label: 'Examination Portal',
        items: [
          { to: '/student', label: 'Dashboard', icon: LayoutDashboard, end: true },
          { to: '/student/exams', label: 'Assigned Exams', icon: ClipboardCheck },
          { to: '/student/history', label: 'Exam History', icon: History },
        ],
      },
      {
        id: 'student-growth',
        label: 'Performance & Credentials',
        items: [
          { to: '/student/analytics', label: 'Analytics', icon: BarChart3 },
          { to: '/student/certificates', label: 'Certificates', icon: Award },
          { to: '/student/profile', label: 'My Profile', icon: UserCheck },
        ],
      },
    ];
  }

  const homePath = role === 'mentor' ? '/mentor' : '/admin';
  const groups = [
    {
      id: 'overview',
      label: 'Command Center',
      items: [
        { to: homePath, label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/admin/control-room', label: 'Control Room (180)', icon: ShieldCheck },
      ],
    },
    {
      id: 'assessment',
      label: 'Assessment & Content',
      items: [
        { to: '/questions', label: 'Question Bank', icon: BookOpen },
        { to: '/excel-import', label: 'Excel Import', icon: FileSpreadsheet },
        { to: '/exams', label: 'Examinations', icon: ClipboardCheck },
      ],
    },
    {
      id: 'insights',
      label: 'Analytics & Governance',
      items: [
        { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
        ...(role === 'super_admin' || role === 'institution_admin'
          ? [{ to: '/admin/institutions', label: 'Institutions & Users', icon: Building2 }]
          : [{ to: '/admin/users', label: 'Assigned Students', icon: UserCheck }]),
        ...(role === 'super_admin'
          ? [{ to: '/admin/audit', label: 'Audit & Settings', icon: ShieldAlert }]
          : []),
      ],
    },
  ];
  return groups;
}

const ROLE_LABELS = {
  super_admin: 'Super Administrator',
  institution_admin: 'Institution Admin',
  mentor: 'Mentor / Faculty',
  student: 'Student',
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    overview: true,
    assessment: true,
    insights: true,
    'student-core': true,
    'student-growth': true,
  });
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const navGroups = useMemo(() => buildNavGroups(user?.role), [user?.role]);

  useEffect(() => {
    let mounted = true;
    apiRequest('/notifications')
      .then((res) => {
        if (mounted && Array.isArray(res.notifications)) {
          setNotifications(res.notifications);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const toggleGroup = (id) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.4)',
            zIndex: 25,
          }}
        />
      )}

      {/* White Enterprise Sidebar */}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-header">
          <div className="sidebar-brand-stack">
            <RSRBrandLogo compact={collapsed} size={collapsed ? 'sm' : 'md'} />
            {!collapsed && (
              <div className="sidebar-dsatm-pill">
                <img src="/assets/dsatm-crest.png" alt="DSATM Crest" />
                <span>DSATM • Assessment Portal</span>
              </div>
            )}
          </div>
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        <nav className="sidebar-nav">
          {navGroups.map((group) => {
            const isOpen = openGroups[group.id] !== false;
            return (
              <div key={group.id} className="nav-group">
                {!collapsed && (
                  <button
                    type="button"
                    className="nav-group-header"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isOpen}
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      size={14}
                      style={{
                        transform: isOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    />
                  </button>
                )}
                {(collapsed || isOpen) &&
                  group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                        onClick={() => setMobileOpen(false)}
                        title={collapsed ? item.label : undefined}
                      >
                        <Icon size={19} />
                        {!collapsed && <span>{item.label}</span>}
                      </NavLink>
                    );
                  })}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {!collapsed && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontWeight: 700, fontSize: 14.5, color: 'var(--text-primary)' }}>
                {user?.full_name || 'Authenticated User'}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                {user?.email}
              </div>
            </div>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
            onClick={handleLogout}
          >
            <LogOut size={16} />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-sm mobile-only"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>
                RSR TECH EXAM
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Dayananda Sagar Academy of Technology and Management
              </div>
            </div>
          </div>

          <div className="topbar-right">
            <StatusBadge variant="purple" dot>
              {ROLE_LABELS[user?.role] || user?.role}
            </StatusBadge>

            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
              >
                <Bell size={17} />
                {unreadCount > 0 && (
                  <span
                    style={{
                      background: 'var(--danger)',
                      color: '#fff',
                      borderRadius: 999,
                      padding: '1px 6px',
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  className="card"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 10px)',
                    width: 340,
                    maxHeight: 400,
                    overflowY: 'auto',
                    padding: 16,
                    zIndex: 50,
                    boxShadow: 'var(--shadow-lg)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <strong style={{ fontSize: 15 }}>Notifications</strong>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setNotifOpen(false)}
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {notifications.length === 0 ? (
                      <div style={{ fontSize: 13.5, color: 'var(--text-muted)', padding: '12px 0' }}>
                        You are all caught up.
                      </div>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <NotificationCard
                          key={n.id}
                          title={n.title || 'Platform Notice'}
                          message={n.message}
                          time={n.created_at ? new Date(n.created_at).toLocaleString() : ''}
                          unread={!n.is_read}
                        />
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>

        <footer className="enterprise-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <RSRBrandLogo compact size="sm" />
            <span>
              <strong>RSR TECHNOLOGIES</strong> • Intelligent Programming Assessment Platform
            </span>
          </div>
          <div>
            DSATM Institutional Portal • HTML5 • CSS3 • JS • React • Express • PHP • MySQL • PostgreSQL
          </div>
        </footer>
      </div>
    </div>
  );
}
