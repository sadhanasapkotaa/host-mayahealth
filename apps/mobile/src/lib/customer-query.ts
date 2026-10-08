import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useCustomerSession } from "@/lib/session-store";
import { queryClient } from "@/lib/query-client";
export function useCustomerQuery<T>(
  name: string,
  queryFn: (signal?: AbortSignal) => Promise<T>,
) {
  const member = useCustomerSession((state) => state.user);
  const query = useQuery({
    queryKey: ["customer-portal", member?.memberId ?? member?.mayaId, name],
    queryFn: ({ signal }) => queryFn(signal),
    enabled: Boolean(member),
  });
  const refetch = query.refetch;
  useFocusEffect(
    useCallback(() => {
      if (member) void refetch();
    }, [refetch, member]),
  );
  return query;
}
export function refreshCustomerData() {
  return queryClient.invalidateQueries();
}
