/**
 * Comprove · Motorista — React Native (Expo)
 * Recriação mobile fiel das telas do projeto, com animações e interatividade.
 *
 * Como usar:
 *   1. npx create-expo-app@latest comprove --template blank-typescript
 *   2. npm i lucide-react-native react-native-svg
 *   3. Substitua o App.tsx gerado por este arquivo
 *   4. npx expo start
 *
 * Compatível com Pencil (pen.dev): o agente lê este componente React e seus
 * tokens para redesenhar as telas no canvas (.pen) ou importar o app rodando.
 */
import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput,
  Modal as RNModal, Animated, Easing, KeyboardAvoidingView, Platform,
  StatusBar, Pressable,
} from "react-native";
import {
  Bell, Box, ClipboardCheck, Signature, MapPin, CheckCircle2, LogOut, LogIn,
  Navigation, Phone, AlertCircle, Check, X, ScanLine, Camera, RefreshCw, Zap,
  Plus, PackageSearch, Boxes, Recycle, Truck, Pencil, BellRing, Image as ImageIcon,
} from "lucide-react-native";

/* ---------------- tokens ---------------- */
const C = {
  moss: "#E9F1E1", card: "#FDFFFB", pine: "#17281E", fern: "#158A3F",
  leaf: "#23C156", leafDark: "#17A347", deep: "#0B3D22", chip: "#E2EFD8",
  chipLine: "#CFE4C2", mist: "#67796C", line: "#E3EEDA", danger: "#E5484D",
  dangerSoft: "#FDE5E5", amber: "#C97A10",
};
const EASE = Easing.bezier(0.22, 1, 0.36, 1);
const USER = "José Wanderson Da Silva Pimentel";
const hora = () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/* ---------------- logo (marca enviada) ---------------- */
const Logo = ({ size = 46 }: { size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: C.deep }}>
    <View style={{ position: "absolute", inset: 0, borderRadius: size / 2, backgroundColor: "#157A38" }} />
    <View style={{ position: "absolute", left: 0, top: 0, width: size * 0.62, height: size * 0.62, borderRadius: size, backgroundColor: "#2FA84F", opacity: 0.85 }} />
    <View style={{ position: "absolute", left: size * 0.45, top: size / 2 - 1.7, width: size * 0.58, height: 3.4, borderRadius: 2, backgroundColor: "#DFF3E3", opacity: 0.92 }} />
  </View>
);

/* ---------------- toasts ---------------- */
type Toast = { id: number; msg: string; kind: "ok" | "warn" | "info"; onTap?: () => void };
const useToasts = () => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = (msg: string, kind: Toast["kind"] = "ok", onTap?: () => void) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind, onTap }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), onTap ? 6000 : 3400);
  };
  const dismiss = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));
  return { toasts, push, dismiss };
};
const ToastHost = ({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) => (
  <View style={{ position: "absolute", bottom: 24, left: 20, right: 20 }} pointerEvents="box-none">
    {toasts.map((t) => (
      <Pressable key={t.id} onPress={() => { t.onTap?.(); dismiss(t.id); }}
        style={[st.toast, t.kind === "ok" && { backgroundColor: C.deep }, t.kind === "warn" && { backgroundColor: C.dangerSoft }, t.kind === "info" && { backgroundColor: C.card, borderWidth: 1, borderColor: C.line }]}>
        {t.kind === "ok" && <Check size={17} color="#fff" />}
        {t.kind === "warn" && <AlertCircle size={17} color={C.danger} />}
        {t.kind === "info" && <BellRing size={17} color={C.fern} />}
        <Text style={{ color: t.kind === "warn" ? C.danger : t.kind === "info" ? C.pine : "#fff", fontWeight: "700", fontSize: 13, flex: 1 }}>{t.msg}</Text>
      </Pressable>
    ))}
  </View>
);

/* ---------------- primitives ---------------- */
const Chip = ({ label, value, small }: { label: string; value: number | string; small?: boolean }) => (
  <View style={[st.chip, small && st.chipSmall]}>
    <Text style={[st.chipLabel, small && { fontSize: 10 }]}>{label}</Text>
    <Text style={[st.chipValue, small && { fontSize: 14 }]}>{value}</Text>
  </View>
);
const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <Text style={st.infoRow}><Text style={{ color: C.fern, fontWeight: "800" }}>{label}: </Text><Text style={{ color: C.pine, fontWeight: "600" }}>{value}</Text></Text>
);
const Field = ({ label, placeholder, value, onChangeText, numeric }: any) => (
  <View style={{ marginBottom: 12 }}>
    <Text style={st.fieldLabel}>{label}</Text>
    <TextInput placeholder={placeholder} placeholderTextColor={C.mist + "88"} value={value} onChangeText={onChangeText}
      keyboardType={numeric ? "number-pad" : "default"} style={st.field} />
  </View>
);
const BtnPrimary = ({ label, icon: Icon, onPress, style }: any) => (
  <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={[st.btnPrimary, style]}>
    {Icon && <Icon size={17} color="#fff" style={{ marginRight: 8 }} />}
    <Text style={st.btnPrimaryText}>{label}</Text>
  </TouchableOpacity>
);
const BtnOutline = ({ label, icon: Icon, onPress, style }: any) => (
  <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={[st.btnOutline, style]}>
    {Icon && <Icon size={15} color={C.fern} style={{ marginRight: 7 }} />}
    <Text style={st.btnOutlineText}>{label}</Text>
  </TouchableOpacity>
);
const Banner = ({ kind, children }: { kind: "ok" | "err"; children: string }) => (
  <View style={[st.banner, kind === "err" && { backgroundColor: C.dangerSoft }]}>
    {kind === "ok" ? <CheckCircle2 size={16} color={C.fern} /> : <AlertCircle size={16} color={C.danger} />}
    <Text style={{ color: kind === "ok" ? C.fern : C.danger, fontWeight: "800", fontSize: 12.5, marginLeft: 8 }}>{children}</Text>
  </View>
);
const SectionTitle = ({ emoji, title }: { emoji: string; title: string }) => (
  <View style={st.sectionHead}>
    <Text style={{ fontSize: 21 }}>{emoji}</Text>
    <Text style={st.sectionTitle}>{title}</Text>
  </View>
);

