#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
data/smoking_areas.json → Supabase 적재

전제
    sql/001_schema.sql, sql/002_functions.sql 을 먼저 실행해 둘 것.

사용법
    pip install supabase
    export SUPABASE_URL="https://xxxx.supabase.co"
    export SUPABASE_SERVICE_ROLE_KEY="eyJ..."      # anon 키 아님. 쓰기 권한 필요
    python3 scripts/load_supabase.py

    # 좌표 있는 것만 올리고 싶을 때
    python3 scripts/load_supabase.py --only-mapped

    # 실제로 올리지 않고 무엇이 올라갈지만 보기
    python3 scripts/load_supabase.py --dry-run

동작
    - id 기준 upsert. 여러 번 돌려도 중복 생성되지 않는다.
    - region 테이블을 data/region_codes.json 으로 먼저 채운다.
    - 500건씩 나눠 올린다.
"""
import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'
CHUNK = 500


def flatten(r):
    """중첩 JSON → 테이블 컬럼 구조"""
    reg, addr, src = r['region'], r['address'], r['source']
    return {
        'id': r['id'],
        'name': r['name'],
        'aka': r.get('aka'),
        'category': r['category'],
        'facility_form': r.get('facility_form'),
        'host_facility_type': r.get('host_facility_type'),
        'host_facility_type_code': r.get('host_facility_type_code'),
        'sigungu_code': reg['sigungu_code'],
        'emd': reg.get('emd'),
        'address_road': addr.get('road'),
        'address_jibun': addr.get('jibun'),
        'address_display': addr['display'],
        'address_precision': addr.get('precision'),
        'postcode': addr.get('postcode'),
        'lat': r.get('lat'),
        'lng': r.get('lng'),
        'geocode_status': r['geocode_status'],
        'geocode_query': r.get('geocode_query'),
        'detail': r.get('detail'),
        'area_sqm': r.get('area_sqm'),
        'unit_count': r.get('unit_count'),
        'installed_at': r.get('installed_at'),
        'operator': r.get('operator'),
        'phone': r.get('phone'),
        'image': r.get('image'),
        'source_dataset': src['dataset'],
        'source_provider': src['provider'],
        'source_id': src['source_id'],
        'source_reference_date': src.get('reference_date'),
        'flags': r.get('flags'),
        'merged_from': r.get('merged_from'),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only-mapped', action='store_true', help='좌표 있는 레코드만 적재')
    ap.add_argument('--dry-run', action='store_true', help='적재하지 않고 요약만 출력')
    args = ap.parse_args()

    areas = json.loads((DATA / 'smoking_areas.json').read_text(encoding='utf-8'))
    codes = json.loads((DATA / 'region_codes.json').read_text(encoding='utf-8'))

    regions = [{
        'sigungu_code': code,
        'sido_code': v['sido_code'],
        'sido': v['sido'],
        'sigungu': v['sigungu'],
        'region_key': f"{v['sido']}_{v['sigungu']}".replace(' ', ''),
    } for code, v in codes['sigungu'].items()]

    rows = [flatten(r) for r in areas
            if not args.only_mapped or (r.get('lat') and r.get('lng'))]

    print(f'지역 {len(regions)}건 / 흡연구역 {len(rows)}건')
    mapped = sum(1 for r in rows if r['lat'])
    print(f'  좌표 있음 {mapped} / 없음 {len(rows) - mapped}')
    if len(rows) - mapped > 0 and not args.only_mapped:
        print('  ⚠ 좌표 없는 레코드가 있습니다. scripts/geocode.py 를 먼저 돌리세요.')

    if args.dry_run:
        print('\n[dry-run] 첫 레코드 미리보기:')
        print(json.dumps(rows[0], ensure_ascii=False, indent=2))
        return

    url = os.environ.get('SUPABASE_URL')
    key = os.environ.get('SUPABASE_SERVICE_ROLE_KEY')
    if not (url and key):
        sys.exit('환경변수 SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 가 필요합니다.')

    try:
        from supabase import create_client
    except ImportError:
        sys.exit('pip install supabase 를 먼저 실행하세요.')

    sb = create_client(url, key)

    sb.table('region').upsert(regions, on_conflict='sigungu_code').execute()
    print(f'region {len(regions)}건 완료')

    for i in range(0, len(rows), CHUNK):
        part = rows[i:i + CHUNK]
        sb.table('smoking_area').upsert(part, on_conflict='id').execute()
        print(f'  smoking_area {i + len(part)}/{len(rows)}')

    print('적재 완료')


if __name__ == '__main__':
    main()
