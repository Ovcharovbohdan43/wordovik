import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Mascot, type MascotState } from "./Mascot";

/** Centered card of the password pages. */
export function AuthCard({ state, title, text, children }: { state: MascotState; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-6">
      <Mascot state={state} priority />
      <Card className="w-full rounded-3xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-extrabold">
            <h1>{title}</h1>
          </CardTitle>
          {text && <CardDescription className="text-base">{text}</CardDescription>}
        </CardHeader>
        {children && <CardContent>{children}</CardContent>}
      </Card>
    </div>
  );
}