/* ---------------- modal shell com slide-up ---------------- */
const Sheet = ({ open, onClose, title, icon, children }: any) => {
  const anim = useRef(new Animated.Value(480)).current;
  useEffect(() => {
    if (open) Animated.timing(anim, { toValue: 0, duration: 320, easing: EASE, useNativeDriver: true }).start();
    else anim.setValue(480);
  }, [open]);
  if (!open) return null;
  return (
    <RNModal transparent visible animationType="none" onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <Pressable style={st.backdrop} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ justifyContent: "flex-end", flex: 1 }} pointerEvents="box-none">
          <Animated.View style={[st.sheet, { transform: [{ translateY: anim }] }]}>
            <View style={st.sheetHead}>
              <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
                {icon}<Text style={st.sheetTitle}>{title}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={st.closeBtn}><X size={18} color={C.mist} /></TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 560 }} contentContainerStyle={{ paddingBottom: 28 }}>
              {children}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </RNModal>
  );
};

/* ---------------- viewfinder ---------------- */
const Viewfinder = ({ hint, scanning, onTap }: { hint: string; scanning: boolean; onTap: () => void }) => (
  <TouchableOpacity activeOpacity={0.85} onPress={onTap} style={st.viewfinder}>
    <View style={[st.corner, { left: 18, top: 18, borderTopWidth: 3, borderLeftWidth: 3 }]} />
    <View style={[st.corner, { right: 18, top: 18, borderTopWidth: 3, borderRightWidth: 3 }]} />
    <View style={[st.corner, { left: 18, bottom: 18, borderBottomWidth: 3, borderLeftWidth: 3 }]} />
    <View style={[st.corner, { right: 18, bottom: 18, borderBottomWidth: 3, borderRightWidth: 3 }]} />
    {scanning && <Animated.View style={st.scanline} />}
    <ScanLine size={26} color={C.leaf} />
    <Text style={{ color: C.leaf, fontSize: 11.5, fontWeight: "700", marginTop: 6 }}>{scanning ? "Escaneando…" : hint}</Text>
  </TouchableOpacity>
);

type ModalKind = null | "leitor" | "saidas" | "conferencia" | "checkin" | "avisoCaixa" | "avisoRecolhimento" | "descarregar" | "divergencia" | "avisos" | "produtoErrado";

