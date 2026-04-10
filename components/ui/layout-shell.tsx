"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Nav } from "@/components/ui/nav";
import { ImportModal } from "@/components/ui/import-modal";
import type { ReactNode } from "react";

export function LayoutShell({ children }: { children: ReactNode }) {
  const [importOpen, setImportOpen] = useState(false);
  const pathname = usePathname();

  const hideNav =
    pathname === "/welcome" ||
    pathname === "/onboarding" ||
    pathname === "/chat";

  return (
    <>
      {!hideNav && <Nav currentPath={pathname} onImportClick={() => setImportOpen(true)} />}
      {children}
      {!hideNav && <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />}
    </>
  );
}
