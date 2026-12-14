import type { PullResponse, Statement } from './api'

export const DEMO_TOKEN = 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJkZW1vLWRyaXZlciIsIm9yZyI6ImRlbW8tb3JnIiwiYWN0aXZlX29wZXJhdGlvbiI6ImRlbW8tb3BlcmF0aW9uIiwiYWN0aXZlX2JyYW5jaCI6ImRlbW8tYnJhbmNoIiwiZXhwIjo0MTAyNDQ0ODAwfQ.demo'

const now = new Date()
const today = now.toISOString()

export const DEMO_PULL: PullResponse = {
  pacote_id: 'demo-turno-local',
  pacote: 'pacote-de-demonstracao-local',
  emitido_em: today,
  expira_em: new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString(),
  tabelas: [
    {
      nome: 'parceiro',
      linhas: [
        { bubble_id: 'demo-cliente-01', nome: 'Mercado Central', ativo: 1 },
        { bubble_id: 'demo-cliente-02', nome: 'Hortifruti São José', ativo: 1 },
      ],
    },
    {
      nome: 'cliente_retorno',
      linhas: [
        { cliente_id: 'demo-cliente-01', codigo: 'CL-DEMO-01', nome: 'Mercado Central', latitude: -22.9068, longitude: -43.1729 },
        { cliente_id: 'demo-cliente-02', codigo: 'CL-DEMO-02', nome: 'Hortifruti São José', latitude: -22.9035, longitude: -43.2096 },
      ],
    },
    {
      nome: 'conta_corrente',
      linhas: [
        {
          bubble_id: 'demo-entrega-01',
          cliente_id: 'demo-cliente-01',
          codigo_de_operacao: 'S',
          confirmacao_do_motorista: 0,
          confirmacao_de_retorno: 0,
          bubble_criado_em: today,
        },
        {
          bubble_id: 'demo-retorno-01',
          cliente_id: 'demo-cliente-02',
          codigo_de_operacao: 'E',
          confirmacao_do_motorista: 1,
          confirmacao_de_retorno: 0,
          bubble_criado_em: today,
        },
      ],
    },
    {
      nome: 'conta_corrente_caixa',
      linhas: [
        { conta_corrente_id: 'demo-entrega-01', tipo_caixa_codigo: 'bandeja', quantidade: 12 },
        { conta_corrente_id: 'demo-retorno-01', tipo_caixa_codigo: 'caixotao', quantidade: 4 },
      ],
    },
    {
      nome: 'recolhimento',
      linhas: [
        {
          bubble_id: 'demo-recolhimento-01',
          fornecedor: 'Fornecedor de demonstração',
          objeto: 'Caixas plásticas',
          endereco_texto: 'Rua das Flores, 100',
          data: today,
          recolhido: 0,
        },
      ],
    },
    {
      nome: 'controle_assinatura',
      linhas: [
        {
          bubble_id: 'demo-canhoto-01',
          cliente_id: 'demo-cliente-01',
          numero_do_documento: 'NF-DEMO-1042',
          entregue: 0,
          cancelado: 0,
          data_de_entrega: today,
        },
      ],
    },
    {
      nome: 'fim_de_rota',
      linhas: [{ bubble_id: 'demo-fim-rota-01', encerrado: 0, data_de_saida: today }],
    },
    {
      nome: 'escala',
      linhas: [{ bubble_id: 'demo-escala-01', fim_de_rota_id: 'demo-fim-rota-01', data_de_saida: today }],
    },
  ],
}

export const DEMO_STATEMENT: Statement = {
  coletados_16h: { bandeja: 8, caixotao: 3, maloqueira: 2 },
  movimentos: [
    {
      id: 'demo-movimento-01',
      data: today,
      cliente: 'Mercado Central',
      operacao: 'Entrega',
      descricao: 'Entrega de caixas retornáveis',
      caixas: { bandeja: 12, caixotao: 2 },
    },
    {
      id: 'demo-movimento-02',
      data: today,
      cliente: 'Hortifruti São José',
      operacao: 'Retorno',
      descricao: 'Retorno de caixas',
      caixas: { bandeja: 4, maloqueira: 1 },
    },
  ],
}
