import { useEffect, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, LogIn, LogOut, MapPin, Navigation, Phone, Check, AlertTriangle } from 'lucide-react'
import { ICONS } from './assets3d'
import { Btn, Card, Chip, Field, Icon3D, Reveal, Row, SectionTitle, cx } from './ui'
import {
  AlertPopup, AvisoCaixa, AvisoRecolhimento, Avisos, CheckPopup, ConferenciaCarga, Descarregamento, Leitor, ProdutoErrado, RegistroSaidas,
} from './popups'

type Popup =
  | null
  | { k: 'check' }
  | { k: 'avisoCaixa'; name: string; addr: string }
  | { k: 'avisoRec' }
  | { k: 'descarga'; id: number }
  | { k: 'dup' }
  | { k: 'fim' }
  | { k: 'avisos' }
  | { k: 'leitor' }
  | { k: 'saidas' }
  | { k: 'carga' }
  | { k: 'errado' }

const DELIVERIES = [
  { id: 1, end: 'Rua Exemplo, 123 — Bairro', nome: 'Cliente exemplo', ordem: '01', data: '02/12/2026', q: { Bandeja: 10, 'Caixotão': 4, Isopor: 2, 'Caixa pq': 6, Outro: 0 } },
  { id: 2, end: 'Rua Exemplo, 123 — Bairro', nome: 'Cliente exemplo', ordem: '02', data: '02/12/2026', q: { Bandeja: 10, 'Caixotão': 4, Isopor: 2, 'Caixa pq': 6, Outro: 0 } },
]

const EMPTY = { cliente: '', caixotao: '', bandeja: '', caixapq: '', outros: '', pregados: '', isopor: '', agua: '' }
const num = (s: string) => parseInt(s || '0', 10)

