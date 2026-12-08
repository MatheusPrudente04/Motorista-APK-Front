import { useState } from "react";
import {
  ClipboardCheck, Boxes, ScanLine, Camera, RefreshCw, Zap, Plus, MapPin,
  PackageSearch, Recycle, Truck, CheckCircle2, Pencil, BellRing, Image as ImageIcon,
} from "lucide-react";
import { Modal, Field, BtnPrimary, BtnOutline, Banner } from "./ui";

export type PushToast = (msg: string, kind?: "ok" | "warn" | "info", onTap?: () => void) => void;
const hora = () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/* ---------------- viewfinder (câmera) ---------------- */
function Viewfinder({ hint, scanning, onTap }: { hint: string; scanning: boolean; onTap: () => void }) {
  return (
    <button
      onClick={onTap}
      className="press relative w-full h-[168px] rounded-2xl overflow-hidden bg-[radial-gradient(120%_120%_at_30%_20%,#14532d_0%,#0a3a1f_55%,#052713_100%)] flex items-center justify-center"
    >
      <span className="corner-pulse absolute left-5 top-5 w-7 h-7 border-l-[3px] border-t-[3px] border-leaf rounded-tl-lg" />
      <span className="corner-pulse absolute right-5 top-5 w-7 h-7 border-r-[3px] border-t-[3px] border-leaf rounded-tr-lg" />
      <span className="corner-pulse absolute left-5 bottom-5 w-7 h-7 border-l-[3px] border-b-[3px] border-leaf rounded-bl-lg" />
      <span className="corner-pulse absolute right-5 bottom-5 w-7 h-7 border-r-[3px] border-b-[3px] border-leaf rounded-br-lg" />
      {scanning && <span className="scanline absolute left-6 right-6 h-[2px] bg-leaf shadow-[0_0_14px_2px_rgba(35,193,86,0.8)] rounded-full" />}
      <span className="flex flex-col items-center gap-2 text-leaf/90">
        <ScanLine size={26} className={scanning ? "animate-pulse" : ""} />
        <span className="text-[11.5px] font-semibold text-leaf/80">{scanning ? "Escaneando…" : hint}</span>
      </span>
    </button>
  );
}

/* ============ 1 · LEITOR MOTORISTA — Leitor de nota / canhoto ============ */
export function LeitorPopup({ open, onClose, toast }: { open: boolean; onClose: () => void; toast: PushToast }) {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState("");
  const [flash, setFlash] = useState(false);
  const [photo, setPhoto] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [recentes, setRecentes] = useState([
    "Cliente exemplo — Nota 12345",
    "Cliente exemplo 2 — Nota 12346",
  ]);

  const scan = () => {
    if (scanning) return;
    setScanning(true);
    setTimeout(() => {
      setResult("NT-482913");
      setScanning(false);
      toast("QR code da nota lido com sucesso", "ok");
    }, 1500);
  };

  const registrar = () => {
    if (!result || !photo) {
      toast("Escaneie o QR code e fotografe o canhoto assinado", "warn");
      return;
    }
    setRecentes((r) => [`Cliente ${codigo || "exemplo"} — Nota ${result}`, ...r].slice(0, 4));
    toast("Comprovante de entrega registrado", "ok");
    setResult(""); setPhoto(false); setCodigo("");
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Leitor de nota / canhoto" icon={<ClipboardCheck size={20} className="text-fern" />}>
      <p className="text-[12px] font-bold text-pine mb-1.5">Escolha a Câmera</p>
      <Viewfinder hint="Aponte para o QR code" scanning={scanning} onTap={scan} />
      <div className="flex items-center gap-2 mt-2.5">
        <div className="flex-1 rounded-xl bg-chip/70 border border-chip-line/60 px-3.5 py-2.5 flex items-center gap-2 text-[13px] font-semibold text-pine">
          <Camera size={15} className="text-fern" /> Câmera traseira
        </div>
        <button onClick={() => toast("Câmera alternada", "info")} className="press p-2.5 rounded-xl bg-chip/70 border border-chip-line/60 text-pine" aria-label="alternar câmera">
          <RefreshCw size={16} />
        </button>
        <button onClick={() => setFlash((f) => !f)} className={`press p-2.5 rounded-xl border ${flash ? "bg-leaf text-white border-leaf" : "bg-chip/70 border-chip-line/60 text-pine"}`} aria-label="flash">
          <Zap size={16} />
        </button>
      </div>

      <p className="text-[12px] font-bold text-pine mt-4 mb-1.5">Resultado do scanner</p>
      <input
        value={result}
        placeholder="Leia o QR code da nota"
        onChange={(e) => setResult(e.target.value)}
        className="w-full rounded-xl bg-chip/60 border border-chip-line/60 px-3.5 py-3 text-[14px] font-medium text-pine placeholder:text-mist/55 outline-none focus:border-leaf focus:ring-4 focus:ring-leaf/15"
      />

      <p className="text-[12px] font-bold text-pine mt-4 mb-1.5">Registro de comprovante de entrega</p>
      <button
        onClick={() => { setPhoto((p) => !p); toast(photo ? "Foto removida" : "Foto do canhoto capturada", "ok"); }}
        className={`press w-full rounded-xl border-2 border-dashed px-4 py-4 flex items-center gap-3 ${photo ? "border-leaf bg-leaf/10" : "border-chip-line bg-chip/40"}`}
      >
        <span className={`p-2 rounded-lg ${photo ? "bg-leaf text-white" : "bg-chip text-fern"}`}>
          {photo ? <CheckCircle2 size={18} /> : <ImageIcon size={18} />}
        </span>
        <span className="text-[13px] font-bold text-pine">{photo ? "Canhoto assinado capturado ✓" : "Tire uma foto do canhoto assinado"}</span>
      </button>
      <p className="text-[11px] font-semibold text-amber mt-2 leading-snug">
        Não esqueça que precisamos da foto da assinatura do recebedor
      </p>

      <BtnPrimary className="mt-4" onClick={registrar} icon={<ClipboardCheck size={17} />}>Registrar</BtnPrimary>

      <div className="mt-4 rounded-xl border border-chip-line/70 bg-chip/30 p-3.5">
        <p className="text-[11.5px] font-bold text-fern mb-1.5">Registrado por você nas últimas 6 horas</p>
        {recentes.map((r) => (
          <p key={r} className="text-[12.5px] font-semibold text-pine/85 leading-relaxed">{r}</p>
        ))}
      </div>

      <div className="mt-3">
        <Field label="Código Cliente" placeholder="Código Cliente" value={codigo} onChange={setCodigo} />
      </div>
    </Modal>
  );
}

