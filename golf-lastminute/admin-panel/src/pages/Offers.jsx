import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Layout } from '../components/layout/Layout';
import { Button, Badge, Modal, Input, Select, Table, PageHeader, EmptyState, Card } from '../components/ui';
import { offersApi } from '../api/client';
import toast from 'react-hot-toast';

function formatEur(cents) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}

const STATUS_COLORS = { ACTIVE: 'green', FULLY_BOOKED: 'blue', EXPIRED: 'gray', CANCELLED: 'red' };
const STATUS_LABELS = { ACTIVE: 'Aktiv', FULLY_BOOKED: 'Ausgebucht', EXPIRED: 'Abgelaufen', CANCELLED: 'Storniert' };
const TRIGGER_LABELS = { AUTO_RULE: '🤖 Automatisch', MANUAL: '✋ Manuell', CANCELLATION: '↩ Absage' };

const EMPTY_FORM = {
  teeTime: '', originalPriceCents: '', offerPriceCents: '',
  slotsAvailable: '2', slotsTotal: '4', notes: '',
};

export default function OffersPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  const { data, isLoading } = useQuery({
    queryKey: ['club-offers', statusFilter],
    queryFn: () => offersApi.list({ status: statusFilter || undefined, limit: 50 }),
    select: (r) => r.data,
  });

  const createMutation = useMutation({
    mutationFn: (payload) => offersApi.create(payload),
    onSuccess: () => {
      toast.success('Angebot erstellt!');
      qc.invalidateQueries({ queryKey: ['club-offers'] });
      setModal(false);
      setForm(EMPTY_FORM);
    },
    onError: (err) => toast.error(err.response?.data?.error || 'Fehler beim Erstellen'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id) => offersApi.update(id, { status: 'CANCELLED' }),
    onSuccess: () => {
      toast.success('Angebot storniert');
      qc.invalidateQueries({ queryKey: ['club-offers'] });
    },
    onError: () => toast.error('Stornierung fehlgeschlagen'),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.teeTime) errs.teeTime = 'Bitte Startzeit angeben';
    if (!form.originalPriceCents) errs.originalPriceCents = 'Originalpreis erforderlich';
    if (!form.offerPriceCents) errs.offerPriceCents = 'Angebotspreis erforderlich';
    if (parseInt(form.offerPriceCents) >= parseInt(form.originalPriceCents)) {
      errs.offerPriceCents = 'Angebotspreis muss niedriger als Originalpreis sein';
    }
    if (Object.keys(errs).length) { setErrors(errs); return; }

    createMutation.mutate({
      teeTime: new Date(form.teeTime).toISOString(),
      originalPriceCents: Math.round(parseFloat(form.originalPriceCents) * 100),
      offerPriceCents: Math.round(parseFloat(form.offerPriceCents) * 100),
      slotsAvailable: parseInt(form.slotsAvailable),
      slotsTotal: parseInt(form.slotsTotal),
      notes: form.notes || undefined,
    });
  };

  const discount = (orig, offer) => orig && offer
    ? Math.round((1 - offer / orig) * 100) : 0;

  const columns = [
    {
      key: 'teeTime', label: 'Startzeit',
      render: (v) => v ? format(new Date(v), 'dd.MM.yy HH:mm') + ' Uhr' : '—',
    },
    {
      key: 'offerPriceCents', label: 'Preis',
      render: (v, row) => (
        <div>
          <span style={{ fontWeight: 600, color: 'var(--green-700)' }}>{formatEur(v)}</span>
          {row.originalPriceCents && (
            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 6 }}>
              statt {formatEur(row.originalPriceCents)} (−{discount(row.originalPriceCents, v)}%)
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'slotsAvailable', label: 'Plätze',
      render: (v, row) => `${v} / ${row.slotsTotal}`,
    },
    {
      key: 'triggerType', label: 'Quelle',
      render: (v) => <span style={{ fontSize: 12 }}>{TRIGGER_LABELS[v] || v}</span>,
    },
    {
      key: 'status', label: 'Status',
      render: (v) => <Badge color={STATUS_COLORS[v]}>{STATUS_LABELS[v]}</Badge>,
    },
    {
      key: 'id', label: '',
      render: (_, row) => row.status === 'ACTIVE' ? (
        <Button
          variant="danger" size="sm"
          onClick={(e) => { e.stopPropagation(); cancelMutation.mutate(row.id); }}
          loading={cancelMutation.isPending}
        >
          Stornieren
        </Button>
      ) : null,
    },
  ];

  return (
    <Layout title="Angebote">
      <PageHeader
        title="Angebote"
        subtitle="Verwalte Last-Minute-Angebote für deine Startzeiten"
        action={<Button onClick={() => setModal(true)}>+ Angebot erstellen</Button>}
      />

      {/* Filters */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Status:</span>
          {['', 'ACTIVE', 'FULLY_BOOKED', 'EXPIRED', 'CANCELLED'].map((s) => (
            <button
              key={s} onClick={() => setStatusFilter(s)}
              style={{
                padding: '4px 12px', borderRadius: 99, fontSize: 13, cursor: 'pointer',
                border: '1px solid',
                borderColor: statusFilter === s ? 'var(--green-500)' : 'var(--border)',
                background: statusFilter === s ? 'var(--green-50)' : 'var(--surface)',
                color: statusFilter === s ? 'var(--green-700)' : 'var(--text-secondary)',
                fontWeight: statusFilter === s ? 600 : 400,
              }}
            >
              {s ? STATUS_LABELS[s] : 'Alle'}
            </button>
          ))}
          <span style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--text-muted)' }}>
            {data?.pagination?.total ?? 0} Einträge
          </span>
        </div>
      </Card>

      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
          <span className="spinner" style={{ width: 32, height: 32 }} />
        </div>
      ) : (
        <Table
          columns={columns}
          data={data?.data}
          emptyState={
            <Card>
              <EmptyState
                icon="⛳"
                title="Keine Angebote"
                description="Erstelle dein erstes Last-Minute-Angebot oder richte automatische Regeln ein."
                action={<Button onClick={() => setModal(true)}>+ Angebot erstellen</Button>}
              />
            </Card>
          }
        />
      )}

      {/* Create modal */}
      <Modal open={modal} onClose={() => { setModal(false); setErrors({}); }} title="Neues Angebot erstellen">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Input
            label="Startzeit (Datum & Uhrzeit)"
            type="datetime-local"
            value={form.teeTime}
            onChange={(e) => setForm({ ...form, teeTime: e.target.value })}
            error={errors.teeTime}
            min={new Date().toISOString().slice(0, 16)}
          />
          <div className="form-row">
            <Input
              label="Normalpreis (€)"
              type="number" min="1" step="0.01" placeholder="80.00"
              value={form.originalPriceCents}
              onChange={(e) => setForm({ ...form, originalPriceCents: e.target.value })}
              error={errors.originalPriceCents}
            />
            <Input
              label="Angebotspreis (€)"
              type="number" min="1" step="0.01" placeholder="40.00"
              value={form.offerPriceCents}
              onChange={(e) => setForm({ ...form, offerPriceCents: e.target.value })}
              error={errors.offerPriceCents}
            />
          </div>

          {form.originalPriceCents && form.offerPriceCents && (
            <div style={{ background: 'var(--green-50)', border: '1px solid var(--green-100)', borderRadius: 8, padding: '8px 12px', fontSize: 13, color: 'var(--green-700)' }}>
              💡 Rabatt: {discount(parseFloat(form.originalPriceCents), parseFloat(form.offerPriceCents))}% – Spieler spart {formatEur((parseFloat(form.originalPriceCents) - parseFloat(form.offerPriceCents)) * 100)}
            </div>
          )}

          <div className="form-row">
            <Select
              label="Freie Plätze"
              value={form.slotsAvailable}
              onChange={(e) => setForm({ ...form, slotsAvailable: e.target.value })}
            >
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} Platz{n > 1 ? 'e' : ''}</option>)}
            </Select>
            <Select
              label="Plätze im Flight gesamt"
              value={form.slotsTotal}
              onChange={(e) => setForm({ ...form, slotsTotal: e.target.value })}
            >
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} Platz{n > 1 ? 'e' : ''}</option>)}
            </Select>
          </div>

          <Input
            label="Hinweis (optional)"
            placeholder="z.B. wetterbedingte Freigabe"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />

          <div className="form-actions">
            <Button variant="secondary" type="button" onClick={() => setModal(false)}>Abbrechen</Button>
            <Button type="submit" loading={createMutation.isPending}>Angebot erstellen</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
