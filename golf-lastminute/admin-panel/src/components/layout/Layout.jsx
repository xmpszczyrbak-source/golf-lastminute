import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/auth';
import toast from 'react-hot-toast';

const NAV = [
  { label: 'Übersicht', to: '/dashboard', icon: '📊' },
  { label: 'Angebote', to: '/offers',    icon: '⛳' },
  { label: 'Buchungen', to: '/bookings',  icon: '📋' },
  { label: 'Regeln',    to: '/rules',     icon: '⚙️' },
  { label: 'Einstellungen', to: '/settings', icon: '🏠' },
];

export function Sidebar() {
  const { club, admin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success('Abgemeldet');
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon">⛳</div>
        <div>
          <div className="sidebar-logo-text">Last-Minute</div>
          <div className="sidebar-logo-sub">Golf Club Portal</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        <div className="sidebar-section-title">Navigation</div>
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <span className="nav-link-icon">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        {club && (
          <div style={{ padding: '8px 10px', marginBottom: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className={`status-dot ${club.isActive ? 'active' : 'inactive'}`} />
              <span style={{ color: '#fff', fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {club.name}
              </span>
            </div>
            <p style={{ color: 'rgba(255,255,255,.4)', fontSize: 11, marginTop: 2, paddingLeft: 13 }}>
              {admin?.firstName} {admin?.lastName}
            </p>
          </div>
        )}
        <button className="nav-link" onClick={handleLogout} style={{ color: 'rgba(255,100,100,.7)' }}>
          <span className="nav-link-icon">↩</span>
          Abmelden
        </button>
      </div>
    </aside>
  );
}

export function Layout({ children, title }) {
  return (
    <div className="layout">
      <Sidebar />
      <main className="main">
        <div className="topbar">
          <span className="topbar-title">{title}</span>
        </div>
        <div className="page-content fade-in">{children}</div>
      </main>
    </div>
  );
}
