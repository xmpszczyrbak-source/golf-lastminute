import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';
import { format, subDays } from 'date-fns';
import { de } from 'date-fns/locale';
import { Layout } from '../components/layout/Layout';
import { StatCard, Card, Badge } from '../components/ui';
import { offersApi, bookingsApi } from '../api/client';
import { useAuth } from '../store/auth';

function formatEur(cents) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}

function paymentBadge(status) {
  const map = { PAID: ['green','Bezahlt'], PENDING: ['amber','Ausstehend'], REFUNDED: ['blue','Erstattet'], FAILED: ['red','Fehlgeschlagen'] };
  const [color, label] = map[status] || ['gray', status];
  return <Badge color={color}>{label}</Badge>;
}

function offerStatusBadge(status) {
  const map = { ACTIVE: ['green','Aktiv'], FULLY_BOOKED: ['blue','Ausgebucht'], EXPIRED: ['gray','Abgelaufen'], CANCELLED: ['red','Storniert'] };
  const [color, label] = map[status] || ['gray', status];
  return <Badge color={color}>{label}</Badge>;
}

export default function Dashboard() {
  const { club } = useAuth();

  const { data: offersData } = useQuery({
    queryKey: ['club-offers-recent'],
    queryFn: () => offersApi.list({ limit: 5, page: 1 }),
    select: (r) => r.data.data,
  });

  const { data: bookingsData } = useQuery({
    queryKey: ['club-bookings-recent'],
    queryFn: () => bookingsApi.list({ limit: 5 }),
    select: (r) => r.data.data,
  });

  const { data: allBookings } = useQuery({
    queryKey: ['club-bookings-all'],
    queryFn: () => bookingsApi.list({ limit: 200 }),
    select: (r) => r.data.data,
  });

  // Compute stats
  const paidBookings = allBookings?.filter((b) => b.paymentStatus === 'PAID') || [];
  const totalRevenue = paidBookings.reduce((sum, b) => sum + b.totalPriceCents, 0);
  const activeOffers = offersData?.filter?.((o) => o.status === 'ACTIVE')?.length ?? 0;

  // Build last 7 days chart data
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = subDays(new Date(), 6 - i);
    const dateStr = format(d, 'yyyy-MM-dd');
    const dayBookings = (allBookings || []).filter(
      (b) => b.createdAt?.slice(0, 10) === dateStr && b.paymentStatus === 'PAID'
    );
    return {
      name: format(d, 'EEE', { locale: de }),
      Buchungen: dayBookings.length,
      Umsatz: Math.round(dayBookings.reduce((s, b) => s + b.totalPriceCents, 0) / 100),
    };
  });

  return (
    <Layout title="Dashboard">
      {!club?.isActive && (
        <div style={{
          background: 'var(--amber-100)', border: '1px solid var(--amber-600)', borderRadius: 10,
          padding: '12px 16px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <span style={{ fontSize: 18 }}>⏳</span>
          <div>
            <strong>Club wird noch geprüft</strong>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 1 }}>
              Dein Club ist noch nicht freigeschaltet. Sobald unser Team ihn geprüft hat, werden Angebote in der App angezeigt.
            </p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid-4" style={{ marginBottom: 24 }}>
        <StatCard title="Gesamtumsatz" value={formatEur(totalRevenue)} icon="💶" color="var(--green-500)" />
        <StatCard title="Buchungen gesamt" value={paidBookings.length} icon="📋" color="var(--blue-600)" />
        <StatCard title="Aktive Angebote" value={activeOffers} icon="⛳" color="var(--amber-600)" />
        <StatCard title="Ø Buchungswert" value={paidBookings.length ? formatEur(totalRevenue / paidBookings.length) : '—'} icon="📈" color="var(--green-600)" />
      </div>

      {/* Charts */}
      <div className="grid-2" style={{ marginBottom: 24 }}>
        <Card>
          <p style={{ fontWeight: 600, marginBottom: 16 }}>Buchungen – letzte 7 Tage</p>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={last7} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)', fontSize: 13 }}
                cursor={{ fill: 'var(--gray-100)' }}
              />
              <Bar dataKey="Buchungen" fill="var(--green-500)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <p style={{ fontWeight: 600, marginBottom: 16 }}>Umsatz (€) – letzte 7 Tage</p>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={last7} margin={{ top: 0, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)', fontSize: 13 }}
                formatter={(v) => [`${v} €`, 'Umsatz']}
              />
              <Line type="monotone" dataKey="Umsatz" stroke="var(--green-600)" strokeWidth={2.5} dot={{ fill: 'var(--green-600)', r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Recent activity */}
      <div className="grid-2">
        <Card>
          <p style={{ fontWeight: 600, marginBottom: 14 }}>Neueste Buchungen</p>
          {bookingsData?.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {bookingsData.map((b) => (
                <div key={b.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <div>
                    <p style={{ fontWeight: 500, fontSize: 13 }}>{b.user?.firstName} {b.user?.lastName}</p>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {b.offer?.teeTime ? format(new Date(b.offer.teeTime), 'dd.MM.yy HH:mm') : '—'} Uhr
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontWeight: 600, fontSize: 13 }}>{formatEur(b.totalPriceCents)}</p>
                    {paymentBadge(b.paymentStatus)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Noch keine Buchungen</p>
          )}
        </Card>

        <Card>
          <p style={{ fontWeight: 600, marginBottom: 14 }}>Aktive Angebote</p>
          {offersData?.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {offersData.map((o) => (
                <div key={o.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <div>
                    <p style={{ fontWeight: 500, fontSize: 13 }}>
                      {o.teeTime ? format(new Date(o.teeTime), 'dd.MM.yy HH:mm') : '—'} Uhr
                    </p>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {o.slotsAvailable}/{o.slotsTotal} Plätze frei
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontWeight: 600, fontSize: 13, color: 'var(--green-600)' }}>{formatEur(o.offerPriceCents)}</p>
                    {offerStatusBadge(o.status)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Keine aktiven Angebote</p>
          )}
        </Card>
      </div>
    </Layout>
  );
}
