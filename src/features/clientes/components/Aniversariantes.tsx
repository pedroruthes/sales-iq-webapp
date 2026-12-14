import { useMemo, useState } from 'react'
import { Cake, MessageCircle, Mail } from 'lucide-react'
import { Card, SectionTitle } from '@/components/ui'
import { Paginacao } from '@/components/Paginacao'
import { cn, upperNome } from '@/lib/utils'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { useAniversariantes } from '@/features/clientes/hooks/useClientesData'

interface Aniversariante {
  CODIGO_CLIENTE: string; CLIENTE_VAREJO: string; ANIVERSARIO: string
  MES_ANIV: number; DIA_ANIV: number
  ULTIMA_COMPRA: string | null; DIAS_SEM_COMPRA: number | null
  DDD_CELULAR: string; CELULAR: string; EMAIL: string | null; FILIAL: string
}

const POR_PAGINA = 10

interface Props { filiais: string[] }

export function Aniversariantes({ filiais }: Props) {
  const [pagina, setPagina] = useState(1)
  const hoje = useMemo(() => new Date(), [])

  const { data: mesData, isFetching: loading } = useAniversariantes(filiais, 'mes')
  const dados = (mesData ?? []) as Aniversariante[]
  const paginaAtual = dados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)

  return (
    <Card padding="sm">
      <div className="flex items-start justify-between gap-2 mb-3">
        <SectionTitle label="Aniversariantes do mês" icon={Cake} className="mb-0 flex-1" />
        {!loading && (
          <span className="text-[12px] text-[var(--ink-ghost)] tabular-nums">{dados.length}</span>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col gap-2 py-2" aria-busy="true" aria-label="Carregando aniversariantes">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 rounded-lg bg-[var(--bg-subtle)] animate-pulse" />
          ))}
        </div>
      ) : paginaAtual.length === 0 ? (
        <div className="py-8 text-center">
          <Cake className="w-8 h-8 text-[var(--ink-ghost)] opacity-20 mx-auto mb-2" />
          <p className="text-[13px] text-[var(--ink-ghost)]">
            Nenhum aniversariante neste mês
          </p>
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-[var(--border)]">
          {paginaAtual.map((a) => {
            const anivHoje = a.MES_ANIV === hoje.getMonth() + 1 && a.DIA_ANIV === hoje.getDate()
            const dtExib = new Date(hoje.getFullYear(), a.MES_ANIV - 1, a.DIA_ANIV)
            const temFone = a.DDD_CELULAR || a.CELULAR
            const waNro = `55${a.DDD_CELULAR ?? ''}${a.CELULAR ?? ''}`
            const msgWA = encodeURIComponent(
              `Olá ${a.CLIENTE_VAREJO.split(' ')[0]}! 🎂 Parabéns pelo seu aniversário! Temos uma surpresa especial para você na loja.`
            )
            const assunto = encodeURIComponent(`Feliz Aniversário, ${a.CLIENTE_VAREJO.split(' ')[0]}!`)
            const corpo = encodeURIComponent(
              `Olá ${a.CLIENTE_VAREJO.split(' ')[0]},\n\nParabéns pelo seu aniversário! 🎂\nTemos uma surpresa especial esperando por você na loja.\n\nAté breve!`
            )

            return (
              <div
                key={a.CODIGO_CLIENTE}
                className={cn(
                  'flex items-center gap-3 py-2.5 hover:bg-[var(--bg-subtle)] -mx-1 px-1 rounded-lg transition-colors',
                  anivHoje && 'bg-[var(--acc-pale)]'
                )}
              >
                <div className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-medium shrink-0',
                  anivHoje ? 'bg-[var(--acc)] text-white' : 'bg-[var(--acc-pale)] text-[var(--acc)]'
                )}>
                  {upperNome(a.CLIENTE_VAREJO).charAt(0)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[12px] font-medium text-[var(--ink)] truncate">
                      {upperNome(a.CLIENTE_VAREJO)}
                    </span>
                    {anivHoje && (
                      <span className="text-[13px] bg-[var(--acc)] text-white px-1.5 py-0.5 rounded-full shrink-0">
                        hoje!
                      </span>
                    )}
                  </div>
                  <div className="text-[12px] text-[var(--ink-ghost)] flex items-center gap-2">
                    <span>{format(dtExib, "dd 'de' MMM", { locale: ptBR })}</span>
                    {a.DIAS_SEM_COMPRA !== null && (
                      <span className={cn(
                        a.DIAS_SEM_COMPRA > 180 ? 'text-[var(--danger)]'
                          : a.DIAS_SEM_COMPRA > 90 ? 'text-[var(--warn)]'
                            : 'text-[var(--ink-ghost)]'
                      )}>
                        · última compra há {a.DIAS_SEM_COMPRA}d
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {temFone && (
                    <button
                      onClick={() => window.open(`https://wa.me/${waNro}?text=${msgWA}`, '_blank')}
                      title="Enviar WhatsApp"
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-green-100 hover:bg-green-200 text-green-700 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {a.EMAIL && (
                    <button
                      onClick={() => window.open(`mailto:${a.EMAIL}?subject=${assunto}&body=${corpo}`, '_blank')}
                      title="Enviar e-mail"
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--acc-pale)] hover:bg-[var(--acc)] hover:text-white text-[var(--acc)] transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!loading && (
        <Paginacao
          total={dados.length}
          page={pagina}
          pageSize={POR_PAGINA}
          onPage={setPagina}
          hideIfSinglePage
          noun={{ singular: 'aniversariante', plural: 'aniversariantes' }}
        />
      )}
    </Card>
  )
}
