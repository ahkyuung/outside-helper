-- =============================================================================
-- 흡연구역 지도 — 조회 함수
-- 001_schema.sql 실행 후에 올린다.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 화면에 보이는 영역(bounds) 안의 흡연구역
--   지도를 움직일 때마다 호출하는 주력 쿼리.
--   categories 를 넘기면 해당 분류만, null 이면 전부.
-- -----------------------------------------------------------------------------
create or replace function smoking_areas_in_bounds(
    min_lat    double precision,
    min_lng    double precision,
    max_lat    double precision,
    max_lng    double precision,
    categories text[] default null,
    max_rows   integer default 500
)
returns table (
    id                text,
    name              text,
    category          text,
    facility_form     text,
    address_display   text,
    detail            text,
    lat               double precision,
    lng               double precision,
    area_sqm          numeric,
    unit_count        integer,
    operator          text,
    sigungu           text,
    source_reference_date date,
    geocode_status    text
)
language sql stable as $$
    select s.id, s.name, s.category, s.facility_form, s.address_display, s.detail,
           s.lat, s.lng, s.area_sqm, s.unit_count, s.operator,
           r.sigungu, s.source_reference_date, s.geocode_status
    from smoking_area s
    join region r using (sigungu_code)
    where s.lat between min_lat and max_lat
      and s.lng between min_lng and max_lng
      and (categories is null or s.category = any(categories))
    order by s.category, s.name
    limit max_rows;
$$;

-- -----------------------------------------------------------------------------
-- 현재 위치에서 가까운 순
--   "가장 가까운 흡연구역" 버튼용. distance_m 를 함께 돌려준다.
-- -----------------------------------------------------------------------------
create or replace function smoking_areas_nearby(
    origin_lat double precision,
    origin_lng double precision,
    radius_m   integer default 1000,
    categories text[] default null,
    max_rows   integer default 50
)
returns table (
    id                text,
    name              text,
    category          text,
    address_display   text,
    detail            text,
    lat               double precision,
    lng               double precision,
    sigungu           text,
    source_reference_date date,
    distance_m        double precision
)
language sql stable as $$
    select s.id, s.name, s.category, s.address_display, s.detail,
           s.lat, s.lng, r.sigungu, s.source_reference_date,
           st_distance(s.geom, st_setsrid(st_makepoint(origin_lng, origin_lat), 4326)::geography) as distance_m
    from smoking_area s
    join region r using (sigungu_code)
    where s.geom is not null
      and st_dwithin(s.geom, st_setsrid(st_makepoint(origin_lng, origin_lat), 4326)::geography, radius_m)
      and (categories is null or s.category = any(categories))
    order by distance_m
    limit max_rows;
$$;

-- -----------------------------------------------------------------------------
-- 명칭·주소 검색 (자동완성용)
-- -----------------------------------------------------------------------------
create or replace function smoking_areas_search(
    q        text,
    max_rows integer default 20
)
returns table (
    id              text,
    name            text,
    category        text,
    address_display text,
    lat             double precision,
    lng             double precision,
    sigungu         text
)
language sql stable as $$
    select s.id, s.name, s.category, s.address_display, s.lat, s.lng, r.sigungu
    from smoking_area s
    join region r using (sigungu_code)
    where s.lat is not null
      and (s.name ilike '%' || q || '%' or s.address_display ilike '%' || q || '%')
    order by similarity(s.name, q) desc nulls last
    limit max_rows;
$$;

-- -----------------------------------------------------------------------------
-- 지역별 집계 (통계 화면·줌아웃 시 클러스터 표시용)
-- -----------------------------------------------------------------------------
create or replace function smoking_areas_by_region()
returns table (
    sigungu_code char(5),
    sido         text,
    sigungu      text,
    total        bigint,
    outdoor      bigint,
    indoor       bigint,
    mapped       bigint,
    center_lat   double precision,
    center_lng   double precision
)
language sql stable as $$
    select r.sigungu_code, r.sido, r.sigungu,
           count(*),
           count(*) filter (where s.category in ('outdoor_designated','outdoor_booth')),
           count(*) filter (where s.category = 'indoor_smoking_room'),
           count(*) filter (where s.lat is not null),
           avg(s.lat), avg(s.lng)
    from smoking_area s
    join region r using (sigungu_code)
    group by r.sigungu_code, r.sido, r.sigungu
    order by r.sigungu_code;
$$;

grant execute on function smoking_areas_in_bounds  to anon, authenticated;
grant execute on function smoking_areas_nearby     to anon, authenticated;
grant execute on function smoking_areas_search     to anon, authenticated;
grant execute on function smoking_areas_by_region  to anon, authenticated;
