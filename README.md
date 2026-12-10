# Comprover Motorista

App Android/iOS React Native com Expo. A proposta visual mobile do protótipo foi mantida, e os componentes foram migrados para React Native.

## Executar

1. Copie `.env.example` para `.env` e configure `EXPO_PUBLIC_API_URL`.
   - Emulador Android: `http://10.0.2.2:5199`.
   - Aparelho físico: IP da máquina na rede ou URL HTTPS publicada.
2. Execute `npm install` e `npm start`.
3. Gere um development build/APK via EAS para validar SQLCipher. O Expo Go não aplica o plugin de criptografia definido no app.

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
