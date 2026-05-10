import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../components/layout/Layout';
import { Button, Badge, Modal, Input, Select, Card, PageHeader, EmptyState } from '../components/ui';
import { rulesApi } from '../api/client';
import toast from 'react-hot-toast';

const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
// In our DB: 0=Sunday JS, but we store Mo=0... actually stored as JS day index
// Let's map: 1=Mo,2=Di,3=Mi,4=Do,5=Fr,6=Sa,0=So
const DAY_LABELS = { 1:'Mo', 2:'Di', 3:'Mi', 4:'Do', 5:'Fr', 6:'Sa', 0:'So' };

const EMPTY = {
  name: '', leadTimeMinutes: 60, minPlayersRequired: 2,
  discountPercent: 40, maxSlotsPerOffer: 2,
  appliesToDays: [1,2,3,4,5,6,0], isActive: true,
};

export default function RulesPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ['club-rules'],
    queryFn: () => rulesApi.list(),
    select: (r) => r.data.data,
  });

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editing ? rulesApi.update(editing.id, payload) : rulesApi.create(payload),
    onSuccess: () => {
      toast.success(editing ? 'Regel aktualisiert' : 'Regel erstellt');
      qc.invalidateQueries({ queryKey: ['club-rules'] });
      closeModal();
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Fehler'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => rulesApi.delete(id),
    onSuccess: () => {
      toast.success('Regel gelöscht');
      qc.invalidateQueries({ queryKey: ['club-rules'] });
    },
    onError: () => toast.error('Löschen fehlgeschlagen'),
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }) => rulesApi.update(id, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['club-rules'] }),
  });

  function openEdit(rule) {
    setEditing(rule);
    setForm({
      name: rule.name,
      leadTimeMinutes: rule.leadTimeMinutes,
      minPlayersRequired: rule.minPlayersRequired,
      discountPercent: rule.discountPercent,
      maxSlotsPerOffer: rule.maxSlotsPerOffer,
      appliesToDays: rule.appliesToDays,
      isActive: rule.isActive,
    });
    setModal(true);
  }

  function closeModal() {
    setModal(false);
    setEditing(null);
    setForm(EMPTY);
  }

  function toggleDay(day) {
    setForm((f) => ({
      ...f,
      appliesToDays: f.appliesToDays.includes(day)
        ? f.appliesToDays.filter((d) => d !== day)
        : [...f.appliesToDays, day],
    }));
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    saveMutation.mutate({ ...form });
  };

  return (
    <Layout title="Automatische Regeln">
      <PageHeader
        title="Automatische Regeln"
        subtitle="Definiere wann Last-Minute-Angebote automatisch erstellt werden"
        action={<Button onClick={() => setModal(true)}>+ Neue Regel</Button>}
      />

      {/* Info box */}
      <Card style={{ marginBottom: 20, background: 'var(--blue-100)', border: '1px solid #bfdbfe' }}>
        <div style={{ display: 'flex', gap: 12 }}>
          <span style={{ fontSize: 22 }}>💡</span>
          <div>
            <p style={{ fontWeight: 600, marginBottom: 4 }}>Wie funktionieren automatische Regeln?</p>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Wenn dein Buchungssystem die aktuelle Belegung per Webhook sendet und eine Regel zutrifft
              (z.B. weniger als 2 Spieler 60 Minuten vor Startzeit), wird automatisch ein Angebot
              mit dem konfigurierten Rabatt erstellt und nahe Spieler werden per Push benachrichtigt.
            </p>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
          <span className="spinner" style={{ width: 32, height: 32 }} />
        </div>
      ) : rules.length === 0 ? (
        <Card>
          <EmptyState
            icon="⚙️"
            title="Keine Regeln definiert"
            description="Erstelle deine erste automatische Regel, um Last-Minute-Angebote automatisch freizugeben."
            action={<Button onClick={() => setModal(true)}>+ Erste Regel erstellen</Button>}
          />
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {rules.map((rule) => (
            <Card key={rule.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: 15 }}>{rule.name}</span>
                    <Badge color={rule.isActive ? 'green' : 'gray'}>
                      {rule.isActive ? 'Aktiv' : 'Inaktiv'}
                    </Badge>
                  </div>

                  <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginBottom: 10 }}>
                    <div>
                      <p style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 2 }}>Vorlaufzeit</p>
                      <p style={{ fontWeight: 600 }}>{rule.leadTimeMinutes} Minuten</p>
                    </div>
                    <div>
                      <p style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 2 }}>Min. Spieler</p>
                      <p style={{ fontWeight: 600 }}>{"< "}{rule.minPlayersRequired}</p>
                    </div>
                    <div>
                      <p style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 2 }}>Rabatt</p>
                      <p style={{ fontWeight: 600, color: 'var(--green-700)' }}>{rule.discountPercent}%</p>
                    </div>
                    <div>
                      <p style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 2 }}>Max. Plätze</p>
                      <p style={{ fontWeight: 600 }}>{rule.maxSlotsPerOffer}</p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 4 }}>
                    {[1,2,3,4,5,6,0].map((d) => (
                      <span key={d} style={{
                        width: 28, height: 28, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 11, fontWeight: 600,
                        background: rule.appliesToDays.includes(d) ? 'var(--green-100)' : 'var(--gray-100)',
                        color: rule.appliesToDays.includes(d) ? 'var(--green-700)' : 'var(--text-muted)',
                      }}>
                        {DAY_LABELS[d]}
                      </span>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <Button
                    variant="ghost" size="sm"
                    onClick={() => toggleActive.mutate({ id: rule.id, isActive: !rule.isActive })}
                  >
                    {rule.isActive ? '⏸ Pause' : '▶ Aktivieren'}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => openEdit(rule)}>✏️ Bearbeiten</Button>
                  <Button
                    variant="danger" size="sm"
                    onClick={() => {
                      if (confirm('Regel wirklich löschen?')) deleteMutation.mutate(rule.id);
                    }}
                  >
                    🗑
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Rule modal */}
      <Modal
        open={modal}
        onClose={closeModal}
        title={editing ? 'Regel bearbeiten' : 'Neue Regel erstellen'}
        width={540}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Input
            label="Regelname"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="z.B. 60-Minuten-Regel"
            required
          />

          <div className="form-row">
            <Input
              label="Vorlaufzeit (Minuten)"
              type="number" min="15" max="1440"
              value={form.leadTimeMinutes}
              onChange={(e) => setForm({ ...form, leadTimeMinutes: parseInt(e.target.value) })}
              hint="Wie viele Minuten vor Startzeit?"
            />
            <Input
              label="Min. Spieler für Regelauslösung"
              type="number" min="1" max="4"
              value={form.minPlayersRequired}
              onChange={(e) => setForm({ ...form, minPlayersRequired: parseInt(e.target.value) })}
              hint="Regel greift wenn weniger als X Spieler"
            />
          </div>

          <div className="form-row">
            <Input
              label="Rabatt (%)"
              type="number" min="1" max="90"
              value={form.discountPercent}
              onChange={(e) => setForm({ ...form, discountPercent: parseInt(e.target.value) })}
            />
            <Select
              label="Max. Plätze im Angebot"
              value={form.maxSlotsPerOffer}
              onChange={(e) => setForm({ ...form, maxSlotsPerOffer: parseInt(e.target.value) })}
            >
              {[1,2,3,4].map((n) => <option key={n} value={n}>{n} Platz{n>1?'e':''}</option>)}
            </Select>
          </div>

          <div>
            <label className="field-label" style={{ marginBottom: 8, display: 'block' }}>Wochentage</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {[1,2,3,4,5,6,0].map((d) => (
                <button
                  type="button" key={d}
                  onClick={() => toggleDay(d)}
                  style={{
                    width: 36, height: 36, borderRadius: 8, border: '1.5px solid',
                    borderColor: form.appliesToDays.includes(d) ? 'var(--green-500)' : 'var(--border)',
                    background: form.appliesToDays.includes(d) ? 'var(--green-50)' : 'var(--surface)',
                    color: form.appliesToDays.includes(d) ? 'var(--green-700)' : 'var(--text-secondary)',
                    fontWeight: 600, fontSize: 12, cursor: 'pointer',
                  }}
                >
                  {DAY_LABELS[d]}
                </button>
              ))}
            </div>
          </div>

          <div className="form-actions">
            <Button variant="secondary" type="button" onClick={closeModal}>Abbrechen</Button>
            <Button type="submit" loading={saveMutation.isPending}>
              {editing ? 'Speichern' : 'Regel erstellen'}
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
