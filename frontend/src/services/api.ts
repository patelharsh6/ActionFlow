import { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
export const client = new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 15000, refetchOnWindowFocus: "always" },
    mutations: {
      onError: (e) => {
        toast.error(e.message);
      },
    },
  },
});
export function logout() {
  sessionStorage.removeItem("token");
  client.clear();
  location.replace("/login");
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const token = sessionStorage.getItem("token");
  const response = await fetch(
    (import.meta.env.VITE_API_URL || "http://localhost:5000/api") + path,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
    },
  ).catch(() => {
    throw Error("Cannot reach ActionFlow. Check the API connection.");
  });
  if (response.status === 401 && token) {
    sessionStorage.setItem("expired", "1");
    logout();
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw Error(data?.message || "Unexpected server response. Please retry.");
  return data;
}
export const refresh = () => client.invalidateQueries();
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  } catch {
    toast.error("Clipboard unavailable. Select the text to copy.");
  }
}
