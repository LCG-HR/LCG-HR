/**
 * Google Apps Script Web App API client for standalone / Vercel deployments.
 *
 * Set `VITE_GAS_API_URL` in your Vercel Environment Variables (or local `.env`),
 * or replace the placeholder URL below with your deployed Apps Script `/exec` link.
 */
const DEFAULT_GAS_API_URL = '[PASTE YOUR EXEC LINK HERE]';

export const GAS_API_URL: string =
  (import.meta.env.VITE_GAS_API_URL as string | undefined)?.trim() || DEFAULT_GAS_API_URL;

export interface GasRequestBody {
  action: string;
  id?: string;
  pin?: string;
  payload?: unknown;
  [key: string]: unknown;
}

export async function callGasApi<T = unknown>(
  action: string,
  params: Omit<GasRequestBody, 'action'> = {}
): Promise<T> {
  const endpoint = GAS_API_URL.trim();

  if (
    !endpoint ||
    endpoint.includes('[PASTE YOUR EXEC LINK HERE]') ||
    endpoint.includes('YOUR_DEPLOYMENT_ID')
  ) {
    throw new Error(
      'Apps Script Web App URL is not configured. Set VITE_GAS_API_URL in Vercel (or replace GAS_API_URL in src/lib/gasApi.ts) with your deployed /exec URL.'
    );
  }

  const requestBody: GasRequestBody = {
    action,
    ...params,
  };

  let response: Response;
  try {
    // Use text/plain to prevent CORS preflight (OPTIONS), which Google Apps Script Web Apps reject.
    // GAS doPost(e) still receives the JSON string intact in e.postData.contents.
    response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(requestBody),
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Unable to reach the Apps Script backend (${detail}). Confirm the Web App is deployed with access set to "Anyone".`
    );
  }

  const rawText = await response.text();

  if (!response.ok) {
    throw new Error(
      `Backend action "${action}" failed with HTTP ${response.status}${rawText ? `: ${rawText.slice(0, 200)}` : ''}`
    );
  }

  const trimmed = rawText.trim();
  if (!trimmed) {
    return {} as T;
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    if (/<!doctype html|<html\b/i.test(trimmed)) {
      throw new Error(
        `Unexpected HTML response from Apps Script for "${action}". Verify you are using the /exec URL and Web App access is set to "Anyone".`
      );
    }
    return trimmed as unknown as T;
  }
}
