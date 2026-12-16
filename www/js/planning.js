/**
 * VN2000 Map Finder — Planning Module (Quy hoạch)
 * - Land-use color & code legend (Thông tư 08/2024 / Luật Đất đai 2024)
 * - Official provincial planning GIS portals & coordinate-aware quick links
 * - Pure client-side KML / KMZ (vector + GroundOverlay) / GeoJSON parser -> Leaflet LayerGroup
 * - Reverse geocoding (OpenStreetMap Nominatim) for Vietnamese administrative address lookup
 */

(function (global) {
  'use strict';

  /**
   * Official Vietnam Land-Use Planning Codes & Colors (Chú giải loại đất quy hoạch)
   */
  const LAND_USE_LEGEND = [
    // Đất ở
    { code: 'ODT', name: 'Đất ở tại đô thị', group: 'Đất ở', color: '#ff66b3', desc: 'Đất xây dựng nhà ở, công trình phục vụ đời sống tại phường, thị trấn.' },
    { code: 'ONT', name: 'Đất ở tại nông thôn', group: 'Đất ở', color: '#ffb3d9', desc: 'Đất xây dựng nhà ở, công trình phục vụ đời sống tại khu vực xã.' },

    // Đất nông nghiệp
    { code: 'LUC', name: 'Đất chuyên trồng lúa nước', group: 'Đất nông nghiệp', color: '#fff48f', desc: 'Đất trồng từ 2 vụ lúa nước trở lên trong năm.' },
    { code: 'LUK', name: 'Đất trồng lúa nước còn lại', group: 'Đất nông nghiệp', color: '#fff9b8', desc: 'Đất trồng 1 vụ lúa nước hoặc lúa kết hợp cây khác.' },
    { code: 'BHK', name: 'Đất bằng trồng cây hàng năm khác', group: 'Đất nông nghiệp', color: '#ffeec2', desc: 'Đất trồng hoa màu, mía, ngô, rau màu trên đất bằng.' },
    { code: 'HNK', name: 'Đất trồng cây hàng năm khác', group: 'Đất nông nghiệp', color: '#ffebb3', desc: 'Bao gồm đất bằng và đất nương rẫy trồng cây hàng năm.' },
    { code: 'CLN', name: 'Đất trồng cây lâu năm', group: 'Đất nông nghiệp', color: '#ffd1a4', desc: 'Đất trồng cây ăn quả, cao su, cà phê, tiêu, điều, cây công nghiệp lâu năm.' },
    { code: 'RSX', name: 'Đất rừng sản xuất', group: 'Đất nông nghiệp', color: '#b7e4a8', desc: 'Đất sử dụng vào mục đích sản xuất, kinh doanh gỗ và lâm sản.' },
    { code: 'RPH', name: 'Đất rừng phòng hộ', group: 'Đất nông nghiệp', color: '#7bc96f', desc: 'Đất rừng bảo vệ nguồn nước, đất, chống xói mòn, chắn gió cát.' },
    { code: 'RDD', name: 'Đất rừng đặc dụng', group: 'Đất nông nghiệp', color: '#3ea34b', desc: 'Vườn quốc gia, khu bảo tồn thiên nhiên, rừng nghiên cứu.' },
    { code: 'NTS', name: 'Đất nuôi trồng thủy sản', group: 'Đất nông nghiệp', color: '#9ee8ff', desc: 'Đất chuyên nuôi trồng tôm, cá, thủy sản nước ngọt/lợ/mặn.' },
    { code: 'NKH', name: 'Đất nông nghiệp khác', group: 'Đất nông nghiệp', color: '#e6e0a8', desc: 'Nhà kính, chuồng trại chăn nuôi tập trung, ươm tạo giống.' },

    // Đất phi nông nghiệp - Thương mại / Sản xuất
    { code: 'TMD', name: 'Đất thương mại, dịch vụ', group: 'Sản xuất & Thương mại', color: '#ff8a80', desc: 'Trung tâm thương mại, khách sạn, siêu thị, văn phòng, dịch vụ du lịch.' },
    { code: 'SKC', name: 'Đất cơ sở sản xuất phi nông nghiệp', group: 'Sản xuất & Thương mại', color: '#d7a1e3', desc: 'Nhà máy, xưởng sản xuất, kho bãi ngoài khu/cụm công nghiệp.' },
    { code: 'SKK', name: 'Đất khu công nghiệp', group: 'Sản xuất & Thương mại', color: '#c47fd9', desc: 'Đất xây dựng hạ tầng và nhà máy trong khu công nghiệp tập trung.' },
    { code: 'SKN', name: 'Đất cụm công nghiệp', group: 'Sản xuất & Thương mại', color: '#cfa0e6', desc: 'Đất cụm công nghiệp địa phương, tiểu thủ công nghiệp.' },
    { code: 'SKS', name: 'Đất sử dụng cho hoạt động khoáng sản', group: 'Sản xuất & Thương mại', color: '#c7a497', desc: 'Khai thác, chế biến khoáng sản theo giấy phép.' },
    { code: 'CSK', name: 'Đất cơ sở sản xuất kinh doanh', group: 'Sản xuất & Thương mại', color: '#e0b0e6', desc: 'Ký hiệu gộp thương mại dịch vụ & sản xuất phi nông nghiệp.' },

    // Đất hạ tầng & công cộng
    { code: 'DGT', name: 'Đất giao thông', group: 'Hạ tầng & Công cộng', color: '#ff9e5e', desc: 'Đường bộ, đường sắt, cầu, bến xe, cảng, hành lang mở rộng đường (lưu ý dính quy hoạch đường!).' },
    { code: 'DTL', name: 'Đất thủy lợi', group: 'Hạ tầng & Công cộng', color: '#7cc6ff', desc: 'Kênh mương, hồ chứa, đê điều, trạm bơm, công trình thoát nước.' },
    { code: 'DNL', name: 'Đất công trình năng lượng', group: 'Hạ tầng & Công cộng', color: '#ffb74d', desc: 'Trạm biến áp, nhà máy điện, hành lang lưới điện cao thế.' },
    { code: 'DGD', name: 'Đất xây dựng cơ sở giáo dục & đào tạo', group: 'Hạ tầng & Công cộng', color: '#ff7070', desc: 'Trường học các cấp, đại học, trung tâm đào tạo.' },
    { code: 'DYT', name: 'Đất xây dựng cơ sở y tế', group: 'Hạ tầng & Công cộng', color: '#ff5252', desc: 'Bệnh viện, trạm y tế, phòng khám công lập và tư nhân.' },
    { code: 'DVH', name: 'Đất xây dựng cơ sở văn hóa', group: 'Hạ tầng & Công cộng', color: '#ff80ab', desc: 'Nhà văn hóa, bảo tàng, thư viện, quảng trường.' },
    { code: 'DTT', name: 'Đất xây dựng cơ sở thể dục thể thao', group: 'Hạ tầng & Công cộng', color: '#ffab91', desc: 'Sân vận động, nhà thi đấu, công viên thể thao.' },
    { code: 'DKV', name: 'Đất khu vui chơi, giải trí công cộng', group: 'Hạ tầng & Công cộng', color: '#a5d6a7', desc: 'Công viên cây xanh, khu vui chơi công cộng.' },
    { code: 'TSC', name: 'Đất xây dựng trụ sở cơ quan', group: 'Hạ tầng & Công cộng', color: '#ef5350', desc: 'Trụ sở UBND, cơ quan Đảng, Nhà nước, tổ chức chính trị.' },
    { code: 'CQP', name: 'Đất quốc phòng', group: 'Hạ tầng & Công cộng', color: '#e53935', desc: 'Đất do Quân đội quản lý, công trình quốc phòng.' },
    { code: 'CAN', name: 'Đất an ninh', group: 'Hạ tầng & Công cộng', color: '#d81b60', desc: 'Đất trụ sở Công an, công trình an ninh.' },
    { code: 'TON', name: 'Đất cơ sở tôn giáo', group: 'Hạ tầng & Công cộng', color: '#ce93d8', desc: 'Chùa, nhà thờ, thánh thất, cơ sở tôn giáo hợp pháp.' },
    { code: 'NTD', name: 'Đất nghĩa trang, nghĩa địa, nhà tang lễ', group: 'Hạ tầng & Công cộng', color: '#bdbdbd', desc: 'Khu vực quy hoạch nghĩa trang, công viên nghĩa trang.' },
    { code: 'SON', name: 'Đất sông, ngòi, kênh, rạch, suối', group: 'Mặt nước & Khác', color: '#4fc3f7', desc: 'Mặt nước tự nhiên sông, rạch, suối.' },
    { code: 'MNC', name: 'Đất có mặt nước chuyên dùng', group: 'Mặt nước & Khác', color: '#81d4fa', desc: 'Hồ, đầm, ao có mục đích sử dụng chuyên biệt.' },
    { code: 'BCS', name: 'Đất bằng chưa sử dụng', group: 'Mặt nước & Khác', color: '#eeeeee', desc: 'Đất chưa giao, chưa cho thuê sử dụng.' }
  ];

  /**
   * Official Provincial & Public Vietnam Planning Portals
   */
  const PLANNING_PORTALS = [
    { provinces: ['hcm'], name: 'Cổng Thông tin Quy hoạch TP.HCM (Chính thức)', url: 'https://thongtinquyhoach.hochiminhcity.gov.vn/', official: true },
    { provinces: ['hanoi'], name: 'Cổng Thông tin Quy hoạch Hà Nội (Chính thức)', url: 'https://quyhoach.hanoi.vn/', official: true },
    { provinces: ['dongnai'], name: 'DNAI.LIS — Quy hoạch Đồng Nai (Chính thức)', url: 'https://dongnai.gov.vn/', official: true },
    { provinces: ['binhduong'], name: 'Thông tin Quy hoạch Bình Dương (Chính thức)', url: 'https://quyhoachxaydung.binhduong.gov.vn/', official: true },
    { provinces: ['brvt'], name: 'Quy hoạch Bà Rịa - Vũng Tàu (Chính thức)', url: 'https://sxd.baria-vungtau.gov.vn/', official: true },
    { provinces: ['danang', 'quangnam'], name: 'Bản đồ Quy hoạch TP. Đà Nẵng (Chính thức)', url: 'https://gis.danang.gov.vn/', official: true },
    { provinces: ['khanhhoa', 'ninhthuan'], name: 'Bản đồ Quy hoạch Khánh Hòa (Chính thức)', url: 'https://gis.khanhhoa.gov.vn/', official: true },
    { provinces: ['lamdong', 'binhthuan', 'daknong'], name: 'Cổng Quy hoạch Xây dựng Lâm Đồng', url: 'https://sxd.lamdong.gov.vn/', official: true },
    { provinces: ['cantho', 'haugiang', 'soctrang'], name: 'Thông tin Quy hoạch TP. Cần Thơ', url: 'https://quyhoach.cantho.gov.vn/', official: true },
    { provinces: ['haiphong', 'haiduong'], name: 'Cổng Quy hoạch TP. Hải Phòng', url: 'https://sxd.haiphong.gov.vn/', official: true },
    { provinces: ['tayninh', 'longan'], name: 'Cổng Quy hoạch tỉnh Tây Ninh / Long An', url: 'https://quyhoach.xaydung.gov.vn/', official: true },
    { provinces: ['*'], name: 'Cổng Thông tin Quy hoạch Xây dựng Quốc gia (Bộ Xây dựng)', url: 'https://quyhoach.xaydung.gov.vn/', official: true }
  ];

  /**
   * Quick external planning viewers that accept direct Lat/Lng URL parameters
   */
  function getCoordinatePlanningLinks(lat, lng) {
    const lat6 = lat.toFixed(6);
    const lng6 = lng.toFixed(6);
    return [
      {
        name: 'Guland (Xem Quy hoạch toàn quốc)',
        desc: 'Mở bản đồ quy hoạch tại đúng tọa độ lô đất',
        url: `https://guland.vn/soi-quy-hoach?lat=${lat6}&lng=${lng6}&zoom=18`
      },
      {
        name: 'Remaps (Tra cứu Quy hoạch)',
        desc: 'Xem lớp bản đồ quy hoạch sử dụng đất',
        url: `https://remaps.vn/maps/@${lat6},${lng6},18z`
      },
      {
        name: 'Google Earth Web (3D vệ tinh)',
        desc: 'Xem địa hình 3D & ảnh vệ tinh lịch sử',
        url: `https://earth.google.com/web/@${lat6},${lng6},250a,500d,35y,0h,0t,0r`
      }
    ];
  }

  function getPortalsForProvince(provinceId) {
    const matched = PLANNING_PORTALS.filter((p) => p.provinces.includes(provinceId));
    const national = PLANNING_PORTALS.filter((p) => p.provinces.includes('*'));
    return matched.concat(national);
  }

  /**
   * Convert KML color (aabbggrr) -> { hex: '#rrggbb', opacity: 0..1 }
   */
  function parseKmlColor(kmlColor, defaultHex, defaultOpacity) {
    const s = String(kmlColor || '').trim().replace(/^#/, '');
    if (s.length !== 8) return { hex: defaultHex, opacity: defaultOpacity };
    const aa = parseInt(s.slice(0, 2), 16);
    const bb = s.slice(2, 4);
    const gg = s.slice(4, 6);
    const rr = s.slice(6, 8);
    if (Number.isNaN(aa)) return { hex: defaultHex, opacity: defaultOpacity };
    return {
      hex: `#${rr}${gg}${bb}`,
      opacity: Math.max(0.05, Math.min(1, aa / 255))
    };
  }

  function parseKmlCoordList(text) {
    const coords = [];
    const tokens = String(text || '').trim().split(/\s+/);
    for (const tok of tokens) {
      const parts = tok.split(',');
      if (parts.length >= 2) {
        const lng = Number(parts[0]);
        const lat = Number(parts[1]);
        if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
          coords.push([lat, lng]);
        }
      }
    }
    return coords;
  }

  /**
   * Parse KML XML string into a Leaflet LayerGroup + bounds.
   * Supports Placemark (Polygon, LineString, Point, MultiGeometry), KML Styles, and GroundOverlay images (from KMZ)!
   */
  function parseKmlToLeaflet(kmlText, kmzImageMap, opacity) {
    const parser = new DOMParser();
    const xml = parser.parseFromString(kmlText, 'text/xml');
    const group = L.layerGroup();
    const bounds = L.latLngBounds([]);
    let featureCount = 0;

    // 1. Collect named <Style id="..."> and <StyleMap>
    const styles = {};
    xml.querySelectorAll('Style[id]').forEach((stEl) => {
      const id = '#' + stEl.getAttribute('id');
      const lineCol = stEl.querySelector('LineStyle > color');
      const lineW = stEl.querySelector('LineStyle > width');
      const polyCol = stEl.querySelector('PolyStyle > color');
      const polyFill = stEl.querySelector('PolyStyle > fill');
      const lineParsed = parseKmlColor(lineCol ? lineCol.textContent : '', '#e11d48', 0.9);
      const polyParsed = parseKmlColor(polyCol ? polyCol.textContent : '', '#f43f5e', 0.35);
      styles[id] = {
        color: lineParsed.hex,
        weight: Math.max(1.2, Math.min(6, Number(lineW ? lineW.textContent : 2) || 2)),
        fillColor: polyParsed.hex,
        fillOpacity: polyFill && polyFill.textContent.trim() === '0' ? 0 : polyParsed.opacity
      };
    });

    xml.querySelectorAll('StyleMap[id]').forEach((sm) => {
      const id = '#' + sm.getAttribute('id');
      const pairs = sm.querySelectorAll('Pair');
      for (const pair of pairs) {
        const key = pair.querySelector('key');
        const su = pair.querySelector('styleUrl');
        if (key && key.textContent.trim() === 'normal' && su && styles[su.textContent.trim()]) {
          styles[id] = styles[su.textContent.trim()];
          break;
        }
      }
    });

    function resolveStyle(el) {
      const su = el.querySelector(':scope > styleUrl');
      if (su && styles[su.textContent.trim()]) {
        return { ...styles[su.textContent.trim()] };
      }
      const inline = el.querySelector(':scope > Style');
      if (inline) {
        const lineCol = inline.querySelector('LineStyle > color');
        const lineW = inline.querySelector('LineStyle > width');
        const polyCol = inline.querySelector('PolyStyle > color');
        const lineParsed = parseKmlColor(lineCol ? lineCol.textContent : '', '#e11d48', 0.9);
        const polyParsed = parseKmlColor(polyCol ? polyCol.textContent : '', '#f43f5e', 0.35);
        return {
          color: lineParsed.hex,
          weight: Math.max(1.2, Math.min(6, Number(lineW ? lineW.textContent : 2) || 2)),
          fillColor: polyParsed.hex,
          fillOpacity: polyParsed.opacity
        };
      }
      return { color: '#db2777', weight: 2, fillColor: '#f472b6', fillOpacity: 0.35 };
    }

    // 2. Parse <GroundOverlay> (georeferenced planning raster images inside KMZ/KML!)
    xml.querySelectorAll('GroundOverlay').forEach((go) => {
      const hrefEl = go.querySelector('Icon > href');
      const box = go.querySelector('LatLonBox');
      if (!hrefEl || !box) return;
      const href = hrefEl.textContent.trim();
      const north = Number(box.querySelector('north')?.textContent);
      const south = Number(box.querySelector('south')?.textContent);
      const east = Number(box.querySelector('east')?.textContent);
      const west = Number(box.querySelector('west')?.textContent);
      if (![north, south, east, west].every(Number.isFinite)) return;

      let imgUrl = href;
      if (kmzImageMap) {
        const normHref = href.replace(/^\.?\//, '').toLowerCase();
        imgUrl = kmzImageMap[normHref] || kmzImageMap[href] || href;
      }
      const overlayBounds = L.latLngBounds([
        [south, west],
        [north, east]
      ]);
      const ov = L.imageOverlay(imgUrl, overlayBounds, { opacity: opacity });
      ov._baseOpacity = 1.0;
      ov.addTo(group);
      bounds.extend(overlayBounds);
      featureCount++;
    });

    // 3. Parse <Placemark> (Polygons, LineStrings, Points)
    xml.querySelectorAll('Placemark').forEach((pm) => {
      const name = pm.querySelector('name')?.textContent?.trim() || '';
      const desc = pm.querySelector('description')?.textContent?.trim() || '';
      const st = resolveStyle(pm);
      const popup =
        name || desc
          ? `<div style="font-size:12.5px;max-width:260px;line-height:1.45;">${name ? `<strong>${name.replace(/</g, '&lt;')}</strong>` : ''}${desc ? `<div style="margin-top:4px;color:#475569;">${desc.replace(/<script[\s\S]*?<\/script>/gi, '')}</div>` : ''}</div>`
          : null;

      pm.querySelectorAll('Polygon').forEach((polyEl) => {
        const outerEl = polyEl.querySelector('outerBoundaryIs LinearRing coordinates');
        if (!outerEl) return;
        const outer = parseKmlCoordList(outerEl.textContent);
        if (outer.length < 3) return;
        const rings = [outer];
        polyEl.querySelectorAll('innerBoundaryIs LinearRing coordinates').forEach((innerEl) => {
          const hole = parseKmlCoordList(innerEl.textContent);
          if (hole.length >= 3) rings.push(hole);
        });
        const layer = L.polygon(rings, {
          color: st.color,
          weight: st.weight,
          opacity: opacity,
          fillColor: st.fillColor,
          fillOpacity: st.fillOpacity * opacity
        });
        layer._baseStrokeOpacity = 0.95;
        layer._baseFillOpacity = st.fillOpacity;
        if (popup) layer.bindPopup(popup);
        layer.addTo(group);
        bounds.extend(layer.getBounds());
        featureCount++;
      });

      pm.querySelectorAll('LineString').forEach((lsEl) => {
        const coordEl = lsEl.querySelector('coordinates');
        if (!coordEl) return;
        const pts = parseKmlCoordList(coordEl.textContent);
        if (pts.length < 2) return;
        const layer = L.polyline(pts, {
          color: st.color,
          weight: st.weight,
          opacity: opacity
        });
        layer._baseStrokeOpacity = 0.95;
        if (popup) layer.bindPopup(popup);
        layer.addTo(group);
        bounds.extend(layer.getBounds());
        featureCount++;
      });

      pm.querySelectorAll('Point').forEach((ptEl) => {
        const coordEl = ptEl.querySelector('coordinates');
        if (!coordEl) return;
        const pts = parseKmlCoordList(coordEl.textContent);
        if (pts.length === 0) return;
        const layer = L.circleMarker(pts[0], {
          radius: 5,
          color: '#ffffff',
          weight: 1.5,
          fillColor: st.color,
          fillOpacity: opacity,
          opacity: opacity
        });
        layer._baseStrokeOpacity = 1;
        layer._baseFillOpacity = 0.9;
        if (name) layer.bindTooltip(name, { direction: 'top', offset: [0, -4] });
        if (popup) layer.bindPopup(popup);
        layer.addTo(group);
        bounds.extend(pts[0]);
        featureCount++;
      });
    });

    return { group, bounds: bounds.isValid() ? bounds : null, featureCount };
  }

  /**
   * Parse GeoJSON text into Leaflet LayerGroup + bounds
   */
  function parseGeoJsonToLeaflet(jsonText, opacity) {
    const data = JSON.parse(jsonText);
    const group = L.layerGroup();
    let featureCount = 0;

    const geoLayer = L.geoJSON(data, {
      style: (feature) => {
        const p = (feature && feature.properties) || {};
        const color = p.stroke || p.color || '#db2777';
        const fillColor = p.fill || p.fillColor || '#f472b6';
        return {
          color,
          weight: p['stroke-width'] || 2.2,
          opacity: opacity,
          fillColor,
          fillOpacity: 0.35 * opacity
        };
      },
      pointToLayer: (feature, latlng) => {
        return L.circleMarker(latlng, {
          radius: 5.5,
          color: '#ffffff',
          weight: 1.5,
          fillColor: '#db2777',
          fillOpacity: opacity,
          opacity: opacity
        });
      },
      onEachFeature: (feature, layer) => {
        featureCount++;
        layer._baseStrokeOpacity = 0.95;
        layer._baseFillOpacity = 0.35;
        const p = feature && feature.properties;
        if (p && Object.keys(p).length > 0) {
          const rows = Object.entries(p)
            .slice(0, 12)
            .map(
              ([k, v]) =>
                `<div><strong>${String(k).replace(/</g, '&lt;')}:</strong> ${String(v ?? '').replace(/</g, '&lt;')}</div>`
            )
            .join('');
          layer.bindPopup(`<div style="font-size:12px;line-height:1.45;max-width:250px;">${rows}</div>`);
        }
      }
    });

    geoLayer.addTo(group);
    const b = geoLayer.getBounds();
    return { group, bounds: b && b.isValid() ? b : null, featureCount };
  }

  /**
   * Lazy-load JSZip ONLY when user uploads a .kmz archive
   */
  let jsZipPromise = null;
  function ensureJsZip() {
    if (global.JSZip) return Promise.resolve(global.JSZip);
    if (jsZipPromise) return jsZipPromise;
    jsZipPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';
      s.onload = () => resolve(global.JSZip);
      s.onerror = () => {
        jsZipPromise = null;
        reject(new Error('Không thể tải thư viện giải nén KMZ (kiểm tra kết nối mạng)'));
      };
      document.head.appendChild(s);
    });
    return jsZipPromise;
  }

  /**
   * Parse uploaded .kml, .kmz, or .geojson file into Leaflet LayerGroup
   */
  async function parsePlanningFile(file, opacity) {
    const name = file.name || 'planning_layer';
    const lower = name.toLowerCase();

    if (lower.endsWith('.geojson') || lower.endsWith('.json')) {
      const text = await file.text();
      return parseGeoJsonToLeaflet(text, opacity);
    }

    if (lower.endsWith('.kml')) {
      const text = await file.text();
      return parseKmlToLeaflet(text, null, opacity);
    }

    if (lower.endsWith('.kmz')) {
      const JSZip = await ensureJsZip();
      const zip = await JSZip.loadAsync(file);
      let kmlEntry = null;
      const imageMap = {};
      const entries = Object.values(zip.files);

      for (const entry of entries) {
        if (entry.dir) continue;
        const lowName = entry.name.toLowerCase();
        if (lowName.endsWith('.kml') && (!kmlEntry || lowName.endsWith('doc.kml'))) {
          kmlEntry = entry;
        } else if (/\.(png|jpe?g|webp|gif)$/i.test(lowName)) {
          const blob = await entry.async('blob');
          const url = URL.createObjectURL(blob);
          imageMap[lowName.replace(/^\.?\//, '')] = url;
          imageMap[entry.name] = url;
        }
      }

      if (!kmlEntry) {
        throw new Error('Không tìm thấy file .kml bên trong tệp KMZ');
      }
      const kmlText = await kmlEntry.async('text');
      return parseKmlToLeaflet(kmlText, imageMap, opacity);
    }

    throw new Error('Chỉ hỗ trợ tệp .KML, .KMZ hoặc .GeoJSON');
  }

  /**
   * Apply opacity (0..1) recursively to any Leaflet planning layer (Tile, WMS, ImageOverlay, Vector)
   */
  function applyLayerOpacity(layer, opacity) {
    if (!layer) return;
    if (typeof layer.setOpacity === 'function') {
      layer.setOpacity(opacity);
    }
    if (typeof layer.setStyle === 'function') {
      const baseStroke = layer._baseStrokeOpacity != null ? layer._baseStrokeOpacity : 0.95;
      const baseFill = layer._baseFillOpacity != null ? layer._baseFillOpacity : 0.35;
      layer.setStyle({
        opacity: baseStroke * opacity,
        fillOpacity: baseFill * opacity
      });
    }
    if (typeof layer.eachLayer === 'function') {
      layer.eachLayer((child) => applyLayerOpacity(child, opacity));
    }
  }

  /**
   * Free Reverse Geocoding via OpenStreetMap Nominatim (Vietnamese administrative address)
   */
  async function reverseGeocodeVN(lat, lng) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&zoom=16&addressdetails=1&accept-language=vi`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) return null;
      const data = await res.json();
      const addr = data.address || {};
      const road = addr.road || addr.residential || addr.hamlet || '';
      const ward =
        addr.suburb ||
        addr.village ||
        addr.quarter ||
        addr.neighbourhood ||
        addr.town ||
        '';
      const district =
        addr.city_district ||
        addr.county ||
        addr.district ||
        addr.municipality ||
        '';
      const province = addr.city || addr.state || addr.province || '';

      const parts = [road, ward, district, province].filter(Boolean);
      // Deduplicate adjacent identical names
      const unique = parts.filter((v, i) => i === 0 || v !== parts[i - 1]);
      return {
        shortText: unique.join(', ') || data.display_name || '',
        ward,
        district,
        province
      };
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  global.VN2000Planning = {
    LAND_USE_LEGEND,
    getPortalsForProvince,
    getCoordinatePlanningLinks,
    parsePlanningFile,
    applyLayerOpacity,
    reverseGeocodeVN
  };
})(window);
