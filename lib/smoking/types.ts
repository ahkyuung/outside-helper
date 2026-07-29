// Smoking-area domain types — mirrors the kit dataset field-for-field
// (guides/data-smoking-map-kit/data/SCHEMA.md §1, sql/001_schema.sql).
// `Spot` intentionally keeps the JSON's nested `region`/`address`/`source`
// shape rather than flattening it, so `public/data/smoking_areas.json`
// records can be used as `Spot` values with no mapping step.

/** guides/data-smoking-map-kit/data/SCHEMA.md §2 "category". */
export type Category =
	| "outdoor_designated"
	| "outdoor_booth"
	| "indoor_smoking_room"
	| "unspecified";

/** SCHEMA.md §2 "facility_form" (개방 형태). */
export type FacilityForm =
	| "fully_open"
	| "open"
	| "partially_open"
	| "enclosed";

/** SCHEMA.md §2 "geocode_status". */
export type GeocodeStatus = "source" | "pending" | "geocoded" | "failed";

/** SCHEMA.md §1 "address.precision". */
export type AddressPrecision = "road" | "jibun" | "descriptive";

export interface SpotRegion {
	sido_code: string;
	sido: string;
	sigungu_code: string;
	sigungu: string;
	region_key: string;
	emd: string | null;
}

export interface SpotAddress {
	road: string | null;
	jibun: string | null;
	display: string;
	precision: AddressPrecision;
	postcode: string | null;
}

export interface SpotSource {
	dataset: string;
	provider: string;
	source_id: string;
	/** sql/001_schema.sql: `source_reference_date date`, nullable — the kit
	 * dataset's dates are uneven (SCHEMA.md §1), so callers must handle a
	 * missing reference date rather than assume every record has one. */
	reference_date: string | null;
}

export interface MergedFromEntry {
	dataset: string;
	source_id: string;
	name: string;
}

/** One record of `public/data/smoking_areas.json` — SCHEMA.md §1. */
export interface Spot {
	id: string;
	name: string;
	aka: string[] | null;
	category: Category;
	facility_form: FacilityForm | null;
	host_facility_type: string | null;
	host_facility_type_code: string | null;
	region: SpotRegion;
	address: SpotAddress;
	lat: number | null;
	lng: number | null;
	geocode_status: GeocodeStatus;
	geocode_query: string | null;
	detail: string | null;
	area_sqm: number | null;
	unit_count: number | null;
	installed_at: string | null;
	operator: string | null;
	phone: string | null;
	image: string | null;
	source: SpotSource;
	flags: string[] | null;
	merged_from: MergedFromEntry[] | null;
}

/** A `Spot` with its distance from the query origin — `SpotStore.nearby()`. */
export type SpotWithDistance = Spot & { distanceM: number };

/** Map viewport rectangle — `SpotStore.inBounds()`. */
export interface Bounds {
	minLat: number;
	minLng: number;
	maxLat: number;
	maxLng: number;
}

/** Per-시군구 aggregate — `SpotStore.byRegion()`. */
export interface RegionAgg {
	sigunguCode: string;
	sido: string;
	sigungu: string;
	total: number;
	outdoor: number;
	indoor: number;
}

/**
 * The 3 categories shown by default — design/smoking-guidelines.md §1:
 * `indoor_smoking_room` starts off ("업소 이용 시에만") and is toggled on
 * explicitly.
 */
export const DEFAULT_CATEGORIES: Category[] = [
	"outdoor_designated",
	"outdoor_booth",
	"unspecified",
];

/** Korean display labels — design/smoking-guidelines.md §1. */
export const CATEGORY_LABEL: Record<Category, string> = {
	outdoor_designated: "실외 지정 흡연구역",
	outdoor_booth: "실외 흡연부스",
	indoor_smoking_room: "실내 흡연실",
	unspecified: "흡연구역",
};

/**
 * Korean display labels for `facility_form` — smoking-guidelines.md §3.5 /
 * kit SPEC §3-2 field-rules table lists only 3 user-facing words
 * (개방형/부분개방형/밀폐형); SCHEMA.md §"facility_form" additionally
 * distinguishes `fully_open`(완전개방형) from `open`(개방형) for data-modeling
 * purposes, but both product-facing docs collapse that pair to a single
 * "개방형" label, so `fully_open` and `open` map to the same string here.
 */
export const FACILITY_FORM_LABEL: Record<FacilityForm, string> = {
	fully_open: "개방형",
	open: "개방형",
	partially_open: "부분개방형",
	enclosed: "밀폐형",
};

/**
 * The 3 categories `FilterPanel` renders a toggle for, in display order —
 * design/smoking-guidelines.md §3.2. `unspecified` has no toggle (kit
 * SPEC §2: 5 records, no UI control, always queried) so it's deliberately
 * excluded here.
 */
export const FILTERABLE_CATEGORIES: Category[] = [
	"outdoor_designated",
	"outdoor_booth",
	"indoor_smoking_room",
];
