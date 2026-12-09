(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cfg = window.SITE_CONFIG || {};

  document.querySelectorAll("[data-cfg]").forEach((a) => {
    const url = cfg[a.dataset.cfg];
    if (url) a.href = url; else a.hidden = true;
  });
  const menuBtn = $("#menu-btn");
  menuBtn.addEventListener("click", () => {
    const open = document.body.classList.toggle("menu-open");
    menuBtn.setAttribute("aria-expanded", open);
  });

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("show"), 2200);
  }

  /* ---------- 분류별 핀 아이콘 ---------- */
  const KIND_EMOJI = [
    [/두부|장류|된장|간장|콩/, "🫘"], [/빵|베이커리|과자|제과|떡/, "🥖"], [/로컬|채소|과일|농산|농장|직매장/, "🥬"],
    [/방앗간|기름|참기름|들기름|곡물|쌀/, "🌾"], [/김치|반찬/, "🥢"], [/수산|생선|건어물|해산/, "🐟"],
    [/정육|고기|축산|계란/, "🥩"], [/카페|차|커피|음료/, "🍵"], [/식당|음식|밥|한식/, "🍚"],
    [/생활|공방|잡화|소품|비누/, "🧺"], [/시장/, "🏮"],
  ];
  const emojiFor = (kind) => (KIND_EMOJI.find(([re]) => re.test(kind)) || [, "📍"])[1];
  const pinIcon = (s, active) => L.divIcon({
    className: "",
    html: `<span class="pin${active ? " active" : ""}"><span>${emojiFor(s.kind)}</span></span>`,
    iconSize: [36, 44], iconAnchor: [18, 42], popupAnchor: [0, -38],
  });

  /* ---------- 링크 ---------- */
  const kakaoTo = (s) => `https://map.kakao.com/link/to/${encodeURIComponent(s.name)},${s.lat},${s.lng}`;
  const kakaoMap = (s) => `https://map.kakao.com/link/map/${encodeURIComponent(s.name)},${s.lat},${s.lng}`;
  const storeLink = (s) => s.url || kakaoMap(s);
  const fmtKm = (m) => (m < 1000 ? Math.round(m / 10) * 10 + "m" : (m / 1000).toFixed(m < 10000 ? 1 : 0) + "km");

  function popupHtml(s) {
    return `
      <div class="pop">
        ${s.image ? `<img class="pop-img" src="${esc(s.image)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()" />` : ""}
        <span class="pop-kind">${esc(s.kind)}</span>
        <b class="pop-name">${esc(s.name)}</b>
        ${s.desc ? `<p class="pop-desc">${esc(s.desc)}</p>` : ""}
        ${s.address ? `<p class="pop-addr">${esc(s.address)}</p>` : ""}
        <div class="pop-btns">
          <a class="pop-go" href="${esc(storeLink(s))}" target="_blank" rel="noopener">가게 보기</a>
          <a class="pop-sub" href="${esc(kakaoTo(s))}" target="_blank" rel="noopener">길찾기</a>
          ${s.phone ? `<a class="pop-sub" href="tel:${esc(s.phone.replace(/[^\d+]/g, ""))}">전화</a>` : ""}
        </div>
      </div>`;
  }

  /* ---------- 지도 ---------- */
  const KOREA_CENTER = [36.35, 127.8];
  const map = L.map("map", { zoomControl: true, scrollWheelZoom: true, tap: true }).setView(KOREA_CENTER, 7);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  }).addTo(map);

  let stores = [];
  let markers = {};
  let me = null, meMarker = null;
  const state = { kind: "", q: "", active: "" };

  function visible() {
    const q = state.q.replace(/\s+/g, "").toLowerCase();
    let list = stores.filter((s) =>
      (!state.kind || s.kind === state.kind) &&
      (!q || (s.name + s.address + s.kind + s.desc).replace(/\s+/g, "").toLowerCase().includes(q)));
    if (me) {
      list = list.map((s) => ({ ...s, dist: map.distance([me.lat, me.lng], [s.lat, s.lng]) }));
      list.sort((a, b) => a.dist - b.dist);
    }
    return list;
  }

  function renderKinds() {
    const counts = {};
    stores.forEach((s) => { counts[s.kind] = (counts[s.kind] || 0) + 1; });
    const kinds = Object.keys(counts);
    $("#kinds").hidden = kinds.length < 2;
    $("#kinds").innerHTML = [["", "전체", stores.length], ...kinds.map((k) => [k, `${emojiFor(k)} ${k}`, counts[k]])]
      .map(([k, label, n]) => `<button type="button" class="kind-chip" data-kind="${esc(k)}" aria-pressed="${state.kind === k}">${esc(label)} <small>${n}</small></button>`)
      .join("");
  }

  function render(fit) {
    const list = visible();
    const ids = new Set(list.map((s) => s.id));
    for (const [id, m] of Object.entries(markers)) {
      if (ids.has(id)) { if (!map.hasLayer(m)) m.addTo(map); }
      else map.removeLayer(m);
    }
    $("#store-list").innerHTML = list.length
      ? list.map((s) => `
        <article class="store-card${s.id === state.active ? " active" : ""}" data-id="${s.id}" tabindex="0">
          <span class="sc-emoji" aria-hidden="true">${emojiFor(s.kind)}</span>
          <div class="sc-body">
            <div class="sc-top"><b>${esc(s.name)}</b>${s.dist != null ? `<span class="sc-dist">${fmtKm(s.dist)}</span>` : ""}</div>
            <span class="sc-kind">${esc(s.kind)}</span>
            ${s.desc ? `<p class="sc-desc">${esc(s.desc)}</p>` : ""}
            ${s.address ? `<p class="sc-addr">${esc(s.address)}</p>` : ""}
            <div class="sc-btns">
              <a class="sc-go" href="${esc(storeLink(s))}" target="_blank" rel="noopener">가게 보기</a>
              <a class="sc-sub" href="${esc(kakaoTo(s))}" target="_blank" rel="noopener">길찾기</a>
            </div>
          </div>
        </article>`).join("")
      : `<p class="empty">조건에 맞는 가게가 없어요.</p>`;
    $("#map-sub").textContent = me ? `내 위치에서 가까운 순 · ${list.length}곳` : `핀을 누르면 가게 정보와 링크가 열려요 · ${list.length}곳`;
    if (fit && list.length) {
      const b = L.latLngBounds(list.map((s) => [s.lat, s.lng]));
      if (me) b.extend([me.lat, me.lng]);
      map.fitBounds(b, { padding: [36, 36], maxZoom: 15 });
    }
  }

  function setActive(id, { pan = true, scrollList = false } = {}) {
    const prev = markers[state.active];
    const prevStore = stores.find((x) => x.id === state.active);
    if (prev && prevStore) prev.setIcon(pinIcon(prevStore, false));
    state.active = id;
    const s = stores.find((x) => x.id === id);
    const m = markers[id];
    if (!s || !m) return;
    m.setIcon(pinIcon(s, true));
    m.setZIndexOffset(1000);
    if (pan) map.setView([s.lat, s.lng], Math.max(map.getZoom(), 15), { animate: true });
    m.openPopup();
    document.querySelectorAll(".store-card").forEach((el) => el.classList.toggle("active", el.dataset.id === id));
    if (scrollList) document.querySelector(`.store-card[data-id="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    history.replaceState(null, "", "#s=" + id);
  }

  function load(d) {
    Object.values(markers).forEach((m) => map.removeLayer(m));
    markers = {};
    stores = d.stores;
    stores.forEach((s) => {
      const m = L.marker([s.lat, s.lng], { icon: pinIcon(s, false), title: s.name, riseOnHover: true })
        .bindPopup(popupHtml(s), { maxWidth: 260, minWidth: 220, autoPanPadding: [24, 24] });
      m.on("click", () => setActive(s.id, { pan: false, scrollList: true }));
      markers[s.id] = m;
    });
    if (state.kind && !stores.some((s) => s.kind === state.kind)) state.kind = "";
    renderKinds();
    render(true);
    document.body.dataset.source = d.source;
    if (d.source === "example") $("#map-sub").textContent += " · 지금은 예시 가게예요";
    const hid = (location.hash.match(/s=([\w]+)/) || [])[1];
    if (hid && markers[hid]) setActive(hid, { scrollList: true });
  }

  /* ---------- 이벤트 ---------- */
  $("#kinds").addEventListener("click", (e) => {
    const b = e.target.closest(".kind-chip");
    if (!b) return;
    state.kind = b.dataset.kind;
    renderKinds();
    render(true);
  });

  let qt;
  $("#sq").addEventListener("input", (e) => {
    clearTimeout(qt);
    qt = setTimeout(() => { state.q = e.target.value.trim(); render(true); }, 150);
  });

  $("#store-list").addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    const c = e.target.closest(".store-card");
    if (!c) return;
    setActive(c.dataset.id);
    if (window.matchMedia("(max-width: 860px)").matches) $(".map-box").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("#store-list").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.classList.contains("store-card")) setActive(e.target.dataset.id);
  });

  $("#locate").addEventListener("click", () => {
    if (!navigator.geolocation) return toast("이 브라우저는 위치 기능을 지원하지 않아요");
    const btn = $("#locate");
    btn.disabled = true;
    navigator.geolocation.getCurrentPosition((pos) => {
      btn.disabled = false;
      me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      if (meMarker) map.removeLayer(meMarker);
      meMarker = L.circleMarker([me.lat, me.lng], { radius: 8, color: "#fff", weight: 3, fillColor: "#1d4ed8", fillOpacity: 1 })
        .addTo(map).bindTooltip("내 위치");
      render(false);
      const near = visible().slice(0, 3);
      const b = L.latLngBounds([[me.lat, me.lng], ...near.map((s) => [s.lat, s.lng])]);
      map.fitBounds(b, { padding: [40, 40], maxZoom: 15 });
    }, (err) => {
      btn.disabled = false;
      toast(err.code === 1 ? "위치 권한을 허용해 주세요" : "현재 위치를 찾지 못했어요");
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  });

  window.Stores.loadStores(load);
})();