/* ============ 2 · Registro de saídas de Caixas ============ */
export function SaidasPopup({ open, onClose, toast }: { open: boolean; onClose: () => void; toast: PushToast }) {
  const [q, setQ] = useState<Record<string, string>>({ caixotao: "", outros: "", bandeja: "", maloqueira: "", legumes: "", agua: "" });
  const [rota, setRota] = useState("");
  const [status, setStatus] = useState<null | "ok" | "err">(null);
  const set = (k: string) => (v: string) => setQ((s) => ({ ...s, [k]: v }));
  const sum = Object.values(q).reduce((a, b) => a + (parseInt(b) || 0), 0);

  const liberar = () => {
    if (sum === 0) { setStatus("err"); return; }
    setStatus("ok");
    toast("Rotina de saída cadastrada com sucesso", "ok");
  };

  return (
    <Modal open={open} onClose={onClose} title="Registro de saídas de Caixas" icon={<Boxes size={20} className="text-fern" />}>
      {status === "ok" && <div className="mb-3"><Banner kind="ok">Rotina cadastrada com sucesso!</Banner></div>}
      <div className="space-y-3">
        <Field label="Rota" placeholder="Rota" value={rota} onChange={setRota} />
        <Field label="Motorista" placeholder="Motorista" value="José Wanderson" onChange={() => {}} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data de saída" placeholder="02/12/2026" value="02/12/2026" onChange={() => {}} />
          <Field label="Código do cliente" placeholder="código" value="" onChange={() => {}} />
        </div>
        <Field label="Cliente / Produtor" placeholder="Cliente / Produtor" value="" onChange={() => {}} />
      </div>

      <p className="font-display font-bold text-[14px] text-pine mt-4 mb-2">Quantidades</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Caixotão" placeholder="Quantidade" numeric value={q.caixotao} onChange={set("caixotao")} />
        <Field label="Outros" placeholder="Quantidade" numeric value={q.outros} onChange={set("outros")} />
        <Field label="Bandeja" placeholder="Quantidade" numeric value={q.bandeja} onChange={set("bandeja")} />
        <Field label="Maloqueira" placeholder="Quantidade" numeric value={q.maloqueira} onChange={set("maloqueira")} />
        <Field label="Legumes" placeholder="Quantidade" numeric value={q.legumes} onChange={set("legumes")} />
        <Field label="Água de coco" placeholder="Quantidade" numeric value={q.agua} onChange={set("agua")} />
      </div>

      {status === "err" && <div className="mt-3"><Banner kind="err">Necessário lançar pelo menos um valor!</Banner></div>}

      <button onClick={() => toast("Imagem base anexada ao lançamento", "ok")} className="press mt-3 w-full rounded-xl border border-chip-line/70 bg-chip/30 px-4 py-3 flex items-center gap-3">
        <span className="text-[18px]">🧺</span>
        <span className="flex-1 text-left text-[13px] font-bold text-pine">Imagem base do lançamento</span>
        <Camera size={17} className="text-fern" />
      </button>

      <BtnPrimary className="mt-4" onClick={liberar}>Liberar</BtnPrimary>
    </Modal>
  );
}

