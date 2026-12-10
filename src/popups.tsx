import { useRef, useState } from 'react'
import {
  AlertTriangle, Camera, Check, CircleCheck, MapPin, Pencil, Plus, RefreshCw, ScanLine, Zap, Recycle, Package, Truck, FilePlus2, X,
} from 'lucide-react'
import { Btn, Field, Icon3D, Modal, cx } from './ui'

const G = 'text-brand-dark'

/* ---------- Check-in / Check-out ---------- */
export function CheckPopup({ onClose, onDone }: { onClose: () => void; onDone: (k: 'Check-in' | 'Check-out', code: string) => void }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState(false)
  const go = (k: 'Check-in' | 'Check-out') => {
    if (!code.trim()) return setErr(true)
    onDone(k, code)
  }
  return (
    <Modal open onClose={onClose} title="Check-in / Check-out" icon={<MapPin size={18} className={cx(G, 'mt-1')} />}>
      <div className={err ? 'anim-shake' : ''} key={String(err)}>
        <Field label="Cliente" value={code} onChange={(v) => { setCode(v); setErr(false) }} placeholder="Código do cliente" invalid={err} />
      </div>
      {err && <p className="text-[12px] text-red-600 mt-1.5">Informe o código do cliente.</p>}
      <div className="grid grid-cols-2 gap-2.5 mt-4">
        <Btn onClick={() => go('Check-in')}><MapPin size={15} />Check-in</Btn>
        <Btn variant="outline" onClick={() => go('Check-out')}><MapPin size={15} />Check-out</Btn>
      </div>
    </Modal>
  )
}

/* ---------- Aviso de caixa ---------- */
export function AvisoCaixa({ onClose, name, address }: { onClose: () => void; name: string; address: string }) {
  return (
    <Modal open onClose={onClose} title="Solicitação de Recolhimento de Caixas" icon={<Package size={18} className={cx(G, 'mt-1')} />}>
      <p className="text-[12px] text-[#4a5b49] mb-4">{name} — {address}</p>
      <Btn className="w-full" onClick={onClose}><Check size={16} />Entendi</Btn>
    </Modal>
  )
}

/* ---------- Aviso de recolhimento ---------- */
export function AvisoRecolhimento({ onClose }: { onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title="Solicitação de Recolhimento" icon={<Recycle size={18} className={cx(G, 'mt-1')} />}>
      <p className="text-[12px] text-[#4a5b49] mb-4">Fornecedor exemplo — Av. Exemplo, 456</p>
      <Btn className="w-full" onClick={onClose}><Check size={16} />Entendi</Btn>
    </Modal>
  )
}

/* ---------- Confirmação de descarregamento ---------- */
export function Descarregamento({ onClose, onConfirm, init }: { onClose: () => void; onConfirm: () => void; init: Record<string, number> }) {
  const [v, setV] = useState({
    cliente: 'Cliente exemplo',
    caixotao: String(init['Caixotão'] ?? ''),
    outros: String(init['Outro'] ?? ''),
    bandeja: String(init['Bandeja'] ?? ''),
    caixapq: String(init['Caixa pq'] ?? ''),
  })
  const s = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x })
  return (
    <Modal open onClose={onClose} title="Confirmação de Descarregamento" icon={<Truck size={18} className={cx(G, 'mt-1')} />}>
      <div className="space-y-3">
        <Field label="Cliente" value={v.cliente} onChange={s('cliente')} placeholder="Cliente" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Caixotão:" numeric value={v.caixotao} onChange={s('caixotao')} placeholder="Quantidade" />
          <Field label="Outros:" numeric value={v.outros} onChange={s('outros')} placeholder="Quantidade" />
          <Field label="Bandeja:" numeric value={v.bandeja} onChange={s('bandeja')} placeholder="Quantidade" />
          <Field label="Caixa pq:" numeric value={v.caixapq} onChange={s('caixapq')} placeholder="Quantidade" />
        </div>
      </div>
      <Btn className="w-full mt-4" onClick={onConfirm}><Pencil size={15} />Alterar</Btn>
    </Modal>
  )
}

/* ---------- Alerta (divergência / genérico) ---------- */
export function AlertPopup({
  onClose, onConfirm, title, text, confirmLabel = 'Realizar lançamento',
}: { onClose: () => void; onConfirm: () => void; title: string; text: string; confirmLabel?: string }) {
  return (
    <Modal open onClose={onClose} title={title} icon={<AlertTriangle size={18} className={cx(G, 'mt-1')} />}>
      <p className="text-[13px] text-[#2c3a2b] leading-5 mb-4">{text}</p>
      <div className="grid grid-cols-[1fr_1.3fr] gap-2.5">
        <Btn variant="outline" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={onConfirm} className="!px-3 text-[13px]">{confirmLabel}</Btn>
      </div>
    </Modal>
  )
}

