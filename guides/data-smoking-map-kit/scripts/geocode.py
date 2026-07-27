#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
smoking_areas.json 주소 보정 스크립트 — 두 가지 일을 한다.

  1) 좌표 채우기   : geocode_status == "pending" 레코드에 위도/경도 입력
  2) 지번주소 정정 : 도로명주소는 있는데 지번주소가 비어 있는 레코드에
                     API가 돌려준 정확한 지번주소를 채움
                     (원본 CSV의 지번이 도로명과 어긋나 비워둔 건들)

사용법
    export KAKAO_REST_API_KEY="발급받은키"
    python3 geocode.py smoking_areas.json

    # VWorld를 쓰려면
    export VWORLD_API_KEY="발급받은키"
    python3 geocode.py smoking_areas.json --provider vworld

    # 좌표만 / 지번만 돌리고 싶을 때
    python3 geocode.py --only coords
    python3 geocode.py --only jibun

키 발급
    카카오  : https://developers.kakao.com → 앱 생성 → REST API 키
              (로컬 API 주소검색/키워드검색, 일 30만 건 무료 — 이 데이터는 1,200건 미만)
    VWorld : https://www.vworld.kr/dev/v4dv_geocoderguide2_s001.do

동작 원칙
  - geocode_status == "source" 인 좌표(원본 제공)는 절대 덮어쓰지 않는다
  - 결과 좌표가 해당 시도 경계 밖이면 채우지 않는다 (오지오코딩 방지)
  - 원본 좌표와 API 좌표가 300m 넘게 차이 나면 화면에만 경고를 남긴다
    (데이터는 건드리지 않음 — 원본 우선)
  - 질의 결과를 .geocode_cache.json 에 캐싱하므로 재실행 비용이 거의 없다
