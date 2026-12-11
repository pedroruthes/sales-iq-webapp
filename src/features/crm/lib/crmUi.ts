import {
  Ban, BadgePercent, Bell, Cake, CalendarClock, CalendarHeart, Coffee, Crown, Flower2, Gem, Gift,
  Handshake, Heart, HeartHandshake, Leaf, Mail, Megaphone, MessageCircle, PartyPopper, Percent,
  PhoneMissed, Rocket, Send, Shirt, ShoppingBag, Smile, Snowflake, Sparkles, Star, Store, Sun,
  Tag, ThumbsDown, ThumbsUp, Ticket, Trophy, Zap,
  type LucideIcon,
} from 'lucide-react'
import { format } from 'date-fns'
import type { CanalContato, CrmModelo, ResultadoId } from '../types'

// ── Cores ─────────────────────────────────────────────────────────────────────

export type CorId =
  | 'rose' | 'pink' | 'purple' | 'indigo' | 'blue' | 'teal' | 'green' | 'amber' | 'orange' | 'red' | 'slate'

export type Cor = {
  id: CorId
  label: string
  /** tile suave: fundo + texto */
  soft: string
  /** borda suave */
  border: string
  /** cor sólida (swatch, barra de destaque) */
  solid: string
  /** texto da cor */
  text: string
}

export const PALETA: Cor[] = [
  { id: 'rose',   label: 'Rosa',     soft: 'bg-rose-50 text-rose-600',     border: 'border-rose-200',   solid: 'bg-rose-500',   text: 'text-rose-600' },
  { id: 'pink',   label: 'Pink',     soft: 'bg-pink-50 text-pink-600',     border: 'border-pink-200',   solid: 'bg-pink-500',   text: 'text-pink-600' },
  { id: 'purple', label: 'Roxo',     soft: 'bg-purple-50 text-purple-600', border: 'border-purple-200', solid: 'bg-purple-500', text: 'text-purple-600' },
  { id: 'indigo', label: 'Índigo',   soft: 'bg-indigo-50 text-indigo-600', border: 'border-indigo-200', solid: 'bg-indigo-500', text: 'text-indigo-600' },
  { id: 'blue',   label: 'Azul',     soft: 'bg-blue-50 text-blue-600',     border: 'border-blue-200',   solid: 'bg-blue-500',   text: 'text-blue-600' },
  { id: 'teal',   label: 'Turquesa', soft: 'bg-teal-50 text-teal-600',     border: 'border-teal-200',   solid: 'bg-teal-500',   text: 'text-teal-600' },
  { id: 'green',  label: 'Verde',    soft: 'bg-green-50 text-green-600',   border: 'border-green-200',  solid: 'bg-green-500',  text: 'text-green-600' },
  { id: 'amber',  label: 'Âmbar',    soft: 'bg-amber-50 text-amber-600',   border: 'border-amber-200',  solid: 'bg-amber-500',  text: 'text-amber-600' },
  { id: 'orange', label: 'Laranja',  soft: 'bg-orange-50 text-orange-600', border: 'border-orange-200', solid: 'bg-orange-500', text: 'text-orange-600' },
  { id: 'red',    label: 'Vermelho', soft: 'bg-red-50 text-red-600',       border: 'border-red-200',    solid: 'bg-red-500',    text: 'text-red-600' },
  { id: 'slate',  label: 'Cinza',    soft: 'bg-slate-100 text-slate-600',  border: 'border-slate-200',  solid: 'bg-slate-500',  text: 'text-slate-600' },
]

export function corDe(id?: string | null): Cor {
  return PALETA.find((c) => c.id === id) ?? PALETA[PALETA.length - 1]
}

// ── Ícones da biblioteca (modelos de mensagem) ────────────────────────────────

export const ICONES: Record<string, LucideIcon> = {
  Cake, Gift, PartyPopper, CalendarHeart, Heart, HeartHandshake, Sparkles, Star, Crown, Gem,
  Mail, MessageCircle, Send, Megaphone, Bell, Smile, ThumbsUp, Handshake,
  Percent, BadgePercent, Tag, Ticket, ShoppingBag, Shirt, Store, Trophy,
  Sun, Snowflake, Flower2, Leaf, Coffee, Rocket, Zap,
}

export const ICONE_PADRAO_TIPO: Record<string, string> = {
  aniversario: 'Cake',
  reativacao: 'Heart',
  geral: 'MessageCircle',
}

export function iconeDe(modelo: Pick<CrmModelo, 'icone' | 'tipo' | 'canal'>): LucideIcon {
  if (modelo.icone && ICONES[modelo.icone]) return ICONES[modelo.icone]
  // modelos antigos guardavam emoji: cai no ícone do tipo
  return ICONES[ICONE_PADRAO_TIPO[modelo.tipo] ?? 'MessageCircle'] ?? MessageCircle
}

export const COR_PADRAO_TIPO: Record<string, CorId> = {
  aniversario: 'rose',
  reativacao: 'amber',
  geral: 'blue',
}

export function corDoModelo(modelo: Pick<CrmModelo, 'cor' | 'tipo'>): Cor {
  if (modelo.cor && PALETA.some((c) => c.id === modelo.cor)) return corDe(modelo.cor)
  return corDe(COR_PADRAO_TIPO[modelo.tipo] ?? 'slate')
}

