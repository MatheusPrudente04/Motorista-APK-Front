import { COLD_SCHEMA } from './cold'
import { HOT_SCHEMA } from './hot'
import { WARM_SCHEMA } from './warm'

// Um só arquivo de banco, três pools: a transação do evento precisa alcançar as tabelas do turno.
export const SCHEMA_SQL = String.raw`-- MOTORISTA: esquema SQLite do APK (projeção relacional do modelo Bubble).
-- Origem: design exportado do editor do app comprover (version-test) + swagger ao vivo, 09/12/2026.
-- Escopo: tipos que as páginas "motorista" e "motorista_onibus" leem ou escrevem (ver DER-motorista.md).
-- Convenções:
--   * bubble_id = _id do Bubble. Tabelas locais usam TEXT (UUID).
--   * Booleanos = INTEGER 0/1. Datas = TEXT ISO 8601. Números do Bubble = REAL.
--   * *_id = referência tipada no design do Bubble (guarda o _id do alvo).
--   * FK declarada quando o alvo vem no pacote do turno. Referências de auditoria
--     (quem lançou, quem alterou, criado por...) ficam sem FK: o alvo pode não estar no aparelho.
--   * A sincronização insere pais antes de filhos (parceiro, rota, veiculo antes do resto).
-- Ativar FKs em cada conexão: PRAGMA foreign_keys = ON;

PRAGMA foreign_keys = ON;
` + COLD_SCHEMA + HOT_SCHEMA + WARM_SCHEMA