"""
import json, os, sys, time, math, argparse, urllib.parse, urllib.request

CACHE_PATH = '.geocode_cache.json'

# 시도별 대략적 경계 (오지오코딩 방지용, 여유 있게)
BBOX = {
    '11': (37.41, 37.72, 126.76, 127.19),   # 서울
    '26': (35.05, 35.40, 128.75, 129.32),   # 부산
    '27': (35.60, 36.30, 128.35, 128.80),   # 대구 (군위군 포함)
    '28': (36.95, 38.05, 124.60, 126.85),   # 인천 (백령도 등 서해5도 포함)
    '41': (36.90, 38.30, 126.36, 127.85),   # 경기
    '44': (35.98, 37.05, 126.10, 127.60),   # 충남
    '46': (33.90, 35.60, 125.00, 127.60),   # 전남광주통합특별시 (도서 포함)
    '47': (35.55, 37.10, 127.80, 131.90),   # 경북 (울릉도·독도 포함)
    '51': (37.00, 38.65, 127.05, 129.40),   # 강원
    '52': (35.30, 36.30, 126.30, 127.60),   # 전북
}


def haversine(a, b, c, d):
    R = 6371000
    p1, p2 = math.radians(a), math.radians(c)
    dp, dl = math.radians(c - a), math.radians(d - b)
    h = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 2 * R * math.asin(math.sqrt(h))


def http_get(url, headers=None):
    req = urllib.request.Request(url, headers=headers or {})
    with urllib.request.urlopen(req, timeout=10) as res:
        return json.loads(res.read().decode('utf-8'))


# --------------------------------------------------------------------- 카카오
def kakao(query, key):
    """-> {'lat','lng','jibun','road','source'} 또는 None"""
    h = {'Authorization': f'KakaoAK {key}'}
    q = urllib.parse.quote(query)
    try:                                          # 1) 주소 검색 (지번까지 함께 돌려줌)
        j = http_get(f'https://dapi.kakao.com/v2/local/search/address.json?query={q}', h)
        if j.get('documents'):
            d = j['documents'][0]
            ja, ro = d.get('address') or {}, d.get('road_address') or {}
            return {'lat': float(d['y']), 'lng': float(d['x']),
                    'jibun': ja.get('address_name'),
                    'road': ro.get('address_name'),
                    'source': 'kakao_address'}
    except Exception:
        pass
    try:                                          # 2) 키워드(POI) 검색
        j = http_get(f'https://dapi.kakao.com/v2/local/search/keyword.json?query={q}&size=1', h)
        if j.get('documents'):
            d = j['documents'][0]
            return {'lat': float(d['y']), 'lng': float(d['x']),
                    'jibun': d.get('address_name'),
                    'road': d.get('road_address_name') or None,
                    'source': 'kakao_keyword'}
    except Exception:
        pass
    return None


# --------------------------------------------------------------------- VWorld
def vworld(query, key):
    for typ in ('ROAD', 'PARCEL'):
        try:
            q = urllib.parse.quote(query)
            url = ('https://api.vworld.kr/req/address?service=address&request=getcoord'
                   f'&version=2.0&crs=epsg:4326&address={q}&format=json&type={typ}&key={key}')
            j = http_get(url)
            if j.get('response', {}).get('status') == 'OK':
                res = j['response']['result']
                p = res['point']
                ref = j['response'].get('refined', {}).get('text')
                return {'lat': float(p['y']), 'lng': float(p['x']),
                        'jibun': ref if typ == 'PARCEL' else None,
                        'road': ref if typ == 'ROAD' else None,
                        'source': f'vworld_{typ.lower()}'}
        except Exception:
            pass
    return None


def in_bbox(lat, lng, sido_code):
    b = BBOX.get(sido_code)
    if not b: return True
    return b[0] <= lat <= b[1] and b[2] <= lng <= b[3]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('path', nargs='?', default='smoking_areas.json')
    ap.add_argument('--provider', choices=['kakao', 'vworld'], default='kakao')
    ap.add_argument('--only', choices=['coords', 'jibun', 'all'], default='all')
    ap.add_argument('--sleep', type=float, default=0.12, help='요청 간 대기(초)')
    args = ap.parse_args()

    if args.provider == 'kakao':
        key, env, fn = os.environ.get('KAKAO_REST_API_KEY'), 'KAKAO_REST_API_KEY', kakao
    else:
        key, env, fn = os.environ.get('VWORLD_API_KEY'), 'VWORLD_API_KEY', vworld
    if not key:
        sys.exit(f'환경변수 {env} 가 필요합니다.')

    data = json.load(open(args.path, encoding='utf-8'))
    cache = json.load(open(CACHE_PATH, encoding='utf-8')) if os.path.exists(CACHE_PATH) else {}

    def lookup(q):
        ck = f'{args.provider}|{q}'
        if ck not in cache:
            cache[ck] = fn(q, key)
            time.sleep(args.sleep)
        return cache[ck]

    # ------------------------------------------------------------ 1) 좌표 채우기
    ok = fail = 0
    if args.only in ('coords', 'all'):
        todo = [r for r in data if r.get('geocode_status') in ('pending', 'failed')]
        print(f'[1/2] 좌표 채우기 — 대상 {len(todo)}건')
        for n, r in enumerate(todo, 1):
            hit = None
            for q in [x for x in (r['address'].get('road'), r['address'].get('jibun'),
                                  r.get('geocode_query')) if x]:
                res = lookup(q)
                if res and in_bbox(res['lat'], res['lng'], r['region']['sido_code']):
                    r['lat'], r['lng'] = round(res['lat'], 7), round(res['lng'], 7)
                    r['geocode_status'] = 'geocoded'
                    r['geocode_source'] = res['source']
                    r['geocode_matched_query'] = q
                    r.pop('geocode_error', None)
                    if not r['address'].get('jibun') and res.get('jibun'):
                        r['address']['jibun'] = res['jibun']
                    if not r['address'].get('road') and res.get('road'):
                        r['address']['road'] = res['road']
                        r['address']['precision'] = 'road'
                    r['address']['display'] = (r['address'].get('road')
                                               or r['address'].get('jibun')
                                               or r['address']['display'])
                    hit = res; ok += 1
                    break
            if not hit:
                r['geocode_status'] = 'failed'
                r['geocode_error'] = '검색 결과 없음 또는 시도 경계 밖'
                fail += 1
            if n % 25 == 0:
                print(f'   {n}/{len(todo)}  성공 {ok} 실패 {fail}')
                json.dump(cache, open(CACHE_PATH, 'w', encoding='utf-8'), ensure_ascii=False)

    # -------------------------------------------------------- 2) 지번주소 정정
    jok = jfail = 0
    warn = []
    if args.only in ('jibun', 'all'):
        todo = [r for r in data if r['address'].get('road') and not r['address'].get('jibun')]
        print(f'[2/2] 지번주소 채우기 — 대상 {len(todo)}건')
        for n, r in enumerate(todo, 1):
            res = lookup(r['address']['road'])
            if res and res.get('jibun'):
                r['address']['jibun'] = res['jibun']
                jok += 1
                # 원본 좌표와 API 좌표가 크게 다르면 경고만 (데이터는 원본 유지)
                if r.get('lat') and r['geocode_status'] == 'source':
                    d = haversine(r['lat'], r['lng'], res['lat'], res['lng'])
                    if d > 300:
                        warn.append(f"{r['id']} {r['name']}: 원본 좌표와 도로명주소 위치가 {d:.0f}m 차이")
            else:
                jfail += 1
            if n % 25 == 0:
                print(f'   {n}/{len(todo)}  성공 {jok} 실패 {jfail}')
                json.dump(cache, open(CACHE_PATH, 'w', encoding='utf-8'), ensure_ascii=False)

    json.dump(cache, open(CACHE_PATH, 'w', encoding='utf-8'), ensure_ascii=False)
    json.dump(data, open(args.path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

    print('-' * 56)
    print(f'좌표   성공 {ok} / 실패 {fail}')
    print(f'지번   성공 {jok} / 실패 {jfail}')
    print(f'→ {args.path} 갱신 완료')
    if warn:
        print(f'\n확인 권장 {len(warn)}건 (데이터는 원본 좌표를 유지했습니다):')
        for w in warn[:20]: print('  ·', w)
    if fail:
        print('\n좌표 실패 건은 geocode_status="failed" 로 남아 있습니다. '
              'geocode_query를 손보고 다시 실행하면 실패 건만 재시도합니다.')


if __name__ == '__main__':
    main()
