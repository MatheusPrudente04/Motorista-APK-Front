# Comprover Motorista

App Android/iOS React Native com Expo. A proposta visual mobile do protótipo foi mantida, e os componentes foram migrados para React Native.

## Executar

1. Para testar sem backend, deixe `EXPO_PUBLIC_API_URL` sem configuração. No Expo em desenvolvimento, o app entra automaticamente no modo de demonstração.
2. Na pasta `Motorista-APK-Front`, execute `npm install` e `npm run start:lan` (computador e celular devem estar na mesma rede Wi-Fi).
3. Escaneie o QR code exibido no terminal usando o Expo Go. Não abra nem clique no endereço `exp://` no VS Code; ele não é uma página web. Se precisar conectar por outra rede, use `npm start -- --tunnel` após entrar na sua conta Expo.
4. Gere um development build/APK via EAS para validar SQLCipher. O Expo Go não aplica o plugin de criptografia definido no app e não deve ser usado para validar o armazenamento protegido.

Para conectar ao backend, configure `EXPO_PUBLIC_API_URL` no ambiente antes de iniciar o Expo. Use `http://10.0.2.2:5199` no emulador Android ou o IP da máquina/URL HTTPS no aparelho físico. O modo de demonstração é restrito a builds de desenvolvimento sem essa URL; qualquer CPF e senha não vazios entram com dados fictícios, e as ações ficam somente no SQLite do aparelho.

Cada APK é de uma unidade: configure `EXPO_PUBLIC_ACCESS` com o código do acesso (ex.: `matriz`), o mesmo cadastrado em `Access:Points` na API. A API só aceita o login de quem tem a `unidade` e uma das `Região` desse acesso; sem o código, o login é recusado.

As ilustrações 3D locais (caixas, caminhão, localização e prancheta) usam animações nativas do React Native e controles de toque. O lançamento de retorno coleta cliente, quantidades, motivo de não coleta e localização; cria um evento `retorno_registrado` na fila SQLite e tenta sincronizá-lo quando há API configurada. No modo de demonstração, o evento fica local e é identificado como não enviado.

## Integração implementada

- Login `POST /v1/auth/login`; token e ID do aparelho ficam no SecureStore.
- Pull `GET /v1/sync/pull`; os dados e o pacote assinado são persistidos no SQLite segundo `docs/der/schema-sqlite.sql`.
- Push `POST /v1/sync/push`; UUID e sequência são gravados primeiro em `evento_pendente`. A fila envia um evento por vez e só marca como aceito/repetido após resposta da API. Recusas mantêm o motivo para apresentação.
- Retorno novo (`retorno_registrado`): seleção de cliente do pacote offline, caixas retornáveis, motivo opcional de não coleta e coordenadas GPS; segue a fila idempotente de eventos.
- Entrega (`entrega_confirmada`): saídas agrupadas por cliente, contagem recebida comparada com a esperada, observações, coordenadas e foto anexada. O arquivo fica persistido com UUID, hash e URL remota para reenvio idempotente.
- GPS: coordenadas são persistidas em `ponto_gps`, agrupadas em lote com `lote_id` antes do envio e reenviadas com o mesmo ID após falha.
- Extrato `GET /v1/extrato`, com cópia local para leitura quando estiver sem conexão.

O schema relacional SQLite original é reaproveitado. SQLCipher recebe uma chave aleatória armazenada no SecureStore e aplicada antes de criar/ler as tabelas.

## Limites do backend atual

- A confirmação de retorno de uma conta já existente usa `retorno_caixa`, separada do evento de criação `retorno_registrado`.
- As rotas do APK ainda não estão publicadas no túnel de teste; a sincronização real deste evento depende dessa publicação.
- Check-in/check-out aguardam o evento B5.
- O app ainda não envia a foto capturada no leitor de canhoto; só a confirmação simples `canhoto_entregue` está disponível para registros no pacote.
- O endpoint GPS ainda não recebe a placa (B6).
- A confirmação da loja e o campo `Check` ainda não fazem parte da entrega B3.
- A sincronização em segundo plano não foi adicionada; o motorista pode iniciar a sincronização manualmente. Não há worker do servidor lendo o SQLite do aparelho.
