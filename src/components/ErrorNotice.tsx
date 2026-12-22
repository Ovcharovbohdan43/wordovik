import { Alert, AlertDescription } from "@/components/ui/alert";
import { Mascot, type MascotState } from "./Mascot";

const STATE_BY_CODE: Record<string, MascotState> = {
  rate_limited: "waiting",
  quota_exceeded: "waiting",
  budget_exceeded: "fixing",
  ai_unavailable: "fixing",
  unknown: "fixing",
  offline: "offline",
};

/** Inline error of a request, with the fox for states the learner cannot fix by editing the input. */
export function ErrorNotice({ code, message, className }: { code: string; message: string; className?: string }) {
  const state = STATE_BY_CODE[code];
  return (
    <Alert variant={state === "waiting" ? "default" : "destructive"} role="alert" className={className}>
      <AlertDescription className="flex items-center gap-4">
        {state && <Mascot state={state} className="h-20" />}
        <span>{message}</span>
      </AlertDescription>
    </Alert>
  );
}
