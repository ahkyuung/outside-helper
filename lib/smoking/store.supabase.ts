import { createClient } from "@/lib/supabase/client";
import type { SpotStore } from "./store";
import type { Category, RegionAgg, Spot, SpotWithDistance } from "./types";

// Supabase-backed SpotStore — calls the kit RPCs (reshaped to return full
// smoking_area_mapped rows so the app gets complete Spot objects, not the
// column subset the original sql/002_functions.sql exposed). Read-only, anon
// key + RLS public-read; no service_role needed on the client.

/** One row of the `smoking_area_mapped` view (flat DB columns + region join). */
interface MappedRow {
	id: string;
	name: string;
	aka: string[] | null;
	category: Category;
	facility_form: Spot["facility_form"];
	host_facility_type: string | null;
	host_facility_type_code: string | null;
	sigungu_code: string;
	emd: string | null;
	address_road: string | null;
	address_jibun: string | null;
	address_display: string;
	address_precision: Spot["address"]["precision"];
	postcode: string | null;
	lat: number | null;
	lng: number | null;
	geocode_status: Spot["geocode_status"];
	geocode_query: string | null;
	detail: string | null;
	area_sqm: number | string | null;
	unit_count: number | null;
	installed_at: string | null;
	operator: string | null;
	phone: string | null;
	image: string | null;
	source_dataset: string;
	source_provider: string;
	source_id: string;
	source_reference_date: string | null;
	flags: string[] | null;
	merged_from: Spot["merged_from"];
	sido_code: string;
	sido: string;
	sigungu: string;
	region_key: string;
}

const num = (v: number | string | null): number | null =>
	v == null ? null : Number(v);

/** Flat mapped-view row → the app's nested `Spot` shape. */
const rowToSpot = (m: MappedRow): Spot => ({
	id: m.id,
	name: m.name,
	aka: m.aka,
	category: m.category,
	facility_form: m.facility_form,
	host_facility_type: m.host_facility_type,
	host_facility_type_code: m.host_facility_type_code,
	region: {
		sido_code: m.sido_code,
		sido: m.sido,
		sigungu_code: m.sigungu_code,
		sigungu: m.sigungu,
		region_key: m.region_key,
		emd: m.emd,
	},
	address: {
		road: m.address_road,
		jibun: m.address_jibun,
		display: m.address_display,
		precision: m.address_precision,
		postcode: m.postcode,
	},
	lat: m.lat,
	lng: m.lng,
	geocode_status: m.geocode_status,
	geocode_query: m.geocode_query,
	detail: m.detail,
	area_sqm: num(m.area_sqm),
	unit_count: m.unit_count,
	installed_at: m.installed_at,
	operator: m.operator,
	phone: m.phone,
	image: m.image,
	source: {
		dataset: m.source_dataset,
		provider: m.source_provider,
		source_id: m.source_id,
		reference_date: m.source_reference_date,
	},
	flags: m.flags,
	merged_from: m.merged_from,
});

const catsArg = (categories?: Category[]): Category[] | null =>
	categories && categories.length > 0 ? categories : null;

export const createSupabaseStore = (): SpotStore => {
	const supabase = createClient();

	return {
		nearby: async (
			lat,
			lng,
			radiusM,
			categories,
		): Promise<SpotWithDistance[]> => {
			const { data, error } = await supabase.rpc("smoking_areas_nearby", {
				origin_lat: lat,
				origin_lng: lng,
				radius_m: radiusM,
				categories: catsArg(categories),
			});
			if (error) throw error;
			return ((data ?? []) as { spot: MappedRow; distance_m: number }[]).map(
				(r) => ({ ...rowToSpot(r.spot), distanceM: r.distance_m }),
			);
		},

		inBounds: async (bounds, categories): Promise<Spot[]> => {
			const { data, error } = await supabase.rpc("smoking_areas_in_bounds", {
				min_lat: bounds.minLat,
				min_lng: bounds.minLng,
				max_lat: bounds.maxLat,
				max_lng: bounds.maxLng,
				categories: catsArg(categories),
			});
			if (error) throw error;
			return ((data ?? []) as MappedRow[]).map(rowToSpot);
		},

		search: async (q): Promise<Spot[]> => {
			const { data, error } = await supabase.rpc("smoking_areas_search", { q });
			if (error) throw error;
			return ((data ?? []) as MappedRow[]).map(rowToSpot);
		},

		byRegion: async (): Promise<RegionAgg[]> => {
			const { data, error } = await supabase.rpc("smoking_areas_by_region");
			if (error) throw error;
			return (
				(data ?? []) as {
					sigungu_code: string;
					sido: string;
					sigungu: string;
					total: number;
					outdoor: number;
					indoor: number;
				}[]
			).map((r) => ({
				sigunguCode: r.sigungu_code,
				sido: r.sido,
				sigungu: r.sigungu,
				total: Number(r.total),
				outdoor: Number(r.outdoor),
				indoor: Number(r.indoor),
			}));
		},
	};
};
