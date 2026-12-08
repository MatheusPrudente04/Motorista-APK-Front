import { useEffect, useRef, useState } from "react";
import {
  Bell, Box, ClipboardCheck, Signature, MapPin, CheckCircle2, LogOut, LogIn,
  Navigation, Phone, AlertCircle, Check,
} from "lucide-react";
import { cn } from "./utils/cn";
import { Logo, Reveal, SectionTitle, Chip, InfoRow, Field, BtnPrimary, BtnOutline, Banner, ToastHost, type Toast } from "./ui";
import {
  LeitorPopup, SaidasPopup, ConferenciaPopup, CheckinPopup, AvisoCaixaPopup,
  AvisoRecolhimentoPopup, DescarregarPopup, DivergenciaPopup, AvisosPopup, ProdutoErradoPopup, type PushToast,
} from "./popups";

type ModalKind =
  | null | "leitor" | "saidas" | "conferencia" | "checkin" | "avisoCaixa"
  | "avisoRecolhimento" | "descarregar" | "divergencia" | "avisos" | "produtoErrado";

const USER = "José Wanderson Da Silva Pimentel";

const DELIVERIES = [
  { id: 1, ordem: "01", endereco: "Rua Exemplo, 123 – Bairro", nome: "Cliente exemplo", data: "02/12/2026", chips: [["Bandeja", 10], ["Caixotão", 4], ["Isopor", 2], ["Caixa pq", 6], ["Outros", 0]] as [string, number][] },
  { id: 2, ordem: "02", endereco: "Rua Exemplo, 123 – Bairro", nome: "Cliente exemplo", data: "02/12/2026", chips: [["Bandeja", 10], ["Caixotão", 4], ["Isopor", 2], ["Caixa pq", 6], ["Outros", 0]] as [string, number][] },
];

