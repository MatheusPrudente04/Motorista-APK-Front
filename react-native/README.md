# Comprove · Motorista — React Native (Expo)

Recriação mobile **fiel e funcional** das telas do app Comprove (visão Motorista),
com todas as funcionalidades, botões, validações e animações visivelmente animadas:

- Cabeçalho com animação de entrada em cascata (spec: 320ms, `cubic-bezier(0.22, 1, 0.36, 1)`)
- Logo recriada (círculo verde com traço)
- Registrar Retorno de Caixa, Check-list, Canhoto, Fim de Rota
- Confirme Suas Entregas → Conferência de carregamento (scanner caixa a caixa + alerta "produto errado")
- Extrato, Coletados 16h, Recolhimento de Caixas, Recolhimentos (Ligar/Rota)
- Total saída, Pesquisar último recolhimento, Registro de Retorno de Caixas (com validação e lançamento duplicado)
- Popups: Leitor de nota/canhoto (QR), Registro de saídas, Check-in/Check-out,
  Avisos de caixa e recolhimento, Descarregamento, Divergência, Avisos Gerais, Produto errado
- Toasts de feedback e notificações simuladas

## Rodar no celular (Expo)

```bash
npx create-expo-app@latest comprove --template blank-typescript
cd comprove
npm install lucide-react-native react-native-svg
# substitua o App.tsx da raiz pelo App.tsx desta pasta
npx expo start
```

Abra com o app **Expo Go** no celular para usar diretamente no mobile.

## Abrir no Pencil (pen.dev)

O Pencil.dev (hoje **pen.dev**) lê componentes React + tokens e redesenha as telas
no canvas `.pen`, ou importa um app rodando como camadas editáveis:

1. Rode o app (`npx expo start --web` ou o build web deste repositório).
2. No pen.dev desktop, abra o navegador integrado e importe a URL/localhost —
   as telas viram camadas editáveis no `.pen`.
3. Ou aponte o agente (Claude Code/Cursor via MCP) para este `App.tsx`:
   *"Read react-native/App.tsx and recreate the screens in design/ui.pen using
   variables for the green palette (leaf #23C156, moss #E9F1E1, pine #17281E)."*

A estrutura de componentes (Sheet, Chip, Field, BtnPrimary, Viewfinder…) e os
tokens de cor em `C` foram mantidos simples e nomeados justamente para o agente
do Pencil reutilizá-los como design system.
