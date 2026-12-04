import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, CreditCard, Headphones, Loader2, Users } from "lucide-react";
import { StatCard } from "@/components/admin/fields";
import { ownerAnalyticsQuery } from "@/lib/analytics";
import { novels, totalNovels, totalVideos } from "@/lib/catalog";
import { countryName } from "@/lib/countries";

const COLORS = ["var(--primary)", "var(--chart-2, #60a5fa)", "var(--chart-3, #34d399)", "var(--chart-4, #f472b6)", "var(--chart-5, #a78bfa)", "#f59e0b"];
const n = (v: number | string | null | undefined) => Number(v ?? 0).toLocaleString();
const shortDay = (d: string) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--popover-foreground)" };

function Card({ title, hint, children }: { title: string; hint?: string | undefined; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card-grad p-4 sm:p-5">
      <h3 className="font-display text-xl">{title}</h3>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

export function AnalyticsPanel() {
  const { data, isLoading, error } = useQuery(ownerAnalyticsQuery());
  if (isLoading) return <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="animate-spin" /> Loading report…</div>;
  if (error || !data) return <p className="text-destructive">Could not load the report. Please refresh.</p>;

  const title = (slug: string) => novels.find((x) => x.slug === slug)?.name ?? slug;
  const top = data.top_novels.filter((x) => x.views > 0 || x.pdf_reads > 0).slice(0, 10).map((x) => ({ ...x, name: title(x.slug) }));
  const paid = data.payments_by_status.find((p) => p.status === "paid");
  const allPayments = data.payments_by_status.reduce((s, p) => s + Number(p.count), 0);
  const signups30 = data.signups.reduce((s, d) => s + Number(d.count), 0);
  const countries = data.countries.slice(0, 8).map((c) => ({ name: c.code === "??" ? "Not set" : countryName(c.code) ?? c.code, value: Number(c.count) }));

  return (
    <section className="space-y-6">
      <div>
        <h2 className="font-display text-3xl">Analytics</h2>
        <p className="text-sm text-muted-foreground">Full report of your website — updates every minute.</p>
      </div>

      <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4">
        <p className="flex items-center gap-2 font-medium"><Activity className="h-4 w-4 text-primary" /> Website status: <span className="text-primary">Online</span></p>
        <p className="mt-1 text-sm text-muted-foreground">
          {n(totalNovels)} novels · {n(totalVideos)} episodes · {n(data.active_7d)} readers active this week · {n(data.requests_open)} reader requests waiting
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Total readers" value={n(data.readers)} hint={`+${n(data.readers_7d)} this week`} />
        <StatCard label="Total listens" value={n(data.total_listens)} hint={`${n(data.total_pdf_reads)} PDF reads`} />
        <StatCard label="Total earnings" value={`PKR ${n(data.revenue)}`} hint={`PKR ${n(data.revenue_30d)} in 30 days`} />
        <StatCard label="Paying readers" value={n(data.paid_readers)} hint={`${n(paid?.count)} paid payments`} />
        <StatCard label="Active members" value={n(data.active_members)} hint={`${n(data.free_members)} free members`} />
        <StatCard label="Payment attempts" value={n(allPayments)} hint={`${n(allPayments - Number(paid?.count ?? 0))} not completed`} />
        <StatCard label="Reviews" value={n(data.reviews)} hint={data.avg_rating ? `Average ${data.avg_rating} ★` : "No ratings yet"} />
        <StatCard label="Messages" value={n(data.messages)} hint={`${n(data.requests)} reader requests`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Earnings — last 30 days" hint="Paid payments per day (PKR)">
          <div className="h-60"><ResponsiveContainer>
            <AreaChart data={data.revenue_daily}>
              <defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity={0.6} /><stop offset="100%" stopColor="var(--primary)" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="day" tickFormatter={shortDay} fontSize={11} stroke="var(--muted-foreground)" minTickGap={20} />
              <YAxis fontSize={11} stroke="var(--muted-foreground)" width={50} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => shortDay(String(d))} formatter={(v) => [`PKR ${n(Number(v))}`, "Earned"]} />
              <Area type="monotone" dataKey="amount" stroke="var(--primary)" fill="url(#rev)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer></div>
        </Card>
        <Card title="New readers — last 30 days" hint={`${n(signups30)} sign-ups in 30 days`}>
          <div className="h-60"><ResponsiveContainer>
            <BarChart data={data.signups}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="day" tickFormatter={shortDay} fontSize={11} stroke="var(--muted-foreground)" minTickGap={20} />
              <YAxis allowDecimals={false} fontSize={11} stroke="var(--muted-foreground)" width={30} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => shortDay(String(d))} formatter={(v) => [n(Number(v)), "Sign-ups"]} />
              <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer></div>
        </Card>
      </div>

      <Card title="Most listened novels" hint="Listens counted on this website">
        {top.length === 0 ? <p className="text-sm text-muted-foreground">No listens yet.</p> : (
          <div style={{ height: Math.max(200, top.length * 36) }}><ResponsiveContainer>
            <BarChart data={top} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis type="number" allowDecimals={false} fontSize={11} stroke="var(--muted-foreground)" />
              <YAxis type="category" dataKey="name" width={150} fontSize={11} stroke="var(--muted-foreground)" />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="views" name="Listens" fill="var(--primary)" radius={[0, 4, 4, 0]} />
              <Bar dataKey="pdf_reads" name="PDF reads" fill={COLORS[1]} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer></div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Readers by country">
          {countries.length === 0 ? <p className="text-sm text-muted-foreground">No readers yet.</p> : (
            <div className="h-56"><ResponsiveContainer>
              <PieChart>
                <Pie data={countries} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} paddingAngle={2}>
                  {countries.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer></div>
          )}
          <ul className="mt-2 space-y-1 text-sm">{countries.map((c, i) => <li key={c.name} className="flex justify-between"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />{c.name}</span><span>{n(c.value)}</span></li>)}</ul>
        </Card>
        <Card title="Earnings by plan">
          {data.plans.length === 0 ? <p className="text-sm text-muted-foreground">No paid plans yet.</p> : (
            <ul className="space-y-3 text-sm">{data.plans.map((p) => {
              const pct = data.revenue ? (Number(p.amount) / Number(data.revenue)) * 100 : 0;
              return <li key={p.plan}><div className="flex justify-between"><span>{p.plan} · {n(p.count)}×</span><span className="text-primary">PKR {n(p.amount)}</span></div><div className="mt-1 h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-gold" style={{ width: `${pct}%` }} /></div></li>;
            })}</ul>
          )}
        </Card>
        <Card title="Ratings" hint={data.avg_rating ? `Average ${data.avg_rating} out of 5` : undefined}>
          <div className="h-56"><ResponsiveContainer>
            <BarChart data={data.ratings.map((r) => ({ ...r, label: `${r.stars}★` }))}>
              <XAxis dataKey="label" fontSize={11} stroke="var(--muted-foreground)" />
              <YAxis allowDecimals={false} fontSize={11} stroke="var(--muted-foreground)" width={30} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="count" name="Reviews" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer></div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Payments by status">
          <ul className="space-y-2 text-sm">
            {data.payments_by_status.length === 0 && <li className="text-muted-foreground">No payments yet.</li>}
            {data.payments_by_status.map((p) => <li key={p.status} className="flex justify-between rounded-lg border border-border px-3 py-2"><span className="flex items-center gap-2 capitalize"><CreditCard className="h-4 w-4 text-primary" />{p.status}</span><span>{n(p.count)} · PKR {n(p.amount)}</span></li>)}
          </ul>
        </Card>
        <Card title="Latest payments">
          <ul className="space-y-2 text-sm">
            {data.recent_payments.length === 0 && <li className="text-muted-foreground">No payments yet.</li>}
            {data.recent_payments.map((p, i) => <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-lg border border-border px-3 py-2"><span className="min-w-0 truncate"><Users className="mr-1 inline h-3.5 w-3.5" />{p.reader} · {p.plan} <span className="text-xs text-muted-foreground">({p.status}, {shortDay(p.at)})</span></span><span className="text-primary">{p.currency} {n(p.amount)}</span></li>)}
          </ul>
        </Card>
      </div>

      <p className="flex items-center gap-2 text-xs text-muted-foreground"><Headphones className="h-3.5 w-3.5" /> {n(data.total_pdf_downloads)} PDF downloads in total.</p>
    </section>
  );
}
