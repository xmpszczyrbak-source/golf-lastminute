import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../store/auth';
import { Button, Input } from '../components/ui';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      toast.success('Willkommen zurück!');
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Login fehlgeschlagen');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #14532d 100%)',
      padding: 20,
    }}>
      <div style={{ width: '100%', maxWidth: 380 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            width: 60, height: 60, background: 'var(--green-600)', borderRadius: 16,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 28, margin: '0 auto 16px',
          }}>⛳</div>
          <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Golf Last-Minute</h1>
          <p style={{ color: 'rgba(255,255,255,.5)', fontSize: 14 }}>Club Verwaltungsportal</p>
        </div>

        {/* Card */}
        <div style={{
          background: 'rgba(255,255,255,.07)', backdropFilter: 'blur(20px)',
          border: '1px solid rgba(255,255,255,.12)', borderRadius: 16, padding: 28,
        }}>
          <h2 style={{ color: '#fff', fontWeight: 600, fontSize: 18, marginBottom: 20 }}>Anmelden</h2>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ color: 'rgba(255,255,255,.7)', fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 4 }}>
                E-Mail
              </label>
              <input
                type="email" required value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                style={{
                  width: '100%', height: 40, padding: '0 12px', borderRadius: 8,
                  background: 'rgba(255,255,255,.1)', border: '1px solid rgba(255,255,255,.2)',
                  color: '#fff', fontSize: 14, outline: 'none',
                }}
                placeholder="admin@meinclub.de"
              />
            </div>
            <div>
              <label style={{ color: 'rgba(255,255,255,.7)', fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 4 }}>
                Passwort
              </label>
              <input
                type="password" required value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                style={{
                  width: '100%', height: 40, padding: '0 12px', borderRadius: 8,
                  background: 'rgba(255,255,255,.1)', border: '1px solid rgba(255,255,255,.2)',
                  color: '#fff', fontSize: 14, outline: 'none',
                }}
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div style={{ background: 'rgba(220,38,38,.15)', border: '1px solid rgba(220,38,38,.3)', borderRadius: 8, padding: '8px 12px', color: '#fca5a5', fontSize: 13 }}>
                {error}
              </div>
            )}

            <button
              type="submit" disabled={loading}
              style={{
                height: 42, borderRadius: 8, background: 'var(--green-600)', color: '#fff',
                fontWeight: 600, fontSize: 15, cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? .7 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                border: 'none', marginTop: 4,
              }}
            >
              {loading && <span className="spinner" style={{ width: 16, height: 16 }} />}
              {loading ? 'Anmelden…' : 'Anmelden'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: 16 }}>
            <a href="/register" style={{ color: 'rgba(255,255,255,.5)', fontSize: 13 }}>
              Noch kein Account? Club registrieren →
            </a>
          </div>
        </div>

        <p style={{ textAlign: 'center', color: 'rgba(255,255,255,.25)', fontSize: 12, marginTop: 20 }}>
          Demo: admin@gc-muenchen-sued.de / admin123
        </p>
      </div>
    </div>
  );
}
