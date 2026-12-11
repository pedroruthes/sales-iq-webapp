import { useCallback, useEffect, useState } from 'react'
import { VARIAVEIS_PADRAO, type CrmVariaveis } from '../lib/mensagem'

const chave = (filial: string) => `salesiq-crm-variaveis:${filial || 'geral'}`

export function lerVariaveis(filial: string): CrmVariaveis {
  try {
    const bruto = localStorage.getItem(chave(filial))
    if (bruto) return { ...VARIAVEIS_PADRAO, ...JSON.parse(bruto) }
  } catch { /* ignora */ }
  return { ...VARIAVEIS_PADRAO }
}

/** Variáveis das mensagens (desconto, horário, telefone...) lembradas por loja neste navegador. */
export function useCrmVariaveis(filial: string) {
  const [vars, setVars] = useState<CrmVariaveis>(() => lerVariaveis(filial))

  useEffect(() => {
    setVars(lerVariaveis(filial))
  }, [filial])

  const atualizar = useCallback(
    (parcial: Partial<CrmVariaveis>) => {
      setVars((atual) => {
        const novo = { ...atual, ...parcial }
        try { localStorage.setItem(chave(filial), JSON.stringify(novo)) } catch { /* ignora */ }
        return novo
      })
    },
    [filial]
  )

  return { vars, atualizar }
}
