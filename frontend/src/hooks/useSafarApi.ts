import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "@/lib/api";
import type { Rules } from "@/lib/types";

export const KEYS = {
  health: ["health"] as const,
  nextTrip: ["nextTrip"] as const,
  todayEvents: ["todayEvents"] as const,
  rules: ["rules"] as const,
  pendingMessage: ["pendingMessage"] as const,
  history: ["history"] as const,
  activeAlert: ["activeAlert"] as const,
  rideLinks: ["rideLinks"] as const,
  appQuotes: ["appQuotes"] as const,
};

export function useHealth() {
  return useQuery({
    queryKey: KEYS.health,
    queryFn: api.getHealth,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useNextTrip() {
  return useQuery({
    queryKey: KEYS.nextTrip,
    queryFn: () => api.getNextTrip(false),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useTodayEvents() {
  return useQuery({
    queryKey: KEYS.todayEvents,
    queryFn: api.getTodayEvents,
    staleTime: 5 * 60_000,
  });
}

export function useRules() {
  return useQuery({
    queryKey: KEYS.rules,
    queryFn: api.getRules,
    staleTime: 60_000,
  });
}

export function useSaveRules() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rules: Rules) => api.putRules(rules),
    onMutate: async (nextRules) => {
      await qc.cancelQueries({ queryKey: KEYS.rules });
      const prev = qc.getQueryData<Rules>(KEYS.rules);
      qc.setQueryData(KEYS.rules, nextRules);
      return { prev };
    },
    onError: (_err, _next, ctx) => {
      if (ctx?.prev) qc.setQueryData(KEYS.rules, ctx.prev);
    },
    onSuccess: async () => {
      const refreshed = await api.getNextTrip(true);
      qc.setQueryData(KEYS.nextTrip, refreshed);
      qc.invalidateQueries({ queryKey: KEYS.appQuotes });
      qc.invalidateQueries({ queryKey: KEYS.rideLinks });
      qc.invalidateQueries({ queryKey: KEYS.history });
    },
  });
}

export function usePendingMessage() {
  return useQuery({
    queryKey: KEYS.pendingMessage,
    queryFn: api.getPendingMessage,
    refetchInterval: 30_000,
  });
}

export function usePatchMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ msgId, body }: { msgId: string; body: string }) =>
      api.patchMessage(msgId, body),
    onSuccess: (updated) => {
      qc.setQueryData(KEYS.pendingMessage, updated);
    },
  });
}

export function useApproveMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (msgId: string) => api.approveMessage(msgId),
    onSuccess: () => {
      qc.setQueryData(KEYS.pendingMessage, null);
      qc.invalidateQueries({ queryKey: KEYS.activeAlert });
      qc.invalidateQueries({ queryKey: KEYS.nextTrip });
      qc.invalidateQueries({ queryKey: KEYS.history });
    },
  });
}

export function useCancelMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (msgId: string) => api.cancelMessage(msgId),
    onSuccess: () => {
      qc.setQueryData(KEYS.pendingMessage, null);
      qc.invalidateQueries({ queryKey: KEYS.activeAlert });
      qc.invalidateQueries({ queryKey: KEYS.nextTrip });
      qc.invalidateQueries({ queryKey: KEYS.history });
    },
  });
}

export function useHistory() {
  return useQuery({
    queryKey: KEYS.history,
    queryFn: api.getHistory,
    staleTime: 15_000,
  });
}

export function useAskTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (text: string) => api.askTrip(text),
    onSuccess: (trip) => {
      qc.setQueryData(KEYS.nextTrip, trip);
      qc.invalidateQueries({ queryKey: KEYS.appQuotes });
      qc.invalidateQueries({ queryKey: KEYS.rideLinks });
      qc.invalidateQueries({ queryKey: KEYS.history });
    },
  });
}

export function useUploadScreenshot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => api.uploadScreenshot(file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.nextTrip });
      qc.invalidateQueries({ queryKey: KEYS.history });
    },
  });
}

export function useRideLinks() {
  return useQuery({
    queryKey: KEYS.rideLinks,
    queryFn: api.getRideLinks,
    staleTime: 5 * 60_000,
  });
}

export function useAppQuotes() {
  return useQuery({
    queryKey: KEYS.appQuotes,
    queryFn: api.getAppQuotes,
    staleTime: 60_000,
  });
}

export function useMarkLeft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tripId: string) => api.markLeft(tripId),
    onSuccess: (trip) => {
      qc.setQueryData(KEYS.nextTrip, trip);
      qc.setQueryData(KEYS.activeAlert, null);
      qc.invalidateQueries({ queryKey: KEYS.history });
    },
  });
}

export function useSimulateLate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tripId: string) => api.simulateLate(tripId),
    onSuccess: (msg) => {
      qc.setQueryData(KEYS.pendingMessage, msg);
      qc.invalidateQueries({ queryKey: KEYS.activeAlert });
      qc.invalidateQueries({ queryKey: KEYS.nextTrip });
      qc.invalidateQueries({ queryKey: KEYS.history });
    },
  });
}

export function useActiveAlert() {
  const qc = useQueryClient();
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel("safarsaathi-alerts");
    ch.onmessage = () => {
      qc.invalidateQueries({ queryKey: KEYS.activeAlert });
      qc.invalidateQueries({ queryKey: KEYS.pendingMessage });
    };
    return () => ch.close();
  }, [qc]);

  return useQuery({
    queryKey: KEYS.activeAlert,
    queryFn: api.getActiveAlert,
    refetchInterval: 15_000,
  });
}

export function useSnoozeAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ tripId, minutes }: { tripId: string; minutes?: number }) =>
      api.snoozeAlert(tripId, minutes ?? 5),
    onSuccess: (trip) => {
      qc.setQueryData(KEYS.nextTrip, trip);
      qc.setQueryData(KEYS.activeAlert, null);
      qc.invalidateQueries({ queryKey: KEYS.history });
    },
  });
}

export function useFastForward() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (to: string) => api.demoFastForward(to),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.activeAlert });
      qc.invalidateQueries({ queryKey: KEYS.pendingMessage });
      qc.invalidateQueries({ queryKey: KEYS.nextTrip });
      qc.invalidateQueries({ queryKey: KEYS.history });
    },
  });
}

export function useResetDemo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.demoReset,
    onSuccess: () => {
      qc.invalidateQueries();
    },
  });
}