/* ================================================================ */
export default function App() {
  const [modal, setModal] = useState<ModalKind>(null);
  const { toasts, push, dismiss } = useToasts();

  // animação de entrada do cabeçalho (spec: 320ms total)
  const aLogo = useRef(new Animated.Value(0)).current;
  const aUser = useRef(new Animated.Value(0)).current;
  const aHello = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const cfg = (v: Animated.Value, delay: number) =>
      Animated.timing(v, { toValue: 1, duration: 240, delay, easing: EASE, useNativeDriver: true });
    Animated.parallel([cfg(aLogo, 0), cfg(aUser, 60), cfg(aHello, 120)]).start();
    const t1 = setTimeout(() => setModal("avisos"), 1800);
    const t2 = setTimeout(() => push("Nova solicitação de recolhimento de caixas", "info", () => setModal("avisoCaixa")), 9000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  const slide = (v: Animated.Value, from: number) => ({
    opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
  });

  // estado das telas
  const [confirmed, setConfirmed] = useState<number[]>([]);
  const [activeDelivery, setActiveDelivery] = useState(1);
  const [coletados, setColetados] = useState({ bandeja: 12, caixotao: 5, maloqueira: 8, pregados: 3 });
  const [saida, setSaida] = useState({ bandeja: 0, caixotao: 0, maloqueira: 0, total: 0 });
  const [registered, setRegistered] = useState<string[]>([]);
  const emptyRet = { cliente: "", caixotao: "", bandeja: "", caixaPq: "", outros: "", pregados: "", isopor: "", agua: "" };
  const [ret, setRet] = useState(emptyRet);
  const [retStatus, setRetStatus] = useState<null | "ok" | "err">(null);
  const [motivoMode, setMotivoMode] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [code, setCode] = useState("");
  const [found, setFound] = useState<Record<string, number>>({ Band: 0, Caix: 0, Mal: 0, Leg: 0, Coco: 0 });

  const setR = (k: string) => (v: string) => { setRet((s) => ({ ...s, [k]: v })); setRetStatus(null); };
  const num = (v: string) => parseInt(v) || 0;

  const doRegister = () => {
    const sum = Object.values(ret).slice(1).reduce((a, b) => a + num(b), 0);
    const cliente = ret.cliente.trim() || "Cliente escolha";
    setRegistered((r) => [...r, cliente]);
    setColetados((c) => ({ ...c, bandeja: c.bandeja + num(ret.bandeja), caixotao: c.caixotao + num(ret.caixotao), pregados: c.pregados + num(ret.pregados) }));
    setSaida((s) => ({ ...s, bandeja: s.bandeja + num(ret.bandeja), caixotao: s.caixotao + num(ret.caixotao), total: s.total + sum }));
    setRetStatus("ok");
    push(`Retorno de ${cliente} registrado com sucesso`);
    setRet((r) => ({ ...emptyRet, cliente: r.cliente }));
  };
  const registrar = () => {
    if (motivoMode) {
      if (!motivo.trim()) return push("Descreva o motivo da não coleta", "warn");
      push("Ocorrência de não coleta enviada à base"); setMotivo(""); setMotivoMode(false); return;
    }
    const sum = Object.values(ret).slice(1).reduce((a, b) => a + num(b), 0);
    if (sum === 0) return setRetStatus("err");
    const cliente = ret.cliente.trim() || "Cliente escolha";
    if (registered.includes(cliente)) return setModal("divergencia");
    doRegister();
  };

  const deliveries = [
    { id: 1, ordem: "01", chips: [["Bandeja", 10], ["Caixotão", 4], ["Isopor", 2], ["Caixa pq", 6], ["Outros", 0]] },
    { id: 2, ordem: "02", chips: [["Bandeja", 10], ["Caixotão", 4], ["Isopor", 2], ["Caixa pq", 6], ["Outros", 0]] },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.moss }}>
      <StatusBar barStyle="dark-content" backgroundColor={C.moss} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>

        {/* HEADER */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Animated.View style={[{ flexDirection: "row", alignItems: "center" }, slide(aLogo, 24)]}>
            <Logo />
            <View style={{ marginLeft: 12, flexDirection: "row", alignItems: "baseline" }}>
              <Text style={{ fontSize: 22, fontWeight: "800", color: C.pine }}>Comprove</Text>
              <Text style={{ fontSize: 13, fontWeight: "600", color: C.mist, marginLeft: 8 }}>Motorista</Text>
            </View>
          </Animated.View>
          <Animated.View style={[{ flexDirection: "row", alignItems: "center" }, slide(aUser, -24)]}>
            <TouchableOpacity onPress={() => setModal("avisos")} style={st.bellBtn}>
              <Bell size={17} color={C.fern} />
              <View style={st.bellDot} />
            </TouchableOpacity>
            <View style={st.avatar}><Text style={{ fontWeight: "800", fontSize: 13, color: C.fern }}>JP</Text></View>
          </Animated.View>
        </View>
        <Animated.View style={slide(aHello, 24)}>
          <Text style={{ marginTop: 12, fontSize: 13.5, fontWeight: "600" }}>
            <Text style={{ color: C.fern }}>Bem-vindo de volta, </Text>
            <Text style={{ color: C.pine }}>{USER}</Text>
          </Text>
        </Animated.View>

        {/* HERO */}
        <TouchableOpacity activeOpacity={0.85} onPress={() => setModal("saidas")} style={st.hero}>
          <Text style={st.heroText}>Registrar Retorno{"\n"}de Caixa</Text>
          <View style={st.heroCircle}><Box size={30} color="#fff" /></View>
        </TouchableOpacity>

        {/* QUICK ACTIONS */}
        <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
          {[
            { Icon: ClipboardCheck, label: "Check-list", go: () => setModal("checkin") },
            { Icon: Signature, label: "Canhoto", go: () => setModal("leitor") },
            { Icon: MapPin, label: "Fim de Rota", go: () => setModal("descarregar") },
          ].map((a) => (
            <TouchableOpacity key={a.label} activeOpacity={0.8} onPress={a.go} style={st.quick}>
              <a.Icon size={24} color={C.fern} />
              <Text style={{ fontSize: 12.5, fontWeight: "700", color: C.pine, marginTop: 10 }}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={{ marginTop: 16, fontSize: 12.5, color: C.mist, fontWeight: "600", lineHeight: 19 }}>
          Para o bom funcionamento da aplicação é necessário acionar sua geolocalização.
        </Text>

        {/* ENTREGAS */}
        <SectionTitle emoji="📦" title="Confirme Suas Entregas" />
        {deliveries.map((d) => (
          <View key={d.id} style={[st.card, confirmed.includes(d.id) && { borderColor: C.leaf }]}>
            <InfoRow label="Endereço" value="Rua Exemplo, 123 – Bairro" />
            <InfoRow label="Nome" value="Cliente exemplo" />
            <InfoRow label="Ordem" value={d.ordem} />
            <InfoRow label="Data de entrega" value="02/12/2026" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 12 }} contentContainerStyle={{ gap: 8 }}>
              {d.chips.map(([l, v]) => <Chip key={l} label={l} value={v} small />)}
            </ScrollView>
            {confirmed.includes(d.id) ? (
              <View style={st.confirmed}><CheckCircle2 size={17} color={C.fern} /><Text style={{ color: C.fern, fontWeight: "800", fontSize: 14, marginLeft: 8 }}>Entrega confirmada</Text></View>
            ) : (
              <BtnPrimary label="Confirmar entrega" icon={CheckCircle2} onPress={() => { setActiveDelivery(d.id); setModal("conferencia"); }} />
            )}
          </View>
        ))}

        {/* EXTRATO */}
        <SectionTitle emoji="📊" title="Extrato" />
        <View style={st.card}>
          <InfoRow label="Data" value="02/12/2026" />
          <InfoRow label="Nome" value="Motorista exemplo" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 12 }} contentContainerStyle={{ gap: 8 }}>
            <Chip label="Bandeja" value={10} small /><Chip label="Caixotão" value={4} small />
            <Chip label="Maloqueira" value={6} small /><Chip label="Isopor" value={2} small />
          </ScrollView>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <TouchableOpacity style={st.extratoBox} onPress={() => setModal("saidas")}>
              <LogOut size={19} color={C.fern} /><Text style={st.extratoLabel}>Saiu da empresa</Text>
            </TouchableOpacity>
            <TouchableOpacity style={st.extratoBox} onPress={() => push("Retorno à empresa registrado · " + hora())}>
              <LogIn size={19} color={C.fern} /><Text style={st.extratoLabel}>Retornou para empresa</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={st.subHead}>Coletados por você nas últimas 16h</Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {[["Bandeja", coletados.bandeja], ["Caixotão", coletados.caixotao], ["Maloqueira", coletados.maloqueira], ["Pregados", coletados.pregados]].map(([l, v]) => (
            <View key={l as string} style={st.stat}>
              <Text style={st.statNum}>{v}</Text><Text style={st.statLabel}>{l}</Text>
            </View>
          ))}
        </View>

        {/* RECOLHIMENTO DE CAIXAS */}
        <SectionTitle emoji="📦" title="Recolhimento de Caixas" />
        {[1, 2].map((n) => (
          <View key={n} style={st.card}>
            <InfoRow label="Nome" value="Cliente exemplo" />
            <InfoRow label="Endereço" value="Rua Exemplo, 123" />
            <BtnOutline label="Ver rota" icon={Navigation} style={{ marginTop: 12 }} onPress={() => push("Abrindo rota no mapa…", "info")} />
          </View>
        ))}

        {/* RECOLHIMENTOS */}
        <SectionTitle emoji="🚚" title="Recolhimentos" />
        <View style={st.card}>
          <InfoRow label="Objeto" value="Caixotão" />
          <InfoRow label="Endereço" value="Av. Exemplo, 456" />
          <InfoRow label="Motorista" value="Motorista exemplo" />
          <InfoRow label="Fornecedor" value="Fornecedor exemplo - 1234" />
          <InfoRow label="Telefone do fornecedor" value="(11) 90000-0000" />
          <View style={{ flexDirection: "row", gap: 12, marginTop: 14 }}>
            <BtnOutline label="Ligar" icon={Phone} style={{ flex: 1 }} onPress={() => push("Chamando (11) 90000-0000…", "info")} />
            <BtnPrimary label="Rota" icon={MapPin} style={{ flex: 1 }} onPress={() => push("Traçando rota até o fornecedor…", "info")} />
          </View>
        </View>

        {/* TOTAL SAÍDA */}
        <SectionTitle emoji="🧺" title="Total saída" />
        <View style={st.card}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="Bandeja" value={saida.bandeja} small /><Chip label="Caixotão" value={saida.caixotao} small />
            <Chip label="Maloqueira" value={saida.maloqueira} small /><Chip label="Total" value={saida.total} small />
          </View>
        </View>

        {/* PESQUISAR */}
        <SectionTitle emoji="🗺️" title="Pesquisar último recolhimento" />
        <View style={st.card}>
          <Field label="Cliente" placeholder="código" value={code}
            onChangeText={(v: string) => { setCode(v); setFound(v.trim().length >= 3 ? { Band: 4, Caix: 2, Mal: 1, Leg: 3, Coco: 0 } : { Band: 0, Caix: 0, Mal: 0, Leg: 0, Coco: 0 }); }} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            {Object.entries(found).map(([l, v]) => <Chip key={l} label={l} value={v} small />)}
          </View>
        </View>

        {/* REGISTRO DE RETORNO */}
        <SectionTitle emoji="🍃" title="Registro de Retorno de Caixas" />
        <View style={st.card}>
          <Field label="Cliente" placeholder="Cliente escolha" value={ret.cliente} onChangeText={setR("cliente")} />
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}><Field label="Caixotão:" placeholder="Quantidade" numeric value={ret.caixotao} onChangeText={setR("caixotao")} /></View>
            <View style={{ flex: 1 }}><Field label="Bandeja:" placeholder="Quantidade" numeric value={ret.bandeja} onChangeText={setR("bandeja")} /></View>
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}><Field label="Caixa pq:" placeholder="Quantidade" numeric value={ret.caixaPq} onChangeText={setR("caixaPq")} /></View>
            <View style={{ flex: 1 }}><Field label="Outros:" placeholder="Quantidade" numeric value={ret.outros} onChangeText={setR("outros")} /></View>
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}><Field label="Pregados/descartáveis:" placeholder="Quantidade" numeric value={ret.pregados} onChangeText={setR("pregados")} /></View>
            <View style={{ flex: 1 }}><Field label="Isopor:" placeholder="Quantidade" numeric value={ret.isopor} onChangeText={setR("isopor")} /></View>
          </View>
          <Field label="Água de coco:" placeholder="Quantidade" numeric value={ret.agua} onChangeText={setR("agua")} />
          {motivoMode && <Field label="Motivo da não coleta" placeholder="Descreva o que aconteceu…" value={motivo} onChangeText={setMotivo} />}
          <BtnOutline label="Não foi possível coletar? Clique aqui" icon={AlertCircle} onPress={() => setMotivoMode((m) => !m)} />
          {retStatus === "err" && <View style={{ marginTop: 12 }}><Banner kind="err">Necessário lançar pelo menos um valor!</Banner></View>}
          {retStatus === "ok" && <View style={{ marginTop: 12 }}><Banner kind="ok">Retorno registrado com sucesso!</Banner></View>}
          <BtnPrimary label="Registrar" icon={Check} style={{ marginTop: 12 }} onPress={registrar} />
        </View>

        <Text style={{ textAlign: "center", marginTop: 32, fontSize: 12, fontWeight: "600", color: C.mist }}>
          grupo jfc · {new Date().toLocaleString("pt-BR")}
        </Text>
      </ScrollView>

      {/* ============ POPUPS ============ */}
      <LeitorSheet open={modal === "leitor"} onClose={() => setModal(null)} push={push} />
      <SaidasSheet open={modal === "saidas"} onClose={() => setModal(null)} push={push} />
      <ConferenciaSheet open={modal === "conferencia"} onClose={() => setModal(null)} ordem={String(activeDelivery).padStart(2, "0")}
        onConfirmed={() => setConfirmed((c) => [...new Set([...c, activeDelivery])])} onErrado={() => setModal("produtoErrado")} push={push} />
      <Sheet open={modal === "checkin"} onClose={() => setModal(null)} title="Check-in / Check-out" icon={<MapPin size={20} color={C.fern} style={{ marginRight: 10 }} />}>
        <CheckinBody push={push} onClose={() => setModal(null)} />
      </Sheet>
      <Sheet open={modal === "avisoCaixa"} onClose={() => setModal(null)} title="Solicitação de Recolhimento de Caixas" icon={<Boxes size={20} color={C.fern} style={{ marginRight: 10 }} />}>
        <Text style={st.popText}>Cliente exemplo — Rua Exemplo, 123</Text>
        <BtnPrimary label="Entendi" onPress={() => setModal(null)} />
      </Sheet>
      <Sheet open={modal === "avisoRecolhimento"} onClose={() => setModal(null)} title="Solicitação de Recolhimento" icon={<Recycle size={20} color={C.fern} style={{ marginRight: 10 }} />}>
        <Text style={st.popText}>Fornecedor exemplo — Av. Exemplo, 456</Text>
        <BtnPrimary label="Entendi" onPress={() => setModal(null)} />
      </Sheet>
      <Sheet open={modal === "descarregar"} onClose={() => setModal(null)} title="Confirmação de Descarregamento" icon={<Truck size={20} color={C.fern} style={{ marginRight: 10 }} />}>
        <DescarregarBody push={push} onClose={() => setModal(null)} />
      </Sheet>
      <Sheet open={modal === "divergencia"} onClose={() => setModal(null)} title="Lançamento duplicado" icon={<AlertCircle size={20} color={C.amber} style={{ marginRight: 10 }} />}>
        <Text style={st.popText}>Caro usuário, já existe um lançamento de retorno de caixas dessa loja hoje. Deseja continuar?</Text>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <BtnOutline label="Cancelar" style={{ flex: 1 }} onPress={() => setModal(null)} />
          <BtnPrimary label="Realizar lançamento" style={{ flex: 1 }} onPress={() => { setModal(null); doRegister(); }} />
        </View>
      </Sheet>
      <Sheet open={modal === "avisos"} onClose={() => setModal(null)} title="Avisos Gerais" icon={<BellRing size={20} color={C.fern} style={{ marginRight: 10 }} />}>
        <AvisoCard titulo="Manutenção programada" badge="Novo!" desc="Sistema indisponível no sábado das 22h às 23h." />
        <AvisoCard titulo="Novo procedimento de carga" desc="Confira o checklist antes de sair para a rota." />
        <BtnPrimary label="OK" style={{ marginTop: 16 }} onPress={() => setModal(null)} />
      </Sheet>
      <Sheet open={modal === "produtoErrado"} onClose={() => setModal("conferencia")} title="Atenção produto Errado!!" icon={<AlertCircle size={20} color={C.amber} style={{ marginRight: 10 }} />}>
        <Banner kind="err">Atenção produto Errado!!</Banner>
      </Sheet>

      <ToastHost toasts={toasts} dismiss={dismiss} />
    </View>
  );
}

