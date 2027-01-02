import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { StadiumHero3D } from './components/StadiumHero3D';
import { AppProvider, useApp } from './context/AppContext';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { DashboardPage } from './pages/DashboardPage';
import { HomePage } from './pages/HomePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LoginPage } from './pages/LoginPage';
import { PlayQuizPage } from './pages/PlayQuizPage';
import { ProfilePage } from './pages/ProfilePage';

function AppShell() {
  const { route } = useApp();
  const isHome = route === 'home';

  const renderPage = () => {
    switch (route) {
      case 'home':
        return <HomePage />;
      case 'login':
        return <LoginPage />;
      case 'dashboard':
        return <DashboardPage />;
      case 'play':
        return <PlayQuizPage />;
      case 'categories':
        return <CategoriesPage />;
      case 'leaderboard':
        return <LeaderboardPage />;
      case 'profile':
        return <ProfilePage />;
      case 'about':
        return <AboutPage />;
      case 'admin':
        return <AdminPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-[#060A0F] text-[#F1F5F9]">
      {/* Persistent locked 3D background playground (zero user animation settings) */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-0 pointer-events-none transition-opacity duration-700 ${
          isHome ? 'opacity-100' : 'opacity-40'
        }`}
      >
        <StadiumHero3D variant={isHome ? 'hero' : 'ambient'} className="w-full h-full" />
      </div>

      {/* Subtle readability scrim behind inner pages */}
      {!isHome && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[1] pointer-events-none bg-gradient-to-b from-[#060A0F]/68 via-[#060A0F]/60 to-[#060A0F]/82"
        />
      )}

      <div className="relative z-10 min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">{renderPage()}</main>
        <Footer />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
