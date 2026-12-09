import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { toast } from "sonner";

import { downloadJson, exportData } from "../utils/export-data.js";
import { Button } from "./ui/button.js";

export function AccountExportCard() {
  const exportMutation = useMutation({
    mutationFn: exportData,
    onSuccess: (data) => downloadJson(data, "toggle-ctrl-data.json"),
    onError: (error) => toast.error(error.message),
  });

  return (
    <section
      className="border-border bg-card/65 rounded-2xl border p-6 shadow-sm backdrop-blur-sm sm:p-7"
      aria-labelledby="export-heading"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span className="bg-primary/10 text-primary mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl">
            <Download aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold" id="export-heading">
              Download my data
            </h2>
            <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
              A JSON file with your profile, memberships, the workspaces you own (feature toggles,
              environments, and targeting), and your audit events. You can download it once per
              hour.
            </p>
          </div>
        </div>
        <Button
          className="w-full sm:w-auto sm:shrink-0"
          disabled={exportMutation.isPending}
          onClick={() => exportMutation.mutate()}
          variant="outline"
        >
          {exportMutation.isPending ? "Preparing…" : "Download my data"}
        </Button>
      </div>
    </section>
  );
}
