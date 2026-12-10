# Comprover Motorista

App Android/iOS React Native com Expo. A proposta visual mobile do protótipo foi mantida, e os componentes foram migrados para React Native.

## Executar

1. Para testar sem backend, deixe `EXPO_PUBLIC_API_URL` sem configuração. No Expo em desenvolvimento, o app entra automaticamente no modo de demonstração.
2. Na pasta `Motorista-APK-Front`, execute `npm install` e `npm run start:lan` (computador e celular devem estar na mesma rede Wi-Fi).
3. Escaneie o QR code exibido no terminal usando o Expo Go. Não abra nem clique no endereço `exp://` no VS Code; ele não é uma página web. Se precisar conectar por outra rede, use `npm start -- --tunnel` após entrar na sua conta Expo.
4. Gere um development build/APK via EAS para validar SQLCipher. O Expo Go não aplica o plugin de criptografia definido no app e não deve ser usado para validar o armazenamento protegido.

Para conectar ao backend, configure `EXPO_PUBLIC_API_URL` no ambiente antes de iniciar o Expo. Use `http://10.0.2.2:5199` no emulador Android ou o IP da máquina/URL HTTPS no aparelho físico. O modo de demonstração é restrito a builds de desenvolvimento sem essa URL; qualquer CPF e senha não vazios entram com dados fictícios, e as ações ficam somente no SQLite do aparelho.

As ilustrações 3D locais (caixas, caminhão, localização e prancheta) usam animações nativas do React Native e controles de toque. No modo de demonstração, o lançamento de retorno, check-in/saída e demais registros são locais; ações cujo endpoint ainda não existe apenas informam essa limitação, sem simular envio ao servidor.

## Integração implementada

- Login `POST /v1/auth/login`; token e ID do aparelho ficam no SecureStore.
- Pull `GET /v1/sync/pull`; os dados e o pacote assinado são persistidos no SQLite segundo `docs/der/schema-sqlite.sql`.
- Push `POST /v1/sync/push`; UUID e sequência são gravados primeiro em `evento_pendente`. A fila envia um evento por vez e só marca como aceito/repetido após resposta da API. Recusas mantêm o motivo para apresentação.
- GPS: coordenadas são persistidas em `ponto_gps`, agrupadas em lote com `lote_id` antes do envio e reenviadas com o mesmo ID após falha.
- Extrato `GET /v1/extrato`, com cópia local para leitura quando estiver sem conexão.

O schema relacional SQLite original é reaproveitado. SQLCipher recebe uma chave aleatória armazenada no SecureStore e aplicada antes de criar/ler as tabelas.

## Limites do backend atual

- A tela não afirma que criou um novo movimento de retorno `E`; essa criação depende da regra B1. A confirmação de retorno de uma conta já existente usa `retorno_caixa`.
- Check-in/check-out aguardam o evento B5.
- Captura de foto e fluxo completo de leitor de canhoto aguardam o mapeamento B7. A confirmação simples `canhoto_entregue` continua disponível para registros no pacote.
- O endpoint GPS ainda não recebe a placa (B6).
- A confirmação de entrega usa o contrato atual. `Alteração`, confirmação da loja e `Check` continuam pendentes em B3.
- A sincronização em segundo plano não foi adicionada; o motorista pode iniciar a sincronização manualmente. Não há worker do servidor lendo o SQLite do aparelho.
