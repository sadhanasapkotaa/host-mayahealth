import { QueryClient } from "@tanstack/react-query";

export function createAppQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
      },
    },
  });
}

export const queryKeys = {
  customer: {
    healthOverview: (memberId: string) =>
      ["customer", memberId, "health-overview"] as const,
  },
  pharmacist: {
    dashboardStats: (staffId: string) =>
      ["pharmacist", staffId, "dashboard-stats"] as const,
  },
};

export class ApiResponseError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
    statusText: string,
  ) {
    super(`API error: ${status} ${body || statusText}`);
    this.name = "ApiResponseError";
  }
}

export async function parseJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new ApiResponseError(
      response.status,
      await response.text(),
      response.statusText,
    );
  }
  return response.json() as Promise<T>;
}
