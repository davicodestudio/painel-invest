import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  TrendingUp, Shield, Target, Settings2, Plus, Trash2, Wallet, X, RotateCcw, AlertTriangle, Sparkles,
  LogOut, UserCircle2, Lock, RefreshCw, Users, KeyRound
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { createClientUser } from "@/lib/users.functions";
import type { Session } from "@supabase/supabase-js";

type EntryId = string;
type FinancialEntry = { id: EntryId; date: string; resultado: number | string };
type Profile = { id: string; role: string; nome: string | null; first_login: boolean };
type Notice = { type: "ok" | "error"; text: string };
type ResultStatus = "batida" | "parcial" | "protegida" | "reduzida" | "corrompida";
type ChartPoint = {
  label: string;
  capital: number | null;
  gordura: number | null;
  capitalProj: number | null;
  gorduraProj: number | null;
};

/* ---------------------------------------------------------------
   TOKENS
--------------------------------------------------------------- */
const C = {
  void: "#0A0D11",
  panel: "#12161C",
  panelAlt: "#171C23",
  border: "#232A33",
  borderLight: "#313A46",
  text: "#E7ECF1",
  muted: "#7C8898",
  faint: "#4A5462",
  green: "#1BD97D",
  greenDim: "#0F7A48",
  red: "#FF5468",
  redDim: "#6E1E29",
  amber: "#F2B84B",
  amberDim: "#5E4A20",
  blue: "#5AC8FA",
  blueDim: "#1E5A73",
};

/* ---------------------------------------------------------------
   HELPERS
--------------------------------------------------------------- */
function parseNumberBR(raw: string | number | null | undefined) {
  if (raw === "" || raw === null || raw === undefined) return NaN;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : NaN;
  let s = String(raw).trim().replace(/^R\$\s*/i, "");
  const neg = s.startsWith("-");
  if (neg) s = s.slice(1);
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  // Strict on purpose: a corrupted value like "97.�0" must not be
  // partially parsed as 97. Anything that is not a clean number is NaN
  // here and the raw string is shown in the UI instead.
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  const n = parseFloat(s);
  if (!Number.isFinite(n)) return NaN;
  return neg ? -n : n;
}

function isValidNumber(n: number | null | undefined): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