/* ---------- Avisos gerais ---------- */
export function Avisos({ onClose }: { onClose: () => void }) {
  const items = [
    { t: 'Manutenção programada', d: 'Sistema indisponível no sábado das 22h às 23h.', novo: true },
    { t: 'Novo procedimento de carga', d: 'Confira o checklist antes de sair para a rota.', novo: false },
  ]
  return (
    <Modal open onClose={onClose} title="Avisos Gerais" icon={<Icon3D name="chat" className="w-10 h-10 -mt-1" />}>
      <div className="space-y-3">
        {items.map((a, i) => (
          <div key={a.t} className="rounded-2xl border border-line p-3 anim-pop" style={{ animationDelay: `${80 + i * 90}ms` }}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-bold text-ink">{a.t}</p>
              {a.novo && <span className="bg-brand text-[#0c2a14] text-[10px] font-bold rounded-full px-2 py-0.5">Novo!</span>}
            </div>
            <p className="text-[11px] text-[#6c7f6a] mt-1">{a.d}</p>
            <div className="grid grid-cols-2 gap-2 mt-2.5">
              {[['Data início', '02/12/2026'], ['Data fim', '09/12/2026']].map(([l, v]) => (
                <div key={l} className="bg-chip rounded-xl px-2.5 py-1.5">
                  <p className={cx('text-[10px] font-semibold', G)}>{l}</p>
                  <p className="text-[12px] font-bold text-ink">{v}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Btn className="w-full mt-4" onClick={onClose}><Check size={16} />OK</Btn>
    </Modal>
  )
}

/* ---------- Scanner (compartilhado) ---------- */
function Scanner({ text, onScan, className }: { text: string; onScan: () => void; className?: string }) {
  return (
    <button onClick={onScan} className={cx('press relative w-full rounded-2xl bg-[#0d2a14] overflow-hidden flex flex-col items-center justify-center gap-2', className)}>
      <span className="absolute left-4 right-4 h-[2px] bg-brand/80 shadow-[0_0_12px_2px_rgba(48,209,88,.7)] scanline" />
      <ScanLine size={40} className="text-brand" strokeWidth={1.8} />
      <span className="text-[11px] text-white/80">{text}</span>
    </button>
  )
}

/* ---------- Leitor de nota / canhoto ---------- */
export function Leitor({ onClose, onDone }: { onClose: () => void; onDone: (cliente: string, nota: string) => void }) {
  const [res, setRes] = useState('')
  const [cod, setCod] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [cam, setCam] = useState('Câmera traseira')
  const [flash, setFlash] = useState(false)
  const [err, setErr] = useState('')
  const [recent, setRecent] = useState([
    { c: 'Cliente exemplo', n: '12345' },
    { c: 'Cliente exemplo 2', n: '12346' },
  ])
  const file = useRef<HTMLInputElement>(null)

  const scan = () => setRes('NF-' + (10000 + Math.floor(Math.random() * 89999)))
  const submit = () => {
    if (!res) return setErr('Leia o QR code da nota antes de registrar.')
    if (!photo) return setErr('Tire a foto do canhoto assinado.')
    const nota = res.replace('NF-', '')
    setRecent([{ c: cod ? `Cliente ${cod}` : 'Cliente exemplo', n: nota }, ...recent].slice(0, 4))
    onDone(cod || 'Cliente exemplo', nota)
    setRes(''); setPhoto(null); setErr('')
  }
  return (
    <Modal open onClose={onClose} title="Leitor de nota / canhoto" icon={<Icon3D name="canhoto" className="w-9 h-9 -mt-1" />}>
      <p className="text-[13px] font-bold text-ink mb-2">Escolha a Câmera</p>
      <Scanner className="h-[150px]" text="Aponte para o QR code" onScan={scan} />
      <div className="flex items-center gap-2 mt-2.5">
        <button
          onClick={() => setCam(cam === 'Câmera traseira' ? 'Câmera frontal' : 'Câmera traseira')}
          className="press flex-1 h-10 rounded-xl bg-chip text-[12px] font-semibold text-ink flex items-center gap-2 px-3"
        >
          <Camera size={14} className={G} /> {cam}
        </button>
        <button onClick={() => setCam(cam === 'Câmera traseira' ? 'Câmera frontal' : 'Câmera traseira')} className="press w-10 h-10 rounded-full border border-line flex items-center justify-center text-brand-dark"><RefreshCw size={15} /></button>
        <button onClick={() => setFlash(!flash)} className={cx('press w-10 h-10 rounded-full border flex items-center justify-center', flash ? 'bg-brand border-brand text-[#0c2a14]' : 'border-line text-brand-dark')}><Zap size={15} /></button>
      </div>

      <div className="mt-3">
        <Field label="Resultado do scanner" value={res} onChange={setRes} placeholder="Leia o QR code da nota" />
      </div>

      <p className="text-[13px] font-bold text-ink mt-4 mb-2">Registro de comprovante de entrega</p>
      <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={(e) => {
        const f = e.target.files?.[0]
        if (f) setPhoto(URL.createObjectURL(f))
      }} />
      <button onClick={() => file.current?.click()} className="press w-full rounded-2xl border border-line bg-[#f7fbf5] min-h-[72px] flex items-center justify-center gap-3 px-3 overflow-hidden">
        {photo ? (
          <>
            <img src={photo} className="h-14 w-14 rounded-lg object-cover" alt="canhoto" />
            <span className="text-[12px] font-semibold text-brand-dark flex items-center gap-1"><CircleCheck size={15} className="anim-check" /> Foto anexada — toque para trocar</span>
          </>
        ) : (
          <>
            <Icon3D name="canhoto" className="w-12 h-12" />
            <span className="text-[12px] font-semibold text-ink">Tire uma foto do canhoto assinado</span>
          </>
        )}
      </button>
      <p className="text-[10.5px] text-[#c27a12] mt-2 leading-4">Não esqueça que precisamos da foto da assinatura do recebedor.</p>
      {err && <p className="text-[12px] text-red-600 font-semibold mt-1.5 anim-shake">{err}</p>}

      <Btn className="w-full mt-3" onClick={submit}><FilePlus2 size={15} />Registrar</Btn>

      <div className="rounded-2xl border border-line p-3 mt-3">
        <p className={cx('text-[11px] font-semibold mb-1.5', G)}>Registrado por você nas últimas 6 horas</p>
        {recent.map((r, i) => (
          <p key={i} className="text-[12px] text-ink leading-5 anim-fade">{r.c} — Nota {r.n}</p>
        ))}
      </div>
      <div className="mt-3">
        <Field label="Código Cliente" value={cod} onChange={setCod} placeholder="Código Cliente" />
      </div>
    </Modal>
  )
}

/* ---------- Registro de saídas de caixas ---------- */
export function RegistroSaidas({ onClose, onDone }: { onClose: () => void; onDone: (q: Record<string, number>) => void }) {
  const [t, setT] = useState({ rota: '', mot: '', data: '02/12/2026', cod: '', prod: '' })
  const [q, setQ] = useState({ caixotao: '', outros: '', bandeja: '', maloqueira: '', legumes: '', coco: '' })
  const [err, setErr] = useState(false)
  const [ok, setOk] = useState(true)
  const sq = (k: keyof typeof q) => (v: string) => { setQ({ ...q, [k]: v }); setErr(false) }
  const n = (s: string) => parseInt(s || '0', 10)
  const submit = () => {
    if (Object.values(q).every((x) => !x)) { setErr(true); return }
    onDone({ Bandeja: n(q.bandeja), Caixotão: n(q.caixotao), Maloqueira: n(q.maloqueira), Total: Object.values(q).reduce((a, b) => a + n(b), 0) })
  }
  return (
    <Modal open onClose={onClose} title={<>Registro de saídas de Caixas</>} icon={<Icon3D name="boxes" className="w-10 h-10 -mt-1" />}>
      {ok && (
        <div className="flex items-center gap-2 rounded-xl bg-chip text-brand-dark text-[11px] font-semibold px-3 py-2.5 mb-3 anim-pop">
          <CircleCheck size={15} /> <span className="flex-1">Rotina cadastrada com sucesso!</span>
          <button onClick={() => setOk(false)}><X size={14} /></button>
        </div>
      )}
      <div className="space-y-2.5">
        <Field label="Rota" value={t.rota} onChange={(v) => setT({ ...t, rota: v })} placeholder="Rota" />
        <Field label="Motorista" value={t.mot} onChange={(v) => setT({ ...t, mot: v })} placeholder="Motorista" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data de saída" value={t.data} onChange={(v) => setT({ ...t, data: v })} placeholder="02/12/2026" />
          <Field label="Código do cliente" value={t.cod} onChange={(v) => setT({ ...t, cod: v })} placeholder="código" />
        </div>
        <Field label="Cliente / Produto" value={t.prod} onChange={(v) => setT({ ...t, prod: v })} placeholder="Cliente / Produto" />
      </div>
      <p className="text-[14px] font-bold text-ink mt-4 mb-2">Quantidades</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Caixotão" numeric value={q.caixotao} onChange={sq('caixotao')} placeholder="Quantidade" />
        <Field label="Outros" numeric value={q.outros} onChange={sq('outros')} placeholder="Quantidade" />
        <Field label="Bandeja" numeric value={q.bandeja} onChange={sq('bandeja')} placeholder="Quantidade" />
        <Field label="Maloqueira" numeric value={q.maloqueira} onChange={sq('maloqueira')} placeholder="Quantidade" />
        <Field label="Legumes" numeric value={q.legumes} onChange={sq('legumes')} placeholder="Quantidade" />
        <Field label="Água de coco" numeric value={q.coco} onChange={sq('coco')} placeholder="Quantidade" />
      </div>
      {err && (
        <div className="flex items-center gap-2 rounded-xl bg-[#ffe3e3] text-[#c62828] text-[11px] font-semibold px-3 py-2.5 mt-3 anim-shake">
          <AlertTriangle size={15} /> Necessário lançar pelo menos um valor!
        </div>
      )}
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-[#f7fbf5] p-2 mt-3">
        <Icon3D name="boxes" className="w-12 h-12" />
        <span className="flex-1 text-[12px] font-semibold text-ink">Imagem base do lançamento</span>
        <Camera size={16} className={cx(G, 'mr-2')} />
      </div>
      <Btn className="w-full mt-3" onClick={submit}><Check size={16} />Liberar</Btn>
    </Modal>
  )
}

/* ---------- Conferência de carregamento ---------- */
export function ConferenciaCarga({ onClose, onWrong, onDone }: { onClose: () => void; onWrong: () => void; onDone: (total: number) => void }) {
  const [mot, setMot] = useState('')
  const [code, setCode] = useState('')
  const [total, setTotal] = useState(0)
  const [bump, setBump] = useState(0)
  const add = (c: string) => {
    if (!c) return
    if (c === '0000' || /^0+$/.test(c)) return onWrong()
    setTotal((t) => t + 1); setBump((b) => b + 1); setCode('')
  }
  return (
    <Modal open onClose={onClose} title="Conferência de carregamento" icon={<Icon3D name="coconut" className="w-10 h-10 -mt-1" />}>
      <div className="space-y-2.5">
        <Field label="Motorista terceirizado" value={mot} onChange={setMot} placeholder="Motorista" />
        <Field label="Data de entrega" value="02/12/2026" readOnly />
      </div>
      <p className="text-[13px] font-bold text-ink mt-4 mb-2">Escolha a Câmera</p>
      <Scanner className="h-[130px]" text="Aponte para o código de barras" onScan={() => add(String(7890000 + Math.floor(Math.random() * 9999)))} />
      <p className="text-[11px] font-medium text-[#51654f] mt-3 mb-1.5">Conferência caixa a caixa</p>
      <div className="flex items-center gap-2.5">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => e.key === 'Enter' && add(code)}
          inputMode="numeric"
          placeholder="0"
          className="flex-1 h-12 rounded-xl bg-[#f1f8ee] border border-line px-3.5 text-[14px] focus:border-brand"
        />
        <button onClick={() => add(code)} className="press w-11 h-11 rounded-full bg-brand text-[#0c2a14] flex items-center justify-center shadow-[0_8px_14px_-8px_rgba(48,209,88,.9)]">
          <Plus size={22} strokeWidth={2.6} />
        </button>
      </div>
      <p className="text-[10.5px] text-[#8a9c88] mt-1.5">Digite 0000 para simular um produto errado.</p>
      <div className="flex items-center justify-between rounded-xl bg-[#f1f8ee] border border-line h-12 px-3.5 mt-3">
        <span className={cx('text-[12px] font-semibold', G)}>Total</span>
        <span key={bump} className="text-[18px] font-bold anim-check">{total}</span>
      </div>
      <Btn className="w-full mt-3" onClick={() => onDone(total)}><Check size={16} />Liberar saída</Btn>
    </Modal>
  )
}

/* ---------- Produto errado ---------- */
export function ProdutoErrado({ onClose }: { onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={<>Atenção produto Errado!!</>} icon={<AlertTriangle size={18} className={cx(G, 'mt-1')} />}>
      <div className="flex items-center gap-2 rounded-xl bg-[#ffe3e3] text-[#c62828] text-[13px] font-bold px-3.5 py-3.5 anim-shake">
        <AlertTriangle size={16} /> Atenção produto Errado!!
      </div>
    </Modal>
  )
}
