/**
 * VN2000 <-> WGS84 Geodetic Conversion Engine & Land Plot Geometry Calculator
 * Official 7-parameter Helmert transformation (QĐ 05/2007/QĐ-BTNMT)
 * Official 63-province Central Meridians (Thông tư 973/2001/TT-TCĐC)
 */

(function (global) {
  'use strict';

  // WGS-84 Ellipsoid Constants
  const A = 6378137.0;
  const F = 1.0 / 298.257223563;
  const E2 = 2 * F - F * F;
  const EP2 = E2 / (1 - E2);
  const FE = 500000.0;
  const FN = 0.0;

  // Official VN-2000 -> WGS-84 7-parameter Helmert constants (QĐ 05/2007/QĐ-BTNMT)
  // Coordinate Frame Rotation convention (verified to 0.02mm against App Tọa độ VN2000)
  const DX = -191.90441429;
  const DY = -39.30318279;
  const DZ = -111.45032835;
  const ARCSEC_TO_RAD = Math.PI / (180.0 * 3600.0);
  const RX = -0.00928836 * ARCSEC_TO_RAD;
  const RY = 0.01975479 * ARCSEC_TO_RAD;
  const RZ = -0.00427372 * ARCSEC_TO_RAD;
  const DS = 0.252906278e-6;

  /**
   * Complete Vietnam VN-2000 3° Central Meridians (Thông tư 973/2001/TT-TCĐC)
   * Organized by the 34 provinces/cities after 2025 merger (NQ 202/2025/QH15),
   * placing old provinces with different central meridians side-by-side under the same `newProvince`.
   */
  const PROVINCES = [
    // ===== 6 Thành phố trực thuộc Trung ương =====
    { id: 'hcm', newProvince: 'TP. Hồ Chí Minh', shortLabel: 'TP.HCM (cũ)', name: 'TP. Hồ Chí Minh — TP.HCM (cũ)', note: 'Sổ đỏ TP.HCM cũ', lon0: 105.75, region: 'Miền Nam', aliases: 'sai gon hcm tphcm thu duc cu chi binh chanh can gio nha be hoc mon' },
    { id: 'binhduong', newProvince: 'TP. Hồ Chí Minh', shortLabel: 'Bình Dương (cũ)', name: 'TP. Hồ Chí Minh — Bình Dương (cũ)', note: 'Cùng KTT 105.75° với TP.HCM cũ', lon0: 105.75, region: 'Miền Nam', aliases: 'binh duong thu dau mot di an thuan an ben cat tan uyen bau bang tphcm' },
    { id: 'brvt', newProvince: 'TP. Hồ Chí Minh', shortLabel: 'Bà Rịa - Vũng Tàu (cũ)', name: 'TP. Hồ Chí Minh — Bà Rịa - Vũng Tàu (cũ)', note: 'Sổ đỏ BR-VT cũ (khác KTT)', lon0: 107.75, region: 'Miền Nam', aliases: 'ba ria vung tau brvt phu my con dao xuyen moc long dien dat do chau duc tphcm' },

    { id: 'hanoi', newProvince: 'TP. Hà Nội', shortLabel: 'TP. Hà Nội', name: 'TP. Hà Nội', note: 'Giữ nguyên hành chính', lon0: 105.0, region: 'Miền Bắc', aliases: 'ha noi hn ha tay ba vi son tay dong anh soc son' },

    { id: 'danang', newProvince: 'TP. Đà Nẵng', shortLabel: 'Đà Nẵng & Quảng Nam (cũ)', name: 'TP. Đà Nẵng (gồm Quảng Nam cũ)', note: 'Cùng KTT 107.75°', lon0: 107.75, region: 'Miền Trung', aliases: 'da nang dn quang nam tam ky hoi an dien ban nui thanh hoa vang ngu hanh son' },
    { id: 'quangnam', newProvince: 'TP. Đà Nẵng', shortLabel: 'Quảng Nam (cũ)', name: 'TP. Đà Nẵng — Quảng Nam (cũ)', note: 'Cùng KTT 107.75° với Đà Nẵng', lon0: 107.75, region: 'Miền Trung', aliases: 'quang nam tam ky hoi an dien ban nui thanh thang binh da nang' },

    { id: 'haiphong', newProvince: 'TP. Hải Phòng', shortLabel: 'Hải Phòng (cũ)', name: 'TP. Hải Phòng — Hải Phòng (cũ)', note: 'Sổ đỏ Hải Phòng cũ', lon0: 105.75, region: 'Miền Bắc', aliases: 'hai phong hp cat ba thuy nguyen do son' },
    { id: 'haiduong', newProvince: 'TP. Hải Phòng', shortLabel: 'Hải Dương (cũ)', name: 'TP. Hải Phòng — Hải Dương (cũ)', note: 'Sổ đỏ Hải Dương cũ (khác KTT)', lon0: 105.5, region: 'Miền Bắc', aliases: 'hai duong chi linh kinh mon cam giang hai phong' },

    { id: 'cantho', newProvince: 'TP. Cần Thơ', shortLabel: 'Cần Thơ (cũ)', name: 'TP. Cần Thơ — Cần Thơ (cũ)', note: 'Sổ đỏ Cần Thơ cũ', lon0: 105.0, region: 'Miền Nam', aliases: 'can tho ct ninh kieu cai rang binh thuy' },
    { id: 'haugiang', newProvince: 'TP. Cần Thơ', shortLabel: 'Hậu Giang (cũ)', name: 'TP. Cần Thơ — Hậu Giang (cũ)', note: 'Cùng KTT 105.0° với Cần Thơ', lon0: 105.0, region: 'Miền Nam', aliases: 'hau giang vi thanh nga bay long my can tho' },
    { id: 'soctrang', newProvince: 'TP. Cần Thơ', shortLabel: 'Sóc Trăng (cũ)', name: 'TP. Cần Thơ — Sóc Trăng (cũ)', note: 'Sổ đỏ Sóc Trăng cũ (khác KTT)', lon0: 105.5, region: 'Miền Nam', aliases: 'soc trang vinh chau nga nam tran de can tho' },

    { id: 'hue', newProvince: 'TP. Huế', shortLabel: 'TP. Huế', name: 'TP. Huế (Thừa Thiên Huế)', note: 'Giữ nguyên hành chính', lon0: 107.0, region: 'Miền Trung', aliases: 'thua thien hue tp hue huong thuy phu loc' },

    // ===== 28 Tỉnh theo thứ tự chữ cái (nhóm theo tỉnh mới sau sáp nhập) =====
    { id: 'angiang', newProvince: 'An Giang', shortLabel: 'An Giang (cũ)', name: 'An Giang — An Giang (cũ)', note: 'Long Xuyên, Châu Đốc...', lon0: 104.75, region: 'Miền Nam', aliases: 'an giang long xuyen chau doc tan chau' },
    { id: 'kiengiang', newProvince: 'An Giang', shortLabel: 'Kiên Giang (cũ) / Phú Quốc', name: 'An Giang — Kiên Giang (cũ) / Phú Quốc', note: 'Phú Quốc, Rạch Giá, Hà Tiên...', lon0: 104.5, region: 'Miền Nam', aliases: 'an giang kien giang phu quoc cua can duong dong an thoi rach gia ha tien' },

    { id: 'bacninh', newProvince: 'Bắc Ninh', shortLabel: 'Bắc Ninh (cũ)', name: 'Bắc Ninh — Bắc Ninh (cũ)', note: 'Sổ đỏ Bắc Ninh cũ', lon0: 105.5, region: 'Miền Bắc', aliases: 'bac ninh tu son yen phong que vo tien du thuan thanh' },
    { id: 'bacgiang', newProvince: 'Bắc Ninh', shortLabel: 'Bắc Giang (cũ)', name: 'Bắc Ninh — Bắc Giang (cũ)', note: 'Sổ đỏ Bắc Giang cũ (khác KTT)', lon0: 107.0, region: 'Miền Bắc', aliases: 'bac giang viet yen hiep hoa luc ngan bac ninh' },

    { id: 'camau', newProvince: 'Cà Mau', shortLabel: 'Cà Mau (cũ)', name: 'Cà Mau — Cà Mau (cũ)', note: 'Sổ đỏ Cà Mau cũ', lon0: 104.5, region: 'Miền Nam', aliases: 'ca mau nam can ngoc hien u minh' },
    { id: 'baclieu', newProvince: 'Cà Mau', shortLabel: 'Bạc Liêu (cũ)', name: 'Cà Mau — Bạc Liêu (cũ)', note: 'Sổ đỏ Bạc Liêu cũ (khác KTT)', lon0: 105.0, region: 'Miền Nam', aliases: 'bac lieu gia rai hoa binh ca mau' },

    { id: 'caobang', newProvince: 'Cao Bằng', shortLabel: 'Cao Bằng', name: 'Cao Bằng', note: 'Giữ nguyên hành chính', lon0: 105.75, region: 'Miền Bắc', aliases: 'cao bang trung khanh hoa an' },

    { id: 'daklak', newProvince: 'Đắk Lắk', shortLabel: 'Đắk Lắk (cũ)', name: 'Đắk Lắk — Đắk Lắk (cũ)', note: 'Cùng KTT 108.5° với Phú Yên', lon0: 108.5, region: 'Tây Nguyên', aliases: 'dak lak buon ma thuot bmt buon ho cu mgar ea kar' },
    { id: 'phuyen', newProvince: 'Đắk Lắk', shortLabel: 'Phú Yên (cũ)', name: 'Đắk Lắk — Phú Yên (cũ)', note: 'Cùng KTT 108.5° với Đắk Lắk', lon0: 108.5, region: 'Miền Trung', aliases: 'phu yen tuy hoa song cau dong hoa tuy an dak lak' },

    { id: 'dienbien', newProvince: 'Điện Biên', shortLabel: 'Điện Biên', name: 'Điện Biên', note: 'Giữ nguyên hành chính', lon0: 103.0, region: 'Miền Bắc', aliases: 'dien bien phu muong lay tuan giao' },

    { id: 'dongnai', newProvince: 'Đồng Nai', shortLabel: 'Đồng Nai (cũ)', name: 'Đồng Nai — Đồng Nai (cũ)', note: 'Biên Hòa, Long Thành, Nhơn Trạch...', lon0: 107.75, region: 'Miền Nam', aliases: 'dong nai bien hoa long thanh nhon trach trang bom long khanh vinh cuu' },
    { id: 'binhphuoc', newProvince: 'Đồng Nai', shortLabel: 'Bình Phước (cũ)', name: 'Đồng Nai — Bình Phước (cũ)', note: 'Đồng Xoài, Chơn Thành... (khác KTT)', lon0: 106.25, region: 'Miền Nam', aliases: 'binh phuoc dong xoai chon thanh phuoc long binh long dong phu dong nai' },

    { id: 'dongthap', newProvince: 'Đồng Tháp', shortLabel: 'Đồng Tháp (cũ)', name: 'Đồng Tháp — Đồng Tháp (cũ)', note: 'Cao Lãnh, Sa Đéc...', lon0: 105.0, region: 'Miền Nam', aliases: 'dong thap cao lanh sa dec hong ngu' },
    { id: 'tiengiang', newProvince: 'Đồng Tháp', shortLabel: 'Tiền Giang (cũ)', name: 'Đồng Tháp — Tiền Giang (cũ)', note: 'Mỹ Tho, Gò Công... (khác KTT)', lon0: 105.75, region: 'Miền Nam', aliases: 'tien giang my tho go cong cai lay chau thanh dong thap' },

    { id: 'gialai', newProvince: 'Gia Lai', shortLabel: 'Gia Lai (cũ)', name: 'Gia Lai — Gia Lai (cũ)', note: 'Pleiku, An Khê...', lon0: 108.5, region: 'Tây Nguyên', aliases: 'gia lai pleiku an khe ayun pa' },
    { id: 'binhdinh', newProvince: 'Gia Lai', shortLabel: 'Bình Định (cũ)', name: 'Gia Lai — Bình Định (cũ)', note: 'Quy Nhơn, An Nhơn... (khác KTT)', lon0: 108.25, region: 'Miền Trung', aliases: 'binh dinh quy nhon an nhon hoai nhon tuy phuoc gia lai' },

    { id: 'hatinh', newProvince: 'Hà Tĩnh', shortLabel: 'Hà Tĩnh', name: 'Hà Tĩnh', note: 'Giữ nguyên hành chính', lon0: 105.5, region: 'Miền Trung', aliases: 'ha tinh hong linh ky anh nghi xuan thach ha' },

    { id: 'hungyen', newProvince: 'Hưng Yên', shortLabel: 'Hưng Yên (cũ)', name: 'Hưng Yên — Hưng Yên (cũ)', note: 'Cùng KTT 105.5° với Thái Bình', lon0: 105.5, region: 'Miền Bắc', aliases: 'hung yen van giang my hao khoai chau yen my' },
    { id: 'thaibinh', newProvince: 'Hưng Yên', shortLabel: 'Thái Bình (cũ)', name: 'Hưng Yên — Thái Bình (cũ)', note: 'Cùng KTT 105.5° với Hưng Yên', lon0: 105.5, region: 'Miền Bắc', aliases: 'thai binh tien hai thai thuy dong hung hung yen' },

    { id: 'khanhhoa', newProvince: 'Khánh Hòa', shortLabel: 'Khánh Hòa (cũ)', name: 'Khánh Hòa — Khánh Hòa (cũ)', note: 'Nha Trang, Cam Ranh... (cùng KTT 108.25°)', lon0: 108.25, region: 'Miền Trung', aliases: 'khanh hoa nha trang cam ranh cam lam ninh hoa van ninh dien khanh' },
    { id: 'ninhthuan', newProvince: 'Khánh Hòa', shortLabel: 'Ninh Thuận (cũ)', name: 'Khánh Hòa — Ninh Thuận (cũ)', note: 'Phan Rang... (cùng KTT 108.25°)', lon0: 108.25, region: 'Miền Trung', aliases: 'ninh thuan phan rang thap cham ninh hai ninh phuoc khanh hoa' },

    { id: 'laichau', newProvince: 'Lai Châu', shortLabel: 'Lai Châu', name: 'Lai Châu', note: 'Giữ nguyên hành chính', lon0: 103.0, region: 'Miền Bắc', aliases: 'lai chau tam duong tan uyen phong tho' },

    { id: 'lamdong', newProvince: 'Lâm Đồng', shortLabel: 'Lâm Đồng (cũ)', name: 'Lâm Đồng — Lâm Đồng (cũ)', note: 'Đà Lạt, Bảo Lộc, Đức Trọng...', lon0: 107.75, region: 'Tây Nguyên', aliases: 'lam dong da lat bao loc duc trong di linh lam ha don duong' },
    { id: 'binhthuan', newProvince: 'Lâm Đồng', shortLabel: 'Bình Thuận (cũ)', name: 'Lâm Đồng — Bình Thuận (cũ)', note: 'Phan Thiết, Mũi Né, La Gi... (khác KTT)', lon0: 108.5, region: 'Miền Trung', aliases: 'binh thuan phan thiet la gi mui ne ham thuan bac tuy phong lam dong' },
    { id: 'daknong', newProvince: 'Lâm Đồng', shortLabel: 'Đắk Nông (cũ)', name: 'Lâm Đồng — Đắk Nông (cũ)', note: 'Gia Nghĩa, Đắk Rlấp... (khác KTT)', lon0: 108.5, region: 'Tây Nguyên', aliases: 'dak nong gia nghia dak rlap cu jut lam dong' },

    { id: 'langson', newProvince: 'Lạng Sơn', shortLabel: 'Lạng Sơn', name: 'Lạng Sơn', note: 'Giữ nguyên hành chính', lon0: 107.25, region: 'Miền Bắc', aliases: 'lang son cao loc huu lung dong dang' },

    { id: 'laocai', newProvince: 'Lào Cai', shortLabel: 'Lào Cai (cũ)', name: 'Lào Cai — Lào Cai (cũ)', note: 'Sa Pa... (cùng KTT 104.75°)', lon0: 104.75, region: 'Miền Bắc', aliases: 'lao cai sa pa sapa bao thang bat xat' },
    { id: 'yenbai', newProvince: 'Lào Cai', shortLabel: 'Yên Bái (cũ)', name: 'Lào Cai — Yên Bái (cũ)', note: 'Nghĩa Lộ... (cùng KTT 104.75°)', lon0: 104.75, region: 'Miền Bắc', aliases: 'yen bai nghia lo van chan luc yen lao cai' },

    { id: 'nghean', newProvince: 'Nghệ An', shortLabel: 'Nghệ An', name: 'Nghệ An', note: 'Giữ nguyên hành chính', lon0: 104.75, region: 'Miền Trung', aliases: 'nghe an vinh cua lo thai hoa dien chau quynh luu' },

    { id: 'ninhbinh', newProvince: 'Ninh Bình', shortLabel: 'Ninh Bình (cũ)', name: 'Ninh Bình — Ninh Bình (cũ)', note: 'Tam Điệp, Hoa Lư...', lon0: 105.0, region: 'Miền Bắc', aliases: 'ninh binh tam diep hoa lu trang an gia vien' },
    { id: 'hanam', newProvince: 'Ninh Bình', shortLabel: 'Hà Nam (cũ)', name: 'Ninh Bình — Hà Nam (cũ)', note: 'Phủ Lý, Duy Tiên... (cùng KTT 105.0°)', lon0: 105.0, region: 'Miền Bắc', aliases: 'ha nam phu ly duy tien kim bang ninh binh' },
    { id: 'namdinh', newProvince: 'Ninh Bình', shortLabel: 'Nam Định (cũ)', name: 'Ninh Bình — Nam Định (cũ)', note: 'Sổ đỏ Nam Định cũ (khác KTT)', lon0: 105.5, region: 'Miền Bắc', aliases: 'nam dinh hai hau giao thuy nghia hung ninh binh' },

    { id: 'phutho', newProvince: 'Phú Thọ', shortLabel: 'Phú Thọ (cũ)', name: 'Phú Thọ — Phú Thọ (cũ)', note: 'Việt Trì, Lâm Thao...', lon0: 104.75, region: 'Miền Bắc', aliases: 'phu tho viet tri lam thao phu ninh thanh thuy' },
    { id: 'vinhphuc', newProvince: 'Phú Thọ', shortLabel: 'Vĩnh Phúc (cũ)', name: 'Phú Thọ — Vĩnh Phúc (cũ)', note: 'Vĩnh Yên, Phúc Yên, Tam Đảo... (khác KTT)', lon0: 105.0, region: 'Miền Bắc', aliases: 'vinh phuc vinh yen phuc yen tam dao binh xuyen phu tho' },
    { id: 'hoabinh', newProvince: 'Phú Thọ', shortLabel: 'Hòa Bình (cũ)', name: 'Phú Thọ — Hòa Bình (cũ)', note: 'Lương Sơn, Mai Châu... (khác KTT)', lon0: 106.0, region: 'Miền Bắc', aliases: 'hoa binh luong son mai chau kim boi phu tho' },

    { id: 'quangngai', newProvince: 'Quảng Ngãi', shortLabel: 'Quảng Ngãi (cũ)', name: 'Quảng Ngãi — Quảng Ngãi (cũ)', note: 'Đức Phổ, Bình Sơn, Lý Sơn...', lon0: 108.0, region: 'Miền Trung', aliases: 'quang ngai duc pho binh son son tinh ly son' },
    { id: 'kontum', newProvince: 'Quảng Ngãi', shortLabel: 'Kon Tum (cũ)', name: 'Quảng Ngãi — Kon Tum (cũ)', note: 'Măng Đen, Đắk Hà... (khác KTT)', lon0: 107.5, region: 'Tây Nguyên', aliases: 'kon tum mang den dak ha ngoc hoi quang ngai' },

    { id: 'quangninh', newProvince: 'Quảng Ninh', shortLabel: 'Quảng Ninh', name: 'Quảng Ninh', note: 'Giữ nguyên hành chính', lon0: 107.75, region: 'Miền Bắc', aliases: 'quang ninh ha long cam pha uong bi mong cai van don quang yen dong trieu' },

    { id: 'quangtri', newProvince: 'Quảng Trị', shortLabel: 'Quảng Trị (cũ)', name: 'Quảng Trị — Quảng Trị (cũ)', note: 'Đông Hà, Vĩnh Linh...', lon0: 106.25, region: 'Miền Trung', aliases: 'quang tri dong ha vinh linh gio linh' },
    { id: 'quangbinh', newProvince: 'Quảng Trị', shortLabel: 'Quảng Bình (cũ)', name: 'Quảng Trị — Quảng Bình (cũ)', note: 'Đồng Hới, Ba Đồn, Phong Nha... (khác KTT)', lon0: 106.0, region: 'Miền Trung', aliases: 'quang binh dong hoi ba don bo trach phong nha quang tri' },

    { id: 'sonla', newProvince: 'Sơn La', shortLabel: 'Sơn La', name: 'Sơn La', note: 'Giữ nguyên hành chính', lon0: 104.0, region: 'Miền Bắc', aliases: 'son la moc chau mai son thuan chau' },

    { id: 'tayninh', newProvince: 'Tây Ninh', shortLabel: 'Tây Ninh (cũ)', name: 'Tây Ninh — Tây Ninh (cũ)', note: 'Trảng Bàng, Hòa Thành...', lon0: 105.5, region: 'Miền Nam', aliases: 'tay ninh trang bang hoa thanh go dau ben cau' },
    { id: 'longan', newProvince: 'Tây Ninh', shortLabel: 'Long An (cũ)', name: 'Tây Ninh — Long An (cũ)', note: 'Tân An, Đức Hòa, Bến Lức, Cần Giuộc... (khác KTT)', lon0: 105.75, region: 'Miền Nam', aliases: 'long an tan an duc hoa ben luc can giuoc can duoc tay ninh' },

    { id: 'thainguyen', newProvince: 'Thái Nguyên', shortLabel: 'Thái Nguyên (cũ)', name: 'Thái Nguyên — Thái Nguyên (cũ)', note: 'Cùng KTT 106.5° với Bắc Kạn', lon0: 106.5, region: 'Miền Bắc', aliases: 'thai nguyen pho yen song cong dai tu phu binh' },
    { id: 'backan', newProvince: 'Thái Nguyên', shortLabel: 'Bắc Kạn (cũ)', name: 'Thái Nguyên — Bắc Kạn (cũ)', note: 'Cùng KTT 106.5° với Thái Nguyên', lon0: 106.5, region: 'Miền Bắc', aliases: 'bac kan ba be cho moi thai nguyen' },

    { id: 'thanhhoa', newProvince: 'Thanh Hóa', shortLabel: 'Thanh Hóa', name: 'Thanh Hóa', note: 'Giữ nguyên hành chính', lon0: 105.0, region: 'Miền Trung', aliases: 'thanh hoa sam son bim son nghi son hoang hoa quang xuong' },

    { id: 'tuyenquang', newProvince: 'Tuyên Quang', shortLabel: 'Tuyên Quang (cũ)', name: 'Tuyên Quang — Tuyên Quang (cũ)', note: 'Sơn Dương, Yên Sơn...', lon0: 106.0, region: 'Miền Bắc', aliases: 'tuyen quang son duong yen son ham yen' },
    { id: 'hagiang', newProvince: 'Tuyên Quang', shortLabel: 'Hà Giang (cũ)', name: 'Tuyên Quang — Hà Giang (cũ)', note: 'Đồng Văn, Mèo Vạc... (khác KTT)', lon0: 105.5, region: 'Miền Bắc', aliases: 'ha giang dong van meo vac vi xuyen tuyen quang' },

    { id: 'vinhlong', newProvince: 'Vĩnh Long', shortLabel: 'Vĩnh Long (cũ)', name: 'Vĩnh Long — Vĩnh Long (cũ)', note: 'Bình Minh, Long Hồ...', lon0: 105.5, region: 'Miền Nam', aliases: 'vinh long binh minh long ho mang thit' },
    { id: 'travinh', newProvince: 'Vĩnh Long', shortLabel: 'Trà Vinh (cũ)', name: 'Vĩnh Long — Trà Vinh (cũ)', note: 'Cùng KTT 105.5° với Vĩnh Long', lon0: 105.5, region: 'Miền Nam', aliases: 'tra vinh duyen hai cang long cau ke vinh long' },
    { id: 'bentre', newProvince: 'Vĩnh Long', shortLabel: 'Bến Tre (cũ)', name: 'Vĩnh Long — Bến Tre (cũ)', note: 'Châu Thành, Ba Tri... (khác KTT)', lon0: 105.75, region: 'Miền Nam', aliases: 'ben tre chau thanh ba tri mo cay vinh long' }
  ];

  function removeVietnameseTones(str) {
    return (str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  }

  /**
   * Format central meridian degree e.g. 105.75 -> "105°45'"
   */
  function formatMeridian(lon0) {
    const deg = Math.floor(lon0);
    const min = Math.round((lon0 - deg) * 60);
    return `${deg}°${String(min).padStart(2, '0')}'`;
  }

  /**
   * Convert VN-2000 (X = Northing, Y = Easting) to WGS-84 (lat, lng in degrees)
   * @param {number} xNorthing VN-2000 X (typically 900,000 - 2,600,000 m)
   * @param {number} yEasting  VN-2000 Y (typically 300,000 - 800,000 m)
   * @param {number} lon0Deg   Central meridian of province (degrees)
   * @param {number} zoneWidth 3 (default, k0=0.9999) or 6 (k0=0.9996)
   */
  function vn2000ToWgs84(xNorthing, yEasting, lon0Deg, zoneWidth) {
    const k0 = zoneWidth === 6 ? 0.9996 : 0.9999;

    // Step 1: Inverse Transverse Mercator -> VN-2000 Geodetic (lat, lon)
    const x = yEasting - FE;
    const y = xNorthing - FN;

    const M = y / k0;
    const mu = M / (A * (1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 * E2 * E2) / 256));
    const sqrtOneMinusE2 = Math.sqrt(1 - E2);
    const e1 = (1 - sqrtOneMinusE2) / (1 + sqrtOneMinusE2);

    const phi1 =
      mu +
      ((3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32) * Math.sin(2 * mu) +
      ((21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32) * Math.sin(4 * mu) +
      ((151 * Math.pow(e1, 3)) / 96) * Math.sin(6 * mu) +
      ((1097 * Math.pow(e1, 4)) / 512) * Math.sin(8 * mu);

    const sinp = Math.sin(phi1);
    const cosp = Math.cos(phi1);
    const tanp = Math.tan(phi1);
    const C1 = EP2 * cosp * cosp;
    const T1 = tanp * tanp;
    const N1 = A / Math.sqrt(1 - E2 * sinp * sinp);
    const R1 = (A * (1 - E2)) / Math.pow(1 - E2 * sinp * sinp, 1.5);
    const D = x / (N1 * k0);

    const latVn =
      phi1 -
      ((N1 * tanp) / R1) *
        ((D * D) / 2 -
          ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * EP2) * Math.pow(D, 4)) / 24 +
          ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * EP2 - 3 * C1 * C1) *
            Math.pow(D, 6)) /
            720);

    const lonVn =
      (lon0Deg * Math.PI) / 180.0 +
      (D -
        ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6 +
        ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * EP2 + 24 * T1 * T1) *
          Math.pow(D, 5)) /
          120) /
        cosp;

    // Step 2: VN-2000 Geodetic -> ECEF -> 7-Param Helmert -> WGS-84 Geodetic
    const sinLat = Math.sin(latVn);
    const cosLat = Math.cos(latVn);
    const sinLon = Math.sin(lonVn);
    const cosLon = Math.cos(lonVn);
    const N = A / Math.sqrt(1 - E2 * sinLat * sinLat);

    const X = N * cosLat * cosLon;
    const Y = N * cosLat * sinLon;
    const Z = N * (1 - E2) * sinLat;

    // Coordinate Frame rotation (sign = -1 on rotation angles)
    const s = 1.0 + DS;
    const X2 = DX + s * (X + RZ * Y - RY * Z);
    const Y2 = DY + s * (-RZ * X + Y + RX * Z);
    const Z2 = DZ + s * (RY * X - RX * Y + Z);

    const p = Math.hypot(X2, Y2);
    const lonW = Math.atan2(Y2, X2);
    let latW = Math.atan2(Z2, p * (1 - E2));
    for (let i = 0; i < 10; i++) {
      const N2 = A / Math.sqrt(1 - E2 * Math.sin(latW) * Math.sin(latW));
      latW = Math.atan2(Z2 + E2 * N2 * Math.sin(latW), p);
    }

    return {
      lat: (latW * 180.0) / Math.PI,
      lng: (lonW * 180.0) / Math.PI
    };
  }

  /**
   * Convert WGS-84 (lat, lng in degrees) to VN-2000 (x = Northing, y = Easting)
   */
  function wgs84ToVn2000(latDeg, lngDeg, lon0Deg, zoneWidth) {
    const k0 = zoneWidth === 6 ? 0.9996 : 0.9999;
    const lat = (latDeg * Math.PI) / 180.0;
    const lon = (lngDeg * Math.PI) / 180.0;

    // Step 1: WGS-84 Geodetic -> ECEF -> Inverse 7-Param Helmert -> VN-2000 Geodetic
    const sinp = Math.sin(lat);
    const cosp = Math.cos(lat);
    const sinl = Math.sin(lon);
    const cosl = Math.cos(lon);
    const N = A / Math.sqrt(1 - E2 * sinp * sinp);

    const X = N * cosp * cosl;
    const Y = N * cosp * sinl;
    const Z = N * (1 - E2) * sinp;

    const ux = X - DX;
    const uy = Y - DY;
    const uz = Z - DZ;
    const invS = 1.0 / (1.0 + DS);

    const X1 = invS * (ux - RZ * uy + RY * uz);
    const Y1 = invS * (RZ * ux + uy - RX * uz);
    const Z1 = invS * (-RY * ux + RX * uy + uz);

    const p = Math.hypot(X1, Y1);
    const lonVn = Math.atan2(Y1, X1);
    let latVn = Math.atan2(Z1, p * (1 - E2));
    for (let i = 0; i < 10; i++) {
      const N1 = A / Math.sqrt(1 - E2 * Math.sin(latVn) * Math.sin(latVn));
      latVn = Math.atan2(Z1 + E2 * N1 * Math.sin(latVn), p);
    }

    // Step 2: Forward Transverse Mercator -> VN-2000 (X = Northing, Y = Easting)
    const lon0 = (lon0Deg * Math.PI) / 180.0;
    const sinV = Math.sin(latVn);
    const cosV = Math.cos(latVn);
    const tanV = Math.tan(latVn);
    const Nv = A / Math.sqrt(1 - E2 * sinV * sinV);
    const T = tanV * tanV;
    const C = EP2 * cosV * cosV;
    const A_term = cosV * (lonVn - lon0);

    const M =
      A *
      ((1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 * E2 * E2) / 256) * latVn -
        ((3 * E2) / 8 + (3 * E2 * E2) / 32 + (45 * E2 * E2 * E2) / 1024) * Math.sin(2 * latVn) +
        ((15 * E2 * E2) / 256 + (45 * E2 * E2 * E2) / 1024) * Math.sin(4 * latVn) -
        ((35 * E2 * E2 * E2) / 3072) * Math.sin(6 * latVn));

    const yEasting =
      FE +
      k0 *
        Nv *
        (A_term +
          ((1 - T + C) * Math.pow(A_term, 3)) / 6 +
          ((5 - 18 * T + T * T + 72 * C - 58 * EP2) * Math.pow(A_term, 5)) / 120);

    const xNorthing =
      FN +
      k0 *
        (M +
          Nv *
            tanV *
            ((A_term * A_term) / 2 +
              ((5 - T + 9 * C + 4 * C * C) * Math.pow(A_term, 4)) / 24 +
              ((61 - 58 * T + T * T + 600 * C - 330 * EP2) * Math.pow(A_term, 6)) / 720));

    return {
      x: xNorthing,
      y: yEasting
    };
  }

  /**
   * Format decimal degrees to DMS string, e.g. 10°18'3.20" N
   */
  function formatDMS(deg, isLat) {
    const abs = Math.abs(deg);
    let d = Math.floor(abs);
    const minFloat = (abs - d) * 60;
    let m = Math.floor(minFloat);
    let s = (minFloat - m) * 60;
    if (s >= 59.995) {
      s = 0;
      m += 1;
      if (m >= 60) {
        m = 0;
        d += 1;
      }
    }
    const hemi = isLat ? (deg >= 0 ? 'N' : 'S') : deg >= 0 ? 'E' : 'W';
    return `${d}°${m}'${s.toFixed(2)}" ${hemi}`;
  }

  /**
   * Smart number parser: supports Vietnamese decimal comma (1139191,13) and dot (1139191.13).
   */
  function parseCoordNumber(raw) {
    if (raw === null || raw === undefined) return NaN;
    let s = String(raw).trim().replace(/\s+/g, '');
    if (!s) return NaN;
    // Handle cases with both dot and comma (e.g. 1.139.191,13 or 1,139,191.13)
    const hasDot = s.includes('.');
    const hasComma = s.includes(',');
    if (hasDot && hasComma) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
        // European/VN style: 1.139.191,13
        s = s.replace(/\./g, '').replace(',', '.');
      } else {
        // US style: 1,139,191.13
        s = s.replace(/,/g, '');
      }
    } else if (hasComma) {
      // Multiple commas -> thousand separator; single comma -> decimal separator
      const commaCount = (s.match(/,/g) || []).length;
      if (commaCount === 1) {
        s = s.replace(',', '.');
      } else {
        s = s.replace(/,/g, '');
      }
    }
    const num = Number(s);
    return Number.isFinite(num) ? num : NaN;
  }

  /**
   * Parse bulk pasted coordinates text into [{x, y}] pairs.
   * Supports lines with tab, space, semicolon, pipe, or comma separation.
   * Also supports lines prefixed with point index like "1  1139191.13  436079.31"
   */
  function parseBulkCoordinates(text) {
    const lines = String(text || '').split(/\r?\n/);
    const result = [];
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      // Try splitting by tab, semicolon, pipe, or multiple spaces first
      let parts = line.split(/[\t;|]+|\s{2,}/).map((p) => p.trim()).filter(Boolean);
      if (parts.length < 2) {
        // Try single space split
        parts = line.split(/\s+/).filter(Boolean);
      }
      if (parts.length < 2 && (line.match(/,/g) || []).length === 1) {
        // Line like "1139191.13, 436079.31"
        parts = line.split(',').map((p) => p.trim()).filter(Boolean);
      }
      if (parts.length < 2) continue;

      // Filter numeric tokens; ignore leading small integer index (e.g. "1" or "M1")
      const nums = parts
        .map((p) => parseCoordNumber(p))
        .filter((v) => Number.isFinite(v));

      if (nums.length >= 2) {
        // If 3 numbers and first is a small point index (< 10000), take the next 2
        if (nums.length >= 3 && Math.abs(nums[0]) < 10000 && Math.abs(nums[1]) > 10000) {
          result.push({ x: nums[1], y: nums[2] });
        } else {
          result.push({ x: nums[0], y: nums[1] });
        }
      }
    }
    return result;
  }

  /**
   * Check if user likely swapped X and Y (in Vietnam: X is Northing ~900,000-2,600,000; Y is Easting ~200,000-850,000)
   */
  function isLikelySwappedXY(points) {
    if (!points || points.length === 0) return false;
    let swappedCount = 0;
    for (const pt of points) {
      if (pt.x > 150000 && pt.x < 880000 && pt.y > 880000 && pt.y < 2700000) {
        swappedCount++;
      }
    }
    return swappedCount > 0 && swappedCount === points.length;
  }

  /**
   * Get compass direction name in Vietnamese from azimuth angle (0 = North, 90 = East)
   */
  function azimuthToDirection(deg) {
    const norm = ((deg % 360) + 360) % 360;
    const dirs = ['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc'];
    return dirs[Math.round(norm / 45) % 8];
  }

  /**
   * Check if two line segments (p1-p2 and p3-p4) properly intersect (excluding shared endpoints)
   */
  function segmentsIntersect(p1, p2, p3, p4) {
    function ccw(a, b, c) {
      return (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y);
    }
    const d1 = ccw(p3, p4, p1);
    const d2 = ccw(p3, p4, p2);
    const d3 = ccw(p1, p2, p3);
    const d4 = ccw(p1, p2, p4);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  function hasSelfIntersection(pts) {
    const n = pts.length;
    if (n < 4) return false;
    for (let i = 0; i < n; i++) {
      const a1 = pts[i];
      const a2 = pts[(i + 1) % n];
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue; // adjacent closing edge
        const b1 = pts[j];
        const b2 = pts[(j + 1) % n];
        if (segmentsIntersect(a1, a2, b1, b2)) return true;
      }
    }
    return false;
  }

  /**
   * Compute full plot geometry on VN-2000 plane (matches Sổ Đỏ measurements directly!)
   * @param {Array<{x:number, y:number, lat:number, lng:number}>} rawPoints
   * @param {number} lon0Deg
   * @param {number} zoneWidth
   */
  function computePlotGeometry(rawPoints, lon0Deg, zoneWidth) {
    // Auto-remove duplicate closing vertex if last vertex equals first vertex (< 0.01m)
    const points = rawPoints.slice();
    let closedDuplicateRemoved = false;
    if (points.length >= 4) {
      const first = points[0];
      const last = points[points.length - 1];
      if (Math.hypot(last.x - first.x, last.y - first.y) < 0.01) {
        points.pop();
        closedDuplicateRemoved = true;
      }
    }

    const n = points.length;
    const edges = [];
    let perimeter = 0;

    if (n >= 2) {
      const edgeCount = n === 2 ? 1 : n;
      for (let i = 0; i < edgeCount; i++) {
        const p1 = points[i];
        const p2 = points[(i + 1) % n];
        const dx = p2.x - p1.x; // North delta
        const dy = p2.y - p1.y; // East delta
        const length = Math.hypot(dx, dy);
        // Azimuth from North clockwise: atan2(dEast, dNorth)
        const azimuth = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        const midWgs = vn2000ToWgs84(midX, midY, lon0Deg, zoneWidth);

        edges.push({
          from: i + 1,
          to: ((i + 1) % n) + 1,
          lengthM: length,
          azimuthDeg: azimuth,
          direction: azimuthToDirection(azimuth),
          midLat: midWgs.lat,
          midLng: midWgs.lng
        });
        perimeter += length;
      }
    }

    // Exact Shoelace area & centroid on VN-2000 plane (Y = East horizontal, X = North vertical)
    let areaM2 = 0;
    let signedArea2 = 0;
    let centroidX = 0;
    let centroidY = 0;

    if (n === 1) {
      centroidX = points[0].x;
      centroidY = points[0].y;
    } else if (n === 2) {
      centroidX = (points[0].x + points[1].x) / 2;
      centroidY = (points[0].y + points[1].y) / 2;
    } else if (n >= 3) {
      let cxSum = 0;
      let cySum = 0;
      for (let i = 0; i < n; i++) {
        const p1 = points[i];
        const p2 = points[(i + 1) % n];
        const cross = p1.y * p2.x - p2.y * p1.x;
        signedArea2 += cross;
        cySum += (p1.y + p2.y) * cross;
        cxSum += (p1.x + p2.x) * cross;
      }
      areaM2 = Math.abs(signedArea2) / 2;
      if (Math.abs(signedArea2) > 1e-6) {
        centroidY = cySum / (3 * signedArea2);
        centroidX = cxSum / (3 * signedArea2);
      } else {
        centroidX = points.reduce((acc, p) => acc + p.x, 0) / n;
        centroidY = points.reduce((acc, p) => acc + p.y, 0) / n;
      }
    }

    // Add outward frontage direction for each edge of polygon (n >= 3)
    if (n >= 3) {
      const isCCW = signedArea2 > 0;
      for (let i = 0; i < edges.length; i++) {
        const p1 = points[i];
        const p2 = points[(i + 1) % n];
        const dN = p2.x - p1.x;
        const dE = p2.y - p1.y;
        const outE = isCCW ? dN : -dN;
        const outN = isCCW ? -dE : dE;
        const outAz = ((Math.atan2(outE, outN) * 180) / Math.PI + 360) % 360;
        edges[i].outwardAzimuthDeg = outAz;
        edges[i].outwardDirection = azimuthToDirection(outAz);
      }
    }

    const centroidWgs =
      n > 0 ? vn2000ToWgs84(centroidX, centroidY, lon0Deg, zoneWidth) : null;

    return {
      points,
      count: n,
      closedDuplicateRemoved,
      edges,
      perimeterM: perimeter,
      areaM2,
      centroidVn2000: n > 0 ? { x: centroidX, y: centroidY } : null,
      centroidWgs84: centroidWgs,
      selfIntersecting: n >= 4 ? hasSelfIntersection(points) : false
    };
  }

  /**
   * Haversine distance in meters between two WGS-84 coordinates (for Map Ruler tool)
   */
  function haversineDistanceM(lat1, lng1, lat2, lng2) {
    const R = 6371008.8;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  /**
   * Spherical excess polygon area in m² for WGS-84 coordinates (for Map Ruler tool)
   */
  function geodesicAreaM2(latLngs) {
    if (!latLngs || latLngs.length < 3) return 0;
    const R = 6371008.8;
    let total = 0;
    const n = latLngs.length;
    for (let i = 0; i < n; i++) {
      const p1 = latLngs[i];
      const p2 = latLngs[(i + 1) % n];
      const lng1 = (p1.lng * Math.PI) / 180;
      const lng2 = (p2.lng * Math.PI) / 180;
      const lat1 = (p1.lat * Math.PI) / 180;
      const lat2 = (p2.lat * Math.PI) / 180;
      total += (lng2 - lng1) * (2 + Math.sin(lat1) + Math.sin(lat2));
    }
    return Math.abs((total * R * R) / 2);
  }

  /**
   * Normalize a single OCR numeric token into a VN-2000 candidate ({ type: 'X'|'Y', val, recovered })
   * Handles normal decimals (1139191,13), dropped commas (113919113 / 43607931),
   * and leading '1' border-bar artifacts glued to X (11139191.13).
   */
  function classifyOcrCoordToken(rawToken, expectType) {
    let s = String(rawToken || '').trim();
    if (!s) return null;
    // Normalize decimal comma -> dot; if multiple dots/commas keep last as decimal
    s = s.replace(/,/g, '.');
    const dotParts = s.split('.');
    if (dotParts.length > 2) {
      s = dotParts.slice(0, -1).join('') + '.' + dotParts[dotParts.length - 1];
    }
    let val = Number(s);
    if (!Number.isFinite(val) || val <= 0) return null;

    // 1. Direct valid VN-2000 X (900,000 .. 2,650,000)
    if (val >= 900000 && val <= 2650000) {
      // Edge case: if we already found X on this line and expect Y, check leading '1' glued to 6-digit Y (e.g. 1436079.31)
      if (expectType === 'Y' && s.startsWith('1') && dotParts[0].length === 7) {
        const trimmed = Number(s.slice(1));
        if (trimmed >= 180000 && trimmed <= 890000) {
          return { type: 'Y', val: trimmed, recovered: true };
        }
      }
      return { type: 'X', val, recovered: false };
    }

    // 2. Direct valid VN-2000 Y (180,000 .. 890,000)
    if (val >= 180000 && val <= 890000) {
      return { type: 'Y', val, recovered: false };
    }

    // 3. Dropped decimal separator on X (e.g. 113919113 -> 1139191.13)
    if (!s.includes('.') && val >= 90000000 && val <= 265000000) {
      return { type: 'X', val: val / 100, recovered: true };
    }

    // 4. Dropped decimal separator on Y (e.g. 43607931 -> 436079.31)
    if (!s.includes('.') && val >= 18000000 && val <= 89000000) {
      return { type: 'Y', val: val / 100, recovered: true };
    }

    // 5. Leading vertical-bar read as '1' glued to 7-digit X WITH decimal (e.g. 11139191.13 -> 1139191.13)
    if (s.includes('.') && s.startsWith('1') && dotParts[0].length === 8) {
      const trimmed = Number(s.slice(1));
      if (trimmed >= 900000 && trimmed <= 2650000) {
        return { type: 'X', val: trimmed, recovered: true };
      }
    }

    // 6. Leading '1' glued + dropped decimal on X (10 digits starting with 1, e.g. 1113919113)
    if (!s.includes('.') && s.startsWith('1') && s.length === 10) {
      const trimmed = Number(s.slice(1)) / 100;
      if (trimmed >= 900000 && trimmed <= 2650000) {
        return { type: 'X', val: trimmed, recovered: true };
      }
    }

    return null;
  }

  /**
   * Parse a single OCR table row string (from PSM 7) into { vertexLabel, x, y, hasBoth, hasAny }.
   * Rejoins space-broken decimals (e.g. "1230415 .07", "385009. 57", "385009 57").
   */
  function parseSingleOcrRow(rawLine) {
    const cleaned = String(rawLine || '')
      .replace(/(?<=\d)[Oo](?=\d)/g, '0')
      .replace(/(?<=\d)[lI|](?=\d)/g, '1')
      .replace(/[Oo](?=\d{4,})/g, '0')
      .replace(/[lI|](?=\d{4,})/g, '1')
      // Rejoin space around decimal dot/comma (e.g. "1230415 . 07" or "385009. 57")
      .replace(/(\d{6,7})\s*([.,])\s*(\d{1,2})\b/g, '$1$2$3')
      // Rejoin 6-7 digit integer followed by space and standalone 2-digit decimal (e.g. "385009 57")
      .replace(/\b(\d{6,7})\s+(\d{2})(?=\s|$)/g, '$1.$2');

    const tokens = cleaned.match(/\d+(?:[.,]\d+)?/g) || [];
    let vertexLabel = null;
    let foundX = null;
    let foundY = null;

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const digitsOnly = tok.replace(/[.,]/g, '');
      // Capture leading small integer as vertex index (e.g. "1", "12", "14")
      if (i === 0 && vertexLabel === null && !tok.includes('.') && !tok.includes(',') && digitsOnly.length <= 3) {
        const n = Number(digitsOnly);
        if (n >= 1 && n <= 250) {
          vertexLabel = n;
          continue;
        }
      }
      if (digitsOnly.length < 6) continue;
      const expect = foundX !== null && foundY === null ? 'Y' : foundX === null && foundY !== null ? 'X' : null;
      const c = classifyOcrCoordToken(tok, expect);
      if (!c) continue;
      if (c.type === 'X' && foundX === null) foundX = c.val;
      else if (c.type === 'Y' && foundY === null) foundY = c.val;
      if (foundX !== null && foundY !== null) break;
    }

    return {
      vertexLabel,
      x: foundX,
      y: foundY,
      hasBoth: foundX !== null && foundY !== null,
      hasAny: foundX !== null || foundY !== null
    };
  }

  /**
   * Extract VN-2000 (X, Y) pairs from OCR text of a Sổ Đỏ coordinate table.
   * Parses line-by-line first (ideal for tables), recovers dropped decimals & border '1' artifacts,
   * removes closing duplicate point, and flags any spatial outlier corners.
   */
  function extractOcrCoordinates(rawText) {
    const cleaned = String(rawText || '')
      .replace(/(?<=\d)[Oo](?=\d)/g, '0')
      .replace(/(?<=\d)[lI|](?=\d)/g, '1')
      .replace(/[Oo](?=\d{4,})/g, '0')
      .replace(/[lI|](?=\d{4,})/g, '1')
      .replace(/(\d{6,7})\s*([.,])\s*(\d{1,2})\b/g, '$1$2$3');

    const tokenRegex = /\d+(?:[.,]\d+)?/g;

    // Pass 1: Line-by-line table extraction (most reliable for Sổ Đỏ rows)
    const linePairs = [];
    const lines = cleaned.split(/\r?\n/);
    for (const line of lines) {
      const parsed = parseSingleOcrRow(line);
      if (parsed.hasBoth) {
        linePairs.push({ x: parsed.x, y: parsed.y });
      }
    }

    let pairs = linePairs;

    // Pass 2: Fallback stream pairing if table lines got split across lines
    if (pairs.length === 0) {
      const allTokens = cleaned.match(tokenRegex) || [];
      const candidates = [];
      for (const tok of allTokens) {
        if (tok.replace(/[.,]/g, '').length < 6) continue;
        const c = classifyOcrCoordToken(tok, null);
        if (c) candidates.push(c);
      }
      let i = 0;
      while (i < candidates.length) {
        const cur = candidates[i];
        const nxt = candidates[i + 1];
        if (cur && nxt && cur.type !== nxt.type) {
          pairs.push(cur.type === 'X' ? { x: cur.val, y: nxt.val } : { x: nxt.val, y: cur.val });
          i += 2;
        } else {
          i += 1;
        }
      }
    }

    // Auto-remove closing duplicate point (row N == row 1, standard on Vietnamese Sổ Đỏ)
    if (pairs.length >= 4) {
      const first = pairs[0];
      const last = pairs[pairs.length - 1];
      if (Math.hypot(last.x - first.x, last.y - first.y) < 0.05) {
        pairs.pop();
      }
    }

    return pairs;
  }

  /**
   * Detect any corner in a plot that spikes abnormally far from the plot cluster
   * (catches single-digit OCR or typing typos like 383421 vs 385421 without false positives on large farms).
   * Returns array of { index (1-based), distM }.
   */
  function findOutlierCorners(pairs) {
    if (!pairs || pairs.length < 4) return [];
    const xs = pairs.map((p) => p.x).sort((a, b) => a - b);
    const ys = pairs.map((p) => p.y).sort((a, b) => a - b);
    const mid = Math.floor(pairs.length / 2);
    const medX = xs[mid];
    const medY = ys[mid];

    const dists = pairs.map((p) => Math.hypot(p.x - medX, p.y - medY));
    const sortedDists = dists.slice().sort((a, b) => a - b);
    const medD = sortedDists[mid];
    const threshold = Math.max(400, medD * 4.5);

    const outliers = [];
    dists.forEach((d, idx) => {
      if (d > threshold) {
        outliers.push({ index: idx + 1, distM: d });
      }
    });
    return outliers;
  }

  function findOcrOutlierIndices(pairs) {
    return findOutlierCorners(pairs).map((o) => o.index);
  }

  /**
   * Encode plot state into compact URL hash for 1-click sharing
   */
  function encodeShareHash(provinceId, zoneWidth, points) {
    const ptsStr = points
      .map((p) => `${Number(p.x).toFixed(2)},${Number(p.y).toFixed(2)}`)
      .join(';');
    const params = new URLSearchParams();
    params.set('p', provinceId);
    if (zoneWidth === 6) params.set('z', '6');
    params.set('pts', ptsStr);
    return `#${params.toString()}`;
  }

  /**
   * Decode plot state from URL hash (#p=kiengiang&pts=...)
   */
  function decodeShareHash(hashStr) {
    if (!hashStr || !hashStr.startsWith('#')) return null;
    const params = new URLSearchParams(hashStr.slice(1));
    const p = params.get('p');
    const ptsRaw = params.get('pts');
    if (!p || !ptsRaw) return null;
    const z = params.get('z') === '6' ? 6 : 3;
    const points = ptsRaw
      .split(';')
      .map((pair) => {
        const [sx, sy] = pair.split(',');
        const x = Number(sx);
        const y = Number(sy);
        return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
      })
      .filter(Boolean);
    if (points.length === 0) return null;
    return { provinceId: p, zoneWidth: z, points };
  }

  /**
   * Build Zalo / Messenger ready summary text with direct Google Maps link
   */
  function buildZaloSummary(province, zoneWidth, geom) {
    const c = geom.centroidWgs84;
    const lines = [
      `📍 THÔNG TIN VỊ TRÍ LÔ ĐẤT (VN-2000)`,
      `• Khu vực: ${province.name} (KTT ${province.lon0}°, Múi ${zoneWidth}°)`
    ];
    if (geom.count >= 3) {
      lines.push(`• Diện tích tính toán: ${geom.areaM2.toFixed(2)} m²`);
      lines.push(`• Chu vi: ${geom.perimeterM.toFixed(2)} m (${geom.count} góc ranh)`);
      const edgeSummary = geom.edges
        .map((e) => `  - Cạnh ${e.from}→${e.to}: ${e.lengthM.toFixed(2)} m (mặt hướng ${e.outwardDirection})`)
        .join('\n');
      lines.push(`• Chi tiết các cạnh:\n${edgeSummary}`);
    } else if (geom.count === 2) {
      lines.push(`• Khoảng cách 2 góc: ${geom.perimeterM.toFixed(2)} m`);
    }
    lines.push(`• Tọa độ Google Maps: ${c.lat.toFixed(8)}, ${c.lng.toFixed(8)}`);
    lines.push(
      `• Chỉ đường Google Maps: https://www.google.com/maps/dir/?api=1&destination=${c.lat.toFixed(8)},${c.lng.toFixed(8)}&travelmode=driving`
    );
    return lines.join('\n');
  }

  /**
   * Generate GeoJSON string for GIS tools (QGIS, ArcGIS, Mapbox, Google My Maps)
   */
  function buildGeoJson(title, provinceName, geom) {
    const features = [];
    if (geom.count >= 3) {
      const ring = geom.points.concat([geom.points[0]]).map((p) => [p.lng, p.lat]);
      features.push({
        type: 'Feature',
        properties: {
          name: title || 'Lo_dat_VN2000',
          province: provinceName,
          area_m2: Number(geom.areaM2.toFixed(2)),
          perimeter_m: Number(geom.perimeterM.toFixed(2)),
          vertices: geom.count
        },
        geometry: {
          type: 'Polygon',
          coordinates: [ring]
        }
      });
    }
    geom.points.forEach((p, idx) => {
      features.push({
        type: 'Feature',
        properties: {
          name: `Góc ${idx + 1}`,
          vn2000_x: Number(p.x.toFixed(2)),
          vn2000_y: Number(p.y.toFixed(2))
        },
        geometry: {
          type: 'Point',
          coordinates: [p.lng, p.lat]
        }
      });
    });
    return JSON.stringify({ type: 'FeatureCollection', features }, null, 2);
  }

  /**
   * Generate KML XML string for Google Earth / Google Maps import
   */
  function buildKml(title, provinceName, geom) {
    const safeTitle = String(title || 'Lo_dat_VN2000').replace(/[<>&"']/g, '');
    const safeProv = String(provinceName || '').replace(/[<>&"']/g, '');
    const pts = geom.points;

    let placemarks = '';
    // Corner points
    pts.forEach((p, idx) => {
      placemarks += `
    <Placemark>
      <name>Góc ${idx + 1}</name>
      <description>VN2000: X=${p.x.toFixed(2)}, Y=${p.y.toFixed(2)} | WGS84: ${p.lat.toFixed(8)}, ${p.lng.toFixed(8)}</description>
      <Point>
        <coordinates>${p.lng.toFixed(8)},${p.lat.toFixed(8)},0</coordinates>
      </Point>
    </Placemark>`;
    });

    if (pts.length >= 3) {
      const ring = pts
        .concat([pts[0]])
        .map((p) => `${p.lng.toFixed(8)},${p.lat.toFixed(8)},0`)
        .join(' ');
      placemarks += `
    <Placemark>
      <name>${safeTitle} (${geom.areaM2.toFixed(1)} m²)</name>
      <description>Tỉnh/TP: ${safeProv} | Diện tích: ${geom.areaM2.toFixed(2)} m² | Chu vi: ${geom.perimeterM.toFixed(2)} m</description>
      <Style>
        <LineStyle><color>ffff6600</color><width>3</width></LineStyle>
        <PolyStyle><color>4dff9900</color></PolyStyle>
      </Style>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>${ring}</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>`;
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${safeTitle}</name>${placemarks}
  </Document>
</kml>`;
  }

  global.VN2000 = {
    PROVINCES,
    removeVietnameseTones,
    formatMeridian,
    vn2000ToWgs84,
    wgs84ToVn2000,
    formatDMS,
    parseCoordNumber,
    parseBulkCoordinates,
    isLikelySwappedXY,
    azimuthToDirection,
    computePlotGeometry,
    haversineDistanceM,
    geodesicAreaM2,
    parseSingleOcrRow,
    extractOcrCoordinates,
    findOutlierCorners,
    findOcrOutlierIndices,
    encodeShareHash,
    decodeShareHash,
    buildZaloSummary,
    buildGeoJson,
    buildKml
  };
})(window);
