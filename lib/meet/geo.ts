export interface GeoPoint {
	lat: number;
	lng: number;
}

/** Arithmetic mean of a set of points; null when there are none to average. */
export const centroid = (points: GeoPoint[]): GeoPoint | null => {
	if (points.length === 0) {
		return null;
	}

	const sum = points.reduce(
		(acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }),
		{ lat: 0, lng: 0 },
	);

	return { lat: sum.lat / points.length, lng: sum.lng / points.length };
};
