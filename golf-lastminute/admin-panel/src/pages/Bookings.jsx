import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Layout } from '../components/layout/Layout';
import { Badge, Card, Table, PageHeader, Input } from '../components/ui';
import { bookingsApi } from '../api/client';

function formatEur(cents) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}

const STATUS_MAP = {
  PAID:    ['green',  'Bezahlt'],
  PENDING: ['amber',  'Ausstehend'],
  REFUNDED:['blue',   'Erstattet'],
  FAILED:  ['red',    'Fehlgeschlagen'],
};

export default function BookingsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo]     = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['club-bookings', from, to, page],
    queryFn: () => bookingsApi.list({ from: from || undefined, to: to || undefined, page, limit: 25 }),
    select: (r) => r.data,
  });

  const columns = [
    {
      key: 'confirmationCode', label: 'Buchungscode',
      render: (v) => <code style={{ fontFamily: 'DM Mono, monospace', fontWeight: 600, color: 'var(--green-700)' }}>{v}</code>,
    },
    {
      key: 'user', label: 'Spieler',
      render: (u) => u ? (
        <div>
          <p style={{ fontWeight: 500 }}>{u.firstName} {u.lastName}</p>
          <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.email}</p>
        </div>
      ) : '—',
    },
    {
      key: 'offer', label: 'Startzeit',
      render: (o) => o?.teeTime ? format(new Date(o.teeTime), 'dd.MM.yyyy HH:mm') + ' Uhr' : '—',
    },
    {
      key: 'slotsBooked', label: 'Plätze',
      render: (v) => v,
    },
    {
      key: 'totalPriceCents', label: 'Betrag',
      render: (v) => <strong>{formatEur(v)}</strong>,
    },
    {
      key: 'paymentStatus', label: 'Status',
      render: (v) => {
        const [color, label] = STATUS_MAP[v] || ['gray', v];
        return <Badge color={color}>{label}</Badge>;
      },
    },
    {
      key: 'cancelledAt', label: 'Storniert',
      render: (v) => v ? (
        <Badge color="red">{format(new Date(v), 'dd.MM.yy')}</Badge>
      ) : null,
    },
    {
      key: 'createdAt', label: 'Buchungsdatum',
      render: (v) => v ? format(new Date(v), 'dd.MM.yy HH:mm') : '—',
    },
  ];

  const pagination = data?.pagination;
  const totalRevenue = data?.data?.filter(b => b.paymentStatus === 'PAID')
    .reduce((s, b) => s + b.totalPriceCents, 0) || 0;

  return (
    <Layout title="Buchungen">
      <PageHeader
        title="Buchungen"
        subtitle="Alle eingegangenen Buchungen im Überblick"
      />

      {/* Filter bar */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Input
            label="Von"
            type="date"
            value={from}
            onChange={(e) => { setFrom(e.target.value); setPage(1); }}
            style={{ maxWidth: 160 }}
          />
          <Input
            label="Bis"
            type="date"
            value={to}
            onChange={(e) => { setTo(e.target.value); setPage(1); }}
            style={{ maxWidth: 160 }}
          />
          {(from || to) && (
            <button
              onClick={() => { setFrom(''); setTo(''); setPage(1); }}
              style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', cursor: 'pointer', fontSize: 13, color: 'var(--text-secondary)', alignSelf: 'flex-end', height: 36 }}
            >
              ✕ Zurücksetzen
            </button>
          )}
          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Seiteneinnahmen</p>
            <p style={{ fontWeight: 700, color: 'var(--green-700)' }}>{formatEur(totalRevenue)}</p>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
          <span className="spinner" style={{ width: 32, height: 32 }} />
        </div>
      ) : (
        <Table columns={columns} data={data?.data} />
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16, alignItems: 'center' }}>
          <button
            disabled={page <= 1}
            onClick={() => setPage(p => p - 1)}
            style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', cursor: page <= 1 ? 'not-allowed' : 'pointer', opacity: page <= 1 ? .4 : 1 }}
          >
            ←
          </button>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Seite {page} von {pagination.totalPages}
          </span>
          <button
            disabled={page >= pagination.totalPages}
            onClick={() => setPage(p => p + 1)}
            style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', cursor: page >= pagination.totalPages ? 'not-allowed' : 'pointer', opacity: page >= pagination.totalPages ? .4 : 1 }}
          >
            →
          </button>
        </div>
      )}
    </Layout>
  );
}
