import { createFileRoute } from "@tanstack/react-router";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  DollarSign,
  LineChart,
  PieChart as PieIcon,
  Plus,
  Search,
  Settings,
  Wallet,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Painel Invest — Acompanhe seu portfólio" },
      {
        name: "description",
        content:
          "Painel de investimentos com visão geral do portfólio, alocação de ativos, evolução patrimonial e histórico de transações.",
      },
      { property: "og:title", content: "Painel Invest — Acompanhe seu portfólio" },
      {
        property: "og:description",
        content: "Dashboard fintech para monitorar seus investimentos em tempo real.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

const evolution = [
  { m: "Jan", v: 42000 },
  { m: "Fev", v: 44500 },
  { m: "Mar", v: 43800 },
  { m: "Abr", v: 47200 },
  { m: "Mai", v: 51000 },
  { m: "Jun", v: 53400 },
  { m: "Jul", v: 58900 },
  { m: "Ago", v: 61200 },
  { m: "Set", v: 64800 },
  { m: "Out", v: 68500 },
  { m: "Nov", v: 72100 },
  { m: "Dez", v: 78420 },
];

const allocation = [
  { name: "Ações", value: 42, color: "var(--color-chart-1)" },
  { name: "Renda Fixa", value: 28, color: "var(--color-chart-2)" },
  { name: "FIIs", value: 15, color: "var(--color-chart-3)" },
  { name: "Cripto", value: 10, color: "var(--color-chart-4)" },
  { name: "Caixa", value: 5, color: "var(--color-chart-5)" },
];

const assets = [
  { ticker: "PETR4", name: "Petrobras PN", qty: 320, price: 38.42, change: 2.14, alloc: 12.8 },
  { ticker: "VALE3", name: "Vale ON", qty: 180, price: 68.9, change: -1.32, alloc: 10.4 },
  { ticker: "ITUB4", name: "Itaú Unibanco PN", qty: 240, price: 32.15, change: 0.87, alloc: 8.2 },
  { ticker: "HGLG11", name: "CSHG Logística FII", qty: 45, price: 172.5, change: 0.42, alloc: 6.5 },
  { ticker: "BTC", name: "Bitcoin", qty: 0.12, price: 358200, change: 4.28, alloc: 8.9 },
  { ticker: "MGLU3", name: "Magazine Luiza ON", qty: 800, price: 12.4, change: -3.15, alloc: 4.1 },
];

const transactions = [
  { type: "buy", ticker: "PETR4", qty: 50, price: 37.8, date: "18 Jul" },
  { type: "sell", ticker: "MGLU3", qty: 200, price: 12.8, date: "15 Jul" },
  { type: "buy", ticker: "HGLG11", qty: 10, price: 171.2, date: "12 Jul" },
  { type: "buy", ticker: "BTC", qty: 0.02, price: 352000, date: "08 Jul" },
];

function brl(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function Stat({
  label,
  value,
  delta,
  icon: Icon,
}: {
  label: string;
  value: string;
  delta: number;
  icon: typeof Wallet;
}) {
  const up = delta >= 0;
  return (
    <div className="glass-card p-5">
      <div className="flex items-start justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/60">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
            up ? "bg-primary/15 text-gain" : "bg-destructive/15 text-loss"
          }`}
        >
          {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
          {up ? "+" : ""}
          {delta.toFixed(2)}%
        </span>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

function Dashboard() {
  return (
    <div className="min-h-screen text-foreground">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 hidden h-screen w-60 border-r border-border/60 bg-card/40 backdrop-blur-xl lg:block">
        <div className="flex h-16 items-center gap-2 px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <LineChart className="h-5 w-5" />
          </div>
          <span className="font-semibold tracking-tight">Invest.</span>
        </div>
        <nav className="flex flex-col gap-1 px-3 pt-4 text-sm">
          {[
            { icon: PieIcon, label: "Painel", active: true },
            { icon: Wallet, label: "Carteira" },
            { icon: LineChart, label: "Mercado" },
            { icon: DollarSign, label: "Transações" },
            { icon: Settings, label: "Ajustes" },
          ].map((item) => (
            <button
              key={item.label}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                item.active
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main */}
      <main className="lg:pl-60">
        {/* Topbar */}
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-border/60 bg-background/70 px-6 backdrop-blur-xl">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Bom dia, Lucas</h1>
            <p className="text-xs text-muted-foreground">Terça-feira, 21 de julho</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-border bg-card/50 px-3 py-1.5 md:flex">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                placeholder="Buscar ativo..."
                className="w-48 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
            <button className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card/50 hover:bg-accent">
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-primary" />
            </button>
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary to-chart-2" />
          </div>
        </header>

        <div className="space-y-6 p-6">
          {/* Stats */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Patrimônio total" value={brl(784200.42)} delta={12.8} icon={Wallet} />
            <Stat label="Rentabilidade (mês)" value="+ R$ 6.319" delta={4.32} icon={LineChart} />
            <Stat label="Dividendos (12m)" value={brl(18420)} delta={2.14} icon={DollarSign} />
            <Stat label="Aportes (mês)" value={brl(3500)} delta={-8.5} icon={Plus} />
          </div>

          {/* Charts row */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="glass-card p-6 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Evolução patrimonial</h2>
                  <p className="text-xs text-muted-foreground">Últimos 12 meses</p>
                </div>
                <div className="flex gap-1 rounded-lg border border-border bg-card/50 p-1 text-xs">
                  {["1M", "3M", "6M", "1A", "TUDO"].map((t, i) => (
                    <button
                      key={t}
                      className={`rounded px-3 py-1 ${
                        i === 3 ? "bg-accent text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-6 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={evolution}>
                    <defs>
                      <linearGradient id="gv" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--color-border)" vertical={false} />
                    <XAxis
                      dataKey="m"
                      stroke="var(--color-muted-foreground)"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="var(--color-muted-foreground)"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--color-popover)",
                        border: "1px solid var(--color-border)",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      formatter={(v: number) => brl(v)}
                    />
                    <Area
                      type="monotone"
                      dataKey="v"
                      stroke="var(--color-primary)"
                      strokeWidth={2}
                      fill="url(#gv)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-6">
              <h2 className="text-base font-semibold">Alocação</h2>
              <p className="text-xs text-muted-foreground">Distribuição por classe</p>
              <div className="mt-4 h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={allocation}
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                    >
                      {allocation.map((a) => (
                        <Cell key={a.name} fill={a.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: "var(--color-popover)",
                        border: "1px solid var(--color-border)",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      formatter={(v: number) => `${v}%`}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-2 text-sm">
                {allocation.map((a) => (
                  <li key={a.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ background: a.color }} />
                      <span className="text-muted-foreground">{a.name}</span>
                    </span>
                    <span className="font-mono">{a.value}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Assets + transactions */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="glass-card overflow-hidden lg:col-span-2">
              <div className="flex items-center justify-between px-6 py-4">
                <div>
                  <h2 className="text-base font-semibold">Meus ativos</h2>
                  <p className="text-xs text-muted-foreground">6 posições ativas</p>
                </div>
                <button className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90">
                  <Plus className="h-4 w-4" /> Novo
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-y border-border/60 bg-card/30 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-6 py-3 text-left font-medium">Ativo</th>
                      <th className="px-4 py-3 text-right font-medium">Qtd</th>
                      <th className="px-4 py-3 text-right font-medium">Preço</th>
                      <th className="px-4 py-3 text-right font-medium">Var 24h</th>
                      <th className="px-6 py-3 text-right font-medium">Alocação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assets.map((a) => {
                      const up = a.change >= 0;
                      return (
                        <tr
                          key={a.ticker}
                          className="border-b border-border/40 transition-colors hover:bg-accent/30"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent font-mono text-xs font-semibold">
                                {a.ticker.slice(0, 2)}
                              </div>
                              <div>
                                <p className="font-medium">{a.ticker}</p>
                                <p className="text-xs text-muted-foreground">{a.name}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-right font-mono">{a.qty}</td>
                          <td className="px-4 py-4 text-right font-mono">{brl(a.price)}</td>
                          <td
                            className={`px-4 py-4 text-right font-mono ${up ? "text-gain" : "text-loss"}`}
                          >
                            {up ? "+" : ""}
                            {a.change.toFixed(2)}%
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-accent">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{ width: `${(a.alloc / 13) * 100}%` }}
                                />
                              </div>
                              <span className="w-10 font-mono text-xs">{a.alloc}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="glass-card p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold">Últimas transações</h2>
                  <p className="text-xs text-muted-foreground">Este mês</p>
                </div>
              </div>
              <ul className="mt-4 divide-y divide-border/40">
                {transactions.map((t, i) => {
                  const buy = t.type === "buy";
                  return (
                    <li key={i} className="flex items-center justify-between py-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                            buy ? "bg-primary/15 text-gain" : "bg-destructive/15 text-loss"
                          }`}
                        >
                          {buy ? (
                            <ArrowDownRight className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-medium">
                            {buy ? "Compra" : "Venda"} {t.ticker}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {t.qty} @ {brl(t.price)}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground">{t.date}</span>
                    </li>
                  );
                })}
              </ul>
              <button className="mt-4 w-full rounded-lg border border-border bg-card/50 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
                Ver todas
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
