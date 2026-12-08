import { type FormEvent, useState } from "react";

import { ChevronDown, ChevronUp, Pencil, ShieldCheck, Trash2 } from "lucide-react";

import { useEnvironmentManagement } from "../hooks/use-environment-management.js";
import { useWorkspaceLimitHints } from "../hooks/use-plan-report.js";
import type { Environment } from "../types.js";
import { EnvironmentDeleteDialog } from "./environment-delete-dialog.js";
import type { EnvironmentsSectionProps } from "./environment.types.js";
import { LimitNotice } from "./limit-notice.js";
import { Button } from "./ui/button.js";
import { Input } from "./ui/input.js";
import { Switch } from "./ui/switch.js";

export function EnvironmentsSection({ organizationId }: EnvironmentsSectionProps) {
  const { environmentsQuery, createMutation, updateMutation, reorderMutation, deleteMutation } =
    useEnvironmentManagement(organizationId);
  const limitMessage = useWorkspaceLimitHints(organizationId).environments;
  const [newName, setNewName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleting, setDeleting] = useState<Environment | null>(null);
  const environments = environmentsQuery.data ?? [];

  function move(index: number, direction: -1 | 1) {
    const ids = environments.map((item) => item.id);
    const target = index + direction;
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    reorderMutation.mutate(ids);
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMutation.mutate({ name: newName.trim() }, { onSuccess: () => setNewName("") });
  }

  function rename(event: FormEvent<HTMLFormElement>, environment: Environment) {
    event.preventDefault();
    updateMutation.mutate(
      { id: environment.id, input: { name: renameValue.trim() } },
      { onSuccess: () => setRenamingId(null) },
    );
  }

  return (
    <section aria-labelledby="environments-title" className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold" id="environments-title">
          Environments
        </h3>
        <p className="text-muted-foreground text-xs">
          Toggles keep one name per workspace and their own state in each environment. Only admins
          change protected environments.
        </p>
      </div>
      {environmentsQuery.isError && (
        <p className="text-destructive text-sm" role="alert">
          {environmentsQuery.error.message}
        </p>
      )}
      <ul className="divide-border border-border divide-y rounded-md border">
        {environments.map((environment, index) => (
          <li className="flex items-center gap-2 p-2" key={environment.id}>
            {renamingId === environment.id ? (
              <form
                className="flex flex-1 items-center gap-2"
                onSubmit={(event) => rename(event, environment)}
              >
                <Input
                  aria-label={`New name for ${environment.name}`}
                  autoFocus
                  maxLength={40}
                  onChange={(event) => setRenameValue(event.target.value)}
                  value={renameValue}
                />
                <Button
                  disabled={updateMutation.isPending || !renameValue.trim()}
                  size="sm"
                  type="submit"
                >
                  Save
                </Button>
                <Button onClick={() => setRenamingId(null)} size="sm" type="button" variant="ghost">
                  Cancel
                </Button>
              </form>
            ) : (
              <>
                <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-medium">
                  {environment.isProtected && (
                    <ShieldCheck aria-hidden="true" className="text-primary size-4 shrink-0" />
                  )}
                  <span className="truncate">{environment.name}</span>
                </span>
                <Switch
                  aria-label={`Protect ${environment.name}`}
                  checked={environment.isProtected}
                  disabled={updateMutation.isPending}
                  onCheckedChange={(isProtected) =>
                    updateMutation.mutate({ id: environment.id, input: { isProtected } })
                  }
                />
                <Button
                  aria-label={`Move ${environment.name} up`}
                  disabled={index === 0 || reorderMutation.isPending}
                  onClick={() => move(index, -1)}
                  size="icon-sm"
                  variant="ghost"
                >
                  <ChevronUp aria-hidden="true" className="size-4" />
                </Button>
                <Button
                  aria-label={`Move ${environment.name} down`}
                  disabled={index === environments.length - 1 || reorderMutation.isPending}
                  onClick={() => move(index, 1)}
                  size="icon-sm"
                  variant="ghost"
                >
                  <ChevronDown aria-hidden="true" className="size-4" />
                </Button>
                <Button
                  aria-label={`Rename ${environment.name}`}
                  onClick={() => {
                    setRenamingId(environment.id);
                    setRenameValue(environment.name);
                  }}
                  size="icon-sm"
                  variant="ghost"
                >
                  <Pencil aria-hidden="true" className="size-4" />
                </Button>
                <Button
                  aria-label={`Delete ${environment.name}`}
                  className="text-muted-foreground hover:text-destructive"
                  disabled={environments.length <= 1}
                  onClick={() => setDeleting(environment)}
                  size="icon-sm"
                  variant="ghost"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
      <form className="flex items-center gap-2" onSubmit={create}>
        <Input
          aria-label="New environment name"
          maxLength={40}
          onChange={(event) => setNewName(event.target.value)}
          placeholder="Staging"
          value={newName}
        />
        <LimitNotice message={limitMessage}>
          <Button
            disabled={!newName.trim() || createMutation.isPending || Boolean(limitMessage)}
            type="submit"
          >
            Add environment
          </Button>
        </LimitNotice>
      </form>
      <EnvironmentDeleteDialog
        environment={deleting}
        isPending={deleteMutation.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={(environment, name) =>
          deleteMutation.mutate(
            { id: environment.id, name },
            { onSuccess: () => setDeleting(null) },
          )
        }
      />
    </section>
  );
}
