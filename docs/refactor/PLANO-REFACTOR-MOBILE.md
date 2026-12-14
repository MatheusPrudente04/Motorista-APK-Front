# Refactor do app Motorista — plano de ação

Atualizado em 14/12/2026 · Expo SDK 58, React Native 0.88.2, React 19.3.

## 1. Por que refatorar (verificado no código antes do refactor)

| Problema | Evidência | Efeito |
|---|---|---|
| Tela única gigante | `src/App.tsx` com 1.544 linhas; `HomeScreen` com 45 `useState` | Cada tecla digitada redesenhava o turno inteiro |
| Formulários em popup | 6 popups com campo de texto abertos por estado | Teclado dependia do `KeyboardAvoidingView`, frágil no Android 15+ (edge-to-edge) |
| Cena 3D na mesma tela do login | WebView com WebGL atrás dos campos de CPF e senha | Lentidão e suspeita principal do campo que perde o foco |
| Sem navegação | Telas trocadas por `if (!token)` | Sem pilha, sem botão voltar nativo |
| Nome do motorista fixo | `useState('Hugo Reis')` | Ao reabrir o app aparecia "Hugo Reis" para qualquer motorista |

A causa exata do teclado que abre e some **não foi confirmada** (sem `adb`). O refactor remove as causas prováveis
pela estrutura; a prova é o teste no aparelho.

## 2. Decisões

| Decisão | Porque | Trade-off |
|---|---|---|
| `expo-router` com pilha nativa; formulário é tela, não popup | Formulário na janela principal, estado local, voltar nativo | Migração das telas |
| `react-native-keyboard-controller` (`KeyboardAwareScrollView`) | Trata o teclado com edge-to-edge e rola o campo focado | Traz `react-native-reanimated` 4 |
| Cena 3D mantida, em tela própria (abertura) | O formulário nunca divide a tela com a WebView | Um toque para chegar ao login |
| Cena com limite de 30 fps, pausa fora de foco e troca automática pela capa leve abaixo de 20 fps | Aparelho fraco não trava o app | Em aparelho fraco a cena some depois de ~8 s |
| Pastas por funcionalidade (`features/`) e UI comum em `shared/ui` | Regra do projeto; mudança local por fluxo | Mais pastas |
| Testes de função pura com `node --test` | `jest-expo` conflita com o `react` 19.3.0 do projeto (peer de `react-dom` 19.3.1) | Sem teste de componente por enquanto |

## 3. Estrutura

```mermaid
flowchart TD
  entry[index.ts: GPS em segundo plano + expo-router/entry] --> root[app/_layout.tsx\nGestos · SafeArea · Teclado · SQLite · Sessão]
  root --> index[app/index.tsx]
  index -->|sem sessão| welcome[features/auth/WelcomeScreen\ncena 3D pausável]
  index -->|com sessão| home[HomeScreen.tsx\nformato antigo, a dividir]
  welcome -->|router.push| login[app/login.tsx → features/auth/LoginForm]
  login -->|signIn| session[features/auth/SessionProvider]
  session -->|guarda derruba /login| index
```

```
src/
  app/            _layout.tsx · index.tsx · login.tsx          (rotas finas)
  features/auth/  SessionProvider · WelcomeScreen · LoginForm · LoginHero · formatDocument(+test)
                  scene/LoginScene.tsx · scene/sceneProbe.ts
  shared/ui/      FormScreen · TextField · PrimaryButton · LoadingScreen
  HomeScreen.tsx  turno no formato antigo (1.480 linhas) — alvo das Fases 3 e 4
  components/Overlay.tsx   popups do turno — sai na Fase 4
  db/ services/   sem mudança de contrato nem de schema
```

## 4. Fases

| Fase | Entrega | Estado |
|---|---|---|
| F1 Fundação | Dependências, `index.ts`, `_layout`, `shared/ui`, `SessionProvider` (nome persistido) | **Feita** — typecheck, expo-doctor 20/20, export Android |
| F2 Login | Abertura com a cena 3D + login como tela de formulário | **Feita no código; falta o teste no aparelho** |
| F3 Turno | `ShiftProvider` + turno em componentes, sem estado de formulário | A fazer |
| F4 Formulários | Retorno, entrega, retorno da loja, canhoto e configurações como rotas com `FormScreen` | A fazer |
| F5 Limpeza | Remover `HomeScreen.tsx` antigo e `Overlay`; nenhum arquivo acima de 300 linhas | A fazer |

Critério de saída da F2, no aparelho:
1. A abertura mostra a cena 3D (ou a capa leve, se o aparelho medir menos de 20 fps).
2. "Acessar com sua conta Comprove" abre o formulário; o teclado fica aberto no CPF e na senha.
3. Login aceito leva ao turno; reabrir o app mantém a sessão e o nome do motorista.
4. Voltar do formulário retoma a cena, sem recarregar.

Se o item 2 falhar, parar e coletar `adb logcat` antes de seguir para a F3.

## 5. Molde das Fases 3 e 4

- `features/shift/events.ts`: `submitEvent(db, token, input)` sem `setState`, devolvendo `{ saved, notice }`
  (hoje está dentro do `HomeScreen`, linhas do `submitEvent`).
- Cada formulário: função pura que valida e monta o payload (com teste em `node --test`) + tela com `FormScreen`
  e `TextField`, estado local, `router.back()` ao salvar.
- `ShiftProvider` expõe `{ data, reload, pullNow, syncNow, submit, busy, notice }`; só ele guarda o estado do turno.

## 6. Comandos

```powershell
npm run typecheck
npm test
npx expo-doctor
npx expo export --platform android
```

## 7. Riscos em aberto

- Comportamento da guarda `Stack.Protected` ao logar (derrubar `/login` e voltar ao início) compilou, mas só foi
  validado por tipo e bundle, não em execução.
- `react-native-reanimated` 4 entrou como dependência do teclado; primeira execução nativa ainda não feita.
- Desempenho da cena 3D só pode ser medido no aparelho; os limites (30 fps, corte em 20 fps) são ponto de partida.
