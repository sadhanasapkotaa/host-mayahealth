import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useCustomerSession } from "@/lib/session-store";
import { queryClient } from "@/lib/query-client";
export function useCustomerQuery<T>(name: string, queryFn: () => Promise<T>) {
  const member = useCustomerSession((state) => state.user);
  const query = useQuery({
    queryKey: ["customer-portal", member?.mayaId, name],
    queryFn,
    enabled: Boolean(member),
  });
  const refetch = query.refetch;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );
  return query;
}
export function refreshCustomerData() {
  return queryClient.invalidateQueries();
}
