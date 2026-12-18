/**
 * =============================================================================
 * HOLOTAP MOBILE - API CLIENT
 * =============================================================================
 * File: apps/Holotap.Mobile/api/client.ts
 * Engineers: Raymond Newton (E5357171)
 *            Copilot Engineering Assistant
 * Layer: Mobile / API Transport
 * Revision: v5.1.0 HERO
 * Date: 27 Nov 2026
 * Copyright (c) 2026 HoloTap Technologies Ltd.
 * =============================================================================
 *
 * Module Purpose
 * Central transport layer for HoloTap Mobile.
 *
 * Module Responsibilities
 * - Provide GET and POST helpers.
 * - Centralise API URL configuration.
 * - Surface HTTP failures consistently.
 * - Keep transport logic outside screens.
 * - Provide diagnostics during HERO integration testing.
 * =============================================================================
 */

const API_BASE =
  process.env.EXPO_PUBLIC_API_URL ??
  "http://localhost:4000/api";

console.log("[HOLOTAP API]", API_BASE);

async function parseResponse<T>(
  response: Response,
): Promise<T> {
  if (!response.ok) {
    const errorBody =
      await response.text();

    console.error(
      "[API ERROR]",
      response.status,
      errorBody,
    );

    throw new Error(
      `API Error ${response.status}: ${errorBody}`,
    );
  }

  return (await response.json()) as T;
}

export async function apiPost<T = unknown>(
  path: string,
  body: unknown,
): Promise<T> {
  const url = `${API_BASE}${path}`;

  console.log(
    "[API POST]",
    url,
    body,
  );

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  return parseResponse<T>(response);
}

export async function apiGet<T = unknown>(
  path: string,
): Promise<T> {
  const url = `${API_BASE}${path}`;

  console.log(
    "[API GET]",
    url,
  );

  const response = await fetch(url);

  return parseResponse<T>(response);
}