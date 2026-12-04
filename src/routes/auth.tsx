import { createFileRoute, redirect } from "@tanstack/react-router";

// The separate owner sign-in page was removed: the owner signs in on /login and is sent to /admin.
export const Route = createFileRoute("/auth")({
  beforeLoad: () => {
    throw redirect({ to: "/login", replace: true });
  },
});
