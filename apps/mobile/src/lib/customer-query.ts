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
  const memberKey = member?.memberId ?? member?.mayaId;
  const query = useQuery({
    queryKey: ["customer-portal", memberKey, name],
    queryFn: ({ signal }) => queryFn(signal),
    enabled: Boolean(memberKey),
  });
  const refetch = query.refetch;
  useFocusEffect(
    useCallback(() => {
      if (memberKey) void refetch();
    }, [refetch, memberKey]),
  );
  return query;
}
export function refreshCustomerData() {
  return queryClient.invalidateQueries();
}
