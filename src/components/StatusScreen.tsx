import type { ReactNode } from "react";
import { Mascot, type MascotState } from "./Mascot";

/** Full-page message with the fox: 404, errors, offline. */
export function StatusScreen({ state, title, text, children }: { state: MascotState; title: string; text: string; children?: ReactNode }) {
  return (
    <section className="mx-auto flex max-w-lg flex-col items-center py-8 text-center sm:py-14" data-testid={`status-${state}`}>
      <Mascot state={state} priority className="h-56 sm:h-64" />
      <h1 className="mt-6 text-3xl font-extrabold">{title}</h1>
      <p className="mt-3 text-lg text-muted-foreground">{text}</p>
      {children && <div className="mt-7 flex flex-wrap justify-center gap-3">{children}</div>}
    </section>
  );
}
