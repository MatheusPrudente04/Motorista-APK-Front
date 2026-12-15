// Pool frio: catálogo de referência e cache. Só é regravado quando o conteúdo do pull muda.
export const COLD_SCHEMA = String.raw`
-- ===== Catálogos (no Bubble são colunas boolean/number, não tabelas) =====

CREATE TABLE IF NOT EXISTS tipo_caixa (
  codigo TEXT PRIMARY KEY,
  descricao TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS checklist_item (
  codigo TEXT PRIMARY KEY,
  descricao TEXT NOT NULL
);

-- ===== Cadastros: cópia do Bubble, somente leitura no APK =====

CREATE TABLE IF NOT EXISTS endereco (
  bubble_id TEXT PRIMARY KEY,                -- GeographicAddress (tipo nativo do Bubble)
  descricao TEXT,                            -- SUPOSIÇÃO: campos do GeographicAddress não aparecem no swagger
  latitude REAL,                             -- SUPOSIÇÃO
  longitude REAL                             -- SUPOSIÇÃO
);

CREATE TABLE IF NOT EXISTS parceiro (
  bubble_id TEXT PRIMARY KEY,                -- cadastro de parceiros e usuários
  codigo TEXT,                               -- código
  nome TEXT,                                 -- Nome
  funcao TEXT,                               -- função
  tipo TEXT,                                 -- tipo (option set)
  ativo INTEGER CHECK (ativo IN (0, 1)),     -- ativo
  admin INTEGER CHECK (admin IN (0, 1)),     -- admin
  ceasa INTEGER CHECK (ceasa IN (0, 1)),     -- ceasa
  regiao TEXT,                               -- Região
  regiao_texto TEXT,                         -- região texto
  rota_setor TEXT,                           -- rota/setor
  rota_alternativa TEXT,                     -- rota alternativa
  posicao_na_rota REAL,                      -- posição na rota
  endereco_id TEXT REFERENCES endereco (bubble_id), -- endereço (GeographicAddress)
  cpf TEXT,                                  -- Cpf (PII)
  telefone TEXT,                             -- telefone (PII)
  telefone_de_emergencia TEXT,               -- telefone de emergencia (PII)
  email TEXT,                                -- email (PII)
  foto TEXT,                                 -- foto
  bubble_criado_em TEXT,                     -- Created Date
  bubble_modificado_em TEXT                  -- Modified Date
  -- EXCLUÍDOS do APK: senha, senha provisoria, digital, documento encriptografado, doc, permissão.
);

CREATE TABLE IF NOT EXISTS produto (
  bubble_id TEXT PRIMARY KEY,                -- cadastro de produtos venda
  codigo TEXT,                               -- código
  produto TEXT,                              -- produto
  produto_real TEXT,                         -- produto real
  setor TEXT,                                -- setor
  linha TEXT,                                -- linha
  classificacao TEXT,                        -- classificação
  unidade TEXT,                              -- unidade (option set)
  tipo TEXT,                                 -- tipo (option set)
  categoria TEXT,                            -- Categoria (option set)
  capacidade REAL,                           -- capacidade
  minimo_de_venda REAL,                      -- minimo de venda
  unidades_em_unidade_minima_de_venda REAL,  -- unidades em unidade minima de venda
  quantidade_na_caixa_tipo_maloqueira REAL,  -- quantidade na caixa tipo maloqueira
  ordem REAL,                                -- ORDEM
  ean TEXT,                                  -- EAN
  foto TEXT                                  -- foto
);

CREATE TABLE IF NOT EXISTS rota (
  bubble_id TEXT PRIMARY KEY,                -- cadastro de rotas
  nome TEXT,                                 -- nome da rota/setor
  regiao TEXT,                               -- região (option set Região)
  posicao REAL,                              -- posição
  quantidade REAL,                           -- quantidade
  hora_ideal_de_saida REAL,                  -- hora ideal de saida
  hora_teto REAL,                            -- HORA TETO
  diaria REAL,                               -- diaria
  custo_estimado REAL,                       -- custo estimado
  data_rota_padrao TEXT,                     -- data rota padrão
  telefone TEXT                              -- Telefone (PII)
);

CREATE TABLE IF NOT EXISTS veiculo (
  bubble_id TEXT PRIMARY KEY,                -- cadastro de veículos
  placa TEXT,                                -- Placa
  marca TEXT,                                -- Marca (option set)
  modelo TEXT,                               -- modelo
  modulo TEXT,                               -- modulo
  cor TEXT,                                  -- cor
  ano_de_fabricacao TEXT,                    -- Ano de fabricação
  capacidade_de_carga REAL,                  -- capacidade de carga
  cubagem_litros REAL,                       -- cubagem litros
  empresa_ou_produtor_id TEXT,               -- empresa ou produtor (-> parceiro; sem FK)
  id_rastreador TEXT,                        -- id rastreador
  matricula_sap TEXT,                        -- matricula SAP
  preventiva_a_cada_kms REAL,                -- preventiva a cada kms
  tipo_bau TEXT,                             -- Tipo Baú
  status TEXT,                               -- Status (option set)
  tipo_de_movimentacao TEXT,                 -- tipo de movimentação (option set)
  rota_id TEXT REFERENCES rota (bubble_id)   -- rota
);

-- ===== Pedidos =====

CREATE TABLE IF NOT EXISTS pedido_cliente (
  bubble_id TEXT PRIMARY KEY,                -- pedidos dos clientes (60 campos; subconjunto do APK)
  numero_pedido TEXT,                        -- numero pedido
  numero_de_pedido_sap TEXT,                 -- numero de pedido SAP
  codigo_externo TEXT,                       -- codigo externo
  cliente_id TEXT REFERENCES parceiro (bubble_id), -- cliente
  produto_id TEXT REFERENCES produto (bubble_id),  -- produto
  rota_id TEXT REFERENCES rota (bubble_id),        -- rota
  dia TEXT,                                  -- dia
  data_de_entrega TEXT,                      -- data de entrega
  periodo REAL,                              -- periodo
  volume REAL,                               -- volume
  cxs REAL,                                  -- cxs
  quantidade_em_unidades REAL,               -- quantidade em unidades
  quantidade_atendido REAL,                  -- quantidade atendido
  preco REAL,                                -- preço
  total_linha REAL,                          -- total linha
  separado INTEGER CHECK (separado IN (0, 1)),       -- separado
  carregado INTEGER CHECK (carregado IN (0, 1)),     -- carregado
  conferido INTEGER CHECK (conferido IN (0, 1)),     -- conferido
  rota_concluida INTEGER CHECK (rota_concluida IN (0, 1)), -- rota concluida
  url_entrega TEXT,                          -- url_entrega (escrito pela página)
  data_e_hora_de_cancelamento TEXT           -- data e hora de cancelamento
);

-- ===== GPS e posição (a página cria; alto volume) =====

CREATE TABLE IF NOT EXISTS posicao_geografica (
  bubble_id TEXT PRIMARY KEY,                -- posição geografica
  codig_de_operacao TEXT,                    -- códig de operação (grafia do Bubble)
  cliente_id TEXT REFERENCES parceiro (bubble_id), -- cliente
  pessoa_id TEXT REFERENCES parceiro (bubble_id),  -- pessoa
  placa TEXT,                                -- placa
  latitude TEXT,                             -- latitude (string no Bubble: converter para REAL no sync)
  longetude TEXT,                            -- longetude (grafia do Bubble; string: converter)
  endereco_id TEXT REFERENCES endereco (bubble_id), -- posição (GeographicAddress)
  tipo TEXT,                                 -- tipo
  velocidade_atual REAL,                     -- velocidade atual
  ligado REAL,                               -- ligado (number no Bubble; semântica a confirmar)
  bubble_criado_em TEXT
);

CREATE INDEX IF NOT EXISTS ix_posicao_geografica_criado ON posicao_geografica (bubble_criado_em);

-- ===== Sementes dos catálogos =====

INSERT OR IGNORE INTO tipo_caixa (codigo, descricao) VALUES
  ('bandeja', 'Bandeja'),
  ('caixotao', 'Caixotão'),
  ('maloqueira', 'Maloqueira'),
  ('pregados', 'Pregados'),
  ('outros', 'Outros'),
  ('agua_de_coco', 'Água de coco'),
  ('hb', 'HB'),
  ('ifco', 'IFCO'),
  ('isopor', 'Isopor'),
  ('organico_laranja', 'Orgânico laranja'),
  ('legumes', 'Legumes (só em divergência)');

INSERT OR IGNORE INTO checklist_item (codigo, descricao) VALUES
  ('alavanca_de_forca', 'Alavanca de força'),
  ('carregador', 'carregador'),
  ('carrinho', 'carrinho'),
  ('celular', 'celular'),
  ('chave_de_rodas', 'Chave de rodas'),
  ('chaves_da_loja', 'chaves da loja'),
  ('condicoes_do_carregador', 'condições do carregador'),
  ('condicoes_do_celular', 'condições do celular'),
  ('condicoes_do_estepe', 'condições do estepe'),
  ('documento_do_veiculo', 'Documento do veículo'),
  ('estepe', 'estepe'),
  ('extintor', 'extintor'),
  ('folha_de_ponto_do_ajudante', 'folha de ponto do ajudante'),
  ('lacre', 'lacre'),
  ('limpeza_da_cabine', 'limpeza da cabine'),
  ('macaco', 'Macaco'),
  ('molas_dianteiras', 'Molas dianteiras'),
  ('molas_traseiras', 'Molas trazeiras'),
  ('notas_fiscais', 'notas fiscais'),
  ('parte_eletrica', 'parte elétrica'),
  ('pasta', 'pasta'),
  ('pneus_dianteiros', 'Pneus Dianteiros'),
  ('pneus_traseiros', 'Pneus trazeiros'),
  ('portaria', 'portaria'),
  ('romaneio_de_entrega', 'Romaneio de entrega'),
  ('tacografo', 'tacógrafo'),
  ('trava_palet', 'trava palet'),
  ('triangulo', 'triângulo');

-- Cache de consultas (extrato) e hashes do que o pull já gravou.
CREATE TABLE IF NOT EXISTS cache_consulta (
  chave TEXT PRIMARY KEY,
  valor_json TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);
`