/* ============ 3 · Conferência de carregamento ============ */
export function ConferenciaPopup({
  open, onClose, ordem, expected, onConfirmed, onProdutoErrado, toast,
}: {
  open: boolean; onClose: () => void; ordem: string; expected: number;
  onConfirmed: () => void; onProdutoErrado: () => void; toast: PushToast;
}) {
  const [motorista, setMotorista] = useState("");
  const [input, setInput] = useState("");
  const [total, setTotal] = useState(0);
  const [scanning, setScanning] = useState(false);

  const scan = () => {
    if (scanning || total >= expected) return;
    setScanning(true);
    setTimeout(() => {
      setInput(String(Math.min(6, expected - total)));
      setScanning(false);
    }, 1100);
  };

  const add = () => {
    const v = parseInt(input) || 0;
    if (v <= 0) { onProdutoErrado(); return; }
    const t = total + v;
    setTotal(t); setInput("");
    if (t >= expected) {
      toast(`Entrega ${ordem} conferida e confirmada`, "ok");
      onConfirmed();
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Conferência de carregamento" icon={<PackageSearch size={20} className="text-fern" />}>
      <div className="space-y-3">
        <Field label="Motorista terceirizado" placeholder="Motorista" value={motorista} onChange={setMotorista} />
        <Field label="Data da entrega" placeholder="02/12/2026" value="02/12/2026" onChange={() => {}} />
      </div>
      <p className="text-[12px] font-bold text-pine mt-4 mb-1.5">Escolha a Câmera</p>
      <Viewfinder hint="Aponte para o código de barras" scanning={scanning} onTap={scan} />

      <p className="text-[12px] font-bold text-fern mt-4 mb-1.5">Conferência caixa a caixa</p>
      <div className="flex items-center gap-2">
        <input
          type="number" inputMode="numeric" value={input} placeholder="0"
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 rounded-xl bg-chip/60 border border-chip-line/60 px-3.5 py-3 text-[15px] font-bold text-pine outline-none focus:border-leaf focus:ring-4 focus:ring-leaf/15"
        />
        <button onClick={add} className="press p-3.5 rounded-full bg-leaf text-white shadow-[0_8px_18px_-8px_rgba(23,163,71,0.7)]" aria-label="adicionar">
          <Plus size={20} />
        </button>
      </div>
      <div className="mt-2.5 rounded-xl bg-chip border border-chip-line px-4 py-3 flex items-center justify-between">
        <span className="text-[13px] font-bold text-fern">Total</span>
        <span key={total} className="pop font-display text-[18px] font-extrabold text-pine">{total}</span>
      </div>
      {total > 0 && total < expected && (
        <p className="toast-in mt-2 text-[11.5px] font-bold text-amber">Conferência parcial: {total} de {expected} caixas da ordem {ordem}</p>
      )}
    </Modal>
  );
}

/* ============ 4 · Check-in / Check-out ============ */
export function CheckinPopup({ open, onClose, toast }: { open: boolean; onClose: () => void; toast: PushToast }) {
  const [code, setCode] = useState("");
  const go = (tipo: "in" | "out") => {
    if (!code.trim()) { toast("Informe o código do cliente", "warn"); return; }
    toast(`Check-${tipo} realizado · ${hora()}`, "ok");
    setCode(""); onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Check-in / Check-out" icon={<MapPin size={20} className="text-fern" />}>
      <Field label="Cliente" placeholder="Código do cliente" value={code} onChange={setCode} />
      <div className="grid grid-cols-2 gap-3 mt-4">
        <BtnPrimary onClick={() => go("in")} icon={<MapPin size={16} />}>Check-in</BtnPrimary>
        <BtnOutline onClick={() => go("out")} icon={<MapPin size={16} />}>Check-out</BtnOutline>
      </div>
    </Modal>
  );
}

/* ============ 5 · Aviso de caixa ============ */
export function AvisoCaixaPopup({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Solicitação de Recolhimento de Caixas" icon={<Boxes size={20} className="text-fern" />}>
      <p className="text-[13.5px] font-semibold text-pine/85 mb-4">Cliente exemplo — Rua Exemplo, 123</p>
      <BtnPrimary onClick={onClose}>Entendi</BtnPrimary>
    </Modal>
  );
}

/* ============ 6 · Aviso de recolhimento ============ */
export function AvisoRecolhimentoPopup({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Solicitação de Recolhimento" icon={<Recycle size={20} className="text-fern" />}>
      <p className="text-[13.5px] font-semibold text-pine/85 mb-4">Fornecedor exemplo — Av. Exemplo, 456</p>
      <BtnPrimary onClick={onClose}>Entendi</BtnPrimary>
    </Modal>
  );
}

/* ============ 7 · Confirmação de Descarregamento ============ */
export function DescarregarPopup({ open, onClose, toast }: { open: boolean; onClose: () => void; toast: PushToast }) {
  const [q, setQ] = useState({ caixotao: "", outros: "", bandeja: "", caixaPq: "" });
  const set = (k: string) => (v: string) => setQ((s) => ({ ...s, [k]: v }));
  return (
    <Modal open={open} onClose={onClose} title="Confirmação de Descarregamento" icon={<Truck size={20} className="text-fern" />}>
      <div className="space-y-3">
        <Field label="Cliente" placeholder="Cliente" value="" onChange={() => {}} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Caixotão" placeholder="Quantidade" numeric value={q.caixotao} onChange={set("caixotao")} />
          <Field label="Outros" placeholder="Quantidade" numeric value={q.outros} onChange={set("outros")} />
          <Field label="Bandeja" placeholder="Quantidade" numeric value={q.bandeja} onChange={set("bandeja")} />
          <Field label="Caixa pq" placeholder="Quantidade" numeric value={q.caixaPq} onChange={set("caixaPq")} />
        </div>
      </div>
      <BtnPrimary className="mt-4" icon={<Pencil size={16} />} onClick={() => { toast("Descarregamento atualizado com sucesso", "ok"); onClose(); }}>
        Alterar
      </BtnPrimary>
    </Modal>
  );
}

/* ============ 8 · Alerta de divergência ============ */
export function DivergenciaPopup({ open, onCancel, onConfirm }: { open: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Modal open={open} onClose={onCancel} title="Lançamento duplicado" icon={<span className="text-amber"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg></span>}>
      <p className="text-[13px] font-semibold text-pine/80 leading-relaxed mb-4">
        Caro usuário, já existe um lançamento de retorno de caixas dessa loja hoje. Deseja continuar?
      </p>
      <div className="grid grid-cols-2 gap-3">
        <BtnOutline onClick={onCancel}>Cancelar</BtnOutline>
        <BtnPrimary onClick={onConfirm}>Realizar lançamento</BtnPrimary>
      </div>
    </Modal>
  );
}

/* ============ 9 · AVISOS gerais ============ */
function AvisoCard({ titulo, badge, desc, d1, d2 }: { titulo: string; badge?: string; desc: string; d1: string; d2: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="font-display font-bold text-[13.5px] text-pine">{titulo}</p>
        {badge && <span className="badge-dot text-[10px] font-extrabold text-white bg-leaf rounded-full px-2 py-0.5">{badge}</span>}
      </div>
      <p className="text-[11.5px] font-medium text-mist mt-0.5 mb-2.5">{desc}</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-chip px-2.5 py-1.5">
          <p className="text-[9.5px] font-bold text-fern">Data início</p>
          <p className="text-[11.5px] font-extrabold text-pine">{d1}</p>
        </div>
        <div className="rounded-lg bg-chip px-2.5 py-1.5">
          <p className="text-[9.5px] font-bold text-fern">Data fim</p>
          <p className="text-[11.5px] font-extrabold text-pine">{d2}</p>
        </div>
      </div>
    </div>
  );
}

export function AvisosPopup({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Avisos Gerais" icon={<BellRing size={20} className="text-fern" />}>
      <div className="space-y-3">
        <AvisoCard titulo="Manutenção programada" badge="Novo!" desc="Sistema indisponível no sábado das 22h às 23h." d1="02/12/2026" d2="09/12/2026" />
        <AvisoCard titulo="Novo procedimento de carga" desc="Confira o checklist antes de sair para a rota." d1="02/12/2026" d2="09/12/2026" />
      </div>
      <BtnPrimary className="mt-4" onClick={onClose}>OK</BtnPrimary>
    </Modal>
  );
}

/* ============ 10 · Produto errado ============ */
export function ProdutoErradoPopup({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Atenção produto Errado!!" icon={<span className="text-amber"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg></span>}>
      <Banner kind="err">Atenção produto Errado!!</Banner>
    </Modal>
  );
}
