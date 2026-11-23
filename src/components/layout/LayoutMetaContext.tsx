import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Crumb } from '@/lib/breadcrumbs'

type Meta = {
  titulo?: string
  breadcrumb?: Crumb[]
}

type Ctx = {
  meta: Meta
  setMeta: (m: Meta) => void
  inShell: boolean
}

const LayoutMetaContext = createContext<Ctx>({
  meta: {},
  setMeta: () => {},
  inShell: false,
})

export function LayoutMetaProvider({ children }: { children: ReactNode }) {
  const [meta, setMetaState] = useState<Meta>({})
  const setMeta = useCallback((m: Meta) => {
    setMetaState((prev) => {
      const sameTitulo = prev.titulo === m.titulo
      const sameCrumbs =
        (prev.breadcrumb?.length ?? 0) === (m.breadcrumb?.length ?? 0) &&
        (prev.breadcrumb ?? []).every(
          (c, i) => c.label === m.breadcrumb?.[i]?.label && c.href === m.breadcrumb?.[i]?.href
        )
      if (sameTitulo && sameCrumbs) return prev
      return m
    })
  }, [])

  const value = useMemo(() => ({ meta, setMeta, inShell: true }), [meta, setMeta])
  return (
    <LayoutMetaContext.Provider value={value}>
      {children}
    </LayoutMetaContext.Provider>
  )
}

export function useLayoutMeta() {
  return useContext(LayoutMetaContext)
}