export default function App() {
  const [modal, setModal] = useState<ModalKind>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmed, setConfirmed] = useState<number[]>([]);
  const [activeDelivery, setActiveDelivery] = useState(1);
  const [coletados, setColetados] = useState({ bandeja: 12, caixotao: 5, maloqueira: 8, pregados: 3 });
  const [saida, setSaida] = useState({ bandeja: 0, caixotao: 0, maloqueira: 0, total: 0 });
  const [registered, setRegistered] = useState<string[]>([]);
  const [now, setNow] = useState(new Date());

  // ---- registro de retorno form ----
  const emptyRet = { cliente: "", caixotao: "", bandeja: "", caixaPq: "", outros: "", pregados: "", isopor: "", agua: "" };
  const [ret, setRet] = useState(emptyRet);
  const [retStatus, setRetStatus] = useState<null | "ok" | "err">(null);
  const [motivoMode, setMotivoMode] = useState(false);
  const [motivo, setMotivo] = useState("");
  const formRef = useRef<HTMLDivElement>(null);
  const [highlight, setHighlight] = useState(false);

  // ---- pesquisar ----
  const [code, setCode] = useState("");
  const [found, setFound] = useState({ Band: 0, Caix: 0, Mal: 0, Leg: 0, Coco: 0 });
  const [foundOk, setFoundOk] = useState(false);

  const toast: PushToast = (msg, kind = "ok", onTap) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind, onTap }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), onTap ? 6000 : 3400);
  };
  const dismiss = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    const a = setTimeout(() => setModal("avisos"), 1800);
    const b = setTimeout(() => toast("Nova solicitação de recolhimento de caixas", "info", () => setModal("avisoCaixa")), 9000);
    const c = setTimeout(() => toast("Solicitação de recolhimento · Fornecedor exemplo", "info", () => setModal("avisoRecolhimento")), 16000);
    return () => { clearInterval(t); clearTimeout(a); clearTimeout(b); clearTimeout(c); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setHighlight(true);
    setTimeout(() => setHighlight(false), 2400);
  };

  const confirmarEntrega = (id: number) => { setActiveDelivery(id); setModal("conferencia"); };

  const registrar = () => {
    const num = (v: string) => parseInt(v) || 0;
    if (motivoMode) {
      if (!motivo.trim()) { toast("Descreva o motivo da não coleta", "warn"); return; }
      toast("Ocorrência de não coleta enviada à base", "ok");
      setMotivo(""); setMotivoMode(false); setRetStatus(null);
      return;
    }
    const sum = num(ret.caixotao) + num(ret.bandeja) + num(ret.caixaPq) + num(ret.outros) + num(ret.pregados) + num(ret.isopor) + num(ret.agua);
    if (sum === 0) { setRetStatus("err"); return; }
    const cliente = ret.cliente.trim() || "Cliente escolha";
    if (registered.includes(cliente)) { setModal("divergencia"); return; }
    doRegister(sum, cliente);
  };

  const doRegister = (sumArg?: number, clienteArg?: string) => {
    const num = (v: string) => parseInt(v) || 0;
    const sum = sumArg ?? Object.values(ret).reduce((a, b) => a + num(b), 0);
    const cliente = clienteArg ?? (ret.cliente.trim() || "Cliente escolha");
    setRegistered((r) => [...r, cliente]);
    setColetados((c) => ({ ...c, bandeja: c.bandeja + num(ret.bandeja), caixotao: c.caixotao + num(ret.caixotao), pregados: c.pregados + num(ret.pregados) }));
    setSaida((s) => ({ bandeja: s.bandeja + num(ret.bandeja), caixotao: s.caixotao + num(ret.caixotao), maloqueira: s.maloqueira, total: s.total + sum }));
    setRetStatus("ok");
    toast(`Retorno de ${cliente} registrado com sucesso`, "ok");
    setRet((r) => ({ ...emptyRet, cliente: r.cliente }));
  };

  const buscar = (v: string) => {
    setCode(v);
    if (v.trim().length >= 3) { setFound({ Band: 4, Caix: 2, Mal: 1, Leg: 3, Coco: 0 }); setFoundOk(true); }
    else { setFound({ Band: 0, Caix: 0, Mal: 0, Leg: 0, Coco: 0 }); setFoundOk(false); }
  };

  const setR = (k: keyof typeof emptyRet) => (v: string) => { setRet((s) => ({ ...s, [k]: v })); setRetStatus(null); };
  const footerDate = now.toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <div className="min-h-dvh py-0 md:py-8 flex justify-center bg-[radial-gradient(90%_60%_at_50%_0%,#e6f0db_0%,#d9e6cd_60%,#cfdfc0_100%)]">
      {/* moldura de celular no desktop */}
      <div className="w-full max-w-[430px] md:rounded-[44px] md:border-[10px] md:border-[#1d2b20] md:shadow-[0_40px_80px_-30px_rgba(20,45,28,0.5)] bg-moss md:overflow-hidden relative">
        <div className="md:h-[86dvh] md:overflow-y-auto no-scrollbar min-h-dvh">
          <div className="px-5 pt-6 pb-10">

            {/* ================= HEADER ================= */}
            <header className="flex items-center justify-between">
              <div className="anim-logo flex items-center gap-3">
                <Logo size={46} className="drop-shadow-md" />
                <div className="flex items-baseline gap-2">
                  <h1 className="font-display text-[22px] font-extrabold text-pine tracking-tight">Comprove</h1>
                  <span className="text-[13px] font-semibold text-mist">Motorista</span>
                </div>
              </div>
              <div className="anim-user flex items-center gap-2.5">
                <button onClick={() => setModal("avisos")} className="press relative p-2 rounded-full bg-white/70 border border-line text-fern" aria-label="avisos">
                  <Bell size={17} />
                  <span className="badge-dot absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-leaf ring-2 ring-moss" />
                </button>
                <div className="w-10 h-10 rounded-full bg-white border border-line flex items-center justify-center font-display font-extrabold text-[13px] text-fern shadow-sm">JP</div>
              </div>
            </header>
            <p className="anim-hello mt-3 text-[13.5px] font-semibold">
              <span className="text-fern">Bem-vindo de volta, </span>
              <span className="text-pine">{USER}</span>
            </p>

            {/* ================= HERO ================= */}
            <Reveal className="mt-5">
              <button onClick={scrollToForm} className="press w-full text-left rounded-[24px] bg-[linear-gradient(120deg,#1fb452_0%,#23c156_55%,#2fd066_100%)] p-5 flex items-center justify-between shadow-[0_18px_36px_-14px_rgba(23,163,71,0.55)]">
                <span className="font-display text-[21px] font-extrabold text-white leading-tight max-w-[190px]">
                  Registrar Retorno de Caixa
                </span>
                <span className="dash-spin shrink-0 w-[74px] h-[74px] rounded-full border-2 border-dashed border-white/60 flex items-center justify-center">
                  <span className="float-soft text-white"><Box size={30} strokeWidth={2.2} /></span>
                </span>
              </button>
            </Reveal>

            {/* ================= QUICK ACTIONS ================= */}
            <div className="grid grid-cols-3 gap-3 mt-4">
              {[
                { icon: <ClipboardCheck size={24} />, label: "Check-list", go: () => setModal("checkin") },
                { icon: <Signature size={24} />, label: "Canhoto", go: () => setModal("leitor") },
                { icon: <MapPin size={24} />, label: "Fim de Rota", go: () => setModal("descarregar") },
              ].map((a, i) => (
                <Reveal key={a.label} delay={i * 70}>
                  <button onClick={a.go} className="press w-full rounded-2xl bg-card border border-line px-2 py-4 flex flex-col items-center gap-2.5 shadow-[0_6px_16px_-10px_rgba(23,40,30,0.35)] hover:border-leaf/50">
                    <span className="text-fern">{a.icon}</span>
                    <span className="font-display text-[12.5px] font-bold text-pine">{a.label}</span>
                  </button>
                </Reveal>
              ))}
            </div>

            <p className="mt-4 text-[12.5px] leading-relaxed text-mist font-medium px-0.5">
              Para o bom funcionamento da aplicação é necessário acionar sua geolocalização.
            </p>

            {/* ================= ENTREGAS ================= */}
            <Reveal><SectionTitle emoji="📦" title="Confirme Suas Entregas" /></Reveal>
            <div className="space-y-4">
              {DELIVERIES.map((d, i) => (
                <Reveal key={d.id} delay={i * 80}>
                  <div className={cn("rounded-[22px] bg-card border p-4.5 shadow-[0_10px_26px_-16px_rgba(23,40,30,0.4)] transition-colors", confirmed.includes(d.id) ? "border-leaf/60" : "border-line")}>
                    <InfoRow label="Endereço" value={d.endereco} />
                    <InfoRow label="Nome" value={d.nome} />
                    <InfoRow label="Ordem" value={d.ordem} />
                    <InfoRow label="Data de entrega" value={d.data} />
                    <div className="flex gap-2 overflow-x-auto no-scrollbar mt-3 pb-1">
                      {d.chips.map(([l, v]) => <Chip key={l} label={l} value={v} small />)}
                    </div>
                    {confirmed.includes(d.id) ? (
                      <div className="toast-in mt-3 rounded-full bg-chip border border-chip-line text-fern font-display font-bold text-[14px] py-3 flex items-center justify-center gap-2">
                        <CheckCircle2 size={17} /> Entrega confirmada
                      </div>
                    ) : (
                      <BtnPrimary className="mt-3" icon={<CheckCircle2 size={17} />} onClick={() => confirmarEntrega(d.id)}>
                        Confirmar entrega
                      </BtnPrimary>
                    )}
                  </div>
                </Reveal>
              ))}
            </div>

            {/* ================= EXTRATO ================= */}
            <Reveal><SectionTitle emoji="📊" title="Extrato" /></Reveal>
            <Reveal>
              <div className="rounded-[22px] bg-card border border-line p-4.5 shadow-[0_10px_26px_-16px_rgba(23,40,30,0.4)]">
                <InfoRow label="Data" value="02/12/2026" />
                <InfoRow label="Nome" value="Motorista exemplo" />
                <div className="flex gap-2 overflow-x-auto no-scrollbar mt-3 pb-1">
                  <Chip label="Bandeja" value={10} small /><Chip label="Caixotão" value={4} small />
                  <Chip label="Maloqueira" value={6} small /><Chip label="Isopor" value={2} small />
                </div>
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <button onClick={() => setModal("saidas")} className="press rounded-xl bg-chip/70 border border-chip-line/60 py-4 flex flex-col items-center gap-1.5 hover:border-leaf/50">
                    <LogOut size={19} className="text-fern" />
                    <span className="text-[12px] font-bold text-pine">Saiu da empresa</span>
                  </button>
                  <button onClick={() => toast("Retorno à empresa registrado · " + now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }), "ok")} className="press rounded-xl bg-chip/70 border border-chip-line/60 py-4 flex flex-col items-center gap-1.5 hover:border-leaf/50">
                    <LogIn size={19} className="text-fern" />
                    <span className="text-[12px] font-bold text-pine">Retornou para empresa</span>
                  </button>
                </div>
              </div>
            </Reveal>

            <Reveal>
              <p className="mt-6 mb-3 px-1 font-display font-bold text-[15px] text-pine">Coletados por você nas últimas 16h</p>
              <div className="grid grid-cols-4 gap-2.5">
                {[
                  ["Bandeja", coletados.bandeja], ["Caixotão", coletados.caixotao],
                  ["Maloqueira", coletados.maloqueira], ["Pregados", coletados.pregados],
                ].map(([l, v]) => (
                  <div key={l as string} className="rounded-xl bg-card border border-line py-3 text-center shadow-sm">
                    <p key={v as number} className="pop font-display text-[19px] font-extrabold text-pine leading-none">{v}</p>
                    <p className="text-[10.5px] font-bold text-fern mt-1">{l}</p>
                  </div>
                ))}
              </div>
            </Reveal>

            {/* ================= RECOLHIMENTO DE CAIXAS ================= */}
            <Reveal><SectionTitle emoji="📦" title="Recolhimento de Caixas" /></Reveal>
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <Reveal key={n} delay={n * 60}>
                  <div className="rounded-[22px] bg-card border border-line p-4.5 shadow-[0_10px_26px_-16px_rgba(23,40,30,0.4)]">
                    <InfoRow label="Nome" value="Cliente exemplo" />
                    <InfoRow label="Endereço" value="Rua Exemplo, 123" />
                    <BtnOutline className="mt-3" icon={<Navigation size={15} />} onClick={() => toast("Abrindo rota no mapa…", "info")}>
                      Ver rota
                    </BtnOutline>
                  </div>
                </Reveal>
              ))}
            </div>

            {/* ================= RECOLHIMENTOS ================= */}
            <Reveal><SectionTitle emoji="🚚" title="Recolhimentos" /></Reveal>
            <Reveal>
              <div className="rounded-[22px] bg-card border border-line p-4.5 shadow-[0_10px_26px_-16px_rgba(23,40,30,0.4)]">
                <InfoRow label="Objeto" value="Caixotão" />
                <InfoRow label="Endereço" value="Av. Exemplo, 456" />
                <InfoRow label="Motorista" value="Motorista exemplo" />
                <InfoRow label="Fornecedor" value="Fornecedor exemplo - 1234" />
                <InfoRow label="Telefone do fornecedor" value="(11) 90000-0000" />
                <div className="grid grid-cols-2 gap-3 mt-3.5">
                  <BtnOutline icon={<Phone size={15} />} onClick={() => toast("Chamando (11) 90000-0000…", "info")}>Ligar</BtnOutline>
                  <BtnPrimary icon={<MapPin size={16} />} onClick={() => toast("Traçando rota até o fornecedor…", "info")}>Rota</BtnPrimary>
                </div>
              </div>
            </Reveal>

            {/* ================= TOTAL SAÍDA ================= */}
            <Reveal><SectionTitle emoji="🧺" title="Total saída" /></Reveal>
            <Reveal>
              <div className="rounded-[22px] bg-card border border-line p-4.5 shadow-[0_10px_26px_-16px_rgba(23,40,30,0.4)]">
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  <Chip label="Bandeja" value={saida.bandeja} small />
                  <Chip label="Caixotão" value={saida.caixotao} small />
                  <Chip label="Maloqueira" value={saida.maloqueira} small />
                  <Chip label="Total" value={saida.total} small />
                </div>
              </div>
            </Reveal>

            {/* ================= PESQUISAR ================= */}
            <Reveal><SectionTitle emoji="🗺️" title="Pesquisar último recolhimento do cliente" /></Reveal>
            <Reveal>
              <div className="rounded-[22px] bg-card border border-line p-4.5 shadow-[0_10px_26px_-16px_rgba(23,40,30,0.4)]">
                <Field label="Cliente" placeholder="código" value={code} onChange={buscar} />
                <div className="flex gap-2 overflow-x-auto no-scrollbar mt-3 pb-0.5">
                  {(Object.entries(found) as [string, number][]).map(([l, v]) => <Chip key={l} label={l} value={v} small />)}
                </div>
                {foundOk && <p className="toast-in mt-2.5 text-[11.5px] font-bold text-fern">Último recolhimento encontrado · 02/12/2026</p>}
              </div>
            </Reveal>

            {/* ================= REGISTRO DE RETORNO ================= */}
            <div ref={formRef} className="scroll-mt-6">
              <Reveal><SectionTitle emoji="🍃" title="Registro de Retorno de Caixas" /></Reveal>
            </div>
            <Reveal>
              <div className={cn("rounded-[22px] bg-card border p-4.5 shadow-[0_10px_26px_-16px_rgba(23,40,30,0.4)] transition-shadow", highlight ? "border-leaf ring-pulse" : "border-line")}>
                <Field label="Cliente" placeholder="Cliente escolha" value={ret.cliente} onChange={setR("cliente")} />
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <Field label="Caixotão:" placeholder="Quantidade" numeric value={ret.caixotao} onChange={setR("caixotao")} />
                  <Field label="Bandeja:" placeholder="Quantidade" numeric value={ret.bandeja} onChange={setR("bandeja")} />
                  <Field label="Caixa pq:" placeholder="Quantidade" numeric value={ret.caixaPq} onChange={setR("caixaPq")} />
                  <Field label="Outros:" placeholder="Quantidade" numeric value={ret.outros} onChange={setR("outros")} />
                  <Field label="Pregados/descartáveis:" placeholder="Quantidade" numeric value={ret.pregados} onChange={setR("pregados")} />
                  <Field label="Isopor:" placeholder="Quantidade" numeric value={ret.isopor} onChange={setR("isopor")} />
                </div>
                <div className="mt-3">
                  <Field label="Água de coco:" placeholder="Quantidade" numeric value={ret.agua} onChange={setR("agua")} />
                </div>

                {motivoMode && (
                  <div className="toast-in mt-3">
                    <Field label="Motivo da não coleta" placeholder="Descreva o que aconteceu…" value={motivo} onChange={setMotivo} />
                  </div>
                )}

                <button
                  onClick={() => { setMotivoMode((m) => !m); setRetStatus(null); }}
                  className="press mt-4 w-full rounded-full border-[1.5px] border-leaf/60 text-fern font-display font-bold text-[13.5px] py-3 flex items-center justify-center gap-2 hover:bg-leaf/10"
                >
                  <AlertCircle size={16} /> Não foi possível coletar? Clique aqui
                </button>

                {retStatus === "err" && <div className="mt-3"><Banner kind="err">Necessário lançar pelo menos um valor!</Banner></div>}
                {retStatus === "ok" && <div className="mt-3"><Banner kind="ok">Retorno registrado com sucesso!</Banner></div>}

                <BtnPrimary className="mt-3" icon={<Check size={17} />} onClick={registrar}>Registrar</BtnPrimary>
              </div>
            </Reveal>

            <footer className="mt-8 text-center text-[12px] font-semibold text-mist capitalize">
              grupo jfc · {footerDate}
            </footer>
          </div>
        </div>

        {/* ================= POPUPS ================= */}
        <LeitorPopup open={modal === "leitor"} onClose={() => setModal(null)} toast={toast} />
        <SaidasPopup open={modal === "saidas"} onClose={() => setModal(null)} toast={toast} />
        <ConferenciaPopup
          key={`conf-${activeDelivery}-${confirmed.includes(activeDelivery)}`}
          open={modal === "conferencia"} onClose={() => setModal(null)}
          ordem={String(DELIVERIES.find((d) => d.id === activeDelivery)?.ordem ?? "01")}
          expected={22}
          onConfirmed={() => setConfirmed((c) => [...new Set([...c, activeDelivery])])}
          onProdutoErrado={() => setModal("produtoErrado")}
          toast={toast}
        />
        <CheckinPopup open={modal === "checkin"} onClose={() => setModal(null)} toast={toast} />
        <AvisoCaixaPopup open={modal === "avisoCaixa"} onClose={() => setModal(null)} />
        <AvisoRecolhimentoPopup open={modal === "avisoRecolhimento"} onClose={() => setModal(null)} />
        <DescarregarPopup open={modal === "descarregar"} onClose={() => setModal(null)} toast={toast} />
        <DivergenciaPopup
          open={modal === "divergencia"}
          onCancel={() => setModal(null)}
          onConfirm={() => { setModal(null); doRegister(); }}
        />
        <AvisosPopup open={modal === "avisos"} onClose={() => setModal(null)} />
        <ProdutoErradoPopup open={modal === "produtoErrado"} onClose={() => setModal("conferencia")} />
        <ToastHost toasts={toasts} dismiss={dismiss} />
      </div>
    </div>
  );
}
