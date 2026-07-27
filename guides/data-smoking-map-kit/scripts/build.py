# -*- coding: utf-8 -*-
"""
전국 흡연구역 통합 데이터셋 빌더
- 지자체별 공공데이터 CSV(cp949, 스키마 제각각) -> 단일 정규화 JSON
"""
import csv, io, json, re, os, math, unicodedata
from collections import defaultdict

SRC = '/root/.claude/uploads/aeec2603-5bab-5c1d-836e-e0bc726a1ddc'
OUT = '/home/claude/smoking/out'
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- 지역 코드표
# 행정표준코드(법정동코드) 시도 2자리 / 시군구 5자리
SIDO = {
    '11': '서울특별시', '26': '부산광역시', '27': '대구광역시', '28': '인천광역시',
    '29': '광주광역시', '30': '대전광역시', '31': '울산광역시', '36': '세종특별자치시',
    '41': '경기도', '43': '충청북도', '44': '충청남도', '46': '전라남도',
    '47': '경상북도', '48': '경상남도', '50': '제주특별자치도',
    '51': '강원특별자치도', '52': '전북특별자치도',
}
SIGUNGU = {
    '11140': ('11', '서울특별시', '중구'),
    '11170': ('11', '서울특별시', '용산구'),
    '28177': ('28', '인천광역시', '미추홀구'),
    '28260': ('28', '인천광역시', '서구'),
    '31140': ('31', '울산광역시', '남구'),
    '36110': ('36', '세종특별자치시', '세종특별자치시'),
    '41171': ('41', '경기도', '안양시 만안구'),
    '41173': ('41', '경기도', '안양시 동안구'),
    '47190': ('47', '경상북도', '구미시'),
    '11200': ('11', '서울특별시', '성동구'),
    '11260': ('11', '서울특별시', '중랑구'),
    '11410': ('11', '서울특별시', '서대문구'),
    '11470': ('11', '서울특별시', '양천구'),
    '11710': ('11', '서울특별시', '송파구'),
    '26140': ('26', '부산광역시', '서구'),
    '27720': ('27', '대구광역시', '군위군'),      # 2023-07-01 경북 -> 대구 편입
    '28720': ('28', '인천광역시', '옹진군'),
    '46780': ('46', '전남광주통합특별시', '보성군'),  # 2026-07-01 광주·전남 통합
    '47210': ('47', '경상북도', '영주시'),
    '47820': ('47', '경상북도', '청도군'),
    '47840': ('47', '경상북도', '성주군'),
    '47850': ('47', '경상북도', '칠곡군'),
    '51130': ('51', '강원특별자치도', '원주시'),
    '52790': ('52', '전북특별자치도', '고창군'),
    '11215': ('11', '서울특별시', '광진구'),
    '11290': ('11', '서울특별시', '성북구'),
    '11305': ('11', '서울특별시', '강북구'),
    '11350': ('11', '서울특별시', '노원구'),
    '11530': ('11', '서울특별시', '구로구'),
    '11620': ('11', '서울특별시', '관악구'),
    '11590': ('11', '서울특별시', '동작구'),
    '11650': ('11', '서울특별시', '서초구'),
    '26470': ('26', '부산광역시', '연제구'),
    '41113': ('41', '경기도', '수원시 권선구'),
}

# ------------------------------------------------------------------- 유틸
def read_csv(fname):
    raw = open(os.path.join(SRC, fname), 'rb').read()
    for enc in ('utf-8-sig', 'cp949'):
        try:
            txt = raw.decode(enc); break
        except UnicodeDecodeError:
            continue
    rows = [r for r in csv.reader(io.StringIO(txt)) if any(c.strip() for c in r)]
    hdr = [h.strip() for h in rows[0]]
    return [dict(zip(hdr, [c.strip() for c in r])) for r in rows[1:]]

DUP_MARK = re.compile(r'\(중복\)')

def clean(s):
    if s is None: return None
    s = unicodedata.normalize('NFC', str(s))
    s = re.sub(r'\s+', ' ', s).strip()
    s = re.sub(r'\s*\(중복\)\s*', ' ', s)       # 원본에 표기된 중복 마커 제거
    s = re.sub(r'\s+', ' ', s).strip()
    return s or None

POS_WORDS = ('부지', '주차장', '뒤', '옆', '앞', '내', '주변', '인근', '입구', '진입로', '측면',
             '옥상', '뒷편', '뒤편', '후면', '정면', '외부', '내부')

ADDR_TOKEN = re.compile(r'^([가-힣A-Za-z0-9]*(?:대로|로|길)\d*|[가-힣]{2,6}(?:동|가|리)|\d+(?:-\d+)?|[가-힣]+구|[가-힣]+시)$')

def poi_name(text, maxlen=22):
    """자유서술 설치위치 문자열에서 대표 명칭 뽑기.
    앞쪽 주소 토큰은 유지하되, 랜드마크가 나온 뒤의 방향/위치 수식어에서 끊는다."""
    if not text: return None
    t = clean(text)
    t = re.sub(r'^[가-힣]{2,6}(?:특별시|광역시|특별자치시|특별자치도|도)\s+', '', t)
    t = re.sub(r'^[가-힣]{1,3}[시군구]\s+', '', t)
    t = re.sub(r'\(([^)]*)\)',
               lambda m: '' if (ROAD_RE.search(m.group(1)) or JIBUN_RE.search(m.group(1))) else m.group(0), t)
    t = re.split(r',', t)[0].strip()
    # 괄호 블록은 하나의 토큰으로 묶어 둔다 ("영주시청(농협 옆)" 이 중간에서 잘리지 않게)
    t = re.sub(r'\(([^)]*)\)', lambda m: '(' + m.group(1).replace(' ', '\x00') + ')', t)
    m = re.match(r'^(?:' + ROAD_RE.pattern + r'|[가-힣]{1,10}(?:동|가|리)\s?(?:산\s?)?\d+(?:-\d+)?)\s+(?=\S)', t)
    if m and t[m.end():].strip():      # 앞에 붙은 지번은 떼고 랜드마크만
        t = t[m.end():].strip()
    out, has_landmark = [], False
    for tk in t.split():
        is_addr = bool(ADDR_TOKEN.match(tk))
        if has_landmark and any(tk.startswith(w) or tk.endswith(w) for w in POS_WORDS):
            break
        out.append(tk)
        if not is_addr: has_landmark = True
        if len(' '.join(out)) >= maxlen: break
    return (' '.join(out) or t or clean(text)).replace('\x00', ' ')