/* ---------------- corpos de popups ---------------- */
const CheckinBody = ({ push, onClose }: any) => {
  const [code, setCode] = useState("");
  const go = (t: string) => { if (!code.trim()) return push("Informe o código do cliente", "warn"); push(`Check-${t} realizado · ${hora()}`); onClose(); };
  return (<View><Field label="Cliente" placeholder="Código do cliente" value={code} onChangeText={setCode} />
    <View style={{ flexDirection: "row", gap: 12 }}>
      <BtnPrimary label="Check-in" icon={MapPin} style={{ flex: 1 }} onPress={() => go("in")} />
      <BtnOutline label="Check-out" icon={MapPin} style={{ flex: 1 }} onPress={() => go("out")} />
    </View></View>);
};
const DescarregarBody = ({ push, onClose }: any) => {
  const [q, setQ] = useState({ c: "", o: "", b: "", p: "" });
  return (<View>
    <Field label="Cliente" placeholder="Cliente" value="" onChangeText={() => {}} />
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ flex: 1 }}><Field label="Caixotão" placeholder="Quantidade" numeric value={q.c} onChangeText={(v: string) => setQ((s) => ({ ...s, c: v }))} /></View>
      <View style={{ flex: 1 }}><Field label="Outros" placeholder="Quantidade" numeric value={q.o} onChangeText={(v: string) => setQ((s) => ({ ...s, o: v }))} /></View>
    </View>
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ flex: 1 }}><Field label="Bandeja" placeholder="Quantidade" numeric value={q.b} onChangeText={(v: string) => setQ((s) => ({ ...s, b: v }))} /></View>
      <View style={{ flex: 1 }}><Field label="Caixa pq" placeholder="Quantidade" numeric value={q.p} onChangeText={(v: string) => setQ((s) => ({ ...s, p: v }))} /></View>
    </View>
    <BtnPrimary label="Alterar" icon={Pencil} onPress={() => { push("Descarregamento atualizado com sucesso"); onClose(); }} />
  </View>);
};
const AvisoCard = ({ titulo, badge, desc }: any) => (
  <View style={st.avisoCard}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <Text style={{ fontWeight: "800", fontSize: 13.5, color: C.pine }}>{titulo}</Text>
      {badge && <View style={st.badge}><Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{badge}</Text></View>}
    </View>
    <Text style={{ fontSize: 11.5, color: C.mist, marginVertical: 6 }}>{desc}</Text>
    <View style={{ flexDirection: "row", gap: 8 }}>
      <View style={st.dateBox}><Text style={st.dateLabel}>Data início</Text><Text style={st.dateValue}>02/12/2026</Text></View>
      <View style={st.dateBox}><Text style={st.dateLabel}>Data fim</Text><Text style={st.dateValue}>09/12/2026</Text></View>
    </View>
  </View>
);

