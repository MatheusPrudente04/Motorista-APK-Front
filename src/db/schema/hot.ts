// Pool quente: fila de envio e GPS. Escrita contínua, inclusive em segundo plano. Sobrevive à troca de turno e de motorista.
export const HOT_SCHEMA = String.raw`
-- ===== Local (existe só no APK) =====

CREATE TABLE IF NOT EXISTS pacote_dados (
  id TEXT PRIMARY KEY,                       -- id do pacote (gerado pelo servidor)
  organization_id TEXT NOT NULL,
  operation_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  driver_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  route_id TEXT,
  package_version INTEGER NOT NULL,
  pacote_assinado TEXT NOT NULL,             -- campo "pacote" do pull; devolvido sem alteração a cada envio
  generated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,                  -- generated_at + 48h (regra do servidor)
  status TEXT NOT NULL CHECK (status IN ('ativo', 'expirado', 'revogado'))
);

CREATE TABLE IF NOT EXISTS sync_estado (
  id INTEGER PRIMARY KEY CHECK (id = 1),     -- linha única
  pacote_id TEXT REFERENCES pacote_dados (id),
  cursor_sync TEXT,                          -- cursor do último pull
  ultimo_evento_confirmado_id TEXT,
  atualizado_em TEXT
);

CREATE TABLE IF NOT EXISTS evento_pendente (
  id TEXT PRIMARY KEY,                       -- UUID gerado no aparelho (idempotência)
  pacote_id TEXT NOT NULL REFERENCES pacote_dados (id),
  tipo TEXT NOT NULL,                        -- ex.: retorno_caixa
  sequencia INTEGER NOT NULL,                -- ordem local de envio
  ocorrido_em TEXT NOT NULL,                 -- relógio do aparelho (não confiável para auditoria)
  payload TEXT NOT NULL CHECK (json_valid (payload)),
  status TEXT NOT NULL CHECK (status IN ('pendente', 'enviado', 'aceito', 'repetido', 'recusado')),
  tentativas INTEGER NOT NULL DEFAULT 0,
  motivo TEXT,                               -- motivo de recusa, mostrado ao motorista
  criado_em TEXT NOT NULL,
  UNIQUE (pacote_id, sequencia)
);

CREATE TABLE IF NOT EXISTS arquivo_pendente (
  id TEXT PRIMARY KEY,
  evento_id TEXT REFERENCES evento_pendente (id),
  tipo TEXT NOT NULL CHECK (tipo IN ('foto', 'audio', 'assinatura')),
  content_type TEXT NOT NULL DEFAULT 'image/jpeg',
  caminho_local TEXT NOT NULL,
  hash_sha256 TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pendente', 'enviado', 'erro')),
  arquivo_remoto_id TEXT,                    -- id devolvido pelo POST /v1/arquivos
  url_remota TEXT,                            -- URL usada no evento associado após upload
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ponto_gps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pacote_id TEXT NOT NULL REFERENCES pacote_dados (id),
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  velocidade REAL,
  ocorrido_em TEXT NOT NULL,
  lote_id TEXT,                              -- gravado antes do envio; o reenvio usa o mesmo lote
  status TEXT NOT NULL CHECK (status IN ('pendente', 'enviado'))
);

CREATE INDEX IF NOT EXISTS ix_ponto_gps_status ON ponto_gps (status);

CREATE INDEX IF NOT EXISTS ix_pacote_dados_ativo ON pacote_dados (status, generated_at);

CREATE INDEX IF NOT EXISTS ix_evento_pendente_ordem ON evento_pendente (status, sequencia, criado_em);

CREATE INDEX IF NOT EXISTS ix_arquivo_pendente_evento ON arquivo_pendente (evento_id);

CREATE INDEX IF NOT EXISTS ix_ponto_gps_lote ON ponto_gps (lote_id, status);
`
