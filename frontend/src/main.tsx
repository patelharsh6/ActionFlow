import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  useLocation,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "sonner";
import "@fontsource-variable/inter";
import "./style.css";
import { api, client, logout } from "./services/api";
import type { Me } from "./types";
import { lazy, Suspense } from "react";
const Auth = lazy(() =>
  import("./pages/Auth").then((m) => ({ default: m.Auth })),
);
const Onboard = lazy(() =>
  import("./pages/Auth").then((m) => ({ default: m.Onboard })),
);
import { Loading } from "./components/common";
import { Workspace } from "./layouts/Workspace";
function Root() {
  useLocation();
  const token = sessionStorage.getItem("token");
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => api<Me>("/me"),
    enabled: !!token,
  });
  if (!token)
    return (
      <Routes>
        <Route path="/login" element={<Auth />} />
        <Route path="/signup" element={<Auth key="signup" signup />} />
        <Route path="*" element={<Navigate replace to="/login" />} />
      </Routes>
    );
  if (me.error && !me.data)
    return (
      <div className="center">
        {me.error.message}
        <button onClick={() => me.refetch()}>Retry</button>
        <button onClick={logout}>Sign out</button>
      </div>
    );
  if (!me.data) return <Loading />;
  return me.data.workspace ? <Workspace me={me.data} /> : <Onboard />;
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <Suspense fallback={<Loading />}>
        <Root />
      </Suspense>
      <Toaster
        richColors
        closeButton
        visibleToasts={1}
        duration={2600}
        position="top-right"
      />
    </BrowserRouter>
  </QueryClientProvider>,
);