const LeitorSheet = ({ open, onClose, push }: any) => {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState("");
  const [flash, setFlash] = useState(false);
  const [photo, setPhoto] = useState(false);
  const scan = () => { if (scanning) return; setScanning(true); setTimeout(() => { setResult("NT-482913"); setScanning(false); push("QR code da nota lido com sucesso"); }, 1500); };
  const registrar = () => { if (!result || !photo) return push("Escaneie o QR code e fotografe o canhoto assinado", "warn"); push("Comprovante de entrega registrado"); onClose(); };
  return (<Sheet open={open} onClose={onClose} title="Leitor de nota / canhoto" icon={<ClipboardCheck size={20} color={C.fern} style={{ marginRight: 10 }} />}>
    <Text style={st.miniLabel}>Escolha a Câmera</Text>
    <Viewfinder hint="Aponte para o QR code" scanning={scanning} onTap={scan} />
    <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
      <View style={[st.camBox, { flex: 1 }]}><Camera size={15} color={C.fern} /><Text style={{ fontSize: 13, fontWeight: "700", color: C.pine, marginLeft: 8 }}>Câmera traseira</Text></View>
      <TouchableOpacity style={st.camBox} onPress={() => push("Câmera alternada", "info")}><RefreshCw size={16} color={C.pine} /></TouchableOpacity>
      <TouchableOpacity style={[st.camBox, flash && { backgroundColor: C.leaf }]} onPress={() => setFlash((f) => !f)}><Zap size={16} color={flash ? "#fff" : C.pine} /></TouchableOpacity>
    </View>
    <Text style={[st.miniLabel, { marginTop: 16 }]}>Resultado do scanner</Text>
    <TextInput value={result} placeholder="Leia o QR code da nota" placeholderTextColor={C.mist + "88"} onChangeText={setResult} style={st.field} />
    <Text style={[st.miniLabel, { marginTop: 16 }]}>Registro de comprovante de entrega</Text>
    <TouchableOpacity onPress={() => { setPhoto((p) => !p); push(photo ? "Foto removida" : "Foto do canhoto capturada"); }}
      style={[st.photoBox, photo && { borderColor: C.leaf, backgroundColor: C.leaf + "18" }]}>
      {photo ? <CheckCircle2 size={18} color={C.fern} /> : <ImageIcon size={18} color={C.fern} />}
      <Text style={{ fontSize: 13, fontWeight: "700", color: C.pine, marginLeft: 10, flex: 1 }}>{photo ? "Canhoto assinado capturado ✓" : "Tire uma foto do canhoto assinado"}</Text>
    </TouchableOpacity>
    <Text style={{ fontSize: 11, color: C.amber, fontWeight: "700", marginTop: 8 }}>Não esqueça que precisamos da foto da assinatura do recebedor</Text>
    <BtnPrimary label="Registrar" icon={ClipboardCheck} style={{ marginTop: 16 }} onPress={registrar} />
  </Sheet>);
};

