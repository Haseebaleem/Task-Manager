import { lazy, Suspense, type ComponentType } from "react";
import { createBrowserRouter, Navigate, type RouteObject } from "react-router";
import { PageLoader } from "@/components/common/PageLoader";
import { AppLayout } from "@/layouts/AppLayout";
import { AuthLayout } from "@/layouts/AuthLayout";
import { PublicLayout } from "@/layouts/PublicLayout";
import { RouteError } from "./RouteError";
import { AppHome, RequireAuth, RequireRole } from "./guards";

/** Each page is its own chunk. */
const page = (load: () => Promise<{ default: ComponentType }>) => {
  const C = lazy(load);
  return (
    <Suspense fallback={<PageLoader />}>
      <C />
    </Suspense>
  );
};

const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: page(() => import("@/features/site/pages/HomePage")) },
          { path: "about", element: page(() => import("@/features/site/pages/AboutPage")) },
          { path: "contact", element: page(() => import("@/features/site/pages/ContactPage")) },
          { path: "privacy", element: page(() => import("@/features/site/pages/PrivacyPage")) },
          { path: "terms", element: page(() => import("@/features/site/pages/TermsPage")) },
        ],
      },
      {
        element: <AuthLayout />,
        children: [
          { path: "login", element: page(() => import("@/features/auth/pages/LoginPage")) },
          { path: "register", element: page(() => import("@/features/auth/pages/RegisterPage")) },
        ],
      },
      {
        path: "app",
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { index: true, element: <AppHome /> },
              { path: "dashboard", element: page(() => import("@/features/dashboard/pages/DashboardPage")) },
              { path: "tasks", element: page(() => import("@/features/tasks/pages/MyTasksPage")) },
              { path: "boards", element: page(() => import("@/features/boards/pages/BoardsPage")) },
              { path: "boards/:id", element: page(() => import("@/features/boards/pages/BoardPage")) },
              { path: "notifications", element: page(() => import("@/features/notifications/pages/NotificationsPage")) },
              { path: "account", element: page(() => import("@/features/auth/pages/AccountPage")) },
              {
                path: "admin",
                element: <RequireRole roles={["ADMIN"]} />,
                children: [
                  { index: true, element: page(() => import("@/features/admin/pages/AdminOverviewPage")) },
                  { path: "users", element: page(() => import("@/features/admin/pages/UsersPage")) },
                  { path: "inbox", element: page(() => import("@/features/admin/pages/InboxPage")) },
                ],
              },
              { path: "*", element: page(() => import("@/features/site/pages/NotFoundPage")) },
            ],
          },
        ],
      },
      // Addresses from the first version of the app.
      { path: "dashboard", element: <Navigate to="/app/dashboard" replace /> },
      { path: "boards", element: <Navigate to="/app/boards" replace /> },
      { path: "signup", element: <Navigate to="/register" replace /> },
      { element: <PublicLayout />, children: [{ path: "*", element: page(() => import("@/features/site/pages/NotFoundPage")) }] },
    ],
  },
];

export const router = createBrowserRouter(routes);
