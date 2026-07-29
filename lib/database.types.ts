// Hand-written interim types mirroring supabase/migrations/0001_meet_schema.sql,
// so server code can typecheck before Supabase is connected.
// TODO (user, tomorrow): regenerate for real once the migration is applied:
//   supabase gen types typescript --linked > lib/database.types.ts

export interface Database {
	public: {
		Tables: {
			rooms: {
				Row: {
					id: string;
					owner_id: string;
					name: string;
					headcount: number | null;
					meet_start: string;
					meet_end: string;
					daily_start_hour: number;
					daily_end_hour: number;
					slot_minutes: number;
					invite_token: string;
					created_at: string;
				};
				Insert: {
					id?: string;
					owner_id: string;
					name: string;
					headcount?: number | null;
					meet_start: string;
					meet_end: string;
					daily_start_hour?: number;
					daily_end_hour?: number;
					slot_minutes?: number;
					invite_token: string;
					created_at?: string;
				};
				Update: Partial<Database["public"]["Tables"]["rooms"]["Insert"]>;
			};
			participants: {
				Row: {
					id: string;
					room_id: string;
					nickname: string;
					is_owner: boolean;
					secret: string;
					address: string | null;
					lat: number | null;
					lng: number | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					room_id: string;
					nickname: string;
					is_owner?: boolean;
					secret?: string;
					address?: string | null;
					lat?: number | null;
					lng?: number | null;
					created_at?: string;
				};
				Update: Partial<Database["public"]["Tables"]["participants"]["Insert"]>;
			};
			availabilities: {
				Row: {
					id: string;
					participant_id: string;
					room_id: string;
					slot_start: string;
				};
				Insert: {
					id?: string;
					participant_id: string;
					room_id: string;
					slot_start: string;
				};
				Update: Partial<
					Database["public"]["Tables"]["availabilities"]["Insert"]
				>;
			};
		};
	};
}