const SaidasSheet = ({ open, onClose, push }: any) => {
  const [q, setQ] = useState<Record<string, string>>({ c: "", o: "", b: "", m: "", l: "", a: "" });
  const [status, setStatus] = useState<null | "ok" | "err">(null);
  const set = (k: string) => (v: string) => setQ((s) => ({ ...s, [k]: v }));
  const sum = Object.values(q).reduce((a, b) => a + (parseInt(b) || 0), 0);
  const liberar = () => { if (sum === 0) return setStatus("err"); setStatus("ok"); push("Rotina de saída cadastrada com sucesso"); };
  const Row = ({ k1, k2 }: any) => (<View style={{ flexDirection: "row", gap: 12 }}>
    <View style={{ flex: 1 }}><Field label={k1[0]} placeholder="Quantidade" numeric value={q[k1[1]]} onChangeText={set(k1[1])} /></View>
    <View style={{ flex: 1 }}><Field label={k2[0]} placeholder="Quantidade" numeric value={q[k2[1]]} onChangeText={set(k2[1])} /></View>
  </View>);
  return (<Sheet open={open} onClose={onClose} title="Registro de saídas de Caixas" icon={<Boxes size={20} color={C.fern} style={{ marginRight: 10 }} />}>
    {status === "ok" && <View style={{ marginBottom: 12 }}><Banner kind="ok">Rotina cadastrada com sucesso!</Banner></View>}
    <Field label="Rota" placeholder="Rota" value="" onChangeText={() => {}} />
    <Field label="Motorista" placeholder="Motorista" value="José Wanderson" onChangeText={() => {}} />
    <Row k1={["Data de saída", "c"]} k2={["Código do cliente", "o"]} />
    <Field label="Cliente / Produtor" placeholder="Cliente / Produtor" value="" onChangeText={() => {}} />
    <Text style={{ fontWeight: "800", fontSize: 14, color: C.pine, marginVertical: 6 }}>Quantidades</Text>
    <Row k1={["Caixotão", "b"]} k2={["Outros", "m"]} />
    <Row k1={["Bandeja", "l"]} k2={["Maloqueira", "a"]} />
    {status === "err" && <View style={{ marginBottom: 12 }}><Banner kind="err">Necessário lançar pelo menos um valor!</Banner></View>}
    <BtnPrimary label="Liberar" onPress={liberar} />
  </Sheet>);
};

