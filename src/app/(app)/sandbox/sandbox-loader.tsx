"use client";

import dynamic from "next/dynamic";

/** The sandbox reads localStorage on first render, so it only renders in the browser. */
export const SandboxLoader = dynamic(() => import("./sandbox-view").then((m) => m.SandboxView), {
  ssr: false,
  loading: () => <p className="text-muted-foreground">Loading sandbox…</p>,
});
