import { forwardRef } from 'react';

// ── Button ────────────────────────────────────────────────────────────────
const variants = {
  primary:  'btn-primary',
  secondary:'btn-secondary',
  danger:   'btn-danger',
  ghost:    'btn-ghost',
};

export function Button({ children, variant = 'primary', size = 'md', loading, disabled, className = '', ...props }) {
  return (
    <button
      className={`btn btn-${variant} btn-${size} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <span className="spinner" style={{ width: 14, height: 14, marginRight: 6 }} />}
      {children}
    </button>
  );
}

// ── Input ─────────────────────────────────────────────────────────────────
export const Input = forwardRef(({ label, error, hint, className = '', ...props }, ref) => (
  <div className={`field ${className}`}>
    {label && <label className="field-label">{label}</label>}
    <input ref={ref} className={`field-input ${error ? 'field-input--error' : ''}`} {...props} />
    {error && <span className="field-error">{error}</span>}
    {hint && !error && <span className="field-hint">{hint}</span>}
  </div>
));
Input.displayName = 'Input';

// ── Select ────────────────────────────────────────────────────────────────
export const Select = forwardRef(({ label, error, children, className = '', ...props }, ref) => (
  <div className={`field ${className}`}>
    {label && <label className="field-label">{label}</label>}
    <select ref={ref} className={`field-input ${error ? 'field-input--error' : ''}`} {...props}>
      {children}
    </select>
    {error && <span className="field-error">{error}</span>}
  </div>
));
Select.displayName = 'Select';

// ── Badge ─────────────────────────────────────────────────────────────────
const badgeColors = {
  green:  { bg: 'var(--green-100)', color: 'var(--green-700)' },
  red:    { bg: 'var(--red-100)',   color: 'var(--red-600)' },
  amber:  { bg: 'var(--amber-100)', color: 'var(--amber-600)' },
  blue:   { bg: 'var(--blue-100)',  color: 'var(--blue-600)' },
  gray:   { bg: 'var(--gray-100)',  color: 'var(--gray-600)' },
};

export function Badge({ children, color = 'gray' }) {
  const style = badgeColors[color] || badgeColors.gray;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '2px 8px', borderRadius: 99,
      fontSize: 12, fontWeight: 500,
      background: style.bg, color: style.color,
    }}>
      {children}
    </span>
  );
}

// ── Card ──────────────────────────────────────────────────────────────────
export function Card({ children, className = '', style = {} }) {
  return (
    <div className={`card ${className}`} style={style}>
      {children}
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────
export function Modal({ open, onClose, title, children, width = 520 }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal fade-in"
        style={{ maxWidth: width }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

// ── Stat card ─────────────────────────────────────────────────────────────
export function StatCard({ title, value, sub, icon, color = 'var(--green-500)', trend }) {
  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 6 }}>{title}</p>
          <p style={{ fontSize: 28, fontWeight: 700, lineHeight: 1 }}>{value}</p>
          {sub && <p style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 4 }}>{sub}</p>}
          {trend !== undefined && (
            <p style={{ fontSize: 12, marginTop: 4, color: trend >= 0 ? 'var(--green-600)' : 'var(--red-600)' }}>
              {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}% ggü. Vorwoche
            </p>
          )}
        </div>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: color + '20', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────
export function EmptyState({ icon = '📭', title, description, action }) {
  return (
    <div style={{ textAlign: 'center', padding: '48px 24px' }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>{icon}</div>
      <p style={{ fontWeight: 600, fontSize: 16, marginBottom: 4 }}>{title}</p>
      {description && <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>{description}</p>}
      {action}
    </div>
  );
}

// ── Table ─────────────────────────────────────────────────────────────────
export function Table({ columns, data, onRow, emptyState }) {
  if (!data?.length) return emptyState || <EmptyState title="Keine Einträge" />;
  return (
    <div className="table-wrapper">
      <table className="table">
        <thead>
          <tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={row.id || i} onClick={() => onRow?.(row)} style={onRow ? { cursor: 'pointer' } : {}}>
              {columns.map((c) => (
                <td key={c.key}>{c.render ? c.render(row[c.key], row) : row[c.key] ?? '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Loading spinner ───────────────────────────────────────────────────────
export function Spinner({ size = 24, style = {} }) {
  return (
    <span className="spinner" style={{ width: size, height: size, ...style }} />
  );
}

// ── Page header ───────────────────────────────────────────────────────────
export function PageHeader({ title, subtitle, action }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24, gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 2 }}>{title}</h1>
        {subtitle && <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
