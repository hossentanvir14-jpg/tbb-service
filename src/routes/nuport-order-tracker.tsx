import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old bookmark address: the tracker now lives inside the Delivery Partner Check page. */
export const Route = createFileRoute("/nuport-order-tracker")({
  beforeLoad: () => {
    throw redirect({ to: "/delivery-courier-check", hash: "nuport-order-tracker", replace: true });
  },
});
