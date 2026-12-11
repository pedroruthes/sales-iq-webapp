export type CrmConfig = {
  janelaRetornoDias: number
  gapReativacaoDias: number
  diasInativoPadrao: number
  diasRecontato: number
  descontoPadrao: number
  telefoneLoja: string
}

export type CrmPermissoes = {
  editarConfig: boolean
  editarModelos: boolean
  distribuir: boolean
  metasLoja: boolean
  metasVendedor: boolean
  somenteProprios: boolean
}

export type ResultadoId =
  | 'positivo' | 'com_retorno' | 'sem_retorno' | 'sem_interesse' | 'invalido' | 'comprou'

export type CanalContato = 'whatsapp' | 'email' | 'telefone' | 'presencial'

export type CrmModelo = {
  id: number | string
  codigoFilial?: string
  nome: string
  tipo: string
  canal: string
  /** nome de um ícone da biblioteca lucide (modelos antigos podem trazer emoji) */
  icone?: string | null
  cor?: string | null
  texto: string
  virtual?: boolean
}

export type ClienteCrm = {
  codigoCliente: string
  /** Loja da última compra do cliente (usada ao registrar o contato) */
  codigoFilial: string
  nome: string
  ddd: string | null
  celular: string | null
  email: string | null
  aniversario: string | null
  ultimaCompra: string | null
  diasSemCompra: number | null
  totalGasto: number
  totalCompras: number
  conceito: string | null
  ultimoContatoEm: string | null
  ultimoResultado: string | null
  filaId: number | null
  filaVendedor: string | null
  filaVendedorNome: string | null
}

export type ItemFila = {
  id: number
  distribuicaoId: number
  distribuicaoNome: string
  codigoFilial: string
  codigoVendedor: string
  nomeVendedor: string
  codigoCliente: string
  nome: string
  ddd: string | null
  celular: string | null
  email: string | null
  ultimaCompra: string | null
  diasSemCompra: number | null
  totalGasto: number
  aniversario: string | null
  status: string
  ultimoResultado: string | null
  ultimoContatoEm: string | null
  dataRetorno: string | null
  observacao: string | null
}

export type ResumoFilaVendedor = {
  codigoVendedor: string
  nomeVendedor: string
  total: number
  pendentes: number
  contatados: number
  positivos: number
  comRetorno: number
  semRetorno: number
  semInteresse: number
  invalidos: number
  comprou: number
}

export type DistribuicaoResumo = {
  id: number
  nome: string
  codigoFilial: string
  segmento: string
  modo: string
  estrategia: string
  status: string
  criadoEm: string
  criadoPor: string | null
  total: number
  pendentes: number
  contatados: number
  positivos: number
}

export type VendedorLoja = {
  codigo: string
  nome: string
  cargo: string
  metaContatos: number
  metaRetornos: number
  pendentes: number
}

export type PreviaDistribuicao = {
  disponiveis: number
  ignorados: number
  aDistribuir: number
  naoDistribuidos: number
  porVendedor: { codigo: string; nome: string; quantidade: number; percentual: number }[]
}

export type DetalheCliente = {
  cadastro: {
    codigoCliente: string
    nome: string
    ddd: string | null
    celular: string | null
    telefone: string | null
    email: string | null
    aniversario: string | null
    cidade: string | null
    bairro: string | null
    uf: string | null
    conceito: string | null
    tipo: string | null
    cadastro: string | null
  } | null
  compras: {
    totalGasto: number
    totalCompras: number
    ticketMedio: number
    primeiraCompra: string | null
    ultimaCompra: string | null
    diasSemCompra: number | null
    ultimas: { ticket: string; data: string; valor: number; pecas: number; vendedor: string | null; filial: string }[]
  }
  contatos: {
    id: number
    em: string
    canal: string
    origem: string
    resultado: string | null
    observacao: string | null
    dataRetorno: string | null
    vendedor: string | null
    codigoVendedor: string | null
  }[]
  fila: { id: number; codigoVendedor: string; nomeVendedor: string; distribuicao: string } | null
}

/** Contexto compartilhado entre as abas do CRM */
export type CrmCtx = {
  /** Lojas do escopo selecionado (visão geral, lista de clientes) */
  filiais: string[]
  /** Loja única usada em fila, distribuição e configurações */
  lojaId: string
  lojaNome: string
  lojas: { cod: string; nome: string }[]
  onTrocarLoja: (cod: string) => void
  config: CrmConfig
  perm: CrmPermissoes
  modelos: CrmModelo[]
  recarregarModelos: () => void
  recarregarConfig: () => void
  codigoVendedor: string | null
  /** Chamado após registrar um contato (atualiza KPIs) */
  onContatoRegistrado: () => void
  irPara: (aba: 'visao' | 'clientes' | 'fila' | 'config', sub?: string) => void
}
