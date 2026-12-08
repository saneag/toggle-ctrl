import { type FormEvent, useState } from "react";

import { Link } from "react-router-dom";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, UserRound } from "lucide-react";
import { toast } from "sonner";

import { updateProfile } from "../utils/update-profile.js";
import { PlanBadge } from "./plan-badge.js";
import { Button } from "./ui/button.js";
import { Input } from "./ui/input.js";
import type { AccountSettingsProps } from "./workspace.types.js";

export function AccountProfileCard({ user }: AccountSettingsProps) {
  const queryClient = useQueryClient();
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState(user.name);
  const profileMutation = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(["current-user"], updatedUser);
      toast.success("Profile updated.");
    },
    onError: (error) => toast.error(error.message),
  });

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = editedName.trim();
    if (!name) {
      toast.error("Name is required.");
      return;
    }

    try {
      if (name !== user.name) await profileMutation.mutateAsync({ name });
      setIsEditingName(false);
    } catch {
      // The mutation displays its own error and keeps the edit form open.
    }
  }

  return (
    <section
      className="border-border bg-card/75 rounded-2xl border p-6 shadow-[0_0_24px_rgba(38,163,142,0.12)] backdrop-blur-sm sm:p-7"
      aria-labelledby="profile-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-xs font-semibold tracking-[0.12em] uppercase">
            Profile
          </p>
          <h2 className="mt-1 text-lg font-semibold" id="profile-heading">
            Your details
          </h2>
        </div>
        {isEditingName ? (
          <div className="flex items-center gap-2">
            <Button
              disabled={!editedName.trim() || profileMutation.isPending}
              form="profile-edit-form"
              size="sm"
              type="submit"
            >
              {profileMutation.isPending ? "Saving…" : "Save"}
            </Button>
            <Button
              onClick={() => {
                setEditedName(user.name);
                setIsEditingName(false);
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Link aria-label="View your plan and limits" to="/settings/plan">
              <PlanBadge user={user} />
            </Link>
            <Button
              onClick={() => {
                setEditedName(user.name);
                setIsEditingName(true);
              }}
              size="sm"
              variant="outline"
            >
              <Pencil aria-hidden="true" className="size-4" /> Edit profile
            </Button>
          </div>
        )}
      </div>

      <div className="mt-6 flex items-center gap-4">
        <span className="bg-secondary text-primary grid size-14 shrink-0 place-items-center rounded-2xl">
          <UserRound aria-hidden="true" className="size-7" />
        </span>
        <div className="min-w-0">
          <p className="text-foreground truncate text-lg font-semibold">{user.name}</p>
          <p className="text-muted-foreground truncate text-sm">{user.email}</p>
        </div>
      </div>

      {isEditingName ? (
        <form className="mt-6" id="profile-edit-form" onSubmit={saveProfile}>
          <dl className="border-border/70 grid gap-4 border-t pt-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                Name
              </dt>
              <Input
                aria-label="Name"
                autoComplete="name"
                className="mt-1 h-9"
                maxLength={80}
                onChange={(event) => setEditedName(event.target.value)}
                value={editedName}
              />
            </div>
            <div>
              <dt className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                Email address
              </dt>
              <dd className="text-foreground mt-1 flex h-9 items-center font-medium break-all">
                {user.email}
              </dd>
            </div>
          </dl>
        </form>
      ) : (
        <dl className="border-border/70 mt-6 grid gap-4 border-t pt-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Name
            </dt>
            <dd className="text-foreground mt-1 font-medium">{user.name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Email address
            </dt>
            <dd className="text-foreground mt-1 font-medium break-all">{user.email}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
