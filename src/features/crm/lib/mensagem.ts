import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

/** Valores das variáveis que não vêm do cliente: o gestor ajusta e ficam salvos no navegador, por loja. */
export type CrmVariaveis = {
  desconto: string
  hora: string
  validade: string
  telefoneLoja: string
  vendedor: string
}

export const VARIAVEIS_PADRAO: CrmVariaveis = {
  desconto: '15',
  hora: '14h',
  validade: '7 dias',
  telefoneLoja: '',
  vendedor: '',
}

export const CHIPS_VARIAVEIS: { chave: string; rotulo: string; exemplo: string }[] = [
  { chave: '{nome}', rotulo: 'Primeiro nome', exemplo: 'Maria' },
  { chave: '{nome_completo}', rotulo: 'Nome completo', exemplo: 'Maria Silva' },
  { chave: '{loja}', rotulo: 'Loja', exemplo: 'Loja Centro' },
  { chave: '{vendedor}', rotulo: 'Vendedor', exemplo: 'Ana' },
  { chave: '{dias}', rotulo: 'Dias sem comprar', exemplo: '90' },
  { chave: '{desconto}', rotulo: 'Desconto (%)', exemplo: '15' },
  { chave: '{validade}', rotulo: 'Validade', exemplo: '7 dias' },
  { chave: '{data}', rotulo: 'Data de hoje', exemplo: '10/12' },
  { chave: '{hora}', rotulo: 'Horário', exemplo: '14h' },
  { chave: '{telefone_loja}', rotulo: 'Telefone da loja', exemplo: '(11) 99999-0000' },
]

export type ClienteMensagem = {
  nome: string
  diasSemCompra?: number | null
}

function primeiroNome(nome: string) {
  const p = (nome ?? '').trim().split(/\s+/)[0] ?? ''
  return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : ''
}

function capitalizar(nome: string) {
  return (nome ?? '')
    .trim()
    .toLowerCase()
    .replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase())
}

/** Troca as variáveis do modelo pelos dados do cliente e da loja. */
export function aplicarVariaveis(
  texto: string,
  cliente: ClienteMensagem,
  loja: string,
  vars: CrmVariaveis,
  vendedor?: string
): string {
  return (texto ?? '')
    .replace(/{nome_completo}/g, capitalizar(cliente.nome))
    .replace(/{nome}/g, primeiroNome(cliente.nome))
    .replace(/{loja}/g, loja || 'nossa loja')
    .replace(/{vendedor}/g, vendedor || vars.vendedor || '')
    .replace(/{dias}/g, cliente.diasSemCompra != null ? String(cliente.diasSemCompra) : '')
    .replace(/{desconto}/g, vars.desconto)
    .replace(/{validade}/g, vars.validade)
    .replace(/{data}/g, format(new Date(), 'dd/MM', { locale: ptBR }))
    .replace(/{hora}/g, vars.hora)
    .replace(/{telefone_loja}/g, vars.telefoneLoja)
}

export function soDigitos(v: string | null | undefined) {
  return String(v ?? '').replace(/\D/g, '')
}

/** Número para o wa.me: DDI 55 + DDD + celular (sem repetir o 55 se já veio). */
export function numeroWhatsapp(ddd?: string | null, celular?: string | null): string {
  const d = soDigitos(ddd)
  const c = soDigitos(celular)
  let n = `${d}${c}`
  if (!c) return ''
  if (n.startsWith('55') && n.length >= 12) return n
  return `55${n}`
}

export function linkWhatsapp(ddd: string | null | undefined, celular: string | null | undefined, texto: string) {
  return `https://wa.me/${numeroWhatsapp(ddd, celular)}?text=${encodeURIComponent(texto)}`
}

export function linkEmail(email: string, assunto: string, corpo: string) {
  return `mailto:${email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`
}

/**
 * Modelos de e-mail começam com "Assunto: ...". Separa o assunto do corpo.
 */
export function separarAssunto(texto: string, padrao: string): { assunto: string; corpo: string } {
  const m = /^\s*Assunto:\s*(.+)\r?\n+([\s\S]*)$/i.exec(texto)
  return m ? { assunto: m[1].trim(), corpo: m[2].trim() } : { assunto: padrao, corpo: texto }
}

export function formatarTelefone(ddd?: string | null, celular?: string | null): string {
  const d = soDigitos(ddd)
  const c = soDigitos(celular)
  if (!c) return ''
  const corpo = c.length >= 9 ? `${c.slice(0, c.length - 4)}-${c.slice(-4)}` : c
  return d ? `(${d}) ${corpo}` : corpo
}

export function formatarAniversario(iso?: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
  return m ? `${m[3]}/${m[2]}` : ''
}

/** Exporta linhas como CSV (UTF-8 com BOM e ';' para abrir direto no Excel brasileiro). */
export function baixarCsv(nomeArquivo: string, cabecalho: string[], linhas: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = String(v ?? '')
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [cabecalho, ...linhas].map((l) => l.map(esc).join(';')).join('\r\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivo
  a.click()
  URL.revokeObjectURL(url)
}