export const TIPOS_MODELO = [
  { value: 'aniversario', label: 'Aniversário' },
  { value: 'reativacao', label: 'Recuperação de inativos' },
  { value: 'geral', label: 'Geral' },
]

export const rotuloTipo = (tipo: string) =>
  TIPOS_MODELO.find((t) => t.value === tipo)?.label ?? (tipo === 'vip' ? 'Clientes especiais' : tipo)

// ── Resultado do contato ──────────────────────────────────────────────────────

export type ResultadoMeta = {
  id: ResultadoId
  label: string
  descricao: string
  icon: LucideIcon
  cor: CorId
}

export const RESULTADOS: ResultadoMeta[] = [
  { id: 'positivo',      label: 'Positivo',        descricao: 'Interessado, vai comprar',       icon: ThumbsUp,      cor: 'green' },
  { id: 'comprou',       label: 'Comprou',         descricao: 'Já voltou a comprar',            icon: ShoppingBag,   cor: 'teal' },
  { id: 'com_retorno',   label: 'Com retorno',     descricao: 'Respondeu e ficou de retornar',  icon: CalendarClock, cor: 'blue' },
  { id: 'sem_retorno',   label: 'Sem retorno',     descricao: 'Não respondeu',                  icon: PhoneMissed,   cor: 'amber' },
  { id: 'sem_interesse', label: 'Sem interesse',   descricao: 'Não quer receber contato',       icon: ThumbsDown,    cor: 'red' },
  { id: 'invalido',      label: 'Contato inválido', descricao: 'Número ou e-mail não existe',   icon: Ban,           cor: 'slate' },
]

export function resultadoDe(id?: string | null): ResultadoMeta | null {
  return RESULTADOS.find((r) => r.id === id) ?? null
}

export const CANAIS: { id: CanalContato; label: string }[] = [
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'telefone', label: 'Ligação' },
  { id: 'email', label: 'E-mail' },
  { id: 'presencial', label: 'Presencial' },
]

export const rotuloCanal = (id: string) => CANAIS.find((c) => c.id === id)?.label ?? id

// ── Mensagens ─────────────────────────────────────────────────────────────────

export const VARIAVEIS_MODELO: { chave: string; descricao: string }[] = [
  { chave: '{nome}', descricao: 'Primeiro nome do cliente' },
  { chave: '{loja}', descricao: 'Nome da loja' },
  { chave: '{dias}', descricao: 'Dias sem comprar' },
  { chave: '{desconto}', descricao: 'Desconto padrão (Configurações)' },
  { chave: '{data}', descricao: 'Data de hoje' },
  { chave: '{telefone_loja}', descricao: 'Telefone da loja (Configurações)' },
]

export function primeiroNome(nome: string): string {
  const p = (nome || '').trim().split(/\s+/)[0] ?? ''
  return p ? p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1).toLocaleLowerCase('pt-BR') : ''
}

export function aplicarModelo(
  texto: string,
  ctx: { nome: string; loja: string; dias?: number | null; desconto?: number; telefoneLoja?: string }
): string {
  return (texto ?? '')
    .replace(/{nome}/g, primeiroNome(ctx.nome))
    .replace(/{loja}/g, ctx.loja || 'nossa loja')
    .replace(/{dias}/g, ctx.dias != null ? String(ctx.dias) : '')
    .replace(/{desconto}/g, String(ctx.desconto ?? 15))
    .replace(/{data}/g, format(new Date(), 'dd/MM'))
    .replace(/{telefone_loja}/g, ctx.telefoneLoja ?? '')
}

/** Variáveis que ficaram sem valor depois de aplicar o modelo (ex.: {hora}) */
export function variaveisPendentes(texto: string): string[] {
  return [...new Set(texto.match(/{[a-z_]+}/g) ?? [])]
}

export function separarAssunto(texto: string): { assunto: string; corpo: string } {
  const m = /^Assunto:\s*(.*)\r?\n+/i.exec(texto)
  if (!m) return { assunto: '', corpo: texto }
  return { assunto: m[1].trim(), corpo: texto.slice(m[0].length) }
}

// ── Contato ───────────────────────────────────────────────────────────────────

export const soDigitos = (v?: string | null) => (v ?? '').replace(/\D/g, '')

export function telefoneCliente(c: { ddd?: string | null; celular?: string | null }): string {
  const ddd = soDigitos(c.ddd)
  const cel = soDigitos(c.celular)
  if (!cel) return ''
  return cel.length >= 10 ? cel : `${ddd}${cel}`
}

export function telefoneFormatado(c: { ddd?: string | null; celular?: string | null }): string {
  const t = telefoneCliente(c)
  if (t.length === 11) return `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}`
  if (t.length === 10) return `(${t.slice(0, 2)}) ${t.slice(2, 6)}-${t.slice(6)}`
  return t
}

export function linkWhatsapp(c: { ddd?: string | null; celular?: string | null }, texto: string): string | null {
  const t = telefoneCliente(c)
  if (!t) return null
  return `https://wa.me/55${t}?text=${encodeURIComponent(texto)}`
}

export function linkEmail(email: string | null | undefined, assunto: string, corpo: string): string | null {
  if (!email) return null
  return `mailto:${email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`
}

export function dataBr(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)
  return Number.isNaN(d.getTime()) ? '—' : format(d, 'dd/MM/yyyy')
}

export function dataHoraBr(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : format(d, 'dd/MM/yyyy HH:mm')
}

export const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]