const ConferenciaSheet = ({ open, onClose, ordem, onConfirmed, onErrado, push }: any) => {
  const expected = 22;
  const [input, setInput] = useState("");
  const [total, setTotal] = useState(0);
  const [scanning, setScanning] = useState(false);
  const scan = () => { if (scanning || total >= expected) return; setScanning(true); setTimeout(() => { setInput(String(Math.min(6, expected - total))); setScanning(false); }, 1100); };
  const add = () => { const v = parseInt(input) || 0; if (v <= 0) return onErrado(); const t = total + v; setTotal(t); setInput("");
    if (t >= expected) { push(`Entrega ${ordem} conferida e confirmada`); onConfirmed(); onClose(); } };
  return (<Sheet open={open} onClose={onClose} title="Conferência de carregamento" icon={<PackageSearch size={20} color={C.fern} style={{ marginRight: 10 }} />}>
    <Field label="Motorista terceirizado" placeholder="Motorista" value="" onChangeText={() => {}} />
    <Field label="Data da entrega" placeholder="02/12/2026" value="02/12/2026" onChangeText={() => {}} />
    <Text style={st.miniLabel}>Escolha a Câmera</Text>
    <Viewfinder hint="Aponte para o código de barras" scanning={scanning} onTap={scan} />
    <Text style={[st.miniLabel, { marginTop: 16, color: C.fern }]}>Conferência caixa a caixa</Text>
    <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
      <TextInput value={input} placeholder="0" placeholderTextColor={C.mist + "88"} keyboardType="number-pad" onChangeText={setInput} style={[st.field, { flex: 1, marginBottom: 0 }]} />
      <TouchableOpacity onPress={add} style={st.plusBtn}><Plus size={20} color="#fff" /></TouchableOpacity>
    </View>
    <View style={st.totalRow}><Text style={{ color: C.fern, fontWeight: "800", fontSize: 13 }}>Total</Text><Text style={{ fontSize: 18, fontWeight: "800", color: C.pine }}>{total}</Text></View>
    {total > 0 && total < expected && <Text style={{ fontSize: 11.5, color: C.amber, fontWeight: "700", marginTop: 8 }}>Conferência parcial: {total} de {expected} caixas da ordem {ordem}</Text>}
  </Sheet>);
};

