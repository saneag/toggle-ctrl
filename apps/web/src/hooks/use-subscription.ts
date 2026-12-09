import { useEffect, useState } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { getSubscription } from "../utils/get-subscription.js";

const pollIntervalMs = 2_000;
const pollLimitMs = 30_000;

// After checkout the webhook can arrive a moment later, so poll for up to 30 seconds.
export function useSubscription(waitForUpgrade: boolean) {
  const queryClient = useQueryClient();
  const [pollUntil] = useState(() => Date.now() + pollLimitMs);
  const query = useQuery({
    queryKey: ["subscription"],
    queryFn: getSubscription,
    retry: false,
    refetchInterval: (current) =>
      waitForUpgrade && current.state.data?.plan !== "PRO" && Date.now() < pollUntil
        ? pollIntervalMs
        : false,
  });
  const plan = query.data?.plan;

  useEffect(() => {
    if (!waitForUpgrade || plan !== "PRO") return;
    void queryClient.invalidateQueries({ queryKey: ["plan"] });
    void queryClient.invalidateQueries({ queryKey: ["current-user"] });
  }, [plan, waitForUpgrade, queryClient]);

  return query;
}
