/**
 * VN2000 Mobile App (PWA + Capacitor Android APK)
 * Mobile-First Controller: 5 Bottom Tabs, Collapsible Bottom Sheet, Live GPS Tracking,
 * Rear Camera OCR, Interactive Đo đạc, Planning Overlays (KML/KMZ/GeoJSON/JPG-PNG/Tile) & Native Share
 */

(function () {
  'use strict';

  const STORAGE_PROVINCE_KEY = 'vn2000_mob_province_v1';
  const STORAGE_SAVED_KEY = 'vn2000_mob_saved_v1';
  const STORAGE_PLANNING_URLS_KEY = 'vn2000_mob_plan_urls_v1';
  const MAX_CORNERS = 200;

  // Register Service Worker for offline-ready PWA (when served over HTTPS or localhost)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  let deferredInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  const state = {
    activeTab: 'convert', // 'convert' | 'map' | 'measure' | 'planning' | 'saved'
    convertSubTab: 'vn2000',
    province: null,
    zoneWidth: 3,
    lastGeometry: null,
    lastReverseResult: null,
    selectedEdgeIndex: -1,
    savedPlots: [],
    geocodeReqId: 0,

    // Map & Layer state
    mapMode: 'hybrid', // 'hybrid' | 'roadmap'
    mapLayers: {},
    currentTileLayer: null,
    plotLayerGroup: null,
    edgeLabelsGroup: null,
    areaLabelGroup: null,
    cornerMarkersGroup: null,
    frontageHighlightGroup: null,
    savedOverlayGroup: null,
    measureLayerGroup: null,
    reverseMarker: null,

    // Live GPS tracking
    gpsWatchId: null,
    gpsLayer: null,
    gpsCenteredOnce: false,

    // Đo đạc state
    measurePoints: [],
    measureListOpen: false,

    // Planning layers
    planningLayers: [],
    planningOpacity: 0.75,

    // OCR state
    tesseractLoading: null,
    ocrImageDataUrl: null,
    ocrCropNorm: null,
    ocrDragging: false,
    ocrDragStart: null
  };

  const $ = (id) => document.getElementById(id);

  const dom = {
    btnInstallApp: $('btnInstallApp'),
    navItems: document.querySelectorAll('.nav-item'),
    navPlanningBadge: $('navPlanningBadge'),
    navSavedBadge: $('navSavedBadge'),
    subTabs: document.querySelectorAll('.sub-tab'),

    screenConvert: $('screenConvert'),
    screenMap: $('screenMap'),
    screenPlanning: $('screenPlanning'),
    screenSaved: $('screenSaved'),
    panelVn2000: $('panelVn2000'),
    panelWgs84: $('panelWgs84'),

    provinceCombobox: $('provinceCombobox'),
    provinceTrigger: $('provinceTrigger'),
    provinceDisplayName: $('provinceDisplayName'),
    provinceDisplayMeridian: $('provinceDisplayMeridian'),
    provinceDropdown: $('provinceDropdown'),
    provinceSearch: $('provinceSearch'),
    provinceList: $('provinceList'),
    meridianSiblingsBox: $('meridianSiblingsBox'),
    meridianSiblingsTitle: $('meridianSiblingsTitle'),
    meridianSiblingsChips: $('meridianSiblingsChips'),
    zoneRadios: document.querySelectorAll('input[name="zoneWidth"]'),

    cornerCountBadge: $('cornerCountBadge'),
    coordRows: $('coordRows'),
    btnOpenOcr: $('btnOpenOcr'),
    btnAddRow: $('btnAddRow'),
    btnAdd5Rows: $('btnAdd5Rows'),
    btnToggleBulk: $('btnToggleBulk'),
    btnImportCoordFile: $('btnImportCoordFile'),
    coordFileInput: $('coordFileInput'),
    btnSwapXY: $('btnSwapXY'),
    btnClearRows: $('btnClearRows'),
    bulkPanel: $('bulkPanel'),
    bulkTextarea: $('bulkTextarea'),
    btnApplyBulk: $('btnApplyBulk'),
    btnCancelBulk: $('btnCancelBulk'),
    inputAlert: $('inputAlert'),
    btnConvert: $('btnConvert'),

    wgsInput: $('wgsInput'),
    wgsAlert: $('wgsAlert'),
    btnConvertReverse: $('btnConvertReverse'),
    wgsResultBox: $('wgsResultBox'),
    wgsOutX: $('wgsOutX'),
    wgsOutY: $('wgsOutY'),
    btnCopyVn2000: $('btnCopyVn2000'),
    btnReverseGmaps: $('btnReverseGmaps'),

    // Map controls & Bottom Sheet
    btnMapLayerToggle: $('btnMapLayerToggle'),
    btnGpsTrack: $('btnGpsTrack'),
    btnOpenLegendMap: $('btnOpenLegendMap'),
    btnOpenPlanningMap: $('btnOpenPlanningMap'),
    mapPlanningCount: $('mapPlanningCount'),
    btnFitBounds: $('btnFitBounds'),
    opacityControl: $('opacityControl'),
    opacityPercentLabel: $('opacityPercentLabel'),
    planningOpacitySlider: $('planningOpacitySlider'),

    mapBottomSheet: $('mapBottomSheet'),
    sheetHandleBar: $('sheetHandleBar'),
    sheetTitle: $('sheetTitle'),
    sheetAddress: $('sheetAddress'),
    btnToggleSheetExpand: $('btnToggleSheetExpand'),
    btnGmapsDir: $('btnGmapsDir'),
    btnNativeShare: $('btnNativeShare'),
    btnSavePlot: $('btnSavePlot'),
    resultWarn: $('resultWarn'),
    geomSection: $('geomSection'),
    statArea: $('statArea'),
    statPerimeter: $('statPerimeter'),
    statVertices: $('statVertices'),
    areaCompareBox: $('areaCompareBox'),
    soDoAreaInput: $('soDoAreaInput'),
    areaCompareResult: $('areaCompareResult'),
    toggleEdgeLabels: $('toggleEdgeLabels'),
    toggleAreaLabel: $('toggleAreaLabel'),
    toggleCornerNumbers: $('toggleCornerNumbers'),
    toggleSavedOverlay: $('toggleSavedOverlay'),
    coordOutputDecimal: $('coordOutputDecimal'),
    coordOutputDms: $('coordOutputDms'),
    btnCopyCoords: $('btnCopyCoords'),
    btnCopyZalo: $('btnCopyZalo'),
    btnAppleMaps: $('btnAppleMaps'),
    btnExportKml: $('btnExportKml'),
    edgesTableSection: $('edgesTableSection'),
    thEdgeDir: $('thEdgeDir'),
    edgesTableBody: $('edgesTableBody'),

    // Measure overlays
    measureTopDrawer: $('measureTopDrawer'),
    measureSummaryText: $('measureSummaryText'),
    btnToggleMeasureList: $('btnToggleMeasureList'),
    measurePointsScroll: $('measurePointsScroll'),
    measureSubBar: $('measureSubBar'),
    measureBottomBar: $('measureBottomBar'),
    btnMeasureUndo: $('btnMeasureUndo'),
    btnMeasureToVn2000: $('btnMeasureToVn2000'),
    btnMeasureSave: $('btnMeasureSave'),
    btnMeasureReset: $('btnMeasureReset'),

    // Planning screen
    btnOpenLegendSide: $('btnOpenLegendSide'),
    btnPickPlanningFile: $('btnPickPlanningFile'),
    planningFileInput: $('planningFileInput'),
    customLayerName: $('customLayerName'),
    customLayerTypeRadios: document.querySelectorAll('input[name="customLayerType"]'),
    customLayerUrl: $('customLayerUrl'),
    customLayerWmsLayers: $('customLayerWmsLayers'),
    btnAddCustomLayer: $('btnAddCustomLayer'),
    planningLayerList: $('planningLayerList'),
    planningPortalHint: $('planningPortalHint'),
    planningQuickLinks: $('planningQuickLinks'),
    planningProvinceSearch: $('planningProvinceSearch'),
    planningProvinceDir: $('planningProvinceDir'),

    // Saved screen
    savedList: $('savedList'),
    btnBackupSaved: $('btnBackupSaved'),
    btnImportSaved: $('btnImportSaved'),
    importSavedFile: $('importSavedFile'),

    // Modals
    ocrModal: $('ocrModal'),
    btnCloseOcr: $('btnCloseOcr'),
    btnCancelOcr: $('btnCancelOcr'),
    btnOcrCamera: $('btnOcrCamera'),
    btnOcrGallery: $('btnOcrGallery'),
    ocrCameraInput: $('ocrCameraInput'),
    ocrGalleryInput: $('ocrGalleryInput'),
    ocrPreviewWrap: $('ocrPreviewWrap'),
    ocrCropStage: $('ocrCropStage'),
    ocrPreviewImg: $('ocrPreviewImg'),
    ocrCropBox: $('ocrCropBox'),
    btnRunOcrCrop: $('btnRunOcrCrop'),
    btnRunOcrFull: $('btnRunOcrFull'),
    btnResetCrop: $('btnResetCrop'),
    ocrProgress: $('ocrProgress'),
    ocrStatusText: $('ocrStatusText'),
    ocrPercentText: $('ocrPercentText'),
    ocrProgressFill: $('ocrProgressFill'),
    ocrResultWrap: $('ocrResultWrap'),
    ocrFoundSummary: $('ocrFoundSummary'),
    ocrReviewRows: $('ocrReviewRows'),
    btnApplyOcr: $('btnApplyOcr'),

    legendModal: $('legendModal'),
    btnCloseLegend: $('btnCloseLegend'),
    btnDoneLegend: $('btnDoneLegend'),
    legendSearchInput: $('legendSearchInput'),
    legendList: $('legendList'),

    installModal: $('installModal'),
    btnCloseInstall: $('btnCloseInstall'),
    btnDoneInstall: $('btnDoneInstall'),
    toast: $('toast')
  };

  let map = null;
  let toastTimer = null;

  // ===== Utilities =====
  function safeGet(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }
  function safeSet(key, val) {
    try { localStorage.setItem(key, val); } catch (_) {}
  }
  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => dom.toast.classList.remove('show'), 2500);
  }
  function esc(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtVN(num, dec) {
    return Number(num).toLocaleString('vi-VN', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  function copyText(text, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(msg || 'Đã sao chép!'), () => fallbackCopy(text, msg));
    } else {
      fallbackCopy(text, msg);
    }
  }
  function fallbackCopy(text, msg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(msg || 'Đã sao chép!'); } catch (_) {}
    document.body.removeChild(ta);
  }
  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  function gmapsDir(lat, lng) {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(8)},${lng.toFixed(8)}&travelmode=driving`;
  }
  function appleMapsDir(lat, lng) {
    return `https://maps.apple.com/?daddr=${lat.toFixed(8)},${lng.toFixed(8)}&dirflg=d`;
  }

  // ===== Map Init =====
  function initMap() {
    map = L.map('map', {
      center: [14.0583, 108.2772],
      zoom: 6,
      zoomControl: false,
      maxZoom: 22
    });

    state.mapLayers = {
      hybrid: L.tileLayer('https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        subdomains: ['0', '1', '2', '3'],
        maxNativeZoom: 20,
        maxZoom: 22
      }),
      roadmap: L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        subdomains: ['0', '1', '2', '3'],
        maxNativeZoom: 20,
        maxZoom: 22
      })
    };

    state.currentTileLayer = state.mapLayers.hybrid.addTo(map);
    state.savedOverlayGroup = L.layerGroup();
    state.plotLayerGroup = L.layerGroup().addTo(map);
    state.frontageHighlightGroup = L.layerGroup().addTo(map);
    state.edgeLabelsGroup = L.layerGroup().addTo(map);
    state.areaLabelGroup = L.layerGroup().addTo(map);
    state.cornerMarkersGroup = L.layerGroup().addTo(map);
    state.measureLayerGroup = L.layerGroup().addTo(map);

    map.on('click', (e) => {
      if (state.activeTab === 'measure') {
        state.measurePoints.push({ lat: e.latlng.lat, lng: e.latlng.lng });
        renderMeasure();
        return;
      }
      // In Map mode, tap to inspect VN-2000 coordinate if no bottom sheet blocked it
      if (state.activeTab === 'map' && state.convertSubTab === 'wgs84') {
        dom.wgsInput.value = `${e.latlng.lat.toFixed(8)}, ${e.latlng.lng.toFixed(8)}`;
        handleReverseConvert(false);
      }
    });
  }

  // ===== Live High-Accuracy GPS Tracking (Walk onto Land Plot!) =====
  function toggleGpsTracking() {
    if (!navigator.geolocation) {
      showToast('Thiết bị không hỗ trợ định vị GPS');
      return;
    }
    if (state.gpsWatchId !== null) {
      navigator.geolocation.clearWatch(state.gpsWatchId);
      state.gpsWatchId = null;
      if (state.gpsLayer) {
        map.removeLayer(state.gpsLayer);
        state.gpsLayer = null;
      }
      dom.btnGpsTrack.classList.remove('gps-tracking');
      dom.btnGpsTrack.textContent = '📍 GPS';
      showToast('Đã tắt theo dõi GPS');
      return;
    }

    state.gpsCenteredOnce = false;
    dom.btnGpsTrack.classList.add('gps-tracking');
    dom.btnGpsTrack.textContent = '🟢 Đang định vị...';
    showToast('Đang lấy tọa độ GPS chính xác cao...');

    state.gpsWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        dom.btnGpsTrack.textContent = `🟢 GPS (±${Math.round(accuracy)}m)`;
        if (state.gpsLayer) map.removeLayer(state.gpsLayer);
        state.gpsLayer = L.layerGroup([
          L.circle([latitude, longitude], {
            radius: Math.min(accuracy, 150),
            color: '#2563eb',
            fillColor: '#60a5fa',
            fillOpacity: 0.2,
            weight: 1.5
          }),
          L.circleMarker([latitude, longitude], {
            radius: 7,
            color: '#ffffff',
            weight: 3,
            fillColor: '#2563eb',
            fillOpacity: 1
          }).bindPopup(`Vị trí của bạn (±${Math.round(accuracy)}m)`)
        ]).addTo(map);

        if (!state.gpsCenteredOnce) {
          state.gpsCenteredOnce = true;
          map.setView([latitude, longitude], Math.max(map.getZoom(), 18), { animate: true });
        }
      },
      () => {
        showToast('Không lấy được GPS — hãy bật Vị trí trên điện thoại');
        if (state.gpsWatchId !== null) {
          navigator.geolocation.clearWatch(state.gpsWatchId);
          state.gpsWatchId = null;
        }
        dom.btnGpsTrack.classList.remove('gps-tracking');
        dom.btnGpsTrack.textContent = '📍 GPS';
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );
  }

  // ===== Navigation (5 Bottom Tabs) =====
  function switchTab(tab) {
    state.activeTab = tab;
    dom.navItems.forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tab));

    dom.screenConvert.classList.toggle('hidden', tab !== 'convert');
    dom.screenPlanning.classList.toggle('hidden', tab !== 'planning');
    dom.screenSaved.classList.toggle('hidden', tab !== 'saved');

    const isMapVisible = tab === 'map' || tab === 'measure';
    dom.screenMap.classList.toggle('active', isMapVisible);

    // Toggle Measure vs Plot Bottom Sheet overlays on the map
    const isMeasure = tab === 'measure';
    dom.measureTopDrawer.classList.toggle('hidden', !isMeasure);
    dom.measureSubBar.classList.toggle('hidden', !isMeasure);
    dom.measureBottomBar.classList.toggle('hidden', !isMeasure);
    dom.mapBottomSheet.classList.toggle('hidden', isMeasure || !state.lastGeometry);

    if (isMapVisible) {
      setTimeout(() => map.invalidateSize(), 60);
    }
    if (tab === 'planning') {
      renderPlanningPortals();
    }
    if (isMeasure) {
      renderMeasure();
    }
  }

  function switchSubTab(sub) {
    state.convertSubTab = sub;
    dom.subTabs.forEach((b) => b.classList.toggle('active', b.dataset.subtab === sub));
    dom.panelVn2000.classList.toggle('hidden', sub !== 'vn2000');
    dom.panelWgs84.classList.toggle('hidden', sub !== 'wgs84');
  }

  // ===== Province Selector =====
  function initProvince() {
    const savedId = safeGet(STORAGE_PROVINCE_KEY);
    const initial = VN2000.PROVINCES.find((p) => p.id === savedId) || VN2000.PROVINCES[0];
    selectProvince(initial, false);

    dom.provinceTrigger.addEventListener('click', () => {
      const open = !dom.provinceDropdown.classList.contains('open');
      dom.provinceDropdown.classList.toggle('open', open);
      dom.provinceTrigger.classList.toggle('open', open);
      if (open) {
        dom.provinceSearch.value = '';
        renderProvinceList('');
        setTimeout(() => dom.provinceSearch.focus(), 40);
      }
    });

    dom.provinceSearch.addEventListener('input', () => renderProvinceList(dom.provinceSearch.value));
    document.addEventListener('click', (e) => {
      if (!dom.provinceCombobox.contains(e.target)) {
        dom.provinceDropdown.classList.remove('open');
        dom.provinceTrigger.classList.remove('open');
      }
    });

    dom.zoneRadios.forEach((r) => {
      r.addEventListener('change', () => {
        state.zoneWidth = Number(r.value) === 6 ? 6 : 3;
        updateProvinceDisplay();
      });
    });
  }

  function renderProvinceList(query) {
    const q = VN2000.removeVietnameseTones(query);
    const list = VN2000.PROVINCES.filter((p) => {
      if (!q) return true;
      return VN2000.removeVietnameseTones(
        `${p.newProvince} ${p.shortLabel} ${p.name} ${p.note} ${p.aliases} ${p.lon0}`
      ).includes(q);
    });
    dom.provinceList.innerHTML =
      list.length === 0
        ? '<div class="empty-state">Không tìm thấy tỉnh/thành</div>'
        : list
            .map(
              (p) => `
          <button type="button" class="province-item ${state.province && state.province.id === p.id ? 'selected' : ''}" data-id="${p.id}">
            <div>
              <span class="province-item-name">${esc(p.name)}</span>
              <span class="province-item-note">${esc(p.note || p.region)}</span>
            </div>
            <span class="province-item-meridian mono">${p.lon0}°</span>
          </button>`
            )
            .join('');

    dom.provinceList.querySelectorAll('.province-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = VN2000.PROVINCES.find((p) => p.id === btn.dataset.id);
        if (found) {
          selectProvince(found, true);
          dom.provinceDropdown.classList.remove('open');
          dom.provinceTrigger.classList.remove('open');
        }
      });
    });
  }

  function selectProvince(prov, persist) {
    state.province = prov;
    if (persist) safeSet(STORAGE_PROVINCE_KEY, prov.id);
    updateProvinceDisplay();
    renderSiblings();
    renderPlanningPortals();
  }

  function updateProvinceDisplay() {
    if (!state.province) return;
    dom.provinceDisplayName.textContent = state.province.name;
    dom.provinceDisplayMeridian.textContent = `KTT: ${VN2000.formatMeridian(state.province.lon0)} (${state.province.lon0}°) • Múi ${state.zoneWidth}°`;
  }

  function renderSiblings() {
    const siblings = VN2000.PROVINCES.filter((p) => p.newProvince === state.province.newProvince);
    const uniq = new Set(siblings.map((p) => p.lon0));
    if (uniq.size < 2) {
      dom.meridianSiblingsBox.classList.add('hidden');
      return;
    }
    dom.meridianSiblingsBox.classList.remove('hidden');
    dom.meridianSiblingsTitle.innerHTML = `<strong>${esc(state.province.newProvince)}</strong> có <strong>${uniq.size} kinh tuyến trục</strong> (chạm để đổi nhanh nếu lệch vị trí):`;
    dom.meridianSiblingsChips.innerHTML = siblings
      .map(
        (p) => `<button type="button" class="sibling-chip ${p.id === state.province.id ? 'active' : ''}" data-id="${p.id}">${esc(p.shortLabel)} • ${p.lon0}°</button>`
      )
      .join('');
    dom.meridianSiblingsChips.querySelectorAll('.sibling-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = VN2000.PROVINCES.find((p) => p.id === btn.dataset.id);
        if (target && target.id !== state.province.id) {
          selectProvince(target, true);
          showToast(`Đã chuyển sang ${target.shortLabel} (${target.lon0}°)`);
        }
      });
    });
  }

  // ===== Coordinate Table (up to 200 corners + insert row anywhere) =====
  function createCoordRow(xVal, yVal) {
    const row = document.createElement('div');
    row.className = 'coord-row';
    row.innerHTML = `
      <span class="row-idx">1</span>
      <input type="text" inputmode="decimal" class="coord-input input-x" placeholder="X (m)" value="${esc(xVal || '')}" />
      <input type="text" inputmode="decimal" class="coord-input input-y" placeholder="Y (m)" value="${esc(yVal || '')}" />
      <div class="row-actions">
        <button type="button" class="row-insert-btn" title="Chèn góc bên dưới">+</button>
        <button type="button" class="row-del-btn" title="Xóa góc">&times;</button>
      </div>
    `;
    row.querySelector('.row-insert-btn').addEventListener('click', () => {
      if (dom.coordRows.children.length >= MAX_CORNERS) {
        showToast(`Tối đa ${MAX_CORNERS} góc ranh`);
        return;
      }
      const nr = createCoordRow('', '');
      row.insertAdjacentElement('afterend', nr);
      renumberRows();
      nr.querySelector('.input-x').focus();
    });
    row.querySelector('.row-del-btn').addEventListener('click', () => {
      if (dom.coordRows.children.length <= 1) {
        row.querySelector('.input-x').value = '';
        row.querySelector('.input-y').value = '';
      } else {
        row.remove();
        renumberRows();
      }
      updateCornerBadge();
    });
    row.querySelectorAll('.coord-input').forEach((inp) => {
      inp.addEventListener('input', () => {
        inp.classList.remove('invalid', 'outlier');
        dom.inputAlert.classList.remove('show');
        updateCornerBadge();
      });
    });
    return row;
  }

  function renumberRows() {
    Array.from(dom.coordRows.children).forEach((r, i) => (r.querySelector('.row-idx').textContent = String(i + 1)));
    updateCornerBadge();
  }

  function updateCornerBadge() {
    let filled = 0;
    Array.from(dom.coordRows.children).forEach((r) => {
      if (r.querySelector('.input-x').value.trim() || r.querySelector('.input-y').value.trim()) filled++;
    });
    dom.cornerCountBadge.textContent = `${filled} / ${MAX_CORNERS}`;
  }

  function setTableCoords(pairs) {
    dom.coordRows.innerHTML = '';
    let list = pairs && pairs.length > 0 ? pairs : [{ x: '', y: '' }, { x: '', y: '' }, { x: '', y: '' }, { x: '', y: '' }];
    if (list.length > MAX_CORNERS) list = list.slice(0, MAX_CORNERS);
    const frag = document.createDocumentFragment();
    list.forEach((p) => frag.appendChild(createCoordRow(p.x, p.y)));
    dom.coordRows.appendChild(frag);
    renumberRows();
  }

  function addEmptyRows(n) {
    const can = Math.min(n, MAX_CORNERS - dom.coordRows.children.length);
    if (can <= 0) {
      showToast(`Đã đạt tối đa ${MAX_CORNERS} góc`);
      return;
    }
    const frag = document.createDocumentFragment();
    let first = null;
    for (let i = 0; i < can; i++) {
      const r = createCoordRow('', '');
      if (!first) first = r;
      frag.appendChild(r);
    }
    dom.coordRows.appendChild(frag);
    renumberRows();
    dom.coordRows.scrollTop = dom.coordRows.scrollHeight;
    if (first) first.querySelector('.input-x').focus();
  }

  function readTableCoords() {
    const points = [];
    const filledRowEls = [];
    let hasError = false;
    Array.from(dom.coordRows.children).forEach((row) => {
      const ix = row.querySelector('.input-x');
      const iy = row.querySelector('.input-y');
      const rx = ix.value.trim();
      const ry = iy.value.trim();
      ix.classList.remove('invalid', 'outlier');
      iy.classList.remove('invalid', 'outlier');
      if (!rx && !ry) return;
      const x = VN2000.parseCoordNumber(rx);
      const y = VN2000.parseCoordNumber(ry);
      if (!Number.isFinite(x)) { ix.classList.add('invalid'); hasError = true; }
      if (!Number.isFinite(y)) { iy.classList.add('invalid'); hasError = true; }
      if (Number.isFinite(x) && Number.isFinite(y)) {
        points.push({ x, y });
        filledRowEls.push(row);
      }
    });
    return { points, filledRowEls, hasError };
  }

  // ===== Convert & Draw Plot on Map + Bottom Sheet =====
  function handleConvert(openMap) {
    dom.inputAlert.classList.remove('show');
    dom.resultWarn.classList.remove('show');
    state.selectedEdgeIndex = -1;
    state.frontageHighlightGroup.clearLayers();

    const { points, filledRowEls, hasError } = readTableCoords();
    if (hasError) {
      dom.inputAlert.className = 'alert alert-error show';
      dom.inputAlert.textContent = 'Một số ô tọa độ sai định dạng số (viền đỏ). Vui lòng kiểm tra lại.';
      return;
    }
    if (points.length === 0) {
      dom.inputAlert.className = 'alert alert-error show';
      dom.inputAlert.textContent = 'Vui lòng nhập ít nhất 1 góc tọa độ (X, Y).';
      return;
    }

    const converted = points.map((p) => {
      const wgs = VN2000.vn2000ToWgs84(p.x, p.y, state.province.lon0, state.zoneWidth);
      return { x: p.x, y: p.y, lat: wgs.lat, lng: wgs.lng };
    });

    const geom = VN2000.computePlotGeometry(converted, state.province.lon0, state.zoneWidth);
    geom.outliers = VN2000.findOutlierCorners(geom.points);
    if (geom.outliers.length > 0) {
      geom.outliers.forEach((o) => {
        const r = filledRowEls[o.index - 1];
        if (r) {
          r.querySelector('.input-x').classList.add('outlier');
          r.querySelector('.input-y').classList.add('outlier');
        }
      });
    }

    state.lastGeometry = geom;
    renderBottomSheet(geom);
    renderPlotOnMap(geom);
    renderPlanningPortals();

    if (openMap) {
      dom.mapBottomSheet.classList.add('peek');
      dom.btnToggleSheetExpand.textContent = 'Chi tiết ⌃';
      switchTab('map');
    }
  }

  async function lookupPlotAddress(lat, lng) {
    const reqId = ++state.geocodeReqId;
    dom.sheetAddress.textContent = 'Đang tra cứu địa chỉ hành chính...';
    const info = await VN2000Planning.reverseGeocodeVN(lat, lng);
    if (reqId !== state.geocodeReqId) return;
    if (info && info.shortText) {
      dom.sheetAddress.textContent = `${info.shortText} (${state.province.newProvince})`;
    } else {
      dom.sheetAddress.textContent = state.province.name;
    }
  }

  function renderBottomSheet(geom) {
    dom.mapBottomSheet.classList.remove('hidden');
    const c = geom.centroidWgs84;

    if (geom.count >= 3) {
      dom.sheetTitle.textContent = `Lô đất ${fmtVN(geom.areaM2, 1)} m² (${geom.count} góc)`;
    } else if (geom.count === 2) {
      dom.sheetTitle.textContent = `Cạnh ranh dài ${geom.perimeterM.toFixed(2)} m`;
    } else {
      dom.sheetTitle.textContent = `Vị trí 1 góc ranh (${state.province.shortLabel})`;
    }

    dom.btnGmapsDir.href = gmapsDir(c.lat, c.lng);
    dom.btnAppleMaps.href = appleMapsDir(c.lat, c.lng);
    dom.coordOutputDecimal.textContent = `${c.lat.toFixed(8)}, ${c.lng.toFixed(8)}`;
    dom.coordOutputDms.textContent = `${VN2000.formatDMS(c.lat, true)}  ${VN2000.formatDMS(c.lng, false)}`;
    lookupPlotAddress(c.lat, c.lng);

    const warns = [];
    if (VN2000.isLikelySwappedXY(geom.points)) {
      warns.push('⚠️ X và Y có thể bị nhập ngược — hãy quay lại bấm nút X↔Y.');
    }
    if (geom.outliers && geom.outliers.length > 0) {
      warns.push(`⚠️ Nghi ngờ sai chữ số tại ${geom.outliers.map((o) => `Góc ${o.index}`).join(', ')} (lệch bất thường).`);
    }
    if (geom.selfIntersecting) {
      warns.push('⚠️ Các cạnh đa giác đang cắt chéo nhau — kiểm tra thứ tự các góc.');
    }
    if (warns.length > 0) {
      dom.resultWarn.innerHTML = warns.join('<br/>');
      dom.resultWarn.className = 'alert alert-warn show';
    }

    if (geom.count >= 2) {
      dom.geomSection.classList.remove('hidden');
      dom.edgesTableSection.classList.remove('hidden');
      dom.statArea.textContent = geom.count >= 3 ? `${fmtVN(geom.areaM2, 1)} m²` : '—';
      dom.statPerimeter.textContent = `${fmtVN(geom.perimeterM, 1)} m`;
      dom.statVertices.textContent = `${geom.count}`;
      dom.areaCompareBox.classList.toggle('hidden', geom.count < 3);
      dom.thEdgeDir.textContent = geom.count >= 3 ? 'Hướng mặt tiền' : 'Hướng cạnh';
      updateAreaCompare();

      dom.edgesTableBody.innerHTML = geom.edges
        .map((e, idx) => {
          const dir = geom.count >= 3 ? `${esc(e.outwardDirection)} (${e.outwardAzimuthDeg.toFixed(0)}°)` : `${esc(e.direction)} (${e.azimuthDeg.toFixed(0)}°)`;
          return `<tr data-idx="${idx}"><td class="mono"><strong>${e.from}→${e.to}</strong></td><td>${dir}</td><td class="mono" style="text-align:right;font-weight:700;">${e.lengthM.toFixed(2)} m</td></tr>`;
        })
        .join('');

      if (geom.count >= 3) {
        dom.edgesTableBody.querySelectorAll('tr').forEach((tr) => {
          tr.addEventListener('click', () => highlightFrontage(Number(tr.dataset.idx)));
        });
      }
    } else {
      dom.geomSection.classList.add('hidden');
      dom.edgesTableSection.classList.add('hidden');
    }
  }

  function updateAreaCompare() {
    if (!state.lastGeometry || state.lastGeometry.count < 3) return;
    const raw = dom.soDoAreaInput.value.trim();
    if (!raw) { dom.areaCompareResult.classList.add('hidden'); return; }
    const target = VN2000.parseCoordNumber(raw);
    if (!Number.isFinite(target) || target <= 0) { dom.areaCompareResult.classList.add('hidden'); return; }
    const rawDiff = state.lastGeometry.areaM2 - target;
    const diff = Math.abs(rawDiff) < 0.005 ? 0 : rawDiff;
    const pct = (Math.abs(diff) / target) * 100;
    const sign = diff > 0 ? '+' : '';
    dom.areaCompareResult.classList.remove('hidden', 'match', 'warn', 'mismatch');
    if (Math.abs(diff) <= 0.3 || pct <= 0.5) {
      dom.areaCompareResult.classList.add('match');
      dom.areaCompareResult.textContent = diff === 0 ? 'Khớp tuyệt đối!' : `Khớp (${sign}${diff.toFixed(2)} m²)`;
    } else if (pct <= 3) {
      dom.areaCompareResult.classList.add('warn');
      dom.areaCompareResult.textContent = `Lệch ${sign}${diff.toFixed(2)} m² (${pct.toFixed(1)}%)`;
    } else {
      dom.areaCompareResult.classList.add('mismatch');
      dom.areaCompareResult.textContent = `Lệch lớn ${sign}${diff.toFixed(2)} m²`;
    }
  }

  function highlightFrontage(idx) {
    state.frontageHighlightGroup.clearLayers();
    if (state.selectedEdgeIndex === idx) {
      state.selectedEdgeIndex = -1;
      dom.edgesTableBody.querySelectorAll('tr').forEach((r) => r.classList.remove('edge-selected'));
      return;
    }
    const g = state.lastGeometry;
    if (!g || g.count < 3 || !g.edges[idx]) return;
    state.selectedEdgeIndex = idx;
    dom.edgesTableBody.querySelectorAll('tr').forEach((r, i) => r.classList.toggle('edge-selected', i === idx));

    const edge = g.edges[idx];
    const p1 = g.points[edge.from - 1];
    const p2 = g.points[edge.to - 1];
    L.polyline([[p1.lat, p1.lng], [p2.lat, p2.lng]], { color: '#ea580c', weight: 6 }).addTo(state.frontageHighlightGroup);

    const outRad = (edge.outwardAzimuthDeg * Math.PI) / 180;
    const len = Math.max(4, Math.min(18, edge.lengthM * 0.45));
    const tipWgs = VN2000.vn2000ToWgs84((p1.x + p2.x) / 2 + Math.cos(outRad) * len, (p1.y + p2.y) / 2 + Math.sin(outRad) * len, state.province.lon0, state.zoneWidth);
    L.polyline([[edge.midLat, edge.midLng], [tipWgs.lat, tipWgs.lng]], { color: '#ea580c', weight: 3.5, dashArray: '4 4' }).addTo(state.frontageHighlightGroup);
    L.marker([tipWgs.lat, tipWgs.lng], {
      icon: L.divIcon({ className: 'area-label-icon', iconSize: [0, 0], html: `<div class="frontage-pill">Mặt tiền: ${esc(edge.outwardDirection)} (${edge.outwardAzimuthDeg.toFixed(0)}°)</div>` }),
      interactive: false
    }).addTo(state.frontageHighlightGroup);
    // Keep the frontage badge comfortably inside the phone viewport
    map.panInside([tipWgs.lat, tipWgs.lng], { paddingTopLeft: [90, 72], paddingBottomRight: [90, 195] });
    // Collapse bottom sheet to peek so user sees the frontage arrow on map!
    dom.mapBottomSheet.classList.add('peek');
    dom.btnToggleSheetExpand.textContent = 'Chi tiết ⌃';
  }

  function renderPlotOnMap(geom) {
    state.plotLayerGroup.clearLayers();
    state.edgeLabelsGroup.clearLayers();
    state.areaLabelGroup.clearLayers();
    state.cornerMarkersGroup.clearLayers();
    state.frontageHighlightGroup.clearLayers();
    if (!geom || geom.count === 0) return;

    const latLngs = geom.points.map((p) => [p.lat, p.lng]);
    if (geom.count === 1) {
      const p = geom.points[0];
      const pinIcon = L.divIcon({
        className: 'single-pin-icon',
        iconSize: [34, 44],
        iconAnchor: [17, 42],
        html: `<svg width="34" height="44" viewBox="0 0 34 44" fill="none"><path d="M17 2C8.716 2 2 8.716 2 17c0 10.5 15 25 15 25s15-14.5 15-25C32 8.716 25.284 2 17 2z" fill="#ef4444" stroke="#fff" stroke-width="2.5"/><circle cx="17" cy="17" r="5.5" fill="#fff"/></svg>`
      });
      L.marker([p.lat, p.lng], { icon: pinIcon }).addTo(state.plotLayerGroup);
      map.setView([p.lat, p.lng], 19, { animate: true });
      return;
    }

    if (geom.count === 2) {
      L.polyline(latLngs, { color: '#2563eb', weight: 4 }).addTo(state.plotLayerGroup);
    } else {
      L.polygon(latLngs, { color: '#2563eb', weight: 3.5, fillColor: '#38bdf8', fillOpacity: 0.28 }).addTo(state.plotLayerGroup);
    }

    const many = geom.count > 25;
    geom.points.forEach((p, idx) => {
      const popup = `<div style="font-size:12px;"><strong>Góc ${idx + 1}</strong><br/>X: ${p.x.toFixed(2)}<br/>Y: ${p.y.toFixed(2)}</div>`;
      if (many) {
        L.circleMarker([p.lat, p.lng], { radius: 4.5, color: '#fff', weight: 1.5, fillColor: '#2563eb', fillOpacity: 1 }).bindPopup(popup).addTo(state.cornerMarkersGroup);
      } else {
        L.marker([p.lat, p.lng], {
          icon: L.divIcon({ className: 'corner-marker-icon', iconSize: [20, 20], iconAnchor: [10, 10], html: `<div class="corner-badge">${idx + 1}</div>` })
        }).bindPopup(popup).addTo(state.cornerMarkersGroup);
      }
    });

    const minLabelM = geom.count > 40 ? 2.5 : 0;
    geom.edges.forEach((edge) => {
      if (edge.lengthM < minLabelM) return;
      let ox = 0, oy = 0;
      if (geom.count >= 3 && geom.centroidWgs84) {
        const dLat = edge.midLat - geom.centroidWgs84.lat;
        const dLng = edge.midLng - geom.centroidWgs84.lng;
        const d = Math.hypot(dLat, dLng);
        if (d > 1e-12) { ox = (dLng / d) * 14; oy = (-dLat / d) * 14; }
      }
      L.marker([edge.midLat, edge.midLng], {
        icon: L.divIcon({ className: 'edge-label-icon', iconSize: [0, 0], html: `<div class="edge-label-pill mono" style="transform:translate(calc(-50% + ${ox.toFixed(1)}px), calc(-50% + ${oy.toFixed(1)}px));">${edge.lengthM.toFixed(2)} m</div>` }),
        interactive: false
      }).addTo(state.edgeLabelsGroup);
    });

    if (geom.count >= 3 && geom.centroidWgs84) {
      const txt = geom.areaM2 >= 10000 ? `${fmtVN(geom.areaM2, 1)} m² (${(geom.areaM2 / 10000).toFixed(2)} ha)` : `${fmtVN(geom.areaM2, 1)} m²`;
      L.marker([geom.centroidWgs84.lat, geom.centroidWgs84.lng], {
        icon: L.divIcon({ className: 'area-label-icon', iconSize: [0, 0], html: `<div class="area-label-pill mono">${txt}</div>` }),
        interactive: false
      }).addTo(state.areaLabelGroup);
    }

    syncOverlayToggles();
    fitPlotBounds();
  }

  function syncOverlayToggles() {
    const sync = (chk, grp) => {
      if (chk.checked) { if (!map.hasLayer(grp)) grp.addTo(map); }
      else if (map.hasLayer(grp)) map.removeLayer(grp);
    };
    sync(dom.toggleEdgeLabels, state.edgeLabelsGroup);
    sync(dom.toggleAreaLabel, state.areaLabelGroup);
    sync(dom.toggleCornerNumbers, state.cornerMarkersGroup);
    if (dom.toggleSavedOverlay.checked) {
      renderSavedOverlay();
      if (!map.hasLayer(state.savedOverlayGroup)) state.savedOverlayGroup.addTo(map);
    } else if (map.hasLayer(state.savedOverlayGroup)) {
      map.removeLayer(state.savedOverlayGroup);
    }
  }

  function fitPlotBounds() {
    if (!state.lastGeometry || state.lastGeometry.count === 0) {
      showToast('Chưa có lô đất nào trên bản đồ');
      return;
    }
    if (state.lastGeometry.count === 1) {
      const p = state.lastGeometry.points[0];
      map.setView([p.lat, p.lng], 19, { animate: true });
      return;
    }
    const b = L.latLngBounds(state.lastGeometry.points.map((p) => [p.lat, p.lng]));
    map.fitBounds(b, { paddingTopLeft: [56, 72], paddingBottomRight: [56, 195], maxZoom: 21, animate: true });
  }

  // ===== Reverse Convert (WGS84 -> VN2000) =====
  function handleReverseConvert(openMap) {
    dom.wgsAlert.classList.remove('show');
    const parts = dom.wgsInput.value.trim().split(/[,\s;|]+/).filter(Boolean);
    if (parts.length < 2) {
      dom.wgsAlert.textContent = 'Nhập dạng Vĩ độ, Kinh độ (vd: 10.30088975, 103.91818497)';
      dom.wgsAlert.classList.add('show');
      return;
    }
    const lat = Number(parts[0]), lng = Number(parts[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      dom.wgsAlert.textContent = 'Tọa độ Vĩ độ / Kinh độ không hợp lệ.';
      dom.wgsAlert.classList.add('show');
      return;
    }
    const vn = VN2000.wgs84ToVn2000(lat, lng, state.province.lon0, state.zoneWidth);
    state.lastReverseResult = { lat, lng, x: vn.x, y: vn.y };
    dom.wgsOutX.textContent = `X: ${vn.x.toFixed(2)} m`;
    dom.wgsOutY.textContent = `Y: ${vn.y.toFixed(2)} m`;
    dom.btnReverseGmaps.href = gmapsDir(lat, lng);
    dom.wgsResultBox.classList.remove('hidden');

    if (state.reverseMarker) map.removeLayer(state.reverseMarker);
    const revIcon = L.divIcon({
      className: 'single-pin-icon',
      iconSize: [34, 44],
      iconAnchor: [17, 42],
      html: `<svg width="34" height="44" viewBox="0 0 34 44" fill="none"><path d="M17 2C8.716 2 2 8.716 2 17c0 10.5 15 25 15 25s15-14.5 15-25C32 8.716 25.284 2 17 2z" fill="#2563eb" stroke="#fff" stroke-width="2.5"/><circle cx="17" cy="17" r="5.5" fill="#fff"/></svg>`
    });
    state.reverseMarker = L.marker([lat, lng], { icon: revIcon })
      .addTo(map)
      .bindPopup(`<strong>VN-2000 (${esc(state.province.shortLabel)})</strong><br/>X: ${vn.x.toFixed(2)} m<br/>Y: ${vn.y.toFixed(2)} m`);
    map.setView([lat, lng], 18, { animate: true });
    if (openMap) switchTab('map');
  }

  // ===== ĐO ĐẠC Mode (Full-Screen Map Measurement) =====
  function renderMeasure() {
    state.measureLayerGroup.clearLayers();
    const pts = state.measurePoints;
    const n = pts.length;

    let dist = 0;
    const edgeCount = n >= 3 ? n : n === 2 ? 1 : 0;
    for (let i = 0; i < edgeCount; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      dist += VN2000.haversineDistanceM(a.lat, a.lng, b.lat, b.lng);
    }
    const area = n >= 3 ? VN2000.geodesicAreaM2(pts) : 0;

    dom.btnToggleMeasureList.textContent = `Danh sách (${n})`;
    if (n === 0) {
      dom.measureSummaryText.textContent = 'Chạm bản đồ để chấm điểm đo...';
    } else if (n === 1) {
      dom.measureSummaryText.textContent = 'Đã chấm điểm 1 — chạm điểm tiếp theo';
    } else if (n === 2) {
      dom.measureSummaryText.textContent = `Dài: ${dist >= 1000 ? (dist / 1000).toFixed(2) + ' km' : dist.toFixed(1) + ' m'}`;
    } else {
      const aStr = area >= 10000 ? `${(area / 10000).toFixed(2)} ha` : `${fmtVN(area, 1)} m²`;
      const dStr = dist >= 1000 ? `${(dist / 1000).toFixed(2)} km` : `${dist.toFixed(1)} m`;
      dom.measureSummaryText.textContent = `DT: ${aStr} • CV: ${dStr}`;
    }

    dom.measurePointsScroll.innerHTML =
      n === 0
        ? '<div style="font-size:12px;color:#64748b;text-align:center;padding:8px;">Chưa có điểm đo nào</div>'
        : pts
            .map((p, i) => {
              const vn = VN2000.wgs84ToVn2000(p.lat, p.lng, state.province.lon0, state.zoneWidth);
              return `<div class="measure-pt-item"><span class="measure-pt-badge">${i + 1}</span><div class="mono" style="flex:1;font-size:11px;line-height:1.35;"><div><strong>${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}</strong></div><div style="color:#64748b;">X=${vn.x.toFixed(2)}, Y=${vn.y.toFixed(2)}</div></div><button type="button" class="row-del-btn btn-del-m" data-idx="${i}" style="height:26px;">&times;</button></div>`;
            })
            .join('');

    dom.measurePointsScroll.querySelectorAll('.btn-del-m').forEach((b) => {
      b.addEventListener('click', () => {
        state.measurePoints.splice(Number(b.dataset.idx), 1);
        renderMeasure();
      });
    });

    if (n === 0) return;

    const latLngs = pts.map((p) => [p.lat, p.lng]);
    if (n >= 3) {
      L.polygon(latLngs, { color: '#dc2626', weight: 3, fillColor: '#ef4444', fillOpacity: 0.25 }).addTo(state.measureLayerGroup);
    } else if (n === 2) {
      L.polyline(latLngs, { color: '#dc2626', weight: 3 }).addTo(state.measureLayerGroup);
    }

    pts.forEach((p, idx) => {
      const m = L.marker([p.lat, p.lng], {
        draggable: true,
        icon: L.divIcon({ className: 'corner-marker-icon', iconSize: [24, 24], iconAnchor: [12, 12], html: `<div class="measure-vertex-dot">${idx + 1}</div>` })
      }).addTo(state.measureLayerGroup);
      m.on('dragend', () => {
        const ll = m.getLatLng();
        state.measurePoints[idx] = { lat: ll.lat, lng: ll.lng };
        renderMeasure();
      });
    });

    for (let i = 0; i < edgeCount; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const d = VN2000.haversineDistanceM(a.lat, a.lng, b.lat, b.lng);
      const lbl = d >= 1000 ? `${(d / 1000).toFixed(2)} km` : `${d.toFixed(1)} m`;
      L.marker([(a.lat + b.lat) / 2, (a.lng + b.lng) / 2], {
        icon: L.divIcon({ className: 'edge-label-icon', iconSize: [0, 0], html: `<div class="measure-edge-pill mono">${lbl}</div>` }),
        interactive: false
      }).addTo(state.measureLayerGroup);
    }
  }

  // ===== Saved Plots =====
  function loadSaved() {
    try { state.savedPlots = JSON.parse(safeGet(STORAGE_SAVED_KEY) || '[]'); } catch (_) { state.savedPlots = []; }
    renderSaved();
  }
  function persistSaved() {
    safeSet(STORAGE_SAVED_KEY, JSON.stringify(state.savedPlots));
    renderSaved();
    if (dom.toggleSavedOverlay.checked) renderSavedOverlay();
  }
  function savePlotRecord(name, geom) {
    state.savedPlots.unshift({
      id: Date.now().toString(36),
      name: name.trim(),
      provinceId: state.province.id,
      provinceName: state.province.name,
      zoneWidth: state.zoneWidth,
      points: geom.points.map((p) => ({ x: p.x, y: p.y })),
      areaM2: geom.areaM2,
      center: geom.centroidWgs84,
      createdAt: new Date().toLocaleString('vi-VN')
    });
    persistSaved();
    showToast('Đã lưu vào danh sách Đã lưu!');
  }

  function renderSaved() {
    const n = state.savedPlots.length;
    dom.navSavedBadge.textContent = String(n);
    dom.navSavedBadge.dataset.count = String(n);
    if (n === 0) {
      dom.savedList.innerHTML = '<div class="empty-state">Chưa có lô đất nào được lưu.<br/>Chạm nút 💾 trên bản đồ để lưu lại.</div>';
      return;
    }
    dom.savedList.innerHTML = state.savedPlots
      .map((item) => {
        const meta = item.points.length >= 3 ? `${item.provinceName} • ${item.points.length} góc • ${fmtVN(item.areaM2, 1)} m²` : `${item.provinceName} • ${item.points.length} góc`;
        const dir = item.center ? gmapsDir(item.center.lat, item.center.lng) : '#';
        return `<div class="saved-item"><div><div style="font-size:14px;font-weight:800;">${esc(item.name)}</div><div style="font-size:12px;color:#64748b;margin-top:2px;">${esc(meta)}</div></div><div class="table-toolbar" style="margin-top:0;"><button type="button" class="btn btn-sm btn-primary btn-open-s" data-id="${item.id}">Xem bản đồ</button><a href="${dir}" target="_blank" rel="noopener" class="btn btn-sm btn-emerald">🧭 Chỉ đường</a><button type="button" class="btn btn-sm btn-ghost btn-del-s" data-id="${item.id}">Xóa</button></div></div>`;
      })
      .join('');

    dom.savedList.querySelectorAll('.btn-open-s').forEach((b) => {
      b.addEventListener('click', () => {
        const it = state.savedPlots.find((x) => x.id === b.dataset.id);
        if (!it) return;
        const pr = VN2000.PROVINCES.find((p) => p.id === it.provinceId);
        if (pr) selectProvince(pr, true);
        state.zoneWidth = it.zoneWidth || 3;
        setTableCoords(it.points);
        handleConvert(true);
      });
    });
    dom.savedList.querySelectorAll('.btn-del-s').forEach((b) => {
      b.addEventListener('click', () => {
        state.savedPlots = state.savedPlots.filter((x) => x.id !== b.dataset.id);
        persistSaved();
      });
    });
  }

  function renderSavedOverlay() {
    state.savedOverlayGroup.clearLayers();
    state.savedPlots.forEach((item) => {
      const pr = VN2000.PROVINCES.find((p) => p.id === item.provinceId);
      if (!pr || !item.points.length) return;
      const pts = item.points.map((pt) => VN2000.vn2000ToWgs84(pt.x, pt.y, pr.lon0, item.zoneWidth || 3));
      if (pts.length >= 3) {
        L.polygon(pts.map((p) => [p.lat, p.lng]), { color: '#9333ea', weight: 2, dashArray: '5 4', fillColor: '#c084fc', fillOpacity: 0.22 })
          .bindPopup(`<strong>${esc(item.name)}</strong><br/>${fmtVN(item.areaM2, 1)} m²`)
          .addTo(state.savedOverlayGroup);
      } else {
        L.circleMarker([pts[0].lat, pts[0].lng], { radius: 6, color: '#fff', fillColor: '#9333ea', fillOpacity: 0.9 }).bindPopup(`<strong>${esc(item.name)}</strong>`).addTo(state.savedOverlayGroup);
      }
    });
  }

  // ===== Planning Layers, Image Aligner, Portals & Legend =====
  function updatePlanningBadges() {
    const active = state.planningLayers.filter((l) => l.visible).length;
    dom.navPlanningBadge.textContent = String(state.planningLayers.length);
    dom.navPlanningBadge.dataset.count = String(state.planningLayers.length);
    dom.mapPlanningCount.textContent = `(${active})`;
    dom.btnOpenPlanningMap.classList.toggle('active', active > 0);
    dom.opacityControl.classList.toggle('hidden', active === 0);
  }

  function renderPlanningLayers() {
    updatePlanningBadges();
    if (state.planningLayers.length === 0) {
      dom.planningLayerList.innerHTML = '<div class="empty-state" style="padding:12px;">Chưa nạp lớp quy hoạch nào.</div>';
      return;
    }
    dom.planningLayerList.innerHTML = state.planningLayers
      .map(
        (it) => `<div class="planning-layer-item"><label style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;"><input type="checkbox" class="chk-pl" data-id="${it.id}" ${it.visible ? 'checked' : ''} /><div style="min-width:0;"><div style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.name)}</div><div style="font-size:11px;color:#64748b;">${esc(it.meta)}</div></div></label><div style="display:flex;gap:4px;">${it.kind === 'image' ? `<button type="button" class="btn btn-sm btn-ghost btn-lk" data-id="${it.id}">${it.alignLocked ? '🔒' : '🔓'}</button>` : ''}${it.bounds ? `<button type="button" class="btn btn-sm btn-ghost btn-zm" data-id="${it.id}">🔍</button>` : ''}<button type="button" class="row-del-btn btn-rm" data-id="${it.id}">&times;</button></div></div>`
      )
      .join('');

    dom.planningLayerList.querySelectorAll('.chk-pl').forEach((c) => {
      c.addEventListener('change', () => {
        const it = state.planningLayers.find((x) => x.id === c.dataset.id);
        if (!it) return;
        it.visible = c.checked;
        if (it.visible) {
          it.leafletLayer.addTo(map);
          VN2000Planning.applyLayerOpacity(it.leafletLayer, state.planningOpacity);
          if (it.alignHandles && !it.alignLocked) it.alignHandles.addTo(map);
        } else {
          if (map.hasLayer(it.leafletLayer)) map.removeLayer(it.leafletLayer);
          if (it.alignHandles && map.hasLayer(it.alignHandles)) map.removeLayer(it.alignHandles);
        }
        updatePlanningBadges();
        persistPlanningUrls();
      });
    });

    dom.planningLayerList.querySelectorAll('.btn-lk').forEach((b) => {
      b.addEventListener('click', () => {
        const it = state.planningLayers.find((x) => x.id === b.dataset.id);
        if (!it || !it.alignHandles) return;
        it.alignLocked = !it.alignLocked;
        if (it.alignLocked) { if (map.hasLayer(it.alignHandles)) map.removeLayer(it.alignHandles); }
        else if (it.visible) it.alignHandles.addTo(map);
        renderPlanningLayers();
      });
    });

    dom.planningLayerList.querySelectorAll('.btn-zm').forEach((b) => {
      b.addEventListener('click', () => {
        const it = state.planningLayers.find((x) => x.id === b.dataset.id);
        if (it && it.bounds) {
          switchTab('map');
          setTimeout(() => map.fitBounds(it.bounds, { padding: [40, 40], maxZoom: 20 }), 100);
        }
      });
    });

    dom.planningLayerList.querySelectorAll('.btn-rm').forEach((b) => {
      b.addEventListener('click', () => {
        const it = state.planningLayers.find((x) => x.id === b.dataset.id);
        if (!it) return;
        if (map.hasLayer(it.leafletLayer)) map.removeLayer(it.leafletLayer);
        if (it.alignHandles && map.hasLayer(it.alignHandles)) map.removeLayer(it.alignHandles);
        state.planningLayers = state.planningLayers.filter((x) => x.id !== b.dataset.id);
        persistPlanningUrls();
        renderPlanningLayers();
      });
    });
  }

  function addLocalImageOverlay(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const b = map.getBounds();
        const c = map.getCenter();
        const latSpan = (b.getNorth() - b.getSouth()) * 0.55;
        const lngSpan = (latSpan * (img.width / Math.max(1, img.height))) / Math.max(0.2, Math.cos((c.lat * Math.PI) / 180));
        const nw = L.latLng(c.lat + latSpan / 2, c.lng - lngSpan / 2);
        const se = L.latLng(c.lat - latSpan / 2, c.lng + lngSpan / 2);
        const curB = L.latLngBounds([se, nw]);
        const ov = L.imageOverlay(url, curB, { opacity: state.planningOpacity }).addTo(map);
        const grp = L.layerGroup().addTo(map);
        const rect = L.rectangle(curB, { color: '#ea580c', weight: 2, dashArray: '5 5', fill: false, interactive: false }).addTo(grp);
        const mNW = L.marker(nw, { draggable: true, icon: L.divIcon({ className: 'corner-marker-icon', iconSize: [28, 28], iconAnchor: [14, 14], html: '<div class="img-align-handle">↖</div>' }) }).addTo(grp);
        const mSE = L.marker(se, { draggable: true, icon: L.divIcon({ className: 'corner-marker-icon', iconSize: [28, 28], iconAnchor: [14, 14], html: '<div class="img-align-handle">↘</div>' }) }).addTo(grp);
        const rec = { id: `img_${Date.now().toString(36)}`, name: file.name, kind: 'image', visible: true, leafletLayer: ov, bounds: curB, alignHandles: grp, alignLocked: false, meta: 'Ảnh Quy hoạch • Kéo ↖ ↘ căn khớp' };
        const sync = () => {
          const a = mNW.getLatLng(), d = mSE.getLatLng();
          const nb = L.latLngBounds([[Math.min(a.lat, d.lat), Math.min(a.lng, d.lng)], [Math.max(a.lat, d.lat), Math.max(a.lng, d.lng)]]);
          ov.setBounds(nb); rect.setBounds(nb); rec.bounds = nb;
        };
        mNW.on('drag', sync); mSE.on('drag', sync);
        state.planningLayers.unshift(rec);
        renderPlanningLayers();
        switchTab('map');
        showToast('Đã đặt ảnh lên bản đồ — kéo 2 chốt ↖ ↘ để căn khớp!');
        resolve();
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  async function handlePlanningFiles(files) {
    for (const file of Array.from(files || [])) {
      try {
        if (file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name)) {
          await addLocalImageOverlay(file);
          continue;
        }
        const parsed = await VN2000Planning.parsePlanningFile(file, state.planningOpacity);
        if (!parsed || parsed.featureCount === 0) { showToast(`Không có đối tượng hợp lệ trong ${file.name}`); continue; }
        parsed.group.addTo(map);
        state.planningLayers.unshift({ id: `pl_${Date.now().toString(36)}`, name: file.name, kind: 'file', visible: true, leafletLayer: parsed.group, bounds: parsed.bounds, meta: `Tệp • ${parsed.featureCount} đối tượng` });
        renderPlanningLayers();
        switchTab('map');
        if (parsed.bounds && !state.lastGeometry) setTimeout(() => map.fitBounds(parsed.bounds, { padding: [40, 40], maxZoom: 20 }), 100);
        showToast(`Đã nạp lớp "${file.name}"!`);
      } catch (err) {
        showToast(err && err.message ? err.message : 'Lỗi nạp file quy hoạch');
      }
    }
  }

  function persistPlanningUrls() {
    const arr = state.planningLayers.filter((l) => l.kind === 'xyz' || l.kind === 'wms').map((l) => ({ id: l.id, name: l.name, kind: l.kind, url: l.url, wmsLayers: l.wmsLayers, visible: l.visible }));
    safeSet(STORAGE_PLANNING_URLS_KEY, JSON.stringify(arr));
  }

  function addCustomUrlLayer(cfg, persist) {
    const layer = cfg.kind === 'wms'
      ? L.tileLayer.wms(cfg.url, { layers: cfg.wmsLayers || '', format: 'image/png', transparent: true, opacity: state.planningOpacity, maxZoom: 22 })
      : L.tileLayer(cfg.url, { opacity: state.planningOpacity, maxNativeZoom: 20, maxZoom: 22 });
    if (cfg.visible !== false) layer.addTo(map);
    state.planningLayers.unshift({ id: cfg.id || `u_${Date.now().toString(36)}`, name: cfg.name, kind: cfg.kind, url: cfg.url, wmsLayers: cfg.wmsLayers || '', visible: cfg.visible !== false, leafletLayer: layer, bounds: null, meta: cfg.kind.toUpperCase() });
    if (persist) persistPlanningUrls();
    renderPlanningLayers();
  }

  function loadPlanningUrls() {
    try { JSON.parse(safeGet(STORAGE_PLANNING_URLS_KEY) || '[]').reverse().forEach((c) => c.url && addCustomUrlLayer(c, false)); } catch (_) {}
    renderPlanningLayers();
  }

  function renderPlanningPortals() {
    const c = state.lastGeometry ? state.lastGeometry.centroidWgs84 : state.lastReverseResult ? { lat: state.lastReverseResult.lat, lng: state.lastReverseResult.lng } : null;
    if (c) {
      dom.planningPortalHint.innerHTML = `Tọa độ lô đất: <strong class="mono">${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}</strong>`;
      dom.planningQuickLinks.innerHTML = VN2000Planning.getCoordinatePlanningLinks(c.lat, c.lng)
        .map((l) => `<a href="${l.url}" target="_blank" rel="noopener" class="portal-card"><div><div style="font-size:13.5px;font-weight:700;">${esc(l.name)}</div><div style="font-size:11.5px;color:#64748b;">${esc(l.desc)}</div></div><span class="portal-badge">Mở &rarr;</span></a>`)
        .join('');
    } else {
      dom.planningPortalHint.textContent = 'Nhập tọa độ lô đất ở tab Chuyển đổi để mở trực tiếp tại đúng vị trí.';
      dom.planningQuickLinks.innerHTML = '';
    }
    renderPlanningProvinceDir(dom.planningProvinceSearch.value);
  }

  function renderPlanningProvinceDir(query) {
    const q = VN2000.removeVietnameseTones(query || '');
    const mapG = new Map();
    VN2000.PROVINCES.forEach((p) => {
      const k = p.newProvince || p.name;
      if (!mapG.has(k)) mapG.set(k, []);
      mapG.get(k).push(p);
    });
    const groups = Array.from(mapG.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'vi'))
      .filter(([name, items]) => !q || VN2000.removeVietnameseTones(name + ' ' + items.map((x) => `${x.shortLabel} ${x.aliases}`).join(' ')).includes(q));

    dom.planningProvinceDir.innerHTML = groups
      .map(([name, items], idx) => {
        const seen = new Set();
        const pts = [];
        items.forEach((it) => VN2000Planning.getPortalsForProvince(it.id).forEach((p) => { if (!seen.has(p.url)) { seen.add(p.url); pts.push(p); } }));
        const open = (state.province && state.province.newProvince === name) || (q && idx === 0);
        return `<div class="planning-prov-group ${open ? 'open' : ''}"><button type="button" class="planning-prov-head"><div><div style="font-size:13.5px;font-weight:700;">▸ ${esc(name)}</div>${items.length > 1 ? `<div style="font-size:11px;color:#64748b;">${esc(items.map((x) => x.shortLabel).join(' • '))}</div>` : ''}</div><span class="province-item-meridian mono">${[...new Set(items.map((x) => x.lon0 + '°'))].join('/')}</span></button><div class="planning-prov-body">${pts.map((p) => `<a href="${p.url}" target="_blank" rel="noopener" class="portal-card" style="padding:8px 10px;"><div><div style="font-size:12.5px;font-weight:700;">${esc(p.name)}</div><div style="font-size:11px;color:#64748b;">${esc(p.url)}</div></div><span class="portal-badge">Mở</span></a>`).join('')}</div></div>`;
      })
      .join('');

    dom.planningProvinceDir.querySelectorAll('.planning-prov-head').forEach((b) => {
      b.addEventListener('click', () => b.parentElement.classList.toggle('open'));
    });
  }

  function renderLegend(query) {
    const q = VN2000.removeVietnameseTones(query || '');
    const items = VN2000Planning.LAND_USE_LEGEND.filter((it) => !q || VN2000.removeVietnameseTones(`${it.code} ${it.name} ${it.group} ${it.desc}`).includes(q));
    dom.legendList.innerHTML = items
      .map((it) => `<div class="legend-item"><div class="legend-swatch mono" style="background:${it.color};">${esc(it.code)}</div><div><div style="font-size:13px;font-weight:700;">${esc(it.name)}</div><div style="font-size:11.5px;color:#64748b;">${esc(it.desc)}</div></div></div>`)
      .join('');
  }

  // ===== Camera & Gallery Row-by-Row Grayscale OCR =====
  function ensureTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (state.tesseractLoading) return state.tesseractLoading;
    state.tesseractLoading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.onload = () => res(window.Tesseract);
      s.onerror = () => { state.tesseractLoading = null; rej(new Error('Không thể tải bộ OCR (kiểm tra mạng)')); };
      document.head.appendChild(s);
    });
    return state.tesseractLoading;
  }

  function findPeaks(prof, minVal, minDist) {
    const peaks = [];
    let i = 0;
    while (i < prof.length) {
      if (prof[i] >= minVal) {
        let j = i, best = i;
        while (j < prof.length && prof[j] >= minVal * 0.65) { if (prof[j] > prof[best]) best = j; j++; }
        if (!peaks.length || best - peaks[peaks.length - 1] >= minDist) peaks.push(best);
        else if (prof[best] > prof[peaks[peaks.length - 1]]) peaks[peaks.length - 1] = best;
        i = j;
      } else i++;
    }
    return peaks;
  }

  function extractRowStrips(dataUrl, cropNorm) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const sx = cropNorm ? Math.max(0, Math.round(cropNorm.x * img.width)) : 0;
        const sy = cropNorm ? Math.max(0, Math.round(cropNorm.y * img.height)) : 0;
        const sw = cropNorm ? Math.max(20, Math.min(img.width - sx, Math.round(cropNorm.w * img.width))) : img.width;
        const sh = cropNorm ? Math.max(20, Math.min(img.height - sy, Math.round(cropNorm.h * img.height))) : img.height;
        const scale = sw < 550 ? Math.min(2, 600 / sw) : sw > 1200 ? 1200 / sw : 1;
        const w = Math.max(60, Math.round(sw * scale)), h = Math.max(60, Math.round(sh * scale));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        const rgba = ctx.getImageData(0, 0, w, h).data;
        const gray = new Float32Array(w * h);
        const hist = new Uint32Array(256);
        for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
          const g = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
          gray[i] = g; hist[Math.max(0, Math.min(255, g | 0))]++;
        }
        let acc = 0, fg = 0, bg = 255;
        for (let v = 0; v < 256; v++) {
          acc += hist[v];
          if (!fg && acc >= w * h * 0.04) fg = v;
          if (acc >= w * h * 0.88) { bg = v; break; }
        }
        const norm = new Float32Array(w * h);
        const span = Math.max(25, bg - fg);
        for (let i = 0; i < gray.length; i++) {
          const n = Math.max(0, Math.min(1, (gray[i] - fg) / span));
          norm[i] = n > 0.76 ? 1 : Math.max(0, Math.min(1, (n - 0.04) / 0.72));
        }
        const hProf = new Float32Array(h);
        for (let y = 0; y < h; y++) {
          let dk = 0; const off = y * w;
          for (let x = 0; x < w; x++) if (norm[off + x] < 0.68) dk++;
          hProf[y] = dk / w;
        }
        const md = Math.max(14, Math.round(h * 0.024));
        let hLines = findPeaks(hProf, 0.5, md);
        if (hLines.length < 4) hLines = findPeaks(hProf, 0.38, md);

        // Auto-trim staggered right edge-length column
        const rEnds = [];
        for (let k = 1; k < hLines.length - 1; k++) {
          const yl = hLines[k];
          let re = w - 1;
          for (let x = w - 1; x >= Math.round(w * 0.5); x--) {
            let rd = 0;
            for (let dx = 0; dx < 12 && x - dx >= 0; dx++) {
              for (let dy = -2; dy <= 2; dy++) {
                const yy = yl + dy;
                if (yy >= 0 && yy < h && norm[yy * w + (x - dx)] < 0.65) { rd++; break; }
              }
            }
            if (rd >= 10) { re = x; break; }
          }
          rEnds.push(re);
        }
        let cropRightX = w;
        if (rEnds.length >= 3) {
          rEnds.sort((a, b) => a - b);
          const med = rEnds[(rEnds.length / 2) | 0];
          if (med > w * 0.55 && med < w * 0.92) cropRightX = med - 1;
        }

        const strips = [];
        for (let k = 0; k < hLines.length - 1; k++) {
          const gap = hLines[k + 1] - hLines[k];
          const ins = Math.max(2, Math.min(4, Math.round(gap * 0.11)));
          const y0 = hLines[k] + ins, y1 = hLines[k + 1] - ins;
          if (y1 - y0 < 8) continue;
          const rh = y1 - y0, rw = cropRightX;
          const buf = new Float32Array(rw * rh);
          for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) buf[y * rw + x] = norm[(y0 + y) * w + x];
          for (let x = 0; x < rw; x++) {
            let dk = 0;
            for (let y = 0; y < rh; y++) if (buf[y * rw + x] < 0.68) dk++;
            const top = buf[x] < 0.68 || (rh > 1 && buf[rw + x] < 0.68);
            const bot = buf[(rh - 1) * rw + x] < 0.68 || (rh > 1 && buf[(rh - 2) * rw + x] < 0.68);
            if (dk / rh >= 0.86 && top && bot) {
              for (let xx = Math.max(0, x - 1); xx <= Math.min(rw - 1, x + 1); xx++)
                for (let y = 0; y < rh; y++) buf[y * rw + xx] = 1;
            }
          }
          const tc = document.createElement('canvas'); tc.width = rw; tc.height = rh;
          const tctx = tc.getContext('2d'); const ti = tctx.createImageData(rw, rh);
          for (let i = 0, p = 0; i < buf.length; i++, p += 4) { const v = Math.round(buf[i] * 255); ti.data[p] = ti.data[p + 1] = ti.data[p + 2] = v; ti.data[p + 3] = 255; }
          tctx.putImageData(ti, 0, 0);
          const us = Math.min(4.5, 76 / rh), ow = Math.round(rw * us), oh = Math.round(rh * us), pad = 24;
          const oc = document.createElement('canvas'); oc.width = ow + pad * 2; oc.height = oh + pad * 2;
          const octx = oc.getContext('2d'); octx.fillStyle = '#fff'; octx.fillRect(0, 0, oc.width, oc.height);
          octx.drawImage(tc, 0, 0, rw, rh, pad, pad, ow, oh);
          strips.push(oc.toDataURL('image/png'));
        }

        const fbc = document.createElement('canvas'); fbc.width = w; fbc.height = h;
        const fbctx = fbc.getContext('2d'); const fbi = fbctx.createImageData(w, h);
        for (let i = 0, p = 0; i < norm.length; i++, p += 4) { const v = Math.round(norm[i] * 255); fbi.data[p] = fbi.data[p + 1] = fbi.data[p + 2] = v; fbi.data[p + 3] = 255; }
        fbctx.putImageData(fbi, 0, 0);
        resolve({ strips, fallbackUrl: fbc.toDataURL('image/png') });
      };
      img.onerror = reject;
      img.src = dataUrl;
    });
  }

  function renderOcrCropBox() {
    if (!state.ocrCropNorm) { dom.ocrCropBox.classList.add('hidden'); return; }
    const c = state.ocrCropNorm;
    dom.ocrCropBox.style.left = `${(c.x * 100).toFixed(2)}%`;
    dom.ocrCropBox.style.top = `${(c.y * 100).toFixed(2)}%`;
    dom.ocrCropBox.style.width = `${(c.w * 100).toFixed(2)}%`;
    dom.ocrCropBox.style.height = `${(c.h * 100).toFixed(2)}%`;
    dom.ocrCropBox.classList.remove('hidden');
  }

  function loadOcrImage(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const r = new FileReader();
    r.onload = () => {
      state.ocrImageDataUrl = r.result;
      state.ocrCropNorm = null;
      renderOcrCropBox();
      dom.ocrPreviewImg.src = r.result;
      dom.ocrPreviewWrap.classList.remove('hidden');
      dom.ocrResultWrap.classList.add('hidden');
      dom.btnApplyOcr.classList.add('hidden');
    };
    r.readAsDataURL(file);
  }

  function createOcrRow(xVal, yVal, warn) {
    const row = document.createElement('div');
    row.className = 'coord-row';
    const clsX = warn || !String(xVal || '').trim() ? 'coord-input outlier' : 'coord-input';
    const clsY = warn || !String(yVal || '').trim() ? 'coord-input outlier' : 'coord-input';
    row.innerHTML = `<span class="row-idx">1</span><input type="text" inputmode="decimal" class="${clsX} ox" value="${esc(xVal || '')}" /><input type="text" inputmode="decimal" class="${clsY} oy" value="${esc(yVal || '')}" /><div class="row-actions"><button type="button" class="row-insert-btn">+</button><button type="button" class="row-del-btn">&times;</button></div>`;
    row.querySelector('.row-insert-btn').addEventListener('click', () => {
      const nr = createOcrRow('', '', false);
      row.insertAdjacentElement('afterend', nr);
      renumberOcrRows();
      nr.querySelector('.ox').focus();
    });
    row.querySelector('.row-del-btn').addEventListener('click', () => { row.remove(); renumberOcrRows(); });
    return row;
  }
  function renumberOcrRows() {
    Array.from(dom.ocrReviewRows.children).forEach((r, i) => (r.querySelector('.row-idx').textContent = String(i + 1)));
  }

  async function runOcr(useCrop) {
    if (!state.ocrImageDataUrl) return;
    const crop = useCrop && state.ocrCropNorm && state.ocrCropNorm.w > 0.04 && state.ocrCropNorm.h > 0.04 ? state.ocrCropNorm : null;
    dom.ocrResultWrap.classList.add('hidden');
    dom.btnApplyOcr.classList.add('hidden');
    dom.ocrProgress.classList.remove('hidden');
    dom.ocrProgress.style.display = 'flex';
    dom.ocrStatusText.textContent = 'Đang tách dòng bảng sổ đỏ...';
    dom.ocrPercentText.textContent = '15%';
    dom.ocrProgressFill.style.width = '15%';

    let worker = null;
    try {
      const { strips, fallbackUrl } = await extractRowStrips(state.ocrImageDataUrl, crop);
      const Tesseract = await ensureTesseract();
      worker = await Tesseract.createWorker('eng', 1);
      let pairs = [];

      if (strips.length >= 2) {
        await worker.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789., ', preserve_interword_spaces: '1' });
        const scanned = [];
        for (let i = 0; i < strips.length; i++) {
          const pct = Math.round(25 + ((i + 1) / strips.length) * 72);
          dom.ocrStatusText.textContent = `Đang đọc dòng ${i + 1}/${strips.length}...`;
          dom.ocrPercentText.textContent = `${pct}%`;
          dom.ocrProgressFill.style.width = `${pct}%`;
          const res = await worker.recognize(strips[i]);
          scanned.push(VN2000.parseSingleOcrRow((res.data && res.data.text) || ''));
        }
        let first = -1, last = -1;
        scanned.forEach((r, i) => { if (r.hasAny) { if (first === -1) first = i; last = i; } });
        if (first !== -1) {
          for (let i = first; i <= last; i++) {
            const r = scanned[i];
            pairs.push({ vertexLabel: r.vertexLabel, x: r.x !== null ? r.x : '', y: r.y !== null ? r.y : '', partial: !r.hasBoth });
          }
          if (pairs.length >= 4 && typeof pairs[0].x === 'number' && typeof pairs[pairs.length - 1].x === 'number') {
            const f = pairs[0], l = pairs[pairs.length - 1];
            if (Math.hypot(l.x - f.x, l.y - f.y) < 0.5 || (l.vertexLabel === 1 && (Math.abs(l.x - f.x) < 0.05 || Math.abs(l.y - f.y) < 0.05))) pairs.pop();
          }
        }
      }
      if (pairs.length === 0) {
        await worker.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '0123456789., ', preserve_interword_spaces: '1' });
        const res = await worker.recognize(fallbackUrl);
        pairs = VN2000.extractOcrCoordinates((res.data && res.data.text) || '').map((p) => ({ x: p.x, y: p.y, partial: false }));
      }
      await worker.terminate();
      worker = null;

      dom.ocrProgress.style.display = 'none';
      dom.ocrResultWrap.classList.remove('hidden');
      dom.ocrReviewRows.innerHTML = '';
      if (pairs.length > 0) {
        const comp = pairs.map((p, idx) => ({ p, idx })).filter((x) => typeof x.p.x === 'number' && typeof x.p.y === 'number');
        const out = VN2000.findOcrOutlierIndices(comp.map((c) => c.p));
        const warns = new Set(out.map((ri) => comp[ri - 1].idx + 1));
        pairs.forEach((p, i) => { if (p.partial) warns.add(i + 1); });
        pairs.forEach((p, i) => dom.ocrReviewRows.appendChild(createOcrRow(typeof p.x === 'number' ? p.x.toFixed(2) : '', typeof p.y === 'number' ? p.y.toFixed(2) : '', warns.has(i + 1))));
        renumberOcrRows();
        dom.ocrFoundSummary.innerHTML = warns.size > 0
          ? `<strong style="color:#059669;">Nhận diện ${pairs.length} đỉnh!</strong> <span style="color:#b45309;">Kiểm tra đỉnh viền vàng: ${[...warns].join(', ')}</span>`
          : `<strong style="color:#059669;">Đã nhận diện trọn vẹn ${pairs.length} đỉnh theo thứ tự!</strong>`;
        dom.btnApplyOcr.classList.remove('hidden');
      } else {
        dom.ocrFoundSummary.innerHTML = '<strong style="color:#b45309;">Chưa đọc được bảng tọa độ.</strong> Hãy khoanh sát cột Điểm, X, Y rồi quét lại.';
      }
    } catch (err) {
      if (worker) { try { await worker.terminate(); } catch (_) {} }
      dom.ocrProgress.style.display = 'none';
      showToast(err && err.message ? err.message : 'Lỗi quét OCR');
    }
  }

  // ===== Event Wiring =====
  function bindEvents() {
    // Bottom nav & subtabs
    dom.navItems.forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
    dom.subTabs.forEach((b) => b.addEventListener('click', () => switchSubTab(b.dataset.subtab)));

    // Install PWA Button
    dom.btnInstallApp.addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
      } else {
        dom.installModal.classList.add('open');
      }
    });
    dom.btnCloseInstall.addEventListener('click', () => dom.installModal.classList.remove('open'));
    dom.btnDoneInstall.addEventListener('click', () => dom.installModal.classList.remove('open'));

    // Table actions
    dom.btnAddRow.addEventListener('click', () => addEmptyRows(1));
    dom.btnAdd5Rows.addEventListener('click', () => addEmptyRows(5));
    dom.btnToggleBulk.addEventListener('click', () => dom.bulkPanel.classList.toggle('open'));
    dom.btnCancelBulk.addEventListener('click', () => dom.bulkPanel.classList.remove('open'));
    dom.btnApplyBulk.addEventListener('click', () => {
      const p = VN2000.parseBulkCoordinates(dom.bulkTextarea.value);
      if (!p.length) { showToast('Không có tọa độ X, Y hợp lệ'); return; }
      setTableCoords(p.map((x) => ({ x: String(x.x), y: String(x.y) })));
      dom.bulkPanel.classList.remove('open');
      dom.bulkTextarea.value = '';
      showToast(`Đã nạp ${p.length} góc`);
    });
    dom.btnImportCoordFile.addEventListener('click', () => dom.coordFileInput.click());
    dom.coordFileInput.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const p = VN2000.parseBulkCoordinates(r.result);
        if (p.length) { setTableCoords(p.map((x) => ({ x: String(x.x), y: String(x.y) }))); showToast(`Đã nhập ${p.length} góc`); }
      };
      r.readAsText(f);
      dom.coordFileInput.value = '';
    });
    dom.btnSwapXY.addEventListener('click', () => {
      Array.from(dom.coordRows.children).forEach((r) => {
        const ix = r.querySelector('.input-x'), iy = r.querySelector('.input-y');
        [ix.value, iy.value] = [iy.value, ix.value];
      });
      showToast('Đã hoán đổi X ↔ Y');
    });
    dom.btnClearRows.addEventListener('click', () => {
      setTableCoords([]);
      state.lastGeometry = null;
      dom.mapBottomSheet.classList.add('hidden');
      state.plotLayerGroup.clearLayers();
      state.edgeLabelsGroup.clearLayers();
      state.areaLabelGroup.clearLayers();
      state.cornerMarkersGroup.clearLayers();
      state.frontageHighlightGroup.clearLayers();
    });

    dom.btnConvert.addEventListener('click', () => handleConvert(true));
    dom.btnConvertReverse.addEventListener('click', () => handleReverseConvert(true));
    dom.btnCopyVn2000.addEventListener('click', () => {
      if (state.lastReverseResult) copyText(`${state.lastReverseResult.x.toFixed(2)}\t${state.lastReverseResult.y.toFixed(2)}`, 'Đã sao chép X, Y!');
    });

    // Map top controls & Bottom Sheet
    dom.btnMapLayerToggle.addEventListener('click', () => {
      map.removeLayer(state.currentTileLayer);
      state.mapMode = state.mapMode === 'hybrid' ? 'roadmap' : 'hybrid';
      state.currentTileLayer = state.mapLayers[state.mapMode].addTo(map);
      dom.btnMapLayerToggle.textContent = state.mapMode === 'hybrid' ? '🛰️ Vệ tinh' : '🗺️ Bản đồ';
    });
    dom.btnGpsTrack.addEventListener('click', toggleGpsTracking);
    dom.btnFitBounds.addEventListener('click', fitPlotBounds);
    dom.btnOpenPlanningMap.addEventListener('click', () => switchTab('planning'));

    dom.sheetHandleBar.addEventListener('click', () => {
      const peek = dom.mapBottomSheet.classList.toggle('peek');
      dom.btnToggleSheetExpand.textContent = peek ? 'Chi tiết ⌃' : 'Thu gọn ⌄';
    });
    dom.soDoAreaInput.addEventListener('input', updateAreaCompare);
    [dom.toggleEdgeLabels, dom.toggleAreaLabel, dom.toggleCornerNumbers, dom.toggleSavedOverlay].forEach((c) => c.addEventListener('change', syncOverlayToggles));

    dom.btnCopyCoords.addEventListener('click', () => {
      if (!state.lastGeometry) return;
      const c = state.lastGeometry.centroidWgs84;
      copyText(`${c.lat.toFixed(8)}, ${c.lng.toFixed(8)}`, 'Đã sao chép tọa độ!');
    });
    dom.btnCopyZalo.addEventListener('click', () => {
      if (!state.lastGeometry) return;
      copyText(VN2000.buildZaloSummary(state.province, state.zoneWidth, state.lastGeometry), 'Đã sao chép tóm tắt gửi Zalo!');
    });
    dom.btnNativeShare.addEventListener('click', async () => {
      if (!state.lastGeometry) return;
      const summary = VN2000.buildZaloSummary(state.province, state.zoneWidth, state.lastGeometry);
      if (navigator.share) {
        try { await navigator.share({ title: 'Vị trí lô đất VN2000', text: summary }); return; } catch (_) {}
      }
      copyText(summary, 'Đã sao chép thông tin & link Google Maps!');
    });
    dom.btnSavePlot.addEventListener('click', () => {
      if (!state.lastGeometry) return;
      const def = state.lastGeometry.count >= 3 ? `Lô đất ${state.province.shortLabel} (${state.lastGeometry.areaM2.toFixed(1)} m²)` : `Vị trí ${state.province.shortLabel}`;
      const nm = prompt('Đặt tên cho lô đất:', def);
      if (nm && nm.trim()) savePlotRecord(nm, state.lastGeometry);
    });
    dom.btnExportKml.addEventListener('click', () => {
      if (!state.lastGeometry) return;
      downloadFile(VN2000.buildKml(`Lo_dat_${state.province.id}`, state.province.name, state.lastGeometry), `lo_dat_${state.province.id}.kml`, 'application/vnd.google-earth.kml+xml');
    });

    // Measure actions
    dom.btnToggleMeasureList.addEventListener('click', () => {
      state.measureListOpen = !state.measureListOpen;
      dom.measurePointsScroll.classList.toggle('hidden', !state.measureListOpen);
    });
    dom.btnMeasureUndo.addEventListener('click', () => { state.measurePoints.pop(); renderMeasure(); });
    dom.btnMeasureReset.addEventListener('click', () => { state.measurePoints = []; renderMeasure(); showToast('Đã làm mới điểm đo'); });
    dom.btnMeasureSave.addEventListener('click', () => {
      if (!state.measurePoints.length) { showToast('Chưa có điểm đo nào'); return; }
      const pts = state.measurePoints.map((p) => { const vn = VN2000.wgs84ToVn2000(p.lat, p.lng, state.province.lon0, state.zoneWidth); return { x: Number(vn.x.toFixed(2)), y: Number(vn.y.toFixed(2)), lat: p.lat, lng: p.lng }; });
      const geom = VN2000.computePlotGeometry(pts, state.province.lon0, state.zoneWidth);
      const nm = prompt('Đặt tên khu vực đo đạc:', `Đo đạc ${state.province.shortLabel} (${geom.areaM2.toFixed(1)} m²)`);
      if (nm && nm.trim()) savePlotRecord(nm, geom);
    });
    dom.btnMeasureToVn2000.addEventListener('click', () => {
      if (!state.measurePoints.length) { showToast('Chưa có điểm đo nào'); return; }
      const pairs = state.measurePoints.map((p) => { const vn = VN2000.wgs84ToVn2000(p.lat, p.lng, state.province.lon0, state.zoneWidth); return { x: vn.x.toFixed(2), y: vn.y.toFixed(2) }; });
      setTableCoords(pairs);
      switchSubTab('vn2000');
      handleConvert(true);
      showToast(`Đã chuyển ${pairs.length} điểm sang bảng VN-2000!`);
    });

    // Planning & Legend
    dom.btnPickPlanningFile.addEventListener('click', () => dom.planningFileInput.click());
    dom.planningFileInput.addEventListener('change', (e) => { if (e.target.files.length) handlePlanningFiles(e.target.files); dom.planningFileInput.value = ''; });
    dom.customLayerTypeRadios.forEach((r) => r.addEventListener('change', () => dom.customLayerWmsLayers.classList.toggle('hidden', !(r.value === 'wms' && r.checked))));
    dom.btnAddCustomLayer.addEventListener('click', () => {
      const url = dom.customLayerUrl.value.trim();
      if (!/^https?:\/\//i.test(url)) { showToast('Nhập URL bắt đầu bằng http:// hoặc https://'); return; }
      const kind = Array.from(dom.customLayerTypeRadios).find((r) => r.checked)?.value || 'xyz';
      addCustomUrlLayer({ name: dom.customLayerName.value.trim() || 'Lớp Quy hoạch', url, kind, wmsLayers: dom.customLayerWmsLayers.value.trim(), visible: true }, true);
      dom.customLayerName.value = ''; dom.customLayerUrl.value = '';
      switchTab('map');
    });
    dom.planningOpacitySlider.addEventListener('input', () => {
      state.planningOpacity = Number(dom.planningOpacitySlider.value) / 100;
      dom.opacityPercentLabel.textContent = `${dom.planningOpacitySlider.value}%`;
      state.planningLayers.forEach((l) => VN2000Planning.applyLayerOpacity(l.leafletLayer, state.planningOpacity));
    });
    dom.planningProvinceSearch.addEventListener('input', () => renderPlanningProvinceDir(dom.planningProvinceSearch.value));

    const openLegend = () => { dom.legendSearchInput.value = ''; renderLegend(''); dom.legendModal.classList.add('open'); };
    dom.btnOpenLegendMap.addEventListener('click', openLegend);
    dom.btnOpenLegendSide.addEventListener('click', openLegend);
    dom.btnCloseLegend.addEventListener('click', () => dom.legendModal.classList.remove('open'));
    dom.btnDoneLegend.addEventListener('click', () => dom.legendModal.classList.remove('open'));
    dom.legendSearchInput.addEventListener('input', () => renderLegend(dom.legendSearchInput.value));

    // Saved JSON backup/restore
    dom.btnBackupSaved.addEventListener('click', () => {
      if (!state.savedPlots.length) { showToast('Chưa có lô đất nào để sao lưu'); return; }
      downloadFile(JSON.stringify(state.savedPlots, null, 2), 'vn2000_da_luu.json', 'application/json');
    });
    dom.btnImportSaved.addEventListener('click', () => dom.importSavedFile.click());
    dom.importSavedFile.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const arr = JSON.parse(r.result);
          if (Array.isArray(arr)) { arr.forEach((x) => x && x.points && state.savedPlots.push(x)); persistSaved(); showToast('Đã khôi phục danh sách!'); }
        } catch (_) { showToast('Tệp JSON không hợp lệ'); }
      };
      r.readAsText(f);
      dom.importSavedFile.value = '';
    });

    // OCR Modal (Camera + Gallery + Touch Crop)
    dom.btnOpenOcr.addEventListener('click', () => dom.ocrModal.classList.add('open'));
    dom.btnCloseOcr.addEventListener('click', () => dom.ocrModal.classList.remove('open'));
    dom.btnCancelOcr.addEventListener('click', () => dom.ocrModal.classList.remove('open'));
    dom.btnOcrCamera.addEventListener('click', () => dom.ocrCameraInput.click());
    dom.btnOcrGallery.addEventListener('click', () => dom.ocrGalleryInput.click());
    dom.ocrCameraInput.addEventListener('change', (e) => { if (e.target.files[0]) loadOcrImage(e.target.files[0]); dom.ocrCameraInput.value = ''; });
    dom.ocrGalleryInput.addEventListener('change', (e) => { if (e.target.files[0]) loadOcrImage(e.target.files[0]); dom.ocrGalleryInput.value = ''; });

    const relPt = (ev) => {
      const rc = dom.ocrCropStage.getBoundingClientRect();
      return { x: Math.max(0, Math.min(1, (ev.clientX - rc.left) / rc.width)), y: Math.max(0, Math.min(1, (ev.clientY - rc.top) / rc.height)) };
    };
    dom.ocrCropStage.addEventListener('pointerdown', (e) => {
      if (!state.ocrImageDataUrl) return;
      e.preventDefault();
      dom.ocrCropStage.setPointerCapture(e.pointerId);
      state.ocrDragging = true;
      state.ocrDragStart = relPt(e);
      state.ocrCropNorm = { x: state.ocrDragStart.x, y: state.ocrDragStart.y, w: 0, h: 0 };
      renderOcrCropBox();
    });
    dom.ocrCropStage.addEventListener('pointermove', (e) => {
      if (!state.ocrDragging) return;
      const cur = relPt(e);
      state.ocrCropNorm = { x: Math.min(state.ocrDragStart.x, cur.x), y: Math.min(state.ocrDragStart.y, cur.y), w: Math.abs(cur.x - state.ocrDragStart.x), h: Math.abs(cur.y - state.ocrDragStart.y) };
      renderOcrCropBox();
    });
    dom.ocrCropStage.addEventListener('pointerup', () => {
      state.ocrDragging = false;
      if (state.ocrCropNorm && (state.ocrCropNorm.w < 0.03 || state.ocrCropNorm.h < 0.03)) { state.ocrCropNorm = null; renderOcrCropBox(); }
    });
    dom.btnRunOcrCrop.addEventListener('click', () => runOcr(true));
    dom.btnRunOcrFull.addEventListener('click', () => runOcr(false));
    dom.btnResetCrop.addEventListener('click', () => { state.ocrCropNorm = null; renderOcrCropBox(); });
    dom.btnApplyOcr.addEventListener('click', () => {
      const pairs = [];
      Array.from(dom.ocrReviewRows.children).forEach((r) => {
        const x = VN2000.parseCoordNumber(r.querySelector('.ox').value);
        const y = VN2000.parseCoordNumber(r.querySelector('.oy').value);
        if (Number.isFinite(x) && Number.isFinite(y) && x >= 100000 && y >= 100000) pairs.push({ x: x.toFixed(2), y: y.toFixed(2) });
      });
      if (!pairs.length) { showToast('Chưa có cặp tọa độ VN-2000 hợp lệ'); return; }
      setTableCoords(pairs);
      dom.ocrModal.classList.remove('open');
      handleConvert(true);
    });
  }

  // ===== Boot =====
  document.addEventListener('DOMContentLoaded', () => {
    initMap();
    initProvince();
    setTableCoords([]);
    loadSaved();
    loadPlanningUrls();
    renderPlanningPortals();
    bindEvents();

    // Hide install button if already running as installed standalone PWA / APK
    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
      dom.btnInstallApp.classList.add('hidden');
    }

    // Load from shared URL hash if present
    const decoded = VN2000.decodeShareHash(window.location.hash);
    if (decoded) {
      const pr = VN2000.PROVINCES.find((p) => p.id === decoded.provinceId);
      if (pr) selectProvince(pr, false);
      state.zoneWidth = decoded.zoneWidth;
      setTableCoords(decoded.points.map((p) => ({ x: String(p.x), y: String(p.y) })));
      handleConvert(true);
    }
  });
})();
