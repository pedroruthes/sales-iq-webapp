import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider, keepPreviousData } from '@tanstack/react-query'
import { Suspense, lazy, useState } from 'react'
import { AuthProvider } from '@/auth/AuthContext'
import { ViewAsPerfilProvider } from '@/auth/ViewAsPerfilContext'
import { RedirectIfAuth, RequireAuth } from '@/auth/RequireAuth'
import { AppShell } from '@/components/layout/AppShell'
import { PageSkeleton } from '@/components/ui'
import LoginPage from '@/pages/LoginPage'
import RedefinirSenhaPage from '@/pages/RedefinirSenhaPage'

const DashboardHome = lazy(() => import('@/pages/dashboard/DashboardHome'))
const VendasPage = lazy(() => import('@/pages/dashboard/VendasPage'))
const ClientesPage = lazy(() => import('@/pages/dashboard/ClientesPage'))
const EstoquePage = lazy(() => import('@/pages/dashboard/EstoquePage'))
const VendedoresPage = lazy(() => import('@/pages/dashboard/VendedoresPage'))
const IndicadoresPage = lazy(() => import('@/pages/dashboard/IndicadoresPage'))
const IaPage = lazy(() => import('@/pages/dashboard/IaPage'))
const ScorePage = lazy(() => import('@/pages/dashboard/ScorePage'))
const ListaVezPage = lazy(() => import('@/pages/dashboard/ListaVezPage'))
const GamificacaoPage = lazy(() => import('@/pages/dashboard/GamificacaoPage'))
const PdcaPage = lazy(() => import('@/pages/dashboard/PdcaPage'))
const CrmPage = lazy(() => import('@/pages/dashboard/CrmPage'))
const RankingPage = lazy(() => import('@/pages/dashboard/RankingPage'))
const ComparativoPage = lazy(() => import('@/pages/dashboard/ComparativoPage'))
const MetasPage = lazy(() => import('@/pages/dashboard/MetasPage'))
const DiarioPage = lazy(() => import('@/pages/dashboard/DiarioPage'))
const TransferenciasPage = lazy(() => import('@/pages/dashboard/TransferenciasPage'))
const LojasPage = lazy(() => import('@/pages/dashboard/LojasPage'))
const PerfilPage = lazy(() => import('@/pages/dashboard/PerfilPage'))
const AdminPage = lazy(() => import('@/pages/dashboard/AdminPage'))
const AdminPainelPage = lazy(() => import('@/pages/dashboard/AdminPainelPage'))
const AdminLicencasPage = lazy(() => import('@/pages/dashboard/AdminLicencasPage'))
const AdminPerfisPage = lazy(() => import('@/pages/dashboard/AdminPerfisPage'))
const AdminIndicadoresPage = lazy(() => import('@/pages/dashboard/AdminIndicadoresPage'))
const AdminSincronizacaoPage = lazy(() => import('@/pages/dashboard/AdminSincronizacaoPage'))

function LazyPage({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="page-content">
          <PageSkeleton />
        </div>
      }
    >
      {children}
    </Suspense>
  )
}

export default function App() {
  const [qc] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5,
            gcTime: 1000 * 60 * 30,
            retry: 1,
            refetchOnWindowFocus: false,
            placeholderData: keepPreviousData,
          },
        },
      })
  )

  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <ViewAsPerfilProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route
              path="/login"
              element={
                <RedirectIfAuth>
                  <LoginPage />
                </RedirectIfAuth>
              }
            />
            <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />
            <Route
              element={
                <RequireAuth>
                  <AppShell />
                </RequireAuth>
              }
            >
              <Route path="/dashboard" element={<LazyPage><DashboardHome /></LazyPage>} />
              <Route path="/dashboard/vendas" element={<LazyPage><VendasPage /></LazyPage>} />
              <Route path="/dashboard/clientes" element={<LazyPage><ClientesPage /></LazyPage>} />
              <Route path="/dashboard/estoque" element={<LazyPage><EstoquePage /></LazyPage>} />
              <Route path="/dashboard/vendedores" element={<LazyPage><VendedoresPage /></LazyPage>} />
              <Route path="/dashboard/indicadores" element={<LazyPage><IndicadoresPage /></LazyPage>} />
              <Route path="/dashboard/ia" element={<LazyPage><IaPage /></LazyPage>} />
              <Route path="/dashboard/score" element={<LazyPage><ScorePage /></LazyPage>} />
              <Route path="/dashboard/lista-vez" element={<LazyPage><ListaVezPage /></LazyPage>} />
              <Route path="/dashboard/gamificacao" element={<LazyPage><GamificacaoPage /></LazyPage>} />
              <Route path="/dashboard/pdca" element={<LazyPage><PdcaPage /></LazyPage>} />
              <Route path="/dashboard/crm" element={<LazyPage><CrmPage /></LazyPage>} />
              <Route path="/dashboard/ranking" element={<LazyPage><RankingPage /></LazyPage>} />
              <Route path="/dashboard/comparativo" element={<LazyPage><ComparativoPage /></LazyPage>} />
              <Route path="/dashboard/metas" element={<LazyPage><MetasPage /></LazyPage>} />
              <Route path="/dashboard/diario" element={<LazyPage><DiarioPage /></LazyPage>} />
              <Route path="/dashboard/transferencias" element={<LazyPage><TransferenciasPage /></LazyPage>} />
              <Route path="/dashboard/lojas" element={<LazyPage><LojasPage /></LazyPage>} />
              <Route path="/dashboard/perfil" element={<LazyPage><PerfilPage /></LazyPage>} />
              <Route path="/dashboard/admin" element={<LazyPage><AdminPage /></LazyPage>} />
              <Route path="/dashboard/admin/painel" element={<LazyPage><AdminPainelPage /></LazyPage>} />
              <Route path="/dashboard/admin/licencas" element={<LazyPage><AdminLicencasPage /></LazyPage>} />
              <Route path="/dashboard/admin/perfis" element={<LazyPage><AdminPerfisPage /></LazyPage>} />
              <Route path="/dashboard/admin/indicadores" element={<LazyPage><AdminIndicadoresPage /></LazyPage>} />
              <Route path="/dashboard/admin/sincronizacao" element={<LazyPage><AdminSincronizacaoPage /></LazyPage>} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
        </ViewAsPerfilProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
