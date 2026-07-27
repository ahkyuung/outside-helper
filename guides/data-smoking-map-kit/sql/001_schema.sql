-- =============================================================================
-- 흡연구역 지도 — Supabase 스키마
-- Supabase SQL Editor에 그대로 붙여넣어 실행하거나,
-- MCP를 쓴다면 apply_migration 으로 올린다.
-- =============================================================================

create extension if not exists postgis;
create extension if not exists pg_trgm;

-- -----------------------------------------------------------------------------
-- 지역 코드표 (행정표준코드 시군구 5자리)
-- -----------------------------------------------------------------------------
create table if not exists region (
    sigungu_code  char(5) primary key,
    sido_code     char(2) not null,
    sido          text    not null,
    sigungu       text    not null,
    region_key    text    not null
);

comment on table region is '행정표준코드(법정동코드) 기준 시군구 코드표';

-- -----------------------------------------------------------------------------
-- 흡연구역 본체
-- -----------------------------------------------------------------------------
create table if not exists smoking_area (
    id                      text primary key,
    name                    text not null,
    aka                     text[],

    category                text not null
        check (category in ('outdoor_designated','outdoor_booth',
                            'indoor_smoking_room','unspecified')),
    facility_form           text
        check (facility_form is null or
               facility_form in ('fully_open','open','partially_open','enclosed')),
    host_facility_type      text,
    host_facility_type_code text,

    sigungu_code            char(5) not null references region(sigungu_code),
    emd                     text,

    address_road            text,
    address_jibun           text,
    address_display         text not null,
    address_precision       text
        check (address_precision is null or
               address_precision in ('road','jibun','descriptive')),
    postcode                text,

    lat                     double precision,
    lng                     double precision,
    geocode_status          text not null
        check (geocode_status in ('source','geocoded','pending','failed')),
    geocode_query           text,

    detail                  text,
    area_sqm                numeric,
    unit_count              integer,
    installed_at            text,
    operator                text,
    phone                   text,
    image                   text,

    source_dataset          text not null,
    source_provider         text not null,
    source_id               text not null,
    source_reference_date   date,

    flags                   text[],
    merged_from             jsonb,

    -- 지도 검색용 (lat/lng 로부터 자동 생성)
    geom geography(Point, 4326) generated always as (
        case when lat is not null and lng is not null
             then st_setsrid(st_makepoint(lng, lat), 4326)::geography
        end
    ) stored,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    unique (source_dataset, source_id)
);

comment on column smoking_area.category is
    'outdoor_designated=실외 지정구역 / outdoor_booth=실외 부스 / indoor_smoking_room=실내 흡연실 / unspecified=원본에 구분 없음';
comment on column smoking_area.geocode_status is
    'source=원본 제공 좌표 / geocoded=지오코딩으로 채움 / pending=미확보 / failed=지오코딩 실패';
comment on column smoking_area.source_reference_date is
    '원본 공공데이터 기준일자. 오래된 건은 이미 폐쇄됐을 수 있으므로 UI에 노출 권장';

create index if not exists idx_smoking_geom      on smoking_area using gist (geom);
create index if not exists idx_smoking_sigungu   on smoking_area (sigungu_code);
create index if not exists idx_smoking_category  on smoking_area (category);
create index if not exists idx_smoking_status    on smoking_area (geocode_status);
create index if not exists idx_smoking_name_trgm on smoking_area using gin (name gin_trgm_ops);

-- updated_at 자동 갱신
create or replace function touch_updated_at() returns trigger
language plpgsql as $$
begin
    new.updated_at = now();
    return new;
end $$;

drop trigger if exists trg_smoking_touch on smoking_area;
create trigger trg_smoking_touch before update on smoking_area
    for each row execute function touch_updated_at();

-- -----------------------------------------------------------------------------
-- 지도에서 바로 쓰는 뷰 — 좌표가 있는 것만
-- -----------------------------------------------------------------------------
create or replace view smoking_area_mapped as
select s.*, r.sido, r.sigungu, r.region_key
from smoking_area s
join region r using (sigungu_code)
where s.lat is not null and s.lng is not null;

-- -----------------------------------------------------------------------------
-- RLS — 익명 읽기만 허용
-- -----------------------------------------------------------------------------
alter table smoking_area enable row level security;
alter table region       enable row level security;

drop policy if exists "public read smoking_area" on smoking_area;
create policy "public read smoking_area" on smoking_area
    for select to anon, authenticated using (true);

drop policy if exists "public read region" on region;
create policy "public read region" on region
    for select to anon, authenticated using (true);

-- 쓰기는 service_role 키로만 (적재 스크립트가 사용). 별도 정책 없음 = 차단.
