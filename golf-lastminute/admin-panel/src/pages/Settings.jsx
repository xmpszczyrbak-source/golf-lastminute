import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../components/layout/Layout';
import { Button, Input, Select, Card, PageHeader } from '../components/ui';
import { clubApi } from '../api/client';
import { useAuth } from '../store/auth';
import toast from 'react-hot-toast';

export default function SettingsPage() {
  const qc = useQueryClient();
  const { updateClub } = useAuth();
  const [apiKeyVisible, setApiKeyVisible] = useState(null);

  const { data: club, isLoading } = useQuery({
    queryKey: ['club-profile'],
    queryFn: () => clubApi.getProfile(),
    select: (r) => r.data.data,
  });

  const [form, setForm] = useState(null);

  // Populate form when club data loads
  if (club && !form) {
    setForm({
      name: club.name, address: club.address, city: club.city,
      postalCode: club.postalCode, lat: String(club.lat), lng: String(club.lng),
      holesCount: String(club.holesCount), contactEmail: club.contactEmail,
      phone: club.phone || '', website: club.website || '',
      description: club.description || '',
      webhookUrl: club.webhookUrl || '',
      autoPublishCancellations: club.autoPublishCancellations,
    });
  }

  const updateMutation = useMutation({
    mutationFn: (data) => clubApi.updateProfile(data),
    onSuccess: (res) => {
      toast.success('Einstellungen gespeichert');
      updateClub(res.data.data);
      qc.invalidateQueries({ queryKey: ['club-profile'] });
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Fehler beim Speichern'),
  });

  const regenerateKeyMutation = useMutation({
    mutationFn: () => clubApi.regenerateApiKey(),
    onSuccess: (res) => {
      toast.success('Neuer API-Key generiert');
      setApiKeyVisible(res.data.data);
    },
    onError: () => toast.error('Fehler beim Generieren'),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    updateMutation.mutate({
      ...form,
      lat: parseFloat(form.lat),
      lng: parseFloat(form.lng),
      holesCount: parseInt(form.holesCount),
    });
  };

  const f = (field) => ({ value: form?.[field] ?? '', onChange: (e) => setForm((s) => ({ ...s, [field]: e.target.value })) });

  if (isLoading || !form) return (
    <Layout title="Einstellungen">
      <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
        <span className="spinner" style={{ width: 32, height: 32 }} />
      </div>
    </Layout>
  );

  return (
    <Layout title="Einstellungen">
      <PageHeader title="Einstellungen" subtitle="Club-Profil und Konfiguration" />

      {/* Status */}
      <Card style={{ marginBottom: 20, borderColor: club.isActive ? 'var(--green-400)' : 'var(--amber-600)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 24 }}>{club.isActive ? '✅' : '⏳'}</span>
          <div>
            <p style={{ fontWeight: 600 }}>
              Club-Status: {club.isActive ? 'Freigeschaltet' : 'Wird geprüft'}
            </p>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {club.isActive
                ? 'Dein Club ist aktiv und Angebote sind in der App sichtbar.'
                : 'Dein Club wird noch von unserem Team überprüft. Melde dich bei Fragen: support@golf-lastminute.app'}
            </p>
          </div>
        </div>
      </Card>

      <form onSubmit={handleSubmit}>
        {/* Basic info */}
        <Card style={{ marginBottom: 16 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 16 }}>Club-Informationen</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Input label="Clubname" {...f('name')} required />
            <div className="form-row">
              <Input label="Adresse" {...f('address')} required />
              <Input label="Stadt" {...f('city')} required />
            </div>
            <div className="form-row">
              <Input label="PLZ" {...f('postalCode')} required />
              <Select label="Plätze (Löcher)" {...f('holesCount')} required>
                <option value="9">9 Loch</option>
                <option value="18">18 Loch</option>
              </Select>
            </div>
            <div className="form-row">
              <Input label="Breitengrad (Lat)" type="number" step="0.000001" {...f('lat')} required />
              <Input label="Längengrad (Lng)" type="number" step="0.000001" {...f('lng')} required />
            </div>
            <Input label="Kontakt-E-Mail" type="email" {...f('contactEmail')} required />
            <div className="form-row">
              <Input label="Telefon" type="tel" {...f('phone')} />
              <Input label="Website" type="url" {...f('website')} placeholder="https://..." />
            </div>
            <div className="field">
              <label className="field-label">Beschreibung</label>
              <textarea
                className="field-input"
                rows={3}
                value={form.description}
                onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))}
                placeholder="Kurze Beschreibung des Golfclubs..."
              />
            </div>
          </div>
        </Card>

        {/* Integration */}
        <Card style={{ marginBottom: 16 }}>
          <h3 style={{ fontWeight: 600, marginBottom: 4 }}>Buchungssystem-Integration</h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
            Webhook-URL für Buchungsbenachrichtigungen und Einstellungen für automatische Absagen.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Input
              label="Webhook-URL (für Buchungsbenachrichtigungen)"
              type="url" {...f('webhookUrl')}
              placeholder="https://euer-buchungssystem.de/webhook/golf-lastminute"
              hint="An diese URL sendet die App eine POST-Anfrage bei neuen Buchungen"
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="checkbox"
                id="autoPublish"
                checked={form.autoPublishCancellations}
                onChange={(e) => setForm((s) => ({ ...s, autoPublishCancellations: e.target.checked }))}
                style={{ width: 16, height: 16, cursor: 'pointer' }}
              />
              <label htmlFor="autoPublish" style={{ fontSize: 14, cursor: 'pointer' }}>
                Absagen automatisch als Last-Minute-Angebot veröffentlichen
              </label>
            </div>
          </div>
        </Card>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
          <Button type="submit" loading={updateMutation.isPending}>Änderungen speichern</Button>
        </div>
      </form>

      {/* API Key */}
      <Card>
        <h3 style={{ fontWeight: 600, marginBottom: 4 }}>API-Schlüssel</h3>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
          Nutze diesen API-Schlüssel, um Belegungs-Updates von deinem Buchungssystem zu senden.
          Füge ihn als <code style={{ fontFamily: 'monospace', background: 'var(--gray-100)', padding: '1px 5px', borderRadius: 3 }}>X-Api-Key</code> Header hinzu.
        </p>

        {apiKeyVisible ? (
          <div style={{ background: 'var(--green-50)', border: '1px solid var(--green-400)', borderRadius: 10, padding: 16, marginBottom: 12 }}>
            <p style={{ fontWeight: 600, color: 'var(--green-700)', marginBottom: 8 }}>⚠️ Speichere diese Werte sofort – sie werden nur einmal angezeigt!</p>
            <div style={{ marginBottom: 8 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 2 }}>API-KEY</p>
              <code style={{ fontFamily: 'DM Mono, monospace', fontSize: 13, background: 'var(--surface)', padding: '6px 10px', borderRadius: 6, display: 'block', wordBreak: 'break-all' }}>
                {apiKeyVisible.apiKey}
              </code>
            </div>
            <div>
              <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 2 }}>API-SECRET (für HMAC-Signatur)</p>
              <code style={{ fontFamily: 'DM Mono, monospace', fontSize: 13, background: 'var(--surface)', padding: '6px 10px', borderRadius: 6, display: 'block', wordBreak: 'break-all' }}>
                {apiKeyVisible.apiSecret}
              </code>
            </div>
            <Button variant="ghost" size="sm" style={{ marginTop: 8 }} onClick={() => setApiKeyVisible(null)}>
              Verstanden, schließen
            </Button>
          </div>
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              if (confirm('Einen neuen API-Key generieren? Der alte Key wird sofort ungültig.')) {
                regenerateKeyMutation.mutate();
              }
            }}
            loading={regenerateKeyMutation.isPending}
          >
            🔑 Neuen API-Key generieren
          </Button>
        )}

        <div style={{ marginTop: 16, background: 'var(--gray-50)', borderRadius: 8, padding: 14 }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8 }}>BEISPIEL: Belegungsdaten senden</p>
          <pre style={{ fontFamily: 'DM Mono, monospace', fontSize: 11, color: 'var(--text-secondary)', overflowX: 'auto', whiteSpace: 'pre' }}>{`POST https://api.golf-lastminute.app/api/v1/webhooks/club/tee-times
X-Api-Key: glm_xxxxxxxx
X-Timestamp: 1700000000000
X-Signature: hmac-sha256-of(timestamp+body)

{
  "teeTime": "2025-07-15T14:30:00Z",
  "currentPlayers": 1,
  "totalSlots": 4,
  "originalPriceCents": 8000
}`}</pre>
        </div>
      </Card>
    </Layout>
  );
}