/* ---------------- styles ---------------- */
const st = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 22, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: C.line, shadowColor: C.pine, shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  infoRow: { fontSize: 13.5, lineHeight: 22 },
  sectionHead: { flexDirection: "row", alignItems: "center", marginTop: 26, marginBottom: 14 },
  sectionTitle: { fontSize: 19, fontWeight: "800", color: C.pine, marginLeft: 10 },
  subHead: { marginTop: 24, marginBottom: 12, fontWeight: "800", fontSize: 15, color: C.pine },
  chip: { backgroundColor: C.chip, borderWidth: 1, borderColor: C.chipLine, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, alignItems: "center", minWidth: 64 },
  chipSmall: { paddingHorizontal: 10, paddingVertical: 6, minWidth: 52 },
  chipLabel: { fontSize: 11, color: C.mist, fontWeight: "600" },
  chipValue: { fontSize: 17, fontWeight: "800", color: C.pine },
  fieldLabel: { fontSize: 12, fontWeight: "700", color: C.mist, marginBottom: 6 },
  field: { backgroundColor: C.chip + "99", borderWidth: 1, borderColor: C.chipLine, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, fontWeight: "600", color: C.pine },
  btnPrimary: { backgroundColor: C.leaf, borderRadius: 999, paddingVertical: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", shadowColor: C.leafDark, shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  btnPrimaryText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  btnOutline: { borderWidth: 1.5, borderColor: C.leaf + "99", borderRadius: 999, paddingVertical: 13, flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: "#fff6" },
  btnOutlineText: { color: C.fern, fontWeight: "800", fontSize: 14 },
  banner: { backgroundColor: C.chip, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, flexDirection: "row", alignItems: "center" },
  hero: { marginTop: 20, backgroundColor: C.leaf, borderRadius: 24, padding: 20, flexDirection: "row", justifyContent: "space-between", alignItems: "center", shadowColor: C.leafDark, shadowOpacity: 0.55, shadowRadius: 18, shadowOffset: { width: 0, height: 12 }, elevation: 6 },
  heroText: { color: "#fff", fontSize: 21, fontWeight: "800", lineHeight: 27, maxWidth: 190 },
  heroCircle: { width: 74, height: 74, borderRadius: 37, borderWidth: 2, borderStyle: "dashed", borderColor: "#fff9", alignItems: "center", justifyContent: "center" },
  quick: { flex: 1, backgroundColor: C.card, borderRadius: 18, paddingVertical: 16, alignItems: "center", borderWidth: 1, borderColor: C.line },
  bellBtn: { padding: 9, borderRadius: 999, backgroundColor: "#fffB", borderWidth: 1, borderColor: C.line, marginRight: 10 },
  bellDot: { position: "absolute", top: 7, right: 7, width: 7, height: 7, borderRadius: 4, backgroundColor: C.leaf },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  stat: { flex: 1, backgroundColor: C.card, borderRadius: 14, paddingVertical: 12, alignItems: "center", borderWidth: 1, borderColor: C.line },
  statNum: { fontSize: 19, fontWeight: "800", color: C.pine },
  statLabel: { fontSize: 10.5, fontWeight: "700", color: C.fern, marginTop: 4 },
  extratoBox: { flex: 1, backgroundColor: C.chip, borderRadius: 14, paddingVertical: 16, alignItems: "center" },
  extratoLabel: { fontSize: 12, fontWeight: "700", color: C.pine, marginTop: 6 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: C.deep + "73" },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20 },
  sheetHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  sheetTitle: { fontSize: 16.5, fontWeight: "800", color: C.pine, flex: 1 },
  closeBtn: { padding: 6 },
  miniLabel: { fontSize: 12, fontWeight: "800", color: C.pine, marginBottom: 6 },
  viewfinder: { height: 168, borderRadius: 20, backgroundColor: C.deep, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  corner: { position: "absolute", width: 26, height: 26, borderColor: C.leaf },
  scanline: { position: "absolute", left: 24, right: 24, height: 2, backgroundColor: C.leaf, top: "50%" },
  camBox: { backgroundColor: C.chip, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: C.chipLine },
  photoBox: { borderWidth: 2, borderStyle: "dashed", borderColor: C.chipLine, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 15, flexDirection: "row", alignItems: "center", backgroundColor: C.chip + "66" },
  plusBtn: { backgroundColor: C.leaf, width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center" },
  totalRow: { marginTop: 10, backgroundColor: C.chip, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", justifyContent: "space-between" },
  toast: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.deep, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 13, marginBottom: 8, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  popText: { fontSize: 13.5, fontWeight: "600", color: C.pine, marginBottom: 16, lineHeight: 21 },
  avisoCard: { borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 14, marginBottom: 12, backgroundColor: "#fffc" },
  badge: { backgroundColor: C.leaf, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  dateBox: { flex: 1, backgroundColor: C.chip, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  dateLabel: { fontSize: 9.5, fontWeight: "800", color: C.fern },
  dateValue: { fontSize: 11.5, fontWeight: "800", color: C.pine },
  confirmed: { backgroundColor: C.chip, borderRadius: 999, paddingVertical: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.chipLine },
});
