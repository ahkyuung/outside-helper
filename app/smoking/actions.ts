"use server";

import { geocode } from "@/lib/kakao";

/**
 * Geocodes a user-typed address so the 흡연구역 screen can treat it as the
 * current location and search 5km around it. Server Action — keeps the
 * server-only KAKAO_REST_API_KEY off the client. Returns null when the address
 * can't be resolved (falls back to a deterministic mock when the key is unset).
 */
export const geocodeAddress = async (
	query: string,
): Promise<{ lat: number; lng: number } | null> => geocode(query);
