import { useState } from "react";

import { Plus } from "lucide-react";

import { useSdkKeys } from "../hooks/use-sdk-keys.js";
import type { CreatedSdkKey, SdkKey, SdkKeyInput } from "../types.js";
import { CreateSdkKeyDialog } from "./create-sdk-key-dialog.js";
import { RevokeSdkKeyDialog } from "./revoke-sdk-key-dialog.js";
import { RotateSdkKeyDialog } from "./rotate-sdk-key-dialog.js";
import { SdkClientKeyCard } from "./sdk-client-key-card.js";
import { SdkKeyRevealDialog } from "./sdk-key-reveal-dialog.js";
import type { SdkKeysSectionProps } from "./sdk-key.types.js";
import { SdkServerKeyList } from "./sdk-server-key-list.js";
import { Button } from "./ui/button.js";

export function SdkKeysSection({ organizationId, environment, isAdmin }: SdkKeysSectionProps) {
  const { keysQuery, createMutation, updateMutation, rotateMutation, revokeMutation } = useSdkKeys(
    organizationId,
    environment.id,
  );
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [rotating, setRotating] = useState<SdkKey | null>(null);
  const [revoking, setRevoking] = useState<SdkKey | null>(null);
  const [revealed, setRevealed] = useState<CreatedSdkKey | null>(null);
  const keys = keysQuery.data ?? [];

  function revealIfServerKey(created: CreatedSdkKey) {
    if (created.type === "SERVER") setRevealed(created);
  }

  function create(input: SdkKeyInput) {
    createMutation.mutate(input, {
      onSuccess: (created) => {
        setIsCreateOpen(false);
        revealIfServerKey(created);
      },
    });
  }

  function rotate(immediately: boolean) {
    if (!rotating) return;
    rotateMutation.mutate(
      { id: rotating.id, immediately },
      {
        onSuccess: (result) => {
          setRotating(null);
          revealIfServerKey(result.key);
        },
      },
    );
  }

  function revoke() {
    if (!revoking) return;
    revokeMutation.mutate(revoking.id, { onSuccess: () => setRevoking(null) });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          Keys for {environment.name}. A key alone identifies its environment.
        </p>
        {isAdmin && (
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus aria-hidden="true" className="size-4" />
            Create key
          </Button>
        )}
      </div>

      {keysQuery.isPending ? (
        <p className="text-muted-foreground text-sm" role="status">
          Loading keys…
        </p>
      ) : keysQuery.isError ? (
        <p className="text-destructive text-sm" role="alert">
          {keysQuery.error.message}
        </p>
      ) : (
        <>
          <section aria-labelledby="client-keys-title" className="space-y-3">
            <h3 className="sr-only" id="client-keys-title">
              Client keys
            </h3>
            {keys
              .filter((item) => item.type === "CLIENT")
              .map((sdkKey) => (
                <SdkClientKeyCard
                  isAdmin={isAdmin}
                  isSaving={updateMutation.isPending}
                  key={`${sdkKey.id}:${sdkKey.allowedOrigins.join(",")}`}
                  onRevoke={setRevoking}
                  onRotate={setRotating}
                  onSaveOrigins={(item, allowedOrigins) =>
                    updateMutation.mutate({ id: item.id, input: { allowedOrigins } })
                  }
                  sdkKey={sdkKey}
                />
              ))}
          </section>
          <SdkServerKeyList
            isAdmin={isAdmin}
            keys={keys.filter((item) => item.type === "SERVER")}
            onRevoke={setRevoking}
            onRotate={setRotating}
          />
        </>
      )}

      <CreateSdkKeyDialog
        environmentName={environment.name}
        isPending={createMutation.isPending}
        onCreate={create}
        onOpenChange={setIsCreateOpen}
        open={isCreateOpen}
      />
      <RotateSdkKeyDialog
        isPending={rotateMutation.isPending}
        onClose={() => setRotating(null)}
        onConfirm={rotate}
        sdkKey={rotating}
      />
      <RevokeSdkKeyDialog
        isPending={revokeMutation.isPending}
        onClose={() => setRevoking(null)}
        onConfirm={revoke}
        sdkKey={revoking}
      />
      <SdkKeyRevealDialog onDone={() => setRevealed(null)} sdkKey={revealed} />
    </div>
  );
}