function formatBRL(n: number | null | undefined) {
  if (!isValidNumber(n)) return "�";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Shows the raw value coming from the database when it cannot be
// converted to a number, so corrupted records display their corrupted
// characters instead of NaN.
function formatBRLRaw(n: number | null | undefined, raw: string | number | null | undefined) {
  if (isValidNumber(n)) return formatBRL(n);
  const s = raw === null || raw === undefined ? "" : String(raw).trim();
  return s !== "" ? s : "�";
}

function formatDateBR(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}`;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function computeHistory(capitalInicial: number, metaPercent: number, rawEntries: FinancialEntry[]) {
  const sorted = [...rawEntries].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.id > b.id ? 1 : -1;
  });
  let capitalBase = capitalInicial;
  let gordura = isValidNumber(capitalInicial) && isValidNumber(metaPercent) ? 0 : NaN;
  const rows = [];
  for (const e of sorted) {
    const meta = capitalBase * (metaPercent / 100);
    const resultadoRaw = e.resultado;
    const resultado = parseNumberBR(e.resultado);
    const capitalAntes = capitalBase;
    const gorduraAntes = gordura;
    let status: ResultStatus;
    let excedente = 0, faltaReal = 0, coberto = 0;

    if (!isValidNumber(resultado) || !isValidNumber(meta) || !isValidNumber(capitalBase)) {
      // Corrupted record (or corrupted config): keep the raw value for
      // display and do not let NaN contaminate capital/margin.
      status = "corrompida";
    } else if (resultado >= meta) {
      excedente = resultado - meta;
      capitalBase += meta;
      gordura += excedente;
      status = "batida";
    } else if (resultado >= 0) {
      capitalBase += resultado;
      status = "parcial";
    } else {
      const perda = -resultado;
      if (gordura >= perda) {
        gordura -= perda;
        coberto = perda;
        status = "protegida";
      } else {
        coberto = gordura;
        faltaReal = perda - gordura;
        gordura = 0;
        capitalBase -= faltaReal;
        status = "reduzida";
      }
    }

    rows.push({
      ...e, resultado, resultadoRaw, meta, capitalAntes, capitalDepois: capitalBase,
      gorduraAntes, gorduraDepois: gordura, status, excedente, faltaReal, coberto,
      pctVsMeta: isValidNumber(resultado) && isValidNumber(meta) && meta !== 0
        ? ((resultado - meta) / meta) * 100
        : NaN,
    });
  }
  return { rows, capitalBase, gordura };
}

function computeProjection(capitalInicio: number, gorduraInicio: number, metaPercent: number, avgResultado: number, horizonDays: number) {
  let cb = capitalInicio;
  let g = gorduraInicio;
  const steps = [];
  for (let i = 1; i <= horizonDays; i++) {
    const meta = cb * (metaPercent / 100);
    let status: ResultStatus;
    if (avgResultado >= meta) {
      const excedente = avgResultado - meta;
      cb += meta;
      g += excedente;
      status = "batida";
    } else if (avgResultado >= 0) {
      cb += avgResultado;
      status = "parcial";
    } else {
      const perda = -avgResultado;
      if (g >= perda) {
        g -= perda;
        status = "protegida";
      } else {
        const falta = perda - g;
        g = 0;
        cb -= falta;
        status = "reduzida";
      }
    }
    steps.push({ i, capital: cb, gordura: g, meta, status });
  }
  return steps;
}

const STATUS_META = {
  batida: { label: "Meta Atingida", color: C.green, dim: C.greenDim },
  parcial: { label: "Retorno Parcial", color: C.blue, dim: C.blueDim },
  protegida: { label: "Protegida pela Margem", color: C.amber, dim: C.amberDim },
  reduzida: { label: "Capital Reduzido", color: C.red, dim: C.redDim },
  corrompida: { label: "Registro Corrompido", color: C.red, dim: C.redDim },
};

/* ---------------------------------------------------------------
   BARÔMETRO DA META
--------------------------------------------------------------- */
function MetaBarometro({ meta, gordura, preview }: { meta: number; gordura: number; preview: number | null }) {
  if (!isValidNumber(meta) || !isValidNumber(gordura)) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ fontSize: 10, letterSpacing: 1, color: C.muted, textTransform: "uppercase" }}>
          Indicador de Meta de Rentabilidade
        </div>
        <div style={{ fontSize: 12, color: C.red, fontFamily: "'JetBrains Mono', monospace" }}>meta �</div>
      </div>
    );
  }
  const hasPreview = preview !== null && !isNaN(preview);
  const val = hasPreview ? preview : 0;
  const topGordura = meta + gordura;
  const scaleMax = Math.max(meta * 1.6, topGordura, val) * 1.1 || 100;
  const scaleMin = Math.min(-meta * 0.5, val * 1.1, 0);
  const range = scaleMax - scaleMin || 1;
  const pct = (v: number) => Math.max(0, Math.min(100, ((v - scaleMin) / range) * 100));

  const zeroPct = pct(0);
  const metaPct = pct(meta);
  const gorduraTopPct = pct(topGordura);
  const valPct = pct(val);

  const barColor = !hasPreview ? C.faint : val >= meta ? C.green : val >= 0 ? C.amber : C.red;
  const fillLow = val >= 0 ? zeroPct : valPct;
  const fillHigh = val >= 0 ? valPct : zeroPct;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ fontSize: 10, letterSpacing: 1, color: C.muted, textTransform: "uppercase" }}>
        Indicador de Meta de Rentabilidade
      </div>
      <div style={{ position: "relative", height: 12, borderRadius: 6, background: C.panelAlt, border: `1px solid ${C.border}`, overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 0, bottom: 0, left: `${metaPct}%`, width: `${Math.max(0, gorduraTopPct - metaPct)}%`, background: `${C.amber}26` }} />
        <div style={{ position: "absolute", top: 0, bottom: 0, left: `${fillLow}%`, width: `${Math.max(0, fillHigh - fillLow)}%`, background: barColor, opacity: hasPreview ? 0.95 : 0.3, transition: "all 0.25s ease" }} />
        <div style={{ position: "absolute", top: 0, bottom: 0, left: `${zeroPct}%`, width: 1, background: C.borderLight }} />
        <div style={{ position: "absolute", top: -2, bottom: -2, left: `${metaPct}%`, width: 2, background: C.green, boxShadow: `0 0 5px ${C.green}` }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: C.faint, fontFamily: "'JetBrains Mono', monospace" }}>
        <span>{formatBRL(scaleMin)}</span>
        <span style={{ color: C.green }}>meta {formatBRL(meta)}</span>
        <span>{formatBRL(scaleMax)}</span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   LOGIN SCREEN
--------------------------------------------------------------- */
function LoginScreen() {
  const [identificador, setIdentificador] = useState("");
  const [senha, setSenha] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    if (e && e.preventDefault) e.preventDefault();
    setLoading(true);
    setError(null);
    
    // Se o usuário digitou um CPF (apenas números), convertemos para um e-mail interno para o Supabase
    let loginEmail = identificador.trim();
    const onlyNumbers = loginEmail.replace(/\D/g, "");
    if (onlyNumbers.length === 11) {
      loginEmail = `${onlyNumbers}@gestorpulse.com`;
    }

    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: senha });
    if (error) setError("Credenciais inválidas. Verifique os dados.");
    setLoading(false);
  }

  return (
    <div style={{ minHeight: "100vh", background: C.void, color: C.text, fontFamily: "'Inter', sans-serif", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ width: "100%", maxWidth: 380 }}>
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{ fontSize: 11, letterSpacing: 2, color: C.green, textTransform: "uppercase", fontWeight: 600 }}>Indicadores de Resultado</div>
          <h1 style={{ margin: "4px 0 0", fontSize: 22, fontWeight: 700 }}>Performance da Carteira</h1>
        </div>

        <div style={panelStyle}>
          <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <label style={labelStyle}>
              CPF ou E-mail
              <input
                type="text" placeholder="admin@admin.com ou 000.000.000-00"
                value={identificador} onChange={e => setIdentificador(e.target.value)}
                style={{ ...inputStyle, fontFamily: "'JetBrains Mono', monospace" }}
                required
              />
            </label>
            <label style={labelStyle}>
              Senha
              <input
                type="password" placeholder="••••••••"
                value={senha} onChange={e => setSenha(e.target.value)}
                style={{ ...inputStyle, fontFamily: "'JetBrains Mono', monospace" }}
                required
              />
            </label>
            {error && <div style={{ fontSize: 12, color: C.red }}>{error}</div>}
            <button type="submit" style={{ ...btnPrimary, opacity: loading ? 0.7 : 1 }} disabled={loading}>
              <Lock size={14} /> {loading ? "Entrando..." : "Entrar"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   FIRST LOGIN SCREEN
--------------------------------------------------------------- */
function FirstLoginScreen({ session, profile, onSuccess }: { session: Session; profile: Profile; onSuccess: () => void }) {
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    if (senha.length < 6) {
      setError("A senha deve ter no mínimo 6 caracteres.");
      setLoading(false);
      return;
    }
    const { error: updateErr } = await supabase.auth.updateUser({ password: senha });
    if (updateErr) {
      setError("Erro ao atualizar senha. Verifique a conexão.");
      setLoading(false);
      return;
    }
    await supabase.from('profiles').update({ first_login: false }).eq('id', session.user.id);
    onSuccess();
  }

  return (
    <div style={{ minHeight: "100vh", background: C.void, color: C.text, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ width: "100%", maxWidth: 380, ...panelStyle }}>
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <KeyRound size={32} color={C.green} style={{ marginBottom: 12 }} />
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>Troca de Senha Obrigatória</h2>
          <p style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>Este é o seu primeiro acesso. Por segurança, crie uma nova senha definitiva.</p>
        </div>
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={labelStyle}>
            Nova Senha
            <input type="password" placeholder="••••••••" value={senha} onChange={e => setSenha(e.target.value)} style={inputStyle} required />
          </label>
          {error && <div style={{ fontSize: 12, color: C.red }}>{error}</div>}
          <button type="submit" style={{ ...btnPrimary, opacity: loading ? 0.7 : 1 }} disabled={loading}>
            {loading ? "Salvando..." : "Salvar e Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   APP MAIN
--------------------------------------------------------------- */
export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [capitalInicial, setCapitalInicial] = useState(1000);
  const [metaPercent, setMetaPercent] = useState(10);
  const [capitalInicialRaw, setCapitalInicialRaw] = useState<string>("1000");
  const [metaPercentRaw, setMetaPercentRaw] = useState<string>("10");
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  
  const [showConfig, setShowConfig] = useState(false);
  const [showUsersModal, setShowUsersModal] = useState(false);
  const [configDraft, setConfigDraft] = useState({ capitalInicial: "1000", metaPercent: "10" });
  const [formDate, setFormDate] = useState(todayISO());
  const [formResultado, setFormResultado] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  
  const [projWindow, setProjWindow] = useState("5");
  const [projHorizon, setProjHorizon] = useState("30");
  
  const [refreshing, setRefreshing] = useState(false);
  const [configConfirmDrastic, setConfigConfirmDrastic] = useState(false);

  const isAdmin = profile?.role === "admin";

  // Init Auth
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Fetch Data when authenticated
  const fetchData = useCallback(async (silent = true) => {
    if (!session) return;
    if (!silent) setRefreshing(true);
    
    try {
      // Profile
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
      const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', session.user.id);
      const role = roles?.some(r => r.role === "admin") ? "admin" : "user";
      setProfile(prof ? { ...prof, role } : null);
      
      // Config
      const { data: conf } = await supabase.from('config').select('*').eq('id', 1).single();
      if (conf) {
        setCapitalInicial(parseNumberBR(conf.capital_inicial));
        setMetaPercent(parseNumberBR(conf.meta_percent));
        setCapitalInicialRaw(String(conf.capital_inicial));
        setMetaPercentRaw(String(conf.meta_percent));
        setConfigDraft({ capitalInicial: String(conf.capital_inicial), metaPercent: String(conf.meta_percent) });
      }
      
      // Entries
      const { data: ent } = await supabase.from('financial_entries').select('*').order('date', { ascending: true });
      if (ent) setEntries(ent);
      
      if (!silent) setNotice({ type: "ok", text: "Dados sincronizados com o banco." });
    } catch (err) {
      if (!silent) setNotice({ type: "error", text: "Erro ao sincronizar dados." });
    } finally {
      setLoading(false);
      if (!silent) setRefreshing(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      fetchData();
    } else {
      setLoading(false);
    }
  }, [session, fetchData]);

  // Realtime subscription setup
  useEffect(() => {
    if (!session) return;
    const channel = supabase.channel('schema-db-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'financial_entries' }, () => {
        fetchData(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'config' }, () => {
        fetchData(true);
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [session, fetchData]);

  const { rows, capitalBase, gordura } = useMemo(
    () => computeHistory(capitalInicial, metaPercent, entries),
    [capitalInicial, metaPercent, entries]
  );

  const metaHoje = capitalBase * (metaPercent / 100);
  const patrimonioTotal = capitalBase + gordura;
  const ganhoTotal = patrimonioTotal - capitalInicial;
  const diasBatidos = rows.filter(r => r.status === "batida").length;
  const diasParciais = rows.filter(r => r.status === "parcial").length;
  const diasProtegidos = rows.filter(r => r.status === "protegida").length;
  const diasReduzidos = rows.filter(r => r.status === "reduzida").length;
  const diasCorrompidos = rows.filter(r => r.status === "corrompida").length;

  const janela = Math.max(1, Math.round(parseNumberBR(projWindow)) || 5);
  const horizonte = Math.max(0, Math.round(parseNumberBR(projHorizon)) || 0);

  const avgResultado = useMemo(() => {
    if (rows.length === 0) return 0;
    const ultimos = rows.slice(-janela).filter(r => isValidNumber(r.resultado));
    if (ultimos.length === 0) return NaN;
    const soma = ultimos.reduce((acc, r) => acc + r.resultado, 0);
    return soma / ultimos.length;
  }, [rows, janela]);

  const projSteps = useMemo(() => {
    if (horizonte <= 0) return [];
    if (!isValidNumber(capitalBase) || !isValidNumber(gordura) || !isValidNumber(metaPercent) || !isValidNumber(avgResultado)) return [];
    return computeProjection(capitalBase, gordura, metaPercent, avgResultado, horizonte);
  }, [capitalBase, gordura, metaPercent, avgResultado, horizonte]);

  const projFinal = projSteps.length ? projSteps[projSteps.length - 1] : null;
  const projPatrimonio = projFinal ? projFinal.capital + projFinal.gordura : patrimonioTotal;

  const chartData = useMemo(() => {
    const base: ChartPoint[] = [{ label: "Início", capital: isValidNumber(capitalInicial) ? capitalInicial : null, gordura: isValidNumber(capitalInicial) && isValidNumber(metaPercent) ? 0 : null, capitalProj: null, gorduraProj: null }];
    rows.forEach((r, idx) => {
      const isLast = idx === rows.length - 1;
      base.push({
        label: formatDateBR(r.date),
        capital: isValidNumber(r.capitalDepois) ? r.capitalDepois : null,
        gordura: isValidNumber(r.gorduraDepois) ? r.gorduraDepois : null,
        capitalProj: isLast && projSteps.length && isValidNumber(r.capitalDepois) ? r.capitalDepois : null,
        gorduraProj: isLast && projSteps.length && isValidNumber(r.gorduraDepois) ? r.gorduraDepois : null,
      });
    });
    if (rows.length === 0 && projSteps.length) {
      base[0].capitalProj = capitalInicial;
      base[0].gorduraProj = 0;
    }
    projSteps.forEach(s => {
      base.push({ label: `+${s.i}d`, capital: null, gordura: null, capitalProj: s.capital, gorduraProj: s.gordura });
    });
    return base;
  }, [rows, capitalInicial, metaPercent, projSteps]);

  const previewNum = parseNumberBR(formResultado);
  const previewValid = !isNaN(previewNum);

  async function handleAddEntry(e: React.FormEvent<HTMLFormElement>) {
    if (e && e.preventDefault) e.preventDefault();
    if (!isAdmin) return;
    if (!previewValid) {
      setNotice({ type: "error", text: "Informe um resultado válido, ex: 281,00 ou -50,00" });
      return;
    }
    const { error } = await supabase.from('financial_entries').insert([{ date: formDate, resultado: String(previewNum) }]);
    if (error) {
      setNotice({ type: "error", text: "Erro ao salvar no banco." });
    } else {
      setFormResultado("");
      setNotice({ type: "ok", text: `Resultado salvo com sucesso.` });
      fetchData(true);
    }
  }

  async function handleDelete(id: EntryId) {
    if (!isAdmin) return;
    await supabase.from('financial_entries').delete().eq('id', id);
    fetchData(true);
  }

  async function handleSaveConfig() {
    if (!isAdmin) return;
    const ci = parseNumberBR(configDraft.capitalInicial);
    const mp = parseNumberBR(configDraft.metaPercent);
    if (isNaN(ci) || ci < 1) { setNotice({ type: "error", text: "Capital inicial inválido." }); return; }
    if (isNaN(mp) || mp <= 0 || mp > 100) { setNotice({ type: "error", text: "Meta % inválida." }); return; }

    const isDrastic = capitalBase > 0 && (ci < capitalBase * 0.1 || ci > capitalBase * 10);
    if (isDrastic && !configConfirmDrastic) {
      setConfigConfirmDrastic(true);
      setNotice({ type: "error", text: `Diferença grande. Clique em Salvar de novo para confirmar.` });
      return;
    }

    setConfigConfirmDrastic(false);
    await supabase.from('config').update({ capital_inicial: String(ci), meta_percent: String(mp) }).eq('id', 1);
    setShowConfig(false);
    setNotice({ type: "ok", text: "Configuração atualizada no banco." });
    fetchData(true);
  }

  async function handleReset() {
    if (!isAdmin) return;
    // Apaga todas as entries
    await supabase.from('financial_entries').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('config').update({ capital_inicial: "1000", meta_percent: "10" }).eq('id', 1);
    setConfirmReset(false);
    setNotice({ type: "ok", text: "Painel reiniciado no banco de dados." });
    fetchData(true);
  }

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  if (loading) {
    return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: C.void, color: C.muted }}>Carregando...</div>;
  }

  if (!session) {
    return <LoginScreen />;
  }

  if (profile?.first_login) {
    return <FirstLoginScreen session={session} profile={profile} onSuccess={() => fetchData(false)} />;
  }

  return (
    <div style={{ minHeight: "100vh", background: C.void, color: C.text, fontFamily: "'Inter', sans-serif", padding: "24px 16px 60px" }}>
      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        
        {/* HEADER */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: 2, color: C.green, textTransform: "uppercase", fontWeight: 600 }}>Indicadores de Resultado</div>
            <h1 style={{ margin: "4px 0 0", fontSize: 24, fontWeight: 700, letterSpacing: -0.3 }}>Performance da Carteira</h1>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.muted, marginRight: 4 }}>
              <UserCircle2 size={16} />
              {profile?.nome || session.user.email}
              <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 20, marginLeft: 2, background: isAdmin ? `${C.green}18` : `${C.blue}18`, color: isAdmin ? C.green : C.blue, border: `1px solid ${isAdmin ? C.greenDim : C.blueDim}` }}>
                {isAdmin ? "Administrador" : "Consulta"}
              </span>
            </div>
            {isAdmin && (
              <>
                <button onClick={() => setShowUsersModal(true)} style={btnGhost}><Users size={14} /> Usuários</button>
                <button onClick={() => setShowConfig(true)} style={btnGhost}><Settings2 size={14} /> Configurar</button>
                <button onClick={() => setConfirmReset(true)} style={btnGhost}><RotateCcw size={14} /> Reiniciar</button>
              </>
            )}
            <button onClick={() => fetchData(false)} style={btnGhost} title="Sincronizar">
              <RefreshCw size={14} style={{ transform: refreshing ? "rotate(180deg)" : "none", transition: "transform 0.4s ease" }} />
              {refreshing ? "..." : "Atualizar"}
            </button>
            <button onClick={() => supabase.auth.signOut()} style={btnGhost}><LogOut size={14} /> Sair</button>
          </div>
        </div>

        {notice && (
          <div style={{ marginBottom: 16, padding: "10px 14px", borderRadius: 8, fontSize: 13, background: notice.type === "error" ? `${C.red}15` : `${C.green}15`, border: `1px solid ${notice.type === "error" ? C.redDim : C.greenDim}`, color: notice.type === "error" ? C.red : C.green }}>
            {notice.text}
          </div>
        )}

        {/* STAT CARDS */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, marginBottom: 20 }}>
          <StatCard icon={<Wallet size={16} />} label="Capital em Gestão" value={formatBRLRaw(capitalBase, capitalInicialRaw)} color={C.text} />
          <StatCard icon={<Target size={16} />} label={`Meta de Rentabilidade (${isValidNumber(metaPercent) ? `${metaPercent}%` : metaPercentRaw})`} value={formatBRLRaw(metaHoje, metaPercentRaw)} color={C.green} />
          <StatCard icon={<Shield size={16} />} label="Margem Acumulada" value={formatBRL(gordura)} color={C.amber} />
          <StatCard icon={<TrendingUp size={16} />} label="Patrimônio Total" value={formatBRLRaw(patrimonioTotal, capitalInicialRaw)} color={C.text} sub={isValidNumber(ganhoTotal) ? `${ganhoTotal >= 0 ? "+" : ""}${formatBRL(ganhoTotal)} de retorno` : "� de retorno"} />
        </div>

        {/* MAIN GRID */}
        <div style={{ display: "grid", gridTemplateColumns: isAdmin ? "minmax(260px, 320px) 1fr" : "1fr", gap: 16, marginBottom: 20 }}>
          
          {isAdmin && (
            <div style={panelStyle}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Lançar Resultado</div>
              <form onSubmit={handleAddEntry} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <label style={labelStyle}>
                  Data
                  <input type="date" value={formDate} onChange={e => setFormDate(e.target.value)} style={inputStyle} required />
                </label>
                <label style={labelStyle}>
                  Retorno do Período (R$)
                  <input type="text" inputMode="decimal" placeholder="ex: 281,00 ou -50,00" value={formResultado} onChange={e => setFormResultado(e.target.value)} style={{ ...inputStyle, fontFamily: "'JetBrains Mono', monospace" }} required />
                </label>
                <MetaBarometro meta={metaHoje} gordura={gordura} preview={previewValid ? previewNum : null} />
                <button type="submit" style={btnPrimary}><Plus size={14} /> Lançar Resultado</button>
              </form>
            </div>
          )}

          <div style={panelStyle}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Performance Histórica</div>
            <div style={{ width: "100%", height: 220 }}>
              <ResponsiveContainer>
                <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="capGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={C.green} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={C.green} stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gordGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={C.amber} stopOpacity={0.5} />
                      <stop offset="100%" stopColor={C.amber} stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={C.border} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: C.muted, fontSize: 11 }} axisLine={{ stroke: C.border }} tickLine={false} />
                  <YAxis tick={{ fill: C.muted, fontSize: 11 }} axisLine={false} tickLine={false} width={70} tickFormatter={(v) => `R$${Math.round(v)}`} />
                  <Tooltip contentStyle={{ background: C.panelAlt, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12 }} labelStyle={{ color: C.muted }} formatter={(v, name) => [formatBRL(Number(v)), name === "capital" ? "Capital" : "Margem de Performance"]} />
                  <Area type="monotone" dataKey="capital" stackId="1" stroke={C.green} fill="url(#capGrad)" strokeWidth={2} connectNulls={false} />
                  <Area type="monotone" dataKey="gordura" stackId="1" stroke={C.amber} fill="url(#gordGrad)" strokeWidth={2} connectNulls={false} />
                  <Area type="monotone" dataKey="capitalProj" stackId="2" stroke={C.green} fill="transparent" strokeWidth={2} strokeDasharray="4 4" connectNulls />
                  <Area type="monotone" dataKey="gorduraProj" stackId="2" stroke={C.amber} fill="transparent" strokeWidth={2} strokeDasharray="4 4" connectNulls />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div style={{ display: "flex", gap: 16, fontSize: 11, color: C.muted, marginTop: 6, flexWrap: "wrap" }}>
              <span><Dot color={C.green} /> Capital (evolução por degraus de meta)</span>
              <span><Dot color={C.amber} /> Margem de Performance (proteção)</span>
              {projSteps.length > 0 && <span style={{ color: C.faint }}>┄┄ projeção</span>}
            </div>
          </div>
        </div>

        {/* SUMMARY STRIP */}
        <div style={{ display: "flex", gap: 20, flexWrap: "wrap", fontSize: 12, color: C.muted, marginBottom: 14, padding: "0 4px" }}>
          <span>{rows.length} período(s) registrado(s)</span>
          <span style={{ color: C.green }}>{diasBatidos} atingida(s)</span>
          <span style={{ color: C.blue }}>{diasParciais} parcial(is)</span>
          <span style={{ color: C.amber }}>{diasProtegidos} protegido(s)</span>
          <span style={{ color: C.red }}>{diasReduzidos} redução(ões)</span>
          {diasCorrompidos > 0 && <span style={{ color: C.red }}>{diasCorrompidos} corrompido(s)</span>}
        </div>

        {/* HISTORY TABLE */}
        <div style={{ ...panelStyle, padding: 0, overflow: "hidden" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left" }}>
                  {["Data", "Retorno", "Meta do Período", "% vs. Meta", "Status", "Capital Resultante", "Margem Resultante", ...(isAdmin ? [""] : [])].map(h => (
                    <th key={h} style={{ padding: "10px 14px", fontSize: 11, color: C.muted, fontWeight: 500, whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...rows].reverse().map((r) => {
                  const st = STATUS_META[r.status];
                  return (
                    <tr key={r.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                      <td style={tdStyle}>{formatDateBR(r.date)}</td>
                      <td style={{ ...tdStyle, fontFamily: "'JetBrains Mono', monospace", color: isValidNumber(r.resultado) && r.resultado >= 0 ? C.green : C.red }}>{isValidNumber(r.resultado) ? `${r.resultado >= 0 ? "+" : ""}${formatBRL(r.resultado)}` : String(r.resultadoRaw ?? "�")}</td>
                      <td style={{ ...tdStyle, fontFamily: "'JetBrains Mono', monospace", color: C.muted }}>{formatBRL(r.meta)}</td>
                      <td style={{ ...tdStyle, fontFamily: "'JetBrains Mono', monospace", color: isValidNumber(r.pctVsMeta) && r.pctVsMeta >= 0 ? C.green : C.red }}>{isValidNumber(r.pctVsMeta) ? `${r.pctVsMeta >= 0 ? "+" : ""}${r.pctVsMeta.toFixed(1)}%` : "�%"}</td>
                      <td style={tdStyle}><span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 20, background: `${st.color}18`, color: st.color, border: `1px solid ${st.dim}` }}>{st.label}</span></td>
                      <td style={{ ...tdStyle, fontFamily: "'JetBrains Mono', monospace" }}>{formatBRL(r.capitalDepois)}</td>
                      <td style={{ ...tdStyle, fontFamily: "'JetBrains Mono', monospace", color: C.amber }}>{formatBRL(r.gorduraDepois)}</td>
                      {isAdmin && (
                        <td style={tdStyle}>
                          <button onClick={() => handleDelete(r.id)} style={{ background: "none", border: "none", cursor: "pointer", color: C.faint }}><Trash2 size={14} /></button>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr><td colSpan={isAdmin ? 8 : 7} style={{ padding: 24, textAlign: "center", color: C.faint }}>Nenhum resultado lançado ainda.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showConfig && (
        <Modal onClose={() => setShowConfig(false)} title="Configurar Capital e Meta">
          <label style={labelStyle}>
            Capital Inicial (R$)
            <input type="text" inputMode="decimal" value={configDraft.capitalInicial} onChange={e => { setConfigDraft(d => ({ ...d, capitalInicial: e.target.value })); setConfigConfirmDrastic(false); }} style={{ ...inputStyle, fontFamily: "'JetBrains Mono', monospace" }} />
          </label>
          <label style={labelStyle}>
            Meta de Rentabilidade Diária (%)
            <input type="text" inputMode="decimal" value={configDraft.metaPercent} onChange={e => { setConfigDraft(d => ({ ...d, metaPercent: e.target.value })); setConfigConfirmDrastic(false); }} style={{ ...inputStyle, fontFamily: "'JetBrains Mono', monospace" }} />
          </label>
          <button onClick={handleSaveConfig} style={{ ...btnPrimary, marginTop: 14 }}>Salvar</button>
        </Modal>
      )}

      {showUsersModal && <UsersModal onClose={() => setShowUsersModal(false)} />}

      {confirmReset && (
        <Modal onClose={() => setConfirmReset(false)} title="Reiniciar Painel">
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 16 }}>
            <AlertTriangle size={18} color={C.red} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.5 }}>Isso apaga todos os períodos registrados. Não pode ser desfeito.</div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => setConfirmReset(false)} style={btnGhost}>Cancelar</button>
            <button onClick={handleReset} style={{ ...btnPrimary, background: C.red, borderColor: C.redDim }}>Reiniciar tudo</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   SMALL UI PIECES
--------------------------------------------------------------- */
function StatCard({ icon, label, value, color, sub }: { icon: React.ReactNode; label: string; value: string; color: string; sub?: string }) {
  return (
    <div style={panelStyle}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, color: C.muted, fontSize: 11, marginBottom: 8 }}>{icon} {label}</div>
      <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 22, fontWeight: 700, color }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: C.faint, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}
function Dot({ color }: { color: string }) { return <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 8, background: color, marginRight: 5 }} />; }
function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "#000000AA", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16 }}>
      <div style={{ ...panelStyle, width: "100%", maxWidth: 360 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{title}</div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer" }}><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   STYLES
--------------------------------------------------------------- */
const panelStyle: React.CSSProperties = { background: C.panel, border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 };
const labelStyle: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: C.muted };
const inputStyle: React.CSSProperties = { background: C.panelAlt, border: `1px solid ${C.border}`, borderRadius: 8, padding: "9px 10px", color: C.text, fontSize: 13, outline: "none" };
const btnPrimary: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: C.green, color: "#06170F", border: `1px solid ${C.greenDim}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer", width: "100%" };
const btnGhost: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, background: C.panelAlt, color: C.text, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px", fontSize: 12, fontWeight: 500, cursor: "pointer" };
const tdStyle: React.CSSProperties = { padding: "10px 14px", whiteSpace: "nowrap", color: C.text };

/* ---------------------------------------------------------------
   USERS MODAL
--------------------------------------------------------------- */
function UsersModal({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<Notice | null>(null);
  const createUser = useServerFn(createClientUser);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    let loginEmail = email.trim();
    const onlyNumbers = loginEmail.replace(/\D/g, "");
    if (onlyNumbers.length === 11) {
      loginEmail = `${onlyNumbers}@gestorpulse.com`;
    }

    try {
      if (senha.length < 6) throw new Error("A senha temporária deve ter no mínimo 6 caracteres.");
      if (!/^\S+@\S+\.\S+$/.test(loginEmail)) throw new Error("Informe um CPF com 11 dígitos ou um e-mail válido.");
      const result = await createUser({ data: { email: loginEmail, password: senha, nome } });
      if (!result.ok) throw new Error(result.error);
      setMsg({ type: "ok", text: "Conta criada! O usuário precisará trocar a senha no 1º acesso." });
      setEmail(""); setNome(""); setSenha("");
    } catch (err) {
      setMsg({ type: "error", text: err instanceof Error ? err.message : "Erro ao criar usuário" });
    }
    setLoading(false);
  }

  return (
    <Modal onClose={onClose} title="Criar Nova Conta">
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label style={labelStyle}>
          Nome do Cliente
          <input type="text" value={nome} onChange={e => setNome(e.target.value)} style={inputStyle} required />
        </label>
        <label style={labelStyle}>
          CPF ou E-mail
          <input type="text" placeholder="ex: 123.456.789-00" value={email} onChange={e => setEmail(e.target.value)} style={inputStyle} required />
        </label>
        <label style={labelStyle}>
          Senha Temporária
          <input type="text" value={senha} onChange={e => setSenha(e.target.value)} style={inputStyle} required />
        </label>
        {msg && <div style={{ fontSize: 12, padding: 8, borderRadius: 6, background: msg.type === "error" ? `${C.red}15` : `${C.green}15`, color: msg.type === "error" ? C.red : C.green }}>{msg.text}</div>}
        <button type="submit" style={{ ...btnPrimary, marginTop: 8 }} disabled={loading}>
          {loading ? "Criando..." : "Criar Usuário"}
        </button>
      </form>
    </Modal>
  );
}