def norm_addr(s):
    """주소 표기 정규화: 축약 시도명 확장, 층/호 앞 공백 정리"""
    if not s: return None
    s = clean(s)
    for a, b in (('서울시 ', '서울특별시 '), ('부산시 ', '부산광역시 '), ('경북도 ', '경상북도 '),
                 ('경남도 ', '경상남도 '), ('전북도 ', '전북특별자치도 '), ('전남도 ', '전라남도 '),
                 ('충북도 ', '충청북도 '), ('충남도 ', '충청남도 '), ('강원도 ', '강원특별자치도 '), ('경북 ', '경상북도 '), ('경남 ', '경상남도 '),
                 ('전북 ', '전북특별자치도 '), ('전라북도 ', '전북특별자치도 '),
                 ('충북 ', '충청북도 '), ('충남 ', '충청남도 ')):
        s = s.replace(a, b)
    s = re.sub(r'^서울\s', '서울특별시 ', s)
    s = re.sub(r'\s*\d*번지', '', s)                    # "359-15번지" -> "359-15"
    s = re.sub(r'\(([가-힣]+동|[가-힣]+읍|[가-힣]+면)\)', r' (\1)', s)   # "봉화산로 179(신내동)"

    s = re.sub(r'(대로|로|길)(\d)(?![\d-]*\s*(?:길|가|번길))', r'\1 \2', s)  # "도봉로242"->"도봉로 242" (단 "디지털로26길"은 유지)
    s = re.sub(r'((?:[가-힣]{2,8}(?:특별시|광역시|특별자치시|특별자치도|도)\s+)?[가-힣]{2,8}[시군구])\s+\1(\s|$)',
               r'\1\2', s)                                  # 시도·시군구 중복 표기 제거
    s = re.sub(r'([가-힣]{2,4}[구군시])\s+\1\s', r'\1 ', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s or None

def split_addr(full, prefix=''):
    """한 칸에 도로명/지번이 섞여 들어온 주소를 (도로명, 지번)으로 분리"""
    if not full: return None, None
    has_sido = bool(re.match(r'^\s*[가-힣]{2,8}(?:특별시|광역시|특별자치시|특별자치도|도)\s', full))
    a = norm_addr(full if (has_sido or not prefix) else (prefix + ' ' + full).strip())
    if not a: return None, None
    body = re.sub(r'^[가-힣]+(?:특별시|광역시|특별자치시|특별자치도|도)\s+[가-힣]+[시군구](?:\s+[가-힣]+[시군구])?\s*', '', a)
    if ROAD_RE.search(body):
        # "용마산로 171, 지하1~지상2층 (중곡동)" -> "용마산로 171 (중곡동)"
        paren = re.search(r'\(([^)]*)\)$', a)
        head = re.split(r',', a)[0].strip()
        if paren and not head.endswith(')'):
            head = f'{head} ({paren.group(1)})'
        return head, None
    if JIBUN_RE.search(body):
        return None, a
    return a, None                       # 판별 불가 시 도로명 취급

# 공중이용시설 명칭으로 실내 흡연실 / 실외 흡연구역을 가르는 키워드.
# 원본이 실내·실외를 명시하지 않은 데이터셋에만 적용하고, 못 가리면 unspecified로 둔다.
INDOOR_KW = ('당구', '포켓볼', 'pc', 'PC', '피시', '피씨', '게임', '노래방', '만화',
             '카페', 'cafe', 'CAFE', '커피', '식당', '주점', '호프', '술집',
             '헬스', '피트니스', '스크린', '볼링', '골프연습', '목욕', '사우나', '찜질',
             '독서실', '스터디', '미용', '네일', 'PC방', '피방', '오락',
             '골프존', '골프클럽', '골프파크', '빌리야드', 'billiard', '스크린골프', '탁구')
OUTDOOR_KW = ('청사', '군청', '시청', '구청', '도청', '읍사무소', '면사무소', '동사무소',
              '주민센터', '보건소', '보건지소', '보건진료소', '경찰서', '파출소', '지구대',
              '소방서', '우체국', '세무서', '법원', '검찰청', '교육청', '도서관', '문화회관',
              '체육관', '운동장', '공원', '해수욕장', '유원지', '휴양림', '캠핑장', '야영장',
              '터미널', '정류장', '공항', '시장', '주차장', '휴게소', '학교', '대학',
              '병원', '의료원', '공사', '공단', '박물관', '미술관', '전시관', '수련원',
              '공장', '산업단지', '물류센터', '연수원', '농협', '수협')
OUTDOOR_SUFFIX = ('역', '항', '관', '회관', '센터')

def guess_category(name, host_type=None, hint=None):
    """실내/실외가 원본에 없는 데이터셋의 분류 추정. 못 가리면 unspecified."""
    if hint == '실외': return 'outdoor_designated'
    if hint == '실내': return 'indoor_smoking_room'
    if hint: return 'outdoor_designated'          # '실내/실외' -> 지도에는 실외 기준
    t = f'{name or ""} {host_type or ""}'.lower()
    if any(k.lower() in t for k in INDOOR_KW):  return 'indoor_smoking_room'
    if any(k in t for k in OUTDOOR_KW):         return 'outdoor_designated'
    if (name or '').strip().endswith(OUTDOOR_SUFFIX): return 'outdoor_designated'
    return 'unspecified'

def to_float(s):
    if s is None: return None
    s = str(s).replace(',', '').strip()
    if not s: return None
    try: return float(s)
    except ValueError: return None

def area_sqm(s):
    """'75㎡', '6평', '3' -> 제곱미터(float)"""
    if not s: return None
    s = str(s).strip()
    m = re.search(r'([\d.]+)', s.replace(',', ''))
    if not m: return None
    v = float(m.group(1))
    if '평' in s: v = round(v * 3.305785, 2)
    return v

def to_date(s):
    if not s: return None
    s = str(s).strip()
    m = re.match(r'^(\d{4})[-./]?(\d{1,2})?[-./]?(\d{1,2})?$', s)
    if not m: return None
    y, mo, d = m.group(1), m.group(2), m.group(3)
    if mo and d: return f'{y}-{int(mo):02d}-{int(d):02d}'
    if mo:       return f'{y}-{int(mo):02d}'
    return y

ROAD_RE  = re.compile(r'([가-힣A-Za-z0-9]{1,12}(?:대로|로)\s?\d+(?:번)?길\s?\d+(?:-\d+)?'
                      r'|[가-힣A-Za-z0-9]{1,12}(?:대로|로|길)\s?\d+(?:-\d+)?)')
JIBUN_RE = re.compile(r'([가-힣]{1,10}(?:동|가|리))\s?(산\s?)?(\d+(?:-\d+)?)(?![\d]*\s*(?:층|호|번|명|개))')

def norm_jibun(m):
    """'방배경찰서방배동 455-10' -> '방배동 455-10'"""
    dong, san, no = m.group(1), m.group(2), m.group(3)
    if len(dong) > 4:
        dong = dong[-3:] if len(dong) >= 3 else dong
    return f"{dong} {'산 ' if san else ''}{no}"

def extract_query(text, prefix):
    """자유서술 위치문자열에서 지오코딩 가능한 주소 후보 추출"""
    if not text: return prefix
    t = clean(text)
    if prefix and t.startswith(prefix):        # 이미 시도·시군구가 붙어 있으면 중복 방지
        return norm_addr(t)
    m = ROAD_RE.search(t)
    if m: return f'{prefix} {m.group(1)}'
    m = JIBUN_RE.search(t)
    if m: return f'{prefix} {norm_jibun(m)}'
    # 주소 패턴이 없으면 앞쪽 명사구(건물/시설명)를 POI 검색어로
    poi = re.split(r'[(,]| 내| 옆| 앞| 뒤| 부지', t)[0].strip()
    return f'{prefix} {poi}' if poi else prefix

HOST_TYPE_CODE = {
    '당구장업': 'billiards', '게임제공업소': 'internet_cafe', '인터넷컴퓨터게임시설제공업': 'internet_cafe',
    '복합건축물': 'mixed_use_building', '대형건축물': 'mixed_use_building',
    '공공기관청사': 'public_office', '청사': 'public_office', '보건소': 'health_center',
    '의료기관': 'medical', '종합병원': 'medical', '대학교': 'university',
    '대규모점포': 'large_store', '음식점': 'restaurant',
    '체육시설': 'sports_facility', '지하철역사': 'subway_station',
}

def facility_form(s):
    """흡연시설 형태 정규화"""
    if not s: return None
    t = s.replace(' ', '')
    if '완전밀폐' in t or '완전폐쇄' in t: return 'enclosed'
    if '완전개방' in t: return 'fully_open'
    if '부분개방' in t: return 'partially_open'
    if '밀폐' in t or '폐쇄' in t: return 'enclosed'
    if '개방' in t: return 'open'
    return None

records = []

def add(**kw):
    kw.setdefault('name', None)
    kw.setdefault('flags', [])
    records.append(kw)

# ============================================================ 1. 광진구 흡연구역
for r in read_csv('8dd6f2ba-__________________.csv'):
    add(sigungu_code='11215', source_id=clean(r['흡연구역아이디']),
        name=clean(r['흡연구역명']), detail=clean(r['흡연구역범위상세']),
        category='outdoor_designated', form=None, host_type=None,
        emd=clean(r['읍면동명']),
        road=norm_addr(r['소재지 도로명주소']), jibun=norm_addr(r['소재지 지번주소']),
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=to_float(r['흡연구역면적']), unit_count=None,
        installed_at=None, operator=clean(r['관리기관명']),
        image=clean(r.get('이미지')),
        dataset='서울특별시 광진구_흡연구역', provider='광진구청',
        ref_date=to_date(r['데이터기준일']))

# ============================================================ 2. 광진구 흡연부스
for r in read_csv('dc7a7f2c-_____________________________________________20240805.csv'):
    add(sigungu_code='11215', source_id='gwangjin-booth-' + clean(r['연번']),
        name=clean(r['상세위치']), detail=clean(r['면적']),
        category='outdoor_booth', form=facility_form(r['유형']), host_type=None,
        emd=None,
        road=norm_addr('서울특별시 광진구 ' + (clean(r['도로명주소']) or '')),
        jibun=norm_addr('서울특별시 광진구 ' + (clean(r['구주소']) or '')),
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=None, unit_count=None,
        installed_at=to_date(r['설치연도']), operator='광진구청 ' + (clean(r['관리부서']) or ''),
        dataset='서울특별시 광진구_흡연부스설치현황', provider='광진구청',
        ref_date='2024-08-05')

# ============================================================ 3. 구로구 실외흡연시설
for i, r in enumerate(read_csv('60efc69a-______________________________________20260513.csv'), 1):
    marked = bool(DUP_MARK.search(r['지번주소']) or DUP_MARK.search(r['도로명주소']))
    add(sigungu_code='11530', source_id=f'guro-{i:03d}',
        flags=['source_marked_duplicate'] if marked else [],
        name=clean(r['건물명']), detail=None,
        category='outdoor_designated', form=None, host_type=clean(r['시설구분']),
        emd=None,
        road=norm_addr(r['도로명주소']), jibun=norm_addr(r['지번주소']),
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=None, unit_count=int(to_float(r['개수']) or 0) or None,
        installed_at=None, operator='구로구청',
        dataset='서울특별시 구로구_실외흡연시설', provider='구로구청',
        ref_date=to_date(r['기준일자']))

# ============================================================ 4. 노원구 흡연시설
for r in read_csv('2dc736f2-________________________________________20260403.csv'):
    loc = clean(r['위치'])
    add(sigungu_code='11350', source_id='nowon-' + clean(r['연번']),
        name=poi_name(loc), detail=loc,
        category='outdoor_designated', form=facility_form(r['구분']), host_type=None,
        emd=None,
        road=norm_addr(f"서울특별시 노원구 {ROAD_RE.search(loc).group(1)}") if (ROAD_RE.search(loc) and not JIBUN_RE.search(loc)) else None,
        jibun=norm_addr('서울특별시 노원구 ' + norm_jibun(JIBUN_RE.search(loc))) if JIBUN_RE.search(loc) else None,
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=to_float(r['규모(제곱미터)']), unit_count=None,
        installed_at=to_date(r['설치년월']), operator=clean(r['설치주체']),
        dataset='서울특별시 노원구_흡연시설현황', provider='노원구청',
        ref_date=to_date(r['기준일자']),
        _jibun_full=norm_addr(loc))

# ============================================================ 5. 동작구 흡연부스
for i, r in enumerate(read_csv('25550e7c-_________________________________________20260511.csv'), 1):
    add(sigungu_code='11590', source_id=f'dongjak-{i:03d}',
        name=clean(r['장소']), detail=clean(r['주변환경']),
        category='outdoor_booth', form=None, host_type=None,
        emd=clean(r['행정동']),
        road=norm_addr(r['도로명주소']), jibun=norm_addr(r['지번주소']),
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=None, unit_count=None,
        installed_at=None,
        operator=' '.join(x for x in [clean(r['관리기관']), clean(r['관리부서'])] if x),
        phone=clean(r['관련 연락처']), postcode=clean(r['우편번호']),
        dataset='서울특별시 동작구_흡연부스 현황', provider='동작구 보건소',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 6. 수원시 흡연부스
for i, r in enumerate(read_csv('ebb506de-________________________________________20260320.csv'), 1):
    add(sigungu_code='41113', source_id=f'suwon-{i:03d}',
        name=clean(r['흡연부스명']), detail=None,
        category='outdoor_booth', form=None, host_type=None, emd=None,
        road=norm_addr(r['소재지도로명주소']), jibun=norm_addr(r['소재지지번주소']),
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=None, unit_count=None,
        installed_at=to_date(r['설치일자']), operator=clean(r['운영기관']),
        dataset='경기도 수원시_흡연부스 설치 현황', provider='수원시',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 7. 서초구 (좌표 없음)
for r in read_csv('4b354b73-________________________________________20260318.csv'):
    loc = clean(r['설치위치'])
    ft = clean(r['시설형태']) or ''
    add(sigungu_code='11650', source_id='seocho-' + clean(r['연번']),
        name=poi_name(loc),
        detail=' / '.join(x for x in [loc, clean(r['추가시설'])] if x),
        category='outdoor_booth' if '부스' in ft else 'outdoor_designated',
        form=facility_form(ft), host_type=None,
        emd=clean(r['해당동']),
        road=None, jibun=None, lat=None, lng=None,
        geocode_query=extract_query(loc, '서울특별시 서초구'),
        area=area_sqm(r['규모']), unit_count=None,
        installed_at=to_date(r['설치일자']), operator=clean(r['설치주체']),
        cleaner=clean(r['청소관리']),
        dataset='서울특별시 서초구_흡연시설 현황', provider='서초구청',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 8. 성북구 (좌표 없음)
for i, r in enumerate(read_csv('8e42fe6b-__________________________________________20220401.csv'), 1):
    loc = clean(r['설치 위치'])
    add(sigungu_code='11290', source_id=f'seongbuk-{i:03d}',
        name=clean(r['설치 주체']) or poi_name(loc), detail=loc,
        category='outdoor_designated', form=facility_form(r['시설형태']),
        host_type=clean(r['시설 구분']), emd=None,
        road=None, jibun=None, lat=None, lng=None,
        geocode_query=extract_query(loc, '서울특별시 성북구'),
        area=to_float(r['규모(제곱미터)']), unit_count=None,
        installed_at=to_date(r['설치일']), operator=clean(r['설치 주체']),
        dataset='서울특별시 성북구_흡연시설 현황', provider='성북구청',
        ref_date='2022-04-01')

# ============================================================ 9. 강북구 (좌표 없음)
for i, r in enumerate(read_csv('a85710d1-_________________________________________20200917.csv'), 1):
    addr = norm_addr(r['주소'])
    add(sigungu_code='11305', source_id=f'gangbuk-{i:03d}',
        name=clean(r['시설 구분']), detail=clean(r['설치 위치']),
        category='outdoor_designated', form=facility_form(r['시설형태']),
        host_type=None, emd=None,
        road=addr, jibun=None, lat=None, lng=None,
        geocode_query=addr,
        area=area_sqm(r['규모']), unit_count=None,
        installed_at=None, operator=clean(r['설치 주체']),
        dataset='서울특별시 강북구_흡연시설현황', provider='강북구청',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 10. 성동구 (좌표 없음)
for r in read_csv('cf979a6f-________________________________________20260724.csv'):
    addr = norm_addr(r['설치위치'])
    add(sigungu_code='11200', source_id='seongdong-' + clean(r['연번']),
        name=clean(r['시설명']), detail=None,
        category='outdoor_booth', form=None, host_type=None,
        emd=clean(r['행정동']),
        road=None, jibun=addr, lat=None, lng=None,
        geocode_query=addr,
        area=None, unit_count=None,
        installed_at=None, operator=clean(r['설치 및 관리 주체']),
        dataset='서울특별시 성동구_흡연시설정보', provider='성동구보건소',
        ref_date='2026-07-24')

# ============================================================ 11. 연제구 실내흡연실 (좌표 없음)
for r in read_csv('2af0889d-_______________________________________20250905.csv'):
    addr = norm_addr('부산광역시 ' + (clean(r['주소']) or ''))
    add(sigungu_code='26470', source_id='yeonje-' + clean(r['연번']),
        name=clean(r['시설명']), detail=None,
        category='indoor_smoking_room', form='enclosed', host_type=clean(r['구분']),
        emd=None,
        road=addr, jibun=None, lat=None, lng=None,
        geocode_query=re.sub(r'\s*\([^)]*\)', '', addr),
        area=None, unit_count=None,
        installed_at=None, operator=None,
        dataset='부산광역시 연제구_흡연실 현황', provider='연제구청',
        ref_date='2025-09-05')

# ============================================================ 12. 관악구 (좌표 없음)
for i, r in enumerate(read_csv('84258795-_________________________________________20250910.csv'), 1):
    road = norm_addr(r['위치'])
    add(sigungu_code='11620', source_id=f'gwanak-{i:03d}',
        name=poi_name(r['상세위치']), detail=clean(r['상세위치']),
        category='outdoor_designated', form=facility_form(r['구분']), host_type=None,
        emd=None,
        road=road, jibun=None, lat=None, lng=None,
        geocode_query=road,
        area=to_float(r['규모(제곱미터)']), unit_count=None,
        installed_at=None, operator=clean(r['운영관리']) or clean(r['설치주체']),
        dataset='서울특별시 관악구_흡연시설현황', provider='관악구청',
        ref_date='2025-09-10')

# ============================================================ 13. 양천구 (좌표 없음)
for i, r in enumerate(read_csv('5f6099ed-__________________________________________20250815.csv'), 1):
    loc = clean(r['설치 위치'])
    add(sigungu_code='11470', source_id=f'yangcheon-{i:03d}',
        name=poi_name(loc), detail=loc,
        category='outdoor_designated', form=facility_form(r['시설형태']),
        host_type=clean(r['시설 구분']), emd=None,
        road=None, jibun=None, lat=None, lng=None,
        geocode_query=extract_query(loc, '서울특별시 양천구'),
        area=to_float(r['규모(제곱미터)']), unit_count=None,
        installed_at=None, operator=clean(r['설치기관']),
        dataset='서울특별시 양천구_흡연시설 현황', provider='양천구청',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 14. 서대문구 (좌표 없음)
for r in read_csv('85c7a604-___________________________________________20210607.csv'):
    road = norm_addr('서울특별시 서대문구 ' + (clean(r['설치위치']) or ''))
    det = clean(r['설치위치 상세'])
    add(sigungu_code='11410', source_id='seodaemun-' + clean(r['연번']),
        name=' '.join(x for x in [clean(r['관리기관']), det] if x) or poi_name(det), detail=det,
        category='outdoor_designated', form=facility_form(r['시설형태']),
        host_type=clean(r['시설구분']), emd=None,
        road=road, jibun=None, lat=None, lng=None, geocode_query=road,
        area=to_float(r['규모(제곱미터)']), unit_count=None,
        installed_at=to_date(r['설치일']), operator=clean(r['설치주체']),
        dataset='서울특별시 서대문구_흡연시설 현황', provider='서대문구청',
        ref_date='2021-06-07')

# ============================================================ 15. 중랑구 흡연시설 (좌표 없음)
for i, r in enumerate(read_csv('76090e8c-___________________________________20260212.csv'), 1):
    road, jibun = split_addr(r['주소'])
    host = clean(r['업종'])
    add(sigungu_code='11260', source_id=f'jungnang-{i:03d}',
        name=clean(r['시설명(업소)']), detail=None,
        category='indoor_smoking_room',   # 원본 컬럼이 '흡연실 개소수' -> 실내 확정
        form=None, host_type=host, emd=None,
        road=road, jibun=jibun, lat=None, lng=None,
        geocode_query=road or jibun,
        area=None, unit_count=int(to_float(r['흡연실 개소수']) or 0) or None,
        installed_at=None, operator=None,
        dataset='서울특별시 중랑구_흡연시설', provider='중랑구청',
        ref_date='2026-02-12')

# ============================================================ 16. 송파구 (좌표 없음)
for i, r in enumerate(read_csv('56677b63-___________________________________________20200925.csv'), 1):
    road = norm_addr(r['도로명주소'])
    add(sigungu_code='11710', source_id=f'songpa-{i:03d}',
        name=clean(r['건물명']), detail=clean(r['구분']),
        category='outdoor_designated', form=None, host_type=None, emd=None,
        road=road, jibun=None, lat=None, lng=None, geocode_query=road,
        area=None, unit_count=None, installed_at=None, operator='송파구청',
        dataset='서울특별시 송파구_실외흡연구역위치', provider='송파구청',
        ref_date='2020-09-25')

# ============================================================ 17. 부산 서구 (좌표 없음)
for r in read_csv('ee6c75ad-_____________________________________20250908.csv'):
    road = norm_addr('부산광역시 서구 ' + (clean(r['주소']) or ''))
    hint = clean(r['구분'])
    add(sigungu_code='26140', source_id='busanseo-' + clean(r['연번']),
        name=clean(r['시설명']), detail=hint,
        category=guess_category(r['시설명'], r['공중이용시설구분'], hint),
        form='enclosed' if hint == '실내' else None,
        host_type=clean(r['공중이용시설구분']), emd=None,
        road=road, jibun=None, lat=None, lng=None, geocode_query=road,
        area=None, unit_count=int(to_float(r['흡연구역 개수']) or 0) or None,
        installed_at=None, operator=None,
        dataset='부산광역시 서구_흡연구역 정보', provider='부산 서구청',
        ref_date='2025-09-08')

# ============================================================ 18. 성북구 흡연구역 (최신판)
for i, r in enumerate(read_csv('8b09f521-___________________________________20260223.csv'), 1):
    loc = clean(r['설치 위치'])
    add(sigungu_code='11290', source_id=f'seongbuk2026-{i:03d}',
        name=clean(r['설치 주체']) or poi_name(loc), detail=loc,
        category='outdoor_designated', form=facility_form(r['시설형태']),
        host_type=clean(r['시설 구분']), emd=None,
        road=None, jibun=None, lat=None, lng=None,
        geocode_query=extract_query(loc, '서울특별시 성북구'),
        area=to_float(r['규모']), unit_count=None,
        installed_at=to_date(r['설치일']), operator=clean(r['관리']),
        dataset='서울특별시 성북구_흡연구역', provider='성북구청',
        ref_date=to_date(r['기준일자']))

# ============================================================ 19. 원주시 (좌표 없음)
for r in read_csv('fb77b6f2-____________________________________________20240830.csv'):
    loc = clean(r['소재지(도로명)'])
    add(sigungu_code='51130', source_id='wonju-' + clean(r['연번']),
        name=poi_name(loc), detail=loc,
        category='outdoor_designated', form=None, host_type=None, emd=None,
        road=norm_addr('강원특별자치도 원주시 ' + (ROAD_RE.search(loc).group(1) if ROAD_RE.search(loc) else loc)),
        jibun=None, lat=None, lng=None,
        geocode_query=extract_query(loc, '강원특별자치도 원주시'),
        area=None, unit_count=int(to_float(r['개수']) or 0) or None,
        installed_at=None, operator='원주시청',
        dataset='강원특별자치도 원주시_실외흡연구역', provider='원주시',
        ref_date='2024-08-30')

# ============================================================ 20. 청도군 (좌표 없음)
for i, r in enumerate(read_csv('4aee096a-__________________________________________20240516.csv'), 1):
    road = norm_addr(r['소재지도로명주소'])
    add(sigungu_code='47820', source_id=f'cheongdo-{i:03d}',
        name=clean(r['흡연구역명']), detail=None,
        category=guess_category(r['흡연구역명']), form=None, host_type=None, emd=None,
        road=road, jibun=norm_addr(r['소재지지번주소']),
        lat=None, lng=None, geocode_query=road,
        area=None, unit_count=None, installed_at=None, operator='청도군청',
        dataset='경상북도 청도군_흡연구역위치정보', provider='청도군',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 21. 영주시 (좌표 없음)
for r in read_csv('a17d510a-______________________________________20190927..csv'):
    loc = clean(r['흡연시설 설치위치'])
    add(sigungu_code='47210', source_id='yeongju-' + clean(r['연번']),
        name=poi_name(loc), detail=loc,
        category='outdoor_designated' if clean(r['흡연시설구분']) == '실외' else 'indoor_smoking_room',
        form=facility_form(r['흡연시설형태']), host_type=clean(r['공중이용시설']), emd=None,
        road=norm_addr('경상북도 영주시 ' + (ROAD_RE.search(loc).group(1) if ROAD_RE.search(loc) else loc)),
        jibun=None, lat=None, lng=None,
        geocode_query=extract_query(loc, '경상북도 영주시'),
        area=area_sqm(r['흡연시설규모']), unit_count=None,
        installed_at=to_date(r['흡연시설 설치일']), operator=clean(r['흡연시설 관리기관']),
        dataset='경상북도 영주시_흡연구역 정보', provider='영주시',
        ref_date='2019-09-27')

# ============================================================ 22. 군위군 (좌표 없음)
for i, r in enumerate(read_csv('a83e2732-_______________________________________20220712.csv'), 1):
    loc = clean(r['흡연시설 설치위치'])
    add(sigungu_code='27720', source_id=f'gunwi-{i:03d}',
        name=clean(r['흡연시설 관리기관']) or poi_name(loc), detail=loc,
        category='outdoor_designated' if clean(r['흡연시설 구분']) == '실외' else 'indoor_smoking_room',
        form=facility_form(r['흡연시설 형태']), host_type=clean(r['공중이용시설']), emd=None,
        road=norm_addr('대구광역시 ' + re.sub(r'^경(?:북|상북도)\s+', '', loc)), jibun=None, lat=None, lng=None,
        geocode_query=norm_addr('대구광역시 ' + re.sub(r'^경(?:북|상북도)\s+', '', loc)),
        area=area_sqm(r['흡연시설 규모']), unit_count=None,
        installed_at=to_date(r['흡연시설 설치일']), operator=clean(r['흡연시설 관리기관']),
        dataset='대구광역시 군위군_흡연구역현황', provider='군위군',
        ref_date='2022-07-12')

# ============================================================ 23. 옹진군 (좌표 있음)
for i, r in enumerate(read_csv('6b1d416f-___________________________________________20230831.CSV'), 1):
    add(sigungu_code='28720', source_id=f'ongjin-{i:03d}',
        name=clean(r['흡연실 설치 업소명']), detail=None,
        category=guess_category(r['흡연실 설치 업소명'], r['구분']),
        form=None, host_type=clean(r['구분']), emd=None,
        road=norm_addr(r['소재지도로명주소']), jibun=None,
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=None, unit_count=None, installed_at=None, operator=clean(r['관리기관명']),
        dataset='인천광역시 옹진군_흡연구역 정보', provider='옹진군청',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 24. 칠곡군 (좌표 있음)
for i, r in enumerate(read_csv('d748099e-_______________________________________20250925.csv'), 1):
    hdr_addr = [k for k in r if '주소' in k][0]
    lat_k = [k for k in r if k.strip() == '위도'][0]
    lng_k = [k for k in r if k.strip() == '경도'][0]
    nm = clean(r['상호'])
    add(sigungu_code='47850', source_id=f'chilgok-{i:03d}',
        name=nm, detail=None,
        category=guess_category(nm), form=None, host_type=None, emd=None,
        road=norm_addr(r[hdr_addr]), jibun=None,
        lat=to_float(r[lat_k]), lng=to_float(r[lng_k]),
        area=None, unit_count=None, installed_at=None, operator='칠곡군청',
        dataset='경상북도 칠곡군_흡연구역정보', provider='칠곡군',
        ref_date=to_date(r['기준일자']))

# ============================================================ 25. 성주군 (좌표 없음)
for i, r in enumerate(read_csv('1e78e37d-_______________________________________20190830..csv'), 1):
    road = norm_addr(r['주소'])
    nm = clean(r['시설명'])
    add(sigungu_code='47840', source_id=f'seongju-{i:03d}',
        name=nm, detail=None,
        category=guess_category(nm), form=None, host_type=None, emd=None,
        road=road, jibun=None, lat=None, lng=None, geocode_query=road,
        area=None, unit_count=None, installed_at=None, operator='성주군청',
        dataset='경상북도 성주군_흡연구역 정보', provider='성주군',
        ref_date=to_date(r['데이터기준일']))

# ============================================================ 26. 보성군 (좌표 없음)
for r in read_csv('1d8c5bc1-_____________________________________________________20251208.csv'):
    road, jibun = split_addr(r['주소'])
    nm = clean(r['흡연구역명'])
    add(sigungu_code='46780', source_id='boseong-' + clean(r['연번']),
        name=nm, detail=None,
        category=guess_category(nm), form=None, host_type=None, emd=None,
        road=road, jibun=jibun, lat=None, lng=None, geocode_query=road or jibun,
        area=None, unit_count=int(to_float(r['흡연실 개수']) or 0) or None,
        installed_at=None, operator='보성군청',
        dataset='전남광주통합특별시 보성군_흡연구역현황', provider='보성군',
        ref_date='2025-12-08')

# ============================================================ 27. 고창군 (좌표 있음)
for i, r in enumerate(read_csv('c452095c-___________________________________________________20230821.csv'), 1):
    add(sigungu_code='52790', source_id=f'gochang-{i:03d}',
        name=clean(r['흡연구역명']), detail=clean(r['흡연구역범위상세']),
        category='outdoor_designated', form=None, host_type=None, emd=None,
        road=norm_addr(r['소재지도로명주소']), jibun=norm_addr(r['소재지지번주소']),
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=to_float(r['흡연구역면적(제곱미터)']), unit_count=None,
        installed_at=None, operator=clean(r['관리기관명']),
        dataset='전북특별자치도 고창군_흡연구역지정현황', provider='고창군',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 28. 울산 남구 (좌표 있음)
for i, r in enumerate(read_csv('4bc596ba-_______________________________________20250209.csv'), 1):
    add(sigungu_code='31140', source_id=f'ulsannam-{i:03d}',
        name=(poi_name(r['소재지도로명주소']) or '') + ' 흡연구역',
        detail=clean(r['구분']),
        category='outdoor_designated', form=facility_form(r['구분']), host_type=None, emd=None,
        road=norm_addr(r['소재지도로명주소']), jibun=None,
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=to_float(r['면적(제곱미터)']), unit_count=None,
        installed_at=to_date(r['설치일']), operator=clean(r['운영관리']),
        dataset='울산광역시 남구_흡연구역 정보', provider='울산 남구보건소',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 29. 인천 미추홀구 (좌표 있음)
for r in read_csv('6d345f86-____________________________________________20250210.csv'):
    add(sigungu_code='28177', source_id='michuhol-' + clean(r['연번']),
        name=poi_name(r['위치']) or clean(r['시설명']), detail=clean(r['위치']),
        category='outdoor_designated', form=None, host_type=None, emd=None,
        road=None, jibun=norm_addr(r['소재지지번주소']),
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=None, unit_count=None, installed_at=None, operator=clean(r['관리기관']),
        dataset='인천광역시 미추홀구_흡연구역 현황', provider='미추홀구보건소',
        ref_date='2025-02-10')

# ============================================================ 30. 인천 서구 (좌표 있음)
for i, r in enumerate(read_csv('aa063f92-___________________________________________________20260608.csv'), 1):
    add(sigungu_code='28260', source_id=f'incheonseo-{i:03d}',
        name=clean(r['흡연구역명']), detail=clean(r['흡연구역범위상세']),
        category='outdoor_designated', form=None,
        host_type=clean(r['흡연구역구분']), emd=None,
        road=norm_addr(r['소재지도로명주소']), jibun=norm_addr(r['소재지지번주소']),
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=None, unit_count=None, installed_at=None, operator=clean(r['관리기관명']),
        dataset='인천광역시 서구_청사 및 광장 흡연구역', provider='인천 서구청',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 31. 경기 안양시 만안구 (좌표 있음)
for i, r in enumerate(read_csv('5a52fe10-___________________________________20260531.csv'), 1):
    _a = f"{r['소재지도로명주소']} {r['소재지지번주소']}"
    add(sigungu_code='41173' if '동안구' in _a else '41171', source_id=f'anyang-{i:03d}',
        name=clean(r['흡연구역명']), detail=None,
        category='outdoor_designated', form=None, host_type=None, emd=None,
        road=norm_addr(r['소재지도로명주소']), jibun=norm_addr(r['소재지지번주소']),
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=None, unit_count=None, installed_at=None, operator=clean(r['관리기관']),
        dataset='경기도 안양시_흡연구역현황', provider='안양시 만안구보건소',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 32. 서울 중구 (좌표 없음)
for i, r in enumerate(read_csv('4bf2dfdd-_____________________________________20230331.csv'), 1):
    road = norm_addr(r['설치도로명주소'])
    add(sigungu_code='11140', source_id=f'junggu-{i:03d}',
        name=clean(r['설치위치']), detail=clean(r['구분']),
        category='outdoor_booth' if '부스' in (r['구분'] or '') else 'outdoor_designated',
        form=facility_form(r['구분']), host_type=None, emd=None,
        road=road, jibun=None, lat=None, lng=None, geocode_query=road,
        area=area_sqm(r['규모']), unit_count=None,
        installed_at=to_date(r['설치연월']), operator=clean(r['운영관리']),
        dataset='서울특별시 중구_흡연구역정보', provider='중구청',
        ref_date=to_date(r['데이터기준일자']))

# ================================================ 33. 광진구 흡연구역정보 2023 (실내만)
# 실외 항목은 좌표·면적·사진을 갖춘 '광진구_흡연구역'(2021) 데이터셋이 이미 커버하고,
# 이 파일의 실외 주소는 같은 건물을 표현하려고 번지를 1씩 올려 적어 둔 곳이 많아 제외한다.
for i, r in enumerate(read_csv('4c67871b-________________________________________20230118.csv'), 1):
    if '실내' not in (r['실외     실내'] or ''): continue
    road, jibun = split_addr(r['영업소소재지(도로 명)'], '서울특별시 광진구')
    add(sigungu_code='11215', source_id=f'gwangjin2023-{i:03d}',
        name=clean(r['시설명']), detail=clean(r['흡연실 형태']),
        category='indoor_smoking_room', form='enclosed',
        host_type=clean(r['구분']), emd=None,
        road=road, jibun=jibun, lat=None, lng=None, geocode_query=road or jibun,
        area=None, unit_count=None, installed_at=None, operator=None,
        dataset='서울특별시 광진구_흡연구역정보', provider='광진구청',
        ref_date='2023-01-18')

# ============================================================ 34. 경북 구미시 (좌표 없음)
for r in read_csv('f4e67b60-_____________________________________20260409.csv'):
    loc = clean(r['흡연시설 위치'])
    parts = re.split(r',', loc, 1)
    road = norm_addr(parts[0])
    spot = clean(parts[1]) if len(parts) > 1 else None
    add(sigungu_code='47190', source_id='gumi-' + clean(r['연번']),
        name=(spot if (spot and clean(r['시설명']) and spot.startswith(clean(r['시설명'])))
              else ' '.join(x for x in [clean(r['시설명']), spot] if x)), detail=loc,
        category='outdoor_designated', form=facility_form(r['시설형태']),
        host_type=None, emd=None,
        road=road, jibun=None, lat=None, lng=None, geocode_query=road,
        area=None, unit_count=None, installed_at=None, operator='구미시청',
        dataset='경상북도 구미시_흡연구역현황', provider='구미시',
        ref_date='2026-04-09')

# ============================================================ 35. 세종특별자치시 (좌표 있음)
for i, r in enumerate(read_csv('113f28d9-________________________________________20251224.csv'), 1):
    add(sigungu_code='36110', source_id=f'sejong-{i:03d}',
        name=clean(r['흡연구역명']), detail=clean(r['흡연구역범위상세']),
        category='outdoor_designated', form=None, host_type=None, emd=None,
        road=norm_addr(r['소재지도로명주소']), jibun=None,
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        area=None, unit_count=None, installed_at=None, operator=clean(r['관리기관명']),
        dataset='세종특별자치시_흡연구역 위치정보', provider='세종특별자치시',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 36. 송파구 (최신판)
for r in read_csv('b6cfcf77-____________________________________________20240630.csv'):
    road = norm_addr(r['도로명주소'])
    add(sigungu_code='11710', source_id='songpa2024-' + clean(r['연번']),
        name=clean(r['건물명']), detail=clean(r['구분']),
        category='outdoor_designated', form=None, host_type=None, emd=None,
        road=road, jibun=None, lat=None, lng=None, geocode_query=road,
        area=None, unit_count=None, installed_at=None, operator='송파구청',
        dataset='서울특별시 송파구_실외흡연구역 위치', provider='송파구청',
        ref_date=to_date(r['데이터기준일자']))

# ============================================================ 37. 용산구 (좌표 있음)
for i, r in enumerate(read_csv('ba2d1ccc-___________________________________20240719.csv'), 1):
    loc = clean(r['서울특별시 용산구 설치 위치'])
    add(sigungu_code='11170', source_id=f'yongsan-{i:03d}',
        name=poi_name(loc), detail=loc,
        category='outdoor_designated', form=facility_form(r['시설형태']),
        host_type=clean(r['시설 구분']), emd=None,
        road=None, jibun=None,
        lat=to_float(r['위도']), lng=to_float(r['경도']),
        geocode_query=extract_query(loc, '서울특별시 용산구'),
        area=None, unit_count=None, installed_at=None, operator=clean(r['설치 주체']),
        dataset='서울특별시 용산구_흡연구역', provider='용산구청',
        ref_date='2024-07-19')

# ============================== 구판 데이터셋 폐기 (최신판이 들어온 지자체)
SUPERSEDED = {
    # 구판 데이터셋 : 이를 대체하는 최신 데이터셋
    '서울특별시 성북구_흡연시설 현황': '서울특별시 성북구_흡연구역',
    '서울특별시 송파구_실외흡연구역위치': '서울특별시 송파구_실외흡연구역 위치',
}
_before = len(records)
superseded_log = []
for old, new in SUPERSEDED.items():
    if any(r['dataset'] == new for r in records):
        dropped = [r for r in records if r['dataset'] == old]
        records[:] = [r for r in records if r['dataset'] != old]
        superseded_log.append({'superseded': old, 'by': new, 'dropped': len(dropped),
                               'names': [d.get('name') for d in dropped]})

# ==================================================================== 중복 제거
def nk(s):
    """이름/주소 비교키: 공백·기호 제거"""
    if not s: return ''
    return re.sub(r'[\s\-·()]', '', unicodedata.normalize('NFC', s))

def haversine(a, b, c, d):
    R = 6371000
    p1, p2 = math.radians(a), math.radians(c)
    dp, dl = math.radians(c - a), math.radians(d - b)
    h = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 2 * R * math.asin(math.sqrt(h))

def coord_precision(r):
    """좌표 소수점 자릿수 (37.48161059 -> 8, 37.4805 -> 4)"""
    if not r.get('lat'): return 0
    return max(len(str(r['lat']).split('.')[-1]), len(str(r['lng']).split('.')[-1]))

def completeness(r):
    """중복 중 어느 쪽을 살릴지 — 최신 기준일 > 좌표 정밀도 > 정보량 순"""
    score = sum(1 for k in ('lat','lng','road','jibun','area','installed_at','emd','operator') if r.get(k))
    return (r.get('ref_date') or '', coord_precision(r), score)

import difflib

def sim(a, b):
    return difflib.SequenceMatcher(None, nk(a or ''), nk(b or '')).ratio()

VOWEL_GROUPS = [{1, 5}, {3, 7}, {10, 15, 11}]   # ㅐ/ㅔ, ㅒ/ㅖ, ㅙ/ㅞ/ㅚ

def _jamo(ch):
    c = ord(ch) - 0xAC00
    return (c // 588, (c % 588) // 28, c % 28) if 0 <= c < 11172 else None

def orthographic_variant(a, b):
    """길이가 같고 딱 한 글자만 동음이표기로 다르면 같은 이름의 표기 흔들림.
    '에이스하이엔드타워' == '에이스하이앤드타워'  /  '공학관' != '신공학관'(길이 다름)"""
    a, b = nk(a or ''), nk(b or '')
    if not a or a == b or len(a) != len(b): return False
    diff = [(x, y) for x, y in zip(a, b) if x != y]
    if len(diff) != 1: return False
    ja, jb = _jamo(diff[0][0]), _jamo(diff[0][1])
    if not ja or not jb: return False
    if ja[0] != jb[0] or ja[2] != jb[2]: return False        # 초성·종성은 같아야
    return any({ja[1], jb[1]} <= g for g in VOWEL_GROUPS)    # 중성만 동음 계열

def digits(s):
    return tuple(re.findall(r'\d+', s or ''))

def same_place(a, b):
    """같은 지점을 가리키는 명칭인가?
    - 공백/기호만 다르면 동일 (에이스테크노타워1차 == 에이스테크노타워 1차)
    - 숫자(차수/동수)가 다르면 무조건 다른 지점 (1차 != 2차)
    - 토큰 수가 다르거나 대응 토큰 중 하나라도 크게 다르면 다른 지점
      (건국대학교 공학관 != 건국대학교 법학관, 하늘마당 좌측 != 우측)
    - 토큰 내 표기 흔들림만 있으면 동일 (하이엔드 == 하이앤드)
    """
    if not a or not b: return False
    if nk(a) == nk(b): return True
    if orthographic_variant(a, b): return True
    if digits(a) != digits(b): return False
    ta, tb = clean(a).split(), clean(b).split()
    if len(ta) != len(tb): return False
    for x, y in zip(ta, tb):
        if difflib.SequenceMatcher(None, x, y).ratio() < 0.92: return False
    return sim(a, b) >= 0.92

DIRECTION = {'좌측','우측','전면','후면','앞','뒤','옆','측면','정면','북측','남측','동측','서측',
             '상단','하단','좌','우','1층','옥상','내부','외부','입구','출구'}

def direction_differs(a, b):
    """'하늘마당 좌측' vs '하늘마당 우측' 처럼 방향어만 다르면 서로 다른 지점"""
    ta, tb = (clean(a) or '').split(), (clean(b) or '').split()
    if len(ta) != len(tb): return False
    for x, y in zip(ta, tb):
        if x != y and (x in DIRECTION or y in DIRECTION): return True
    return False

def attrs_conflict(ri, rj):
    """면적·개소수가 서로 다르면 같은 건물이라도 별개 흡연구역
    (예: 서대문구 KT&G 1층 25㎡ / 20㎡ 두 곳)"""
    for f in ('area', 'unit_count'):
        a, b = ri.get(f), rj.get(f)
        if a and b and abs(float(a) - float(b)) > 0.01: return True
    return False

def coords_conflict(ri, rj, limit=30):
    """양쪽 다 좌표가 있고 서로 멀면 = 다른 지점 (좌표를 신뢰)"""
    if not (ri.get('lat') and rj.get('lat')): return False
    return haversine(ri['lat'], ri['lng'], rj['lat'], rj['lng']) > limit

dupe_log = []
drop = set()

def merge(keep_i, drop_i, reason):
    k, d = records[keep_i], records[drop_i]
    for f in ('lat','lng','road','jibun','area','installed_at','emd','operator','unit_count','image','geocode_query'):
        if not k.get(f) and d.get(f): k[f] = d[f]
    if d.get('name') and nk(d['name']) != nk(k.get('name') or ''):
        k.setdefault('aka', []).append(d['name'])
    k.setdefault('merged_from', []).append(
        {'dataset': d['dataset'], 'source_id': d['source_id'], 'name': d.get('name')})
    drop.add(drop_i)
    dupe_log.append({'kept': k['source_id'], 'kept_name': k.get('name'),
                     'dropped': d['source_id'], 'dropped_name': d.get('name'),
                     'reason': reason})

def pair_merge(i, j, reason):
    if i in drop or j in drop: return
    keep, dp = (i, j) if completeness(records[i]) >= completeness(records[j]) else (j, i)
    if records[dp].get('flags') and 'source_marked_duplicate' in records[dp]['flags']:
        pass                                   # 원본이 중복이라고 표기한 쪽을 버림
    elif 'source_marked_duplicate' in (records[keep].get('flags') or []):
        keep, dp = dp, keep
    merge(keep, dp, reason)

# (a) 동일 시군구 + 동일 주소 + 동일 지점 명칭
by_addr = defaultdict(list)
for i, r in enumerate(records):
    for f in ('road', 'jibun'):
        if r.get(f):
            by_addr[(r['sigungu_code'], nk(r[f]))].append(i)
for key, idxs in by_addr.items():
    for x in range(len(idxs)):
        for y in range(x + 1, len(idxs)):
            i, j = idxs[x], idxs[y]
            if i in drop or j in drop: continue
            if not same_place(records[i].get('name'), records[j].get('name')): continue
            if attrs_conflict(records[i], records[j]): continue
            # 표기 흔들림(앤/엔)은 같은 건물이 확실하므로 좌표가 달라도 병합.
            # 그 외에는 좌표가 30m 넘게 떨어져 있으면 별개 지점으로 본다.
            if not orthographic_variant(records[i].get('name'), records[j].get('name')) \
               and coords_conflict(records[i], records[j]):
                continue
            pair_merge(i, j, f"동일 주소 + 동일 명칭 (유사도 {sim(records[i].get('name'), records[j].get('name')):.2f})")

# (b) 원본이 "(중복)"으로 표기한 행 + 동일 도로명주소 -> 표기된 쪽을 흡수
by_road = defaultdict(list)
for i, r in enumerate(records):
    if r.get('road'): by_road[(r['sigungu_code'], nk(r['road']))].append(i)
for key, idxs in by_road.items():
    marked = [i for i in idxs if 'source_marked_duplicate' in (records[i].get('flags') or [])]
    for i in marked:
        for j in idxs:
            if i == j or i in drop or j in drop: continue
            if 'source_marked_duplicate' in (records[j].get('flags') or []): continue
            pair_merge(i, j, '원본 "(중복)" 표기 + 동일 도로명주소 (명칭은 aka로 보존)')
            break

# (c) 좌표 15m 이내 + 동일 지점 명칭 (데이터셋 간 중복 탐지 포함)
coords = [(i, r) for i, r in enumerate(records) if r.get('lat') and r.get('lng')]
for x in range(len(coords)):
    for y in range(x + 1, len(coords)):
        i, ri = coords[x]; j, rj = coords[y]
        if i in drop or j in drop: continue
        if ri['sigungu_code'] != rj['sigungu_code']: continue
        dist = haversine(ri['lat'], ri['lng'], rj['lat'], rj['lng'])
        if dist > 15: continue
        if ri.get('road') and rj.get('road') and nk(ri['road']) != nk(rj['road']): continue
        if attrs_conflict(ri, rj): continue
        if same_place(ri.get('name'), rj.get('name')):
            pair_merge(i, j, f'좌표 {dist:.0f}m 이내 + 동일 명칭')

# (d) 데이터셋 간: 동일 시군구 + (동일 주소 or 좌표 50m 이내) + 명칭 유사도 >= 0.6
for i, ri in enumerate(records):
    for j, rj in enumerate(records):
        if j <= i or i in drop or j in drop: continue
        if ri['dataset'] == rj['dataset']: continue
        if ri['sigungu_code'] != rj['sigungu_code']: continue
        near = False
        if ri.get('lat') and rj.get('lat'):
            near = haversine(ri['lat'], ri['lng'], rj['lat'], rj['lng']) <= 50
        addr_eq = any(ri.get(f) and rj.get(f) and nk(ri[f]) == nk(rj[f]) for f in ('road', 'jibun'))
        if (near or addr_eq) and sim(ri.get('name'), rj.get('name')) >= 0.6:
            pair_merge(i, j, '데이터셋 간 중복 (동일 위치 + 명칭 유사)')

# (c) 동일 지번주소를 서로 다른 건물이 공유 -> 원본 품질 이슈로 플래그만 표시
jib = defaultdict(list)
for i, r in enumerate(records):
    if i in drop or not r.get('jibun'): continue
    jib[(r['sigungu_code'], nk(r['jibun']))].append(i)
# 같은 지번을 서로 다른 도로명주소의 건물이 공유 = 원본 지번 오류.
# 도로명주소와 좌표가 정본이므로, 틀린 지번은 남겨두지 않고 비운다.
# (geocode.py 실행 시 도로명주소로 조회한 정확한 지번이 채워진다)
jibun_cleared = 0
for key, idxs in jib.items():
    if len(idxs) < 2: continue
    if len({nk(records[i].get('name')) for i in idxs}) < 2: continue
    roads = {nk(records[i].get('road')) for i in idxs if records[i].get('road')}
    if len(roads) > 1:
        for i in idxs:
            if records[i].get('road') and records[i].get('jibun'):
                records[i]['jibun'] = None
                jibun_cleared += 1

records = [r for i, r in enumerate(records) if i not in drop]

# ==================================================================== 최종 조립
records.sort(key=lambda r: (r['sigungu_code'], r['dataset'], str(r['source_id'])))
seq = defaultdict(int)
out = []
for r in records:
    sgg = r['sigungu_code']
    seq[sgg] += 1
    sido_code, sido, sigungu = SIGUNGU[sgg]
    lat, lng = r.get('lat'), r.get('lng')
    display = (r.get('road') or r.get('jibun') or r.get('_jibun_full')
               or r.get('geocode_query') or r.get('detail'))
    rec = {
        'id': f'SMK-{sgg}-{seq[sgg]:04d}',
        'name': r.get('name'),
        'aka': r.get('aka') or None,
        'category': r['category'],
        'facility_form': r.get('form'),
        'host_facility_type': r.get('host_type'),
        'host_facility_type_code': HOST_TYPE_CODE.get(r.get('host_type')),
        'region': {
            'sido_code': sido_code, 'sido': sido,
            'sigungu_code': sgg, 'sigungu': sigungu,
            'region_key': f'{sido}_{sigungu}'.replace(' ', ''),
            'emd': r.get('emd'),
        },
        'address': {
            'road': r.get('road'),
            'jibun': r.get('jibun'),
            'display': display,
            'precision': ('road' if r.get('road') else 'jibun' if (r.get('jibun') or r.get('_jibun_full')) else 'descriptive'),
            'postcode': r.get('postcode'),
        },
        'lat': lat, 'lng': lng,
        'geocode_status': 'source' if (lat and lng) else 'pending',
        'geocode_query': None if (lat and lng) else r.get('geocode_query'),
        'detail': r.get('detail'),
        'area_sqm': r.get('area'),
        'unit_count': r.get('unit_count'),
        'installed_at': r.get('installed_at'),
        'operator': r.get('operator'),
        'phone': r.get('phone'),
        'image': r.get('image'),
        'source': {
            'dataset': r['dataset'],
            'provider': r['provider'],
            'source_id': r['source_id'],
            'reference_date': r.get('ref_date'),
        },
        'flags': sorted(set(r.get('flags') or [])) or None,
        'merged_from': r.get('merged_from'),
    }
    out.append(rec)

# ------------------------------------------------------------------- 검증
KR_BOUNDS = (33.0, 38.7, 124.5, 132.0)
errors = []
seen_ids = set()
for r in out:
    if r['id'] in seen_ids: errors.append(f"{r['id']}: 중복 ID")
    seen_ids.add(r['id'])
    if not r['name']: errors.append(f"{r['id']}: name 누락")
    if not r['address']['display']: errors.append(f"{r['id']}: 주소 누락")
    if r['lat'] is not None:
        if not (KR_BOUNDS[0] <= r['lat'] <= KR_BOUNDS[1] and KR_BOUNDS[2] <= r['lng'] <= KR_BOUNDS[3]):
            errors.append(f"{r['id']}: 좌표 범위 이탈 ({r['lat']},{r['lng']})")
    if r['geocode_status'] == 'pending' and not r['geocode_query']:
        errors.append(f"{r['id']}: geocode_query 누락")

geo = defaultdict(list)
for r in out:
    if r['lat']: geo[r['region']['sigungu_code']].append(r)
SPREAD_LIMIT = {'구': 8000, '시': 25000}     # 군은 도서·산간이 많아 상한을 두지 않음
coord_dropped = []
for sgg, rs in geo.items():
    if len(rs) < 3: continue
    limit = SPREAD_LIMIT.get(SIGUNGU[sgg][2][-1])
    if not limit: continue
    mlat = sorted(x['lat'] for x in rs)[len(rs)//2]
    mlng = sorted(x['lng'] for x in rs)[len(rs)//2]
    for x in rs:
        d = haversine(mlat, mlng, x['lat'], x['lng'])
        if d <= limit: continue
        # 원본 좌표 오타로 보고 폐기 -> geocode.py 가 주소로 다시 채운다
        coord_dropped.append({'id': x['id'], 'name': x['name'], 'km': round(d/1000, 1),
                              'lat': x['lat'], 'lng': x['lng']})
        x['lat'] = x['lng'] = None
        x['geocode_status'] = 'pending'
        x['geocode_query'] = (x['address'].get('road') or x['address'].get('jibun')
                              or x['address'].get('display'))
        if not x['geocode_query']:
            errors.append(f"{x['id']}: 좌표 폐기했으나 지오코딩할 주소가 없음")

json.dump({'sido': SIDO,
           'sigungu': {k: {'sido_code': v[0], 'sido': v[1], 'sigungu': v[2]}
                       for k, v in SIGUNGU.items()}},
          open(f'{OUT}/region_codes.json', 'w', encoding='utf-8'),
          ensure_ascii=False, indent=2)

json.dump(out, open(f'{OUT}/smoking_areas.json', 'w', encoding='utf-8'),
          ensure_ascii=False, indent=2)
json.dump(dupe_log, open(f'{OUT}/dedup_log.json', 'w', encoding='utf-8'),
          ensure_ascii=False, indent=2)

# ---------------------------------------------------------------- 요약 리포트
by_r = defaultdict(lambda: [0, 0])
for r in out:
    k = f"{r['region']['sigungu_code']} {r['region']['sido']} {r['region']['sigungu']}"
    by_r[k][0] += 1
    if r['geocode_status'] == 'source': by_r[k][1] += 1
print(f'총 레코드: {len(out)}  |  좌표 보유: {sum(1 for r in out if r["lat"])}  |  '
      f'지오코딩 대기: {sum(1 for r in out if not r["lat"])}  |  중복 제거: {len(dupe_log)}건')
print('-' * 62)
for k in sorted(by_r):
    t, g = by_r[k]
    print(f'{k:26s} 총 {t:4d}건 (좌표 {g:4d} / 대기 {t-g:4d})')
print('-' * 62)
for d in dupe_log:
    print(f'  drop {d["dropped"]} ({d["dropped_name"]}) <- keep {d["kept"]} ({d["kept_name"]}) :: {d["reason"]}')
print('-' * 62)
print('검증 오류:', len(errors))
for e in errors[:20]: print('  !', e)
cat = defaultdict(int)
for r in out: cat[r['category']] += 1
print('카테고리:', dict(cat))
flg = defaultdict(int)
for r in out:
    for f in (r['flags'] or []): flg[f] += 1
print('플래그:', dict(flg) or '없음')
print('지번 정정 대기(비움):', jibun_cleared, '건')
print('좌표 이상치 폐기:', len(coord_dropped), '건')
for c in coord_dropped: print(f"  ! {c['id']} {c['name']} — 중앙값에서 {c['km']}km ({c['lat']},{c['lng']}) -> 지오코딩 대상")
json.dump(coord_dropped, open(f'{OUT}/coord_dropped.json','w',encoding='utf-8'), ensure_ascii=False, indent=2)