export default function App() {
  const [popup, setPopup] = useState<Popup>(null)
  const [toast, setToast] = useState<{ m: string; ok: boolean } | null>(null)
  const [done, setDone] = useState<number[]>([])
  const [status, setStatus] = useState<'fora' | 'rota' | 'empresa'>('fora')
  const [coletados, setColetados] = useState({ Bandeja: 12, 'Caixotão': 5, Maloqueira: 8, Pregados: 3 })
  const [saida, setSaida] = useState({ Bandeja: 0, 'Caixotão': 0, Maloqueira: 0, Total: 0 })
  const [busca, setBusca] = useState('')
  const [f, setF] = useState(EMPTY)
  const [clientesHoje, setClientesHoje] = useState<string[]>(['duplicado'])
  const [glow, setGlow] = useState(false)
  const registroRef = useRef<HTMLDivElement>(null)
  const tt = useRef<number | undefined>(undefined)

  const say = (m: string, ok = true) => {
    setToast({ m, ok })
    window.clearTimeout(tt.current)
    tt.current = window.setTimeout(() => setToast(null), 2600)
  }
  const close = () => setPopup(null)

  useEffect(() => {
    const t = setTimeout(() => setPopup({ k: 'avisos' }), 1400)
    return () => clearTimeout(t)
  }, [])

  // pesquisa último recolhimento (valores determinísticos a partir do código)
  const ult = (() => {
    const d = busca.replace(/\D/g, '').split('').map(Number)
    if (!d.length) return [0, 0, 0, 0, 0]
    return [0, 1, 2, 3, 4].map((i) => ((d[i % d.length] ?? 0) * (i + 2) + d.length) % 12)
  })()

  const setField = (k: keyof typeof EMPTY) => (v: string) => setF((p) => ({ ...p, [k]: v }))

  const commit = () => {
    setColetados((c) => ({
      Bandeja: c.Bandeja + num(f.bandeja),
      'Caixotão': c['Caixotão'] + num(f.caixotao),
      Maloqueira: c.Maloqueira + num(f.caixapq) + num(f.outros),
      Pregados: c.Pregados + num(f.pregados),
    }))
    setClientesHoje((c) => [...c, f.cliente.trim().toLowerCase()])
    setF(EMPTY)
    close()
    say('Retorno de caixas registrado!')
  }
  const registrar = () => {
    if (!f.cliente.trim()) return say('Informe o cliente.', false)
    if (!f.caixotao && !f.bandeja && !f.caixapq && !f.outros && !f.pregados && !f.isopor && !f.agua) return say('Lance pelo menos uma quantidade.', false)
    if (clientesHoje.includes(f.cliente.trim().toLowerCase())) return setPopup({ k: 'dup' })
    commit()
  }
  const goRegistro = () => {
    registroRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setGlow(true)
    setTimeout(() => setGlow(false), 1600)
  }

  return (
    <div className="min-h-screen flex justify-center">
      <div className="relative w-full max-w-[430px] min-h-screen bg-mint overflow-x-hidden pb-24 px-4 md:shadow-2xl">
        {/* Cabeçalho */}
        <header className="flex items-center justify-between pt-6 pb-4">
          <div className="flex items-center gap-3 anim-l">
            <svg width="52" height="52" viewBox="0 0 52 52">
              <defs>
                <radialGradient id="lg" cx="35%" cy="30%" r="80%">
                  <stop offset="0" stopColor="#2fae52" />
                  <stop offset="0.55" stopColor="#0d6b2a" />
                  <stop offset="1" stopColor="#053d17" />
                </radialGradient>
              </defs>
              <circle cx="26" cy="26" r="26" fill="url(#lg)" />
              <rect x="22" y="24.5" width="32" height="3" rx="1.5" fill="#eef7ea" />
            </svg>
            <div className="flex items-baseline gap-2">
              <span className="text-[22px] font-bold text-ink tracking-tight">Comprove</span>
              <span className="text-[12px] text-[#8ea08b]">Motorista</span>
            </div>
          </div>
          <button onClick={() => setPopup({ k: 'avisos' })} className="press relative flex items-center gap-1.5 anim-r" aria-label="Avisos Gerais">
            <Icon3D name="chat" className="w-8 h-8" />
            <span className="text-[11px] font-bold text-ink hidden min-[380px]:inline">Avisos Gerais</span>
            <span className="absolute -top-0.5 left-6 w-2.5 h-2.5 rounded-full bg-red-500 border-2 border-mint anim-ring" />
          </button>
        </header>

        {/* Hero */}
        <Reveal>
          <button onClick={goRegistro} className="press relative w-full rounded-[30px] bg-[#34c759] overflow-hidden text-left flex items-center justify-between pl-6 pr-3 h-[118px] shadow-[0_14px_24px_-14px_rgba(48,209,88,1)] shine">
            <span className="text-[20px] font-extrabold text-[#0b2411] leading-tight max-w-[190px]">Registrar Retorno de Caixa</span>
            <img
              src={ICONS.hero}
              alt=""
              draggable={false}
              className="w-[116px] h-[116px] object-cover anim-float"
              style={{ WebkitMaskImage: 'radial-gradient(circle, #000 52%, transparent 71%)', maskImage: 'radial-gradient(circle, #000 52%, transparent 71%)' }}
            />
          </button>
        </Reveal>

        {/* Atalhos */}
        <Reveal delay={80} className="grid grid-cols-3 gap-3 mt-3">
          {[
            { n: 'checklist', t: 'Check-list', fn: () => setPopup({ k: 'check' }) },
            { n: 'canhoto', t: 'Canhoto', fn: () => setPopup({ k: 'leitor' }) },
            { n: 'pin', t: 'Fim de Rota', fn: () => setPopup({ k: 'fim' }) },
          ].map((a) => (
            <button key={a.t} onClick={a.fn} className="press group bg-white rounded-[26px] border border-line h-[112px] flex flex-col items-center justify-center gap-2.5 shadow-[0_6px_16px_-12px_rgba(26,122,58,.4)]">
              <Icon3D name={a.n} className="w-14 h-14 transition-transform duration-300 group-hover:scale-110 group-active:-rotate-6" float />
              <span className="text-[12.5px] font-bold text-ink">{a.t}</span>
            </button>
          ))}
        </Reveal>

        <Reveal>
          <p className="text-[12px] text-[#6c7f6a] leading-[18px] mt-4 px-1">Para o bom funcionamento da aplicação é necessário acionar sua geolocalização.</p>
        </Reveal>

        {/* Entregas */}
        <Reveal>
          <SectionTitle icon="boxes">Confirme Suas Entregas</SectionTitle>
        </Reveal>
        <div className="space-y-3">
          {DELIVERIES.map((d, i) => {
            const ok = done.includes(d.id)
            return (
              <Reveal key={d.id} delay={i * 80}>
                <Card className={cx('transition-colors', ok && 'border-brand')}>
                  <div className="space-y-0.5 mb-3">
                    <Row label="Endereço" value={d.end} />
                    <Row label="Nome" value={d.nome} />
                    <Row label="Ordem" value={d.ordem} />
                    <Row label="Data de entrega" value={d.data} />
                  </div>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-3">
                    {Object.entries(d.q).map(([l, v]) => <Chip key={l} label={l} value={v} />)}
                  </div>
                  {ok ? (
                    <Btn variant="soft" className="w-full" onClick={() => setDone(done.filter((x) => x !== d.id))}>
                      <CircleCheck size={17} className="anim-check" /> Entrega confirmada
                    </Btn>
                  ) : (
                    <Btn className="w-full" onClick={() => setPopup({ k: 'descarga', id: d.id })}>
                      <CircleCheck size={17} /> Confirmar entrega
                    </Btn>
                  )}
                </Card>
              </Reveal>
            )
          })}
        </div>

        {/* Extrato */}
        <Reveal><SectionTitle icon="chart">Extrato</SectionTitle></Reveal>
        <Reveal>
          <Card>
            <div className="space-y-0.5 mb-3">
              <Row label="Data" value="02/12/2026" />
              <Row label="Nome" value="Motorista exemplo" />
            </div>
            <div className="grid grid-cols-4 gap-2 mb-3">
              <Chip label="Bandeja" value={10} className="min-w-0" />
              <Chip label="Caixotão" value={4} className="min-w-0" />
              <Chip label="Maloqueira" value={6} className="min-w-0" />
              <Chip label="Isopor" value={2} className="min-w-0" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { k: 'rota', Ic: LogOut, t: 'Saiu da empresa', fn: () => setPopup({ k: 'carga' }) },
                { k: 'empresa', Ic: LogIn, t: 'Retornou para empresa', fn: () => { setStatus('empresa'); say('Retorno à empresa registrado!') } },
              ].map(({ k, Ic, t, fn }) => (
                <button key={k} onClick={fn} className={cx('press h-[92px] rounded-2xl flex flex-col items-center justify-center gap-2 text-[11.5px] font-semibold text-brand-dark transition-colors', status === k ? 'bg-brand/30 ring-2 ring-brand' : 'bg-chip')}>
                  <Ic size={24} strokeWidth={2.2} />
                  {t}
                </button>
              ))}
            </div>
          </Card>
        </Reveal>

        <Reveal><p className="text-[13px] font-bold text-ink mt-4 mb-2">Coletados por você nas últimas 16h</p></Reveal>
        <Reveal className="grid grid-cols-4 gap-2">
          {Object.entries(coletados).map(([l, v]) => (
            <div key={l} className="bg-white border border-line rounded-2xl py-2.5 text-center">
              <div key={v} className="text-[20px] font-bold text-ink leading-6 anim-check">{v}</div>
              <div className="text-[10px] font-bold text-brand-dark">{l}</div>
            </div>
          ))}
        </Reveal>

        {/* Recolhimento */}
        <Reveal><SectionTitle icon="boxes">Recolhimento de Caixas</SectionTitle></Reveal>
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Reveal key={i}>
              <Card>
                <div className="mb-3">
                  <Row label="Nome" value="Cliente exemplo" />
                  <Row label="Endereço" value="Rua Exemplo, 123" />
                </div>
                <Btn variant="outline" className="w-full" onClick={() => setPopup({ k: 'avisoCaixa', name: 'Cliente exemplo', addr: 'Rua Exemplo, 123' })}>
                  <Navigation size={16} /> Ver rota
                </Btn>
              </Card>
            </Reveal>
          ))}
        </div>

        <Reveal><SectionTitle icon="truck">Recolhimentos</SectionTitle></Reveal>
        <Reveal>
          <Card>
            <div className="mb-3">
              <Row label="Objeto" value="Caixotão" />
              <Row label="Endereço" value="Av. Exemplo, 456" />
              <Row label="Motorista" value="Motorista exemplo" />
              <Row label="Fornecedor" value="Fornecedor exemplo - 1234" />
              <Row label="Telefone do fornecedor" value="(11) 90000-0000" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <a href="tel:11900000000" className="press h-12 rounded-full bg-white border border-[#bfe0b6] text-brand-dark text-[14px] font-bold inline-flex items-center justify-center gap-2">
                <Phone size={16} /> Ligar
              </a>
              <Btn onClick={() => setPopup({ k: 'avisoRec' })}><MapPin size={16} /> Rota</Btn>
            </div>
          </Card>
        </Reveal>

        {/* Total saída */}
        <Reveal>
          <SectionTitle
            icon="cash"
            extra={<button onClick={() => setPopup({ k: 'saidas' })} className="press text-[11px] font-bold bg-brand text-[#0c2a14] rounded-full px-3 py-1.5">+ Lançar</button>}
          >
            Total saída
          </SectionTitle>
        </Reveal>
        <Reveal>
          <Card>
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(saida).map(([l, v]) => <Chip key={l} label={l} value={<span key={v} className="inline-block anim-check">{v}</span>} className="min-w-0" />)}
            </div>
          </Card>
        </Reveal>

        {/* Pesquisar */}
        <Reveal><SectionTitle icon="cash">Pesquisar último recolhimento do cliente</SectionTitle></Reveal>
        <Reveal>
          <Card>
            <Field label="Cliente" numeric value={busca} onChange={setBusca} placeholder="código" />
            <div className="grid grid-cols-5 gap-2 mt-3">
              {['Band', 'Caix', 'Mal', 'Leg', 'Coco'].map((l, i) => (
                <div key={l} className="bg-chip rounded-2xl px-2.5 py-2">
                  <div className="text-[11px] font-bold text-brand-dark">{l}</div>
                  <div key={ult[i]} className="text-[17px] font-bold leading-6 anim-check">{ult[i]}</div>
                </div>
              ))}
            </div>
          </Card>
        </Reveal>

        {/* Registro */}
        <div ref={registroRef} className="scroll-mt-4">
          <Reveal><SectionTitle icon="coconut">Registro de Retorno de Caixas</SectionTitle></Reveal>
          <Reveal>
            <Card className={cx('transition-all duration-500', glow && '!border-brand shadow-[0_0_0_4px_rgba(48,209,88,.35)]')}>
              <div className="space-y-3">
                <Field label="Cliente" value={f.cliente} onChange={setField('cliente')} placeholder="Cliente escolha" />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Caixotão:" numeric value={f.caixotao} onChange={setField('caixotao')} placeholder="Quantidade" />
                  <Field label="Bandeja:" numeric value={f.bandeja} onChange={setField('bandeja')} placeholder="Quantidade" />
                  <Field label="Caixa pq:" numeric value={f.caixapq} onChange={setField('caixapq')} placeholder="Quantidade" />
                  <Field label="Outros:" numeric value={f.outros} onChange={setField('outros')} placeholder="Quantidade" />
                  <Field label="Pregados/descartáveis:" numeric value={f.pregados} onChange={setField('pregados')} placeholder="Quantidade" />
                  <Field label="Isopor:" numeric value={f.isopor} onChange={setField('isopor')} placeholder="Quantidade" />
                </div>
                <Field label="Água de coco:" numeric value={f.agua} onChange={setField('agua')} placeholder="Quantidade" />
              </div>
              <Btn
                variant="outline"
                className="w-full mt-3 !text-[13px]"
                onClick={() => (f.cliente.trim() ? (say('Registrado como não coletado.'), setF(EMPTY)) : say('Informe o cliente.', false))}
              >
                <CircleAlert size={16} /> Não foi possível coletar? Clique aqui
              </Btn>
              <Btn className="w-full mt-2.5" onClick={registrar}><Check size={16} /> Registrar</Btn>
            </Card>
          </Reveal>
        </div>

        {/* Toast */}
        {toast && (
          <div
            key={toast.m}
            className={cx(
              'toast-in fixed bottom-6 left-1/2 z-[60] flex items-center gap-2 rounded-full px-4 py-3 text-[13px] font-bold shadow-xl max-w-[90vw]',
              toast.ok ? 'bg-[#0d2a14] text-white' : 'bg-[#ffe3e3] text-[#c62828]'
            )}
          >
            {toast.ok ? <CircleCheck size={16} className="text-brand shrink-0" /> : <AlertTriangle size={16} className="shrink-0" />}
            {toast.m}
          </div>
        )}
      </div>

      {/* Popups */}
      {popup?.k === 'check' && <CheckPopup onClose={close} onDone={(k, c) => { close(); say(`${k} realizado no cliente ${c}`) }} />}
      {popup?.k === 'avisoCaixa' && <AvisoCaixa name={popup.name} address={popup.addr} onClose={() => { close(); say('Rota iniciada!') }} />}
      {popup?.k === 'avisoRec' && <AvisoRecolhimento onClose={() => { close(); say('Rota para o fornecedor iniciada!') }} />}
      {popup?.k === 'descarga' && (
        <Descarregamento
          init={DELIVERIES.find((d) => d.id === popup.id)!.q}
          onClose={close}
          onConfirm={() => { setDone((x) => [...x, popup.id]); close(); say('Entrega confirmada!') }}
        />
      )}
      {popup?.k === 'dup' && (
        <AlertPopup
          title="Lançamento duplicado"
          text="Caro usuário, já existe um lançamento de retorno de caixas dessa loja hoje. Deseja continuar?"
          onClose={close}
          onConfirm={commit}
        />
      )}
      {popup?.k === 'fim' && (
        <AlertPopup
          title="Finalizar rota"
          text="Deseja realmente finalizar a rota de hoje? Confira se todas as entregas foram confirmadas."
          confirmLabel="Finalizar rota"
          onClose={close}
          onConfirm={() => { setStatus('empresa'); close(); say('Rota finalizada!') }}
        />
      )}
      {popup?.k === 'avisos' && <Avisos onClose={close} />}
      {popup?.k === 'leitor' && <Leitor onClose={close} onDone={(c, n) => say(`Nota ${n} registrada — ${c}`)} />}
      {popup?.k === 'saidas' && (
        <RegistroSaidas
          onClose={close}
          onDone={(q) => {
            setSaida((s) => ({ Bandeja: s.Bandeja + q.Bandeja, 'Caixotão': s['Caixotão'] + q['Caixotão'], Maloqueira: s.Maloqueira + q.Maloqueira, Total: s.Total + q.Total }))
            close(); say('Saída liberada!')
          }}
        />
      )}
      {popup?.k === 'carga' && (
        <ConferenciaCarga
          onClose={close}
          onWrong={() => setPopup({ k: 'errado' })}
          onDone={(t) => { setStatus('rota'); close(); say(t ? `Saída registrada — ${t} caixas conferidas` : 'Saída da empresa registrada!') }}
        />
      )}
      {popup?.k === 'errado' && <ProdutoErrado onClose={() => setPopup({ k: 'carga' })} />}
    </div>
  )
}
