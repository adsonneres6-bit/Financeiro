import { useState } from 'react';
import {
  LayoutDashboard, Layers, FileText, Tag, History, Sun, Moon,
  Wallet, Menu, X, TrendingUp, LogOut,
} from 'lucide-react';
import { useStore } from './store';
import { useAuth } from './hooks/useAuth';
import { LoginScreen, WelcomeScreen } from './components/LoginScreen';
import { Dashboard } from './components/Dashboard';
import { Planning } from './components/Planning';
import { BillsView } from './components/BillsView';
import { ExpensesView } from './components/ExpensesView';
import { IncomesView } from './components/IncomesView';
import { CategoriesView } from './components/CategoriesView';
import { HistoryView } from './components/HistoryView';
import { MonthSelector } from './components/MonthSelector';
import { AddWeeksModal } from './components/AddWeeksModal';
import { OfflineBanner } from './components/OfflineBanner';

type View = 'dashboard' | 'planning' | 'bills' | 'incomes' | 'expenses' | 'categories' | 'history';

const navItems: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'bills', label: 'Contas', icon: FileText },
  { id: 'incomes', label: 'Recebimentos', icon: TrendingUp },
  { id: 'expenses', label: 'Gastos Extras', icon: Wallet },
  { id: 'planning', label: 'Planejamento', icon: Layers },
  { id: 'categories', label: 'Categorias', icon: Tag },
  { id: 'history', label: 'Histórico', icon: History },
];

function App() {
  const auth = useAuth();
  const store = useStore(auth.operator);
  const { data, toggleTheme, loading, error } = store;
  const [view, setView] = useState<View>('dashboard');
  const [addWeeksOpen, setAddWeeksOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [focusWeekId, setFocusWeekId] = useState<string | null>(null);

  const isDark = data.theme === 'dark';

  if (auth.loading || loading) {
    return (
      <div className={isDark ? 'dark' : ''}>
        <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
          <div className="flex flex-col items-center gap-3">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
            <p className="text-sm text-slate-500 dark:text-slate-400">Carregando...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!auth.operator && !auth.deviceUser) {
    return <LoginScreen onLogin={auth.signInWithPhone} error={auth.error} />;
  }

  if (!auth.operator && auth.deviceUser) {
    return (
      <WelcomeScreen
        userName={auth.deviceUser.name}
        onEnter={auth.enterAsDeviceUser}
        onSwitchUser={auth.switchUser}
      />
    );
  }

  if (error) {
    return (
      <div className={isDark ? 'dark' : ''}>
        <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
          <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-center dark:border-red-500/30 dark:bg-slate-900">
            <p className="text-lg font-semibold text-red-600 dark:text-red-400">Erro ao carregar</p>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  const monthId = data.currentMonthId;

  const weeksCount = monthId
    ? data.weeks.filter((w) => w.monthId === monthId).length
    : 0;

  return (
    <div className={isDark ? 'dark' : ''}>
      <div className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-white">
        {/* Header */}
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="flex-shrink-0 rounded-lg p-1.5 text-slate-500 lg:hidden"
              >
                {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white sm:h-9 sm:w-9">
                  <Wallet size={18} />
                </div>
                <div className="min-w-0">
                  <h1 className="text-sm font-bold leading-none sm:text-base">Fluxo</h1>
                  <p className="hidden text-xs text-slate-400 sm:block">Controle Financeiro</p>
                </div>
              </div>
            </div>
            <div className="flex flex-shrink-0 items-center gap-1.5 sm:gap-3">
              <MonthSelector store={store} />
              <button
                onClick={toggleTheme}
                className="flex-shrink-0 rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 sm:p-2"
              >
                {isDark ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              {auth.operator && (
                <div className="flex items-center gap-2">
                  <div className="hidden text-right sm:block">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{auth.operator.name}</p>
                  </div>
                  <button
                    onClick={auth.signOut}
                    className="flex-shrink-0 rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:hover:bg-red-500/10 sm:p-2"
                    title="Sair"
                  >
                    <LogOut size={18} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="mx-auto flex max-w-7xl overflow-x-hidden">
          {/* Sidebar - Mobile Drawer */}
          <aside
            className={`fixed inset-0 z-30 transform bg-white pt-14 transition-transform dark:bg-slate-900 lg:static lg:translate-x-0 lg:pt-0 ${
              mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
            }`}
          >
            <nav className="flex h-full w-64 max-w-[85vw] flex-col gap-1 overflow-y-auto p-3 lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:w-60 lg:max-w-none lg:p-4">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => { setView(item.id); setMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon size={18} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>

          {mobileMenuOpen && (
            <div
              className="fixed inset-0 z-20 bg-black/30 lg:hidden"
              onClick={() => setMobileMenuOpen(false)}
            />
          )}

          {/* Main content */}
          <main className="min-w-0 flex-1 overflow-x-hidden p-3 sm:p-4 lg:p-6">
            {view === 'dashboard' && (
              <Dashboard
                store={store}
                onAddWeeks={() => setAddWeeksOpen(true)}
                onGoWeek={(weekId) => { setFocusWeekId(weekId); setView('planning'); }}
              />
            )}
            {view === 'planning' && (
              <Planning store={store} onAddWeeks={() => setAddWeeksOpen(true)} focusWeekId={focusWeekId} onClearFocus={() => setFocusWeekId(null)} />
            )}
            {view === 'bills' && <BillsView store={store} />}
            {view === 'incomes' && <IncomesView store={store} />}
            {view === 'expenses' && <ExpensesView store={store} />}
            {view === 'categories' && <CategoriesView store={store} />}
            {view === 'history' && <HistoryView store={store} />}
          </main>
        </div>

        <AddWeeksModal
          open={addWeeksOpen}
          onClose={() => setAddWeeksOpen(false)}
          existingCount={weeksCount}
          onAdd={(weeks) => {
            if (monthId) store.addWeeksWithDetails(monthId, weeks);
          }}
        />
        <OfflineBanner />
      </div>
    </div>
  );
}

export default App;
