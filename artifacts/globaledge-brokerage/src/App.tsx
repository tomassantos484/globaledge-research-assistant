import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Redirect, Route, Switch, useLocation, Router as WouterRouter } from "wouter";
import { ErrorBoundary } from "@/components/error-boundary";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/app-shell";
import { RestrictedArea } from "@/components/common";
import { AccessProvider, useAccess, type Area } from "@/lib/demo-access";
import { PrefsProvider } from "@/lib/prefs";
import { ResearchStoreProvider } from "@/lib/research-store";
import NotFound from "@/pages/not-found";
import SignInPage from "@/pages/sign-in";
import DashboardPage from "@/pages/dashboard";
import ResearchPage from "@/pages/research";
import BriefPage from "@/pages/brief";
import HistoryPage from "@/pages/history";
import SavedPage from "@/pages/saved";
import SourcesPage from "@/pages/sources";
import GovernancePage from "@/pages/governance";
import SettingsPage from "@/pages/settings";

const queryClient = new QueryClient();

function Guard({ area, name, children }: { area: Area; name: string; children: ReactNode }) {
  const { can } = useAccess();
  return can(area) ? <>{children}</> : <RestrictedArea area={name} />;
}

function Routes() {
  const { role } = useAccess();
  const [location] = useLocation();
  const path = location.replace(/\/+$/, "") || "/";

  if (path === "/sign-in") return <SignInPage />;
  if (!role) return <Redirect to="/sign-in" replace />;

  return (
    <AppShell>
      <ErrorBoundary resetKey={location}>
        <Switch>
          <Route path="/"><DashboardPage /></Route>
          <Route path="/research"><Guard area="research" name="Research Workspace"><ResearchPage /></Guard></Route>
          <Route path="/brief/:id"><BriefPage /></Route>
          <Route path="/history"><Guard area="history" name="Research History"><HistoryPage /></Guard></Route>
          <Route path="/saved"><Guard area="saved" name="Saved Briefs"><SavedPage /></Guard></Route>
          <Route path="/sources"><Guard area="sources" name="Source Library"><SourcesPage /></Guard></Route>
          <Route path="/governance"><GovernancePage /></Route>
          <Route path="/disclaimers"><GovernancePage /></Route>
          <Route path="/settings"><SettingsPage /></Route>
          <Route component={NotFound} />
        </Switch>
      </ErrorBoundary>
    </AppShell>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AccessProvider>
            <PrefsProvider>
              <ResearchStoreProvider>
                <Routes />
              </ResearchStoreProvider>
            </PrefsProvider>
          </AccessProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
