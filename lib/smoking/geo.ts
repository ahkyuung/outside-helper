// Haversine distance — hand-written, no new deps (plan Global Constraints).
// Stands in for the kit's PostGIS `st_distance` (sql/002_functions.sql
// `smoking_areas_nearby`) over plain lat/lng, since the mock store has no
// database underneath it.

const EARTH_RADIUS_M = 6371000;

const toRadians = (deg: number): number => (deg * Math.PI) / 180;

/** Great-circle distance between two lat/lng points, in meters. */
export const haversineM = (
	a: { lat: number; lng: number },
	b: { lat: number; lng: number },
): number => {
	const dLat = toRadians(b.lat - a.lat);
	const dLng = toRadians(b.lng - a.lng);
	const lat1 = toRadians(a.lat);
	const lat2 = toRadians(b.lat);

	const sinLat = Math.sin(dLat / 2);
	const sinLng = Math.sin(dLng / 2);
	const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;

	return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
};
