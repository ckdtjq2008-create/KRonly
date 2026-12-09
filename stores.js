/*
 * 가게 지도 데이터 — 구글 시트 '가게' 탭(웹에 게시 → CSV)을 읽습니다.
 *
 * 열 (제목만 맞으면 순서·추가 열 상관없음)
 *   가게명*  주소  위도  경도  (또는 좌표: "37.5665, 126.9780")
 *   링크*(가게 홈페이지·스마트스토어·네이버/카카오 지도 등)  분류  설명  사진  전화  노출(X면 숨김)
 */
(function () {
  const HEADERS = {
    name: ["가게명", "상호", "이름", "name"],
    address: ["주소", "address"],
    lat: ["위도", "lat", "latitude"],
    lng: ["경도", "lng", "lon", "longitude"],
    coords: ["좌표", "위경도", "coords"],
    url: ["링크", "가게링크", "url", "홈페이지"],
    kind: ["분류", "종류", "카테고리", "category"],
    desc: ["설명", "한줄설명", "desc"],
    image: ["사진", "가게사진", "image"],
    phone: ["전화", "전화번호", "phone"],
    visible: ["노출", "표시", "visible"],
  };
  const norm = (s) => String(s || "").replace(/[\s·.\/_-]+/g, "").toLowerCase();
  const no = (v) => ["x", "n", "no", "false", "0", "숨김", "아니오"].includes(norm(v));
  const inKorea = (lat, lng) => lat > 32 && lat < 39.5 && lng > 124 && lng < 132.5;

  function num(v) {
    const n = parseFloat(String(v || "").replace(/[^\d.\-]/g, ""));
    return Number.isFinite(n) ? n : NaN;
  }

  function idFor(name) {
    let h = 5381;
    for (const ch of name) h = ((h << 5) + h + ch.codePointAt(0)) >>> 0;
    return h.toString(36);
  }

  function rowsToStores(rows) {
    const stores = [], excluded = [];
    if (!rows.length) return { stores, excluded };
    const head = rows[0].map(norm);
    const col = {};
    for (const [key, names] of Object.entries(HEADERS)) {
      const i = head.findIndex((h) => names.map(norm).includes(h));
      if (i >= 0) col[key] = i;
    }
    const seen = new Set();
    rows.slice(1).forEach((r, idx) => {
      const get = (k) => (col[k] == null ? "" : String(r[col[k]] || "").trim());
      const rowNo = idx + 2;
      const name = get("name");
      if (!name) return;
      if (no(get("visible"))) return;
      let lat = num(get("lat")), lng = num(get("lng"));
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        const m = get("coords").match(/(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)/);
        if (m) { lat = +m[1]; lng = +m[2]; }
      }
      if (Number.isFinite(lat) && Number.isFinite(lng) && !inKorea(lat, lng) && inKorea(lng, lat)) [lat, lng] = [lng, lat];
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inKorea(lat, lng)) {
        excluded.push({ row: rowNo, name, reason: "위도·경도가 없거나 한국 밖 좌표예요 (주소를 넣으면 시트가 자동으로 채워요)" });
        return;
      }
      let id = idFor(name + "|" + get("address"));
      while (seen.has(id)) id += "x";
      seen.add(id);
      stores.push({
        id, row: rowNo, name, lat, lng,
        address: get("address"),
        url: get("url"),
        kind: get("kind") || "가게",
        desc: get("desc"),
        image: window.Sheet ? window.Sheet.imageUrl(get("image")) : get("image"),
        phone: get("phone"),
      });
    });
    return { stores, excluded };
  }

  const EXAMPLE_CSV = `가게명,주소,위도,경도,링크,분류,설명,전화
(예시) 국산콩 두부공방,서울 종로구 세종대로 175,37.5720,126.9769,,두부·장류,국산콩 100%로 매일 아침 두부를 만들어요,
(예시) 우리밀 동네빵집,서울 마포구 양화로 160,37.5568,126.9236,,빵·과자,국산 우리밀만 쓰는 빵집,
(예시) 로컬푸드 직매장,경기 수원시 팔달구 효원로 241,37.2636,127.0286,,로컬푸드,인근 농가가 아침에 가져온 채소,
(예시) 전통 방앗간,대전 중구 중앙로 101,36.3270,127.4280,,방앗간,국산 참깨·들깨로 기름을 짜요,
(예시) 수제 김치가게,광주 동구 금남로 245,35.1497,126.9170,,반찬,국산 배추·고춧가루 김치,
(예시) 지역 수산시장 건어물,부산 중구 자갈치해안로 52,35.0967,129.0306,,수산,국내산 멸치·미역,`;

  const CACHE_KEY = "kukmade.stores.v1";
  const cache = {
    get() { try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { return null; } },
    set(v) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(v)); } catch {} },
  };
  const example = () => ({ ...rowsToStores(window.Sheet.parseCSV(EXAMPLE_CSV)), source: "example" });

  // onData는 캐시로 한 번, 시트 최신본으로 한 번 불릴 수 있어요.
  async function loadStores(onData, urlOverride) {
    const url = urlOverride ?? (window.SITE_CONFIG || {}).storesCsvUrl;
    if (!url) { const d = example(); onData(d); return d; }
    const cached = cache.get();
    const hasCache = cached && cached.url === url;
    if (hasCache) onData({ ...cached.data, source: "cache" });
    try {
      const sep = url.includes("?") ? "&" : "?";
      const res = await fetch(url + sep + "_=" + Date.now(), { cache: "no-store" });
      if (!res.ok) throw new Error("가게 시트를 불러오지 못했습니다 (HTTP " + res.status + ")");
      const text = await res.text();
      if (/^\s*</.test(text)) throw new Error("CSV가 아니라 웹페이지가 왔습니다. '웹에 게시'에서 '가게' 탭과 CSV를 골랐는지 확인하세요.");
      const data = rowsToStores(window.Sheet.parseCSV(text));
      cache.set({ url, data });
      const result = { ...data, source: "sheet" };
      onData(result);
      return result;
    } catch (err) {
      console.error("[가게 시트 로딩 실패]", err);
      const result = hasCache ? { ...cached.data, source: "cache", error: err.message } : { ...example(), error: err.message };
      if (!hasCache) onData(result);
      return result;
    }
  }

  window.Stores = { rowsToStores, loadStores, EXAMPLE_CSV };
})();
