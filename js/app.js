/* ==============================================
   app.js - Toàn bộ logic của website đăng ký bài báo khoa học LHU
   Phiên bản: 2026-06 (Sản phẩm tối ưu chỉ có 3 tab: Đăng kí bài báo, Thống kê, Quản lý)
   ============================================== */

const TYPES = ['dangkybaibao'];
const TYPE_LABEL = {
  dangkybaibao: 'Đăng kí bài báo'
};

// Bảng giá chất lượng Q
const Q_PRICES = {
  'WoS Q1': 100000000,
  'WoS Q2': 75000000,
  'WoS Q3': 60000000,
  'WoS Q4': 50000000,
  'ESCI': 35000000,
  'Scopus Q1': 60000000,
  'Scopus Q2': 50000000,
  'Scopus Q3': 45000000,
  'Scopus Q4': 40000000,
  'Scopus Không Q': 20000000
};

// ======= Helper với IndexedDB =======
const DB_NAME = 'DocumentDB';
const DB_VERSION = 1;
const STORE_NAME = 'documents';

function uid() {
  return 'id_' + Math.random().toString(36).slice(2, 9) + Date.now();
}

function getCurrentYear() {
  return new Date().getFullYear();
}

// Khởi tạo IndexedDB
function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('type', 'type', { unique: false });
        store.createIndex('no', 'no', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
  });
}

// Lấy tất cả documents (tất cả bài báo)
async function getAllDocs() {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Lỗi getAllDocs:', e);
    return [];
  }
}

// Lấy bài báo theo ID
async function getDocById(id) {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Lỗi getDocById:', e);
    return null;
  }
}

// Xóa bài báo khỏi DB
async function deleteDocFromDB(id) {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);

      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Lỗi deleteDocFromDB:', e);
    throw e;
  }
}

// Cập nhật bài báo
async function updateDoc(id, updates) {
  try {
    const db = await initDB();
    const entry = await getDocById(id);
    if (!entry) throw new Error('Không tìm thấy thông tin bài báo');

    const updatedEntry = { ...entry, ...updates };

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(updatedEntry);

      request.onsuccess = () => resolve(updatedEntry);
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Lỗi updateDoc:', e);
    throw e;
  }
}

// Lưu bài báo mới đăng ký
async function saveArticle(data) {
  try {
    const db = await initDB();
    const entry = {
      id: uid(),
      type: 'dangkybaibao',
      no: data.no,
      slBaibao: parseInt(data.slBaibao) || 1,
      tacgiaDangky: data.tacgiaDangky,
      tenBaibao: data.tenBaibao,
      thang: parseInt(data.thang) || 1,
      hientrang: data.hientrang,
      slTacgia: parseInt(data.slTacgia) || 1,
      tenTapchi: data.tenTapchi,
      issn: data.issn,
      hesoChatluong: data.hesoChatluong,

      // Thuộc tính tài chính mới
      chatluongQ: data.chatluongQ,
      sotien: parseFloat(data.sotien) || 0,
      thanhtien: parseFloat(data.thanhtien) || 0,
      loaiThanhtien: data.loaiThanhtien,

      createdAt: new Date().toISOString(),
      authorEmail: data.currentUser ? data.currentUser.email : 'anonymous'
    };

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.add(entry);

      request.onsuccess = () => resolve(entry);
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Lỗi saveArticle:', e);
    throw e;
  }
}

// ======= CÁC HÀM XÁC THỰC VÀ QUYỀN HẠN =======
function getCurrentUser() {
  try { return JSON.parse(localStorage.getItem('currentUser') || 'null'); }
  catch { return null; }
}

function canCurrentUserSave() {
  const cur = getCurrentUser();
  if (!cur) return false;
  const users = JSON.parse(localStorage.getItem('users') || '{}');
  const u = users[cur.email];
  return u ? (u.allowSave !== false) : false;
}

function canCurrentUserLogin(email) {
  const users = JSON.parse(localStorage.getItem('users') || '{}');
  const u = users[email];
  if (!u) return false;
  if (u.role === 'admin') {
    return u.allowLogin !== false;
  }
  return u.allowLogin === true;
}

// ======= MENU HEADER =======
function renderMenu(activeKey) {
  const menu = document.getElementById('app-menu');
  menu.innerHTML = '';

  const cur = getCurrentUser();

  const items = [
    { k: 'dangkybaibao', t: 'Đăng kí bài báo' }
  ];

  if (cur && cur.role === 'admin') {
    items.push(
      { k: 'thongke', t: 'Thống kê' },
      { k: 'quanly', t: 'Quản lý' }
    );
  }

  items.forEach(it => {
    const a = document.createElement('a');
    a.href = 'javascript:void(0)';
    a.textContent = it.t;
    a.dataset.key = it.k;
    a.className = (it.k === activeKey) ? 'active' : '';
    a.onclick = () => navigateTo(it.k);
    menu.appendChild(a);
  });

  // Nút xuất Excel (chỉ admin thấy)
  if (cur && cur.role === 'admin') {
    const excelBtn = document.createElement('button');
    excelBtn.type = 'button';
    excelBtn.className = 'excel-export-btn';
    excelBtn.innerHTML = `
      <img src="icons8-excel-50.png" alt="Excel" style="width:18px;height:18px;margin-right:6px;">
      <span>Xuất Excel</span>
    `;
    excelBtn.onclick = exportToExcel;
    menu.appendChild(excelBtn);
  }
}

// Hàm cập nhật nhãn và tiền của form đăng ký
function updateFormCalculation() {
  const hientrang = document.getElementById('hientrang').value;
  const slTacgia = parseInt(document.getElementById('slTacgia').value) || 1;
  const qVal = document.getElementById('chatluongQ').value;

  const lblChatluongQ = document.getElementById('lblChatluongQ');
  const lblThanhtien = document.getElementById('lblThanhtien');
  const sotienKhenthuong = document.getElementById('sotienKhenthuong');
  const thanhtienVal = document.getElementById('thanhtienVal');

  if (!lblChatluongQ || !lblThanhtien) return;

  // Cập nhật nhãn và trạng thái theo Hiện trạng
  if (hientrang === 'Online và Index Source') {
    lblChatluongQ.innerHTML = 'Chọn số tiền theo Chất lượng Q <br><span style="font-size:11px;color:#006064;font-weight:bold;">Hiện trạng: Bài báo Online và Index Source</span>';
    lblThanhtien.innerHTML = 'Thành tiền (thực chi) <br><span style="font-size:11px;visibility:hidden">&nbsp;</span>';
  } else {
    lblChatluongQ.innerHTML = 'Chọn số tiền theo Chất lượng Q <br><span style="font-size:11px;color:#e65100;font-weight:bold;">Hiện trạng: Submission/Review/Accepted/Proof/Online Nhưng chưa Index source</span>';
    lblThanhtien.innerHTML = 'Thành tiền (Chưa chi) <br><span style="font-size:11px;visibility:hidden">&nbsp;</span>';
  }

  // Tính toán số tiền
  const basePrice = Q_PRICES[qVal] || 0;
  if (sotienKhenthuong) {
    sotienKhenthuong.value = basePrice.toLocaleString('vi-VN') + ' VNĐ';
  }

  if (thanhtienVal) {
    const result = basePrice / slTacgia;
    thanhtienVal.value = result.toLocaleString('vi-VN') + ' VNĐ';
  }
}

// ======= TRANG ĐĂNG KÝ BÀI BÁO (Giao diện chính) =======
function renderDangKyBaiBaoPage() {
  const main = document.getElementById('app-content');
  main.innerHTML = '<h2>Đăng ký bài báo khoa học</h2>';

  const cur = getCurrentUser();
  if (!cur) return;

  // --- FORM ĐĂNG KÝ ---
  const formCard = document.createElement('div');
  formCard.className = 'row-card';
  formCard.style.padding = '24px';
  formCard.style.marginBottom = '24px';

  formCard.innerHTML = `
    <h3 style="color:#005F9E;margin-bottom:18px;font-size:18px;font-weight:600;display:flex;align-items:center;gap:8px">
      <span>Đăng ký bài báo khoa học mới</span>
    </h3>
    <form id="article-form" style="display:grid;grid-template-columns:repeat(12, 1fr);gap:16px;">
      
      <!-- Tên bài báo -->
      <div style="grid-column: span 12;">
        <label class="field-label">Tên bài báo <span class="required">*</span></label>
        <input type="text" id="tenBaibao" class="executor-input" style="height:40px;width:100%" placeholder="Nhập tên bài báo khoa học..." required>
      </div>
      
      <!-- Tên tác giả đăng ký -->
      <div style="grid-column: span 6;">
        <label class="field-label">Tên tác giả đăng ký <span class="required">*</span></label>
        <input type="text" id="tacgiaDangky" class="executor-input" style="height:40px;width:100%" placeholder="Nhập họ tên tác giả đăng ký..." value="${cur.scientist_name || ''}" required>
      </div>
      
      <!-- Số lượng tác giả -->
      <div style="grid-column: span 3;">
        <label class="field-label">Số lượng tác giả trong bài báo <span class="required">*</span></label>
        <input type="number" id="slTacgia" class="executor-input" style="height:40px;width:100%;text-align:center" min="1" value="1" required>
      </div>

      <!-- Số lượng bài báo -->
      <div style="grid-column: span 3;">
        <label class="field-label">SL bài báo <span class="required">*</span></label>
        <input type="number" id="slBaibao" class="executor-input" style="height:40px;width:100%;text-align:center" min="1" value="1" required>
      </div>
      
      <!-- Tên tạp chí -->
      <div style="grid-column: span 6;">
        <label class="field-label">Tên tạp chí <span class="required">*</span></label>
        <input type="text" id="tenTapchi" class="executor-input" style="height:40px;width:100%" placeholder="Nhập tên tạp chí..." required>
      </div>
      
      <!-- ISSN -->
      <div style="grid-column: span 3;">
        <label class="field-label">ISSN <span class="required">*</span></label>
        <input type="text" id="issn" class="executor-input" style="height:40px;width:100%;text-align:center" placeholder="Nhập mã ISSN..." required>
      </div>
      
      <!-- Hệ số chất lượng -->
      <div style="grid-column: span 3;">
        <label class="field-label">Hệ số chất lượng <span class="required">*</span></label>
        <input type="text" id="hesoChatluong" class="executor-input" style="height:40px;width:100%;text-align:center" placeholder="Chỉ số IF..." required>
      </div>
      
      <!-- Tháng đăng ký -->
      <div style="grid-column: span 6;">
        <label class="field-label">Tháng <span class="required">*</span></label>
        <select id="thang" class="executor-input" style="height:40px;width:100%;cursor:pointer;" required>
          <option value="" disabled selected>-- Chọn tháng --</option>
          ${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">Tháng ${i + 1}</option>`).join('')}
        </select>
      </div>
      
      <!-- Hiện trạng -->
      <div style="grid-column: span 6;">
        <label class="field-label">Hiện trạng <span class="required">*</span></label>
        <select id="hientrang" class="executor-input" style="height:40px;width:100%;cursor:pointer;" required>
          <option value="" disabled selected>-- Chọn hiện trạng --</option>
          <option value="Online và Index Source">Online và Index Source</option>
          <option value="Submitted">Submitted</option>
          <option value="Review">Review</option>
          <option value="Accept">Accept</option>
          <option value="Chỉ online">Chỉ online</option>
        </select>
      </div>

      <!-- Chọn số tiền theo Chất lượng Q -->
      <div style="grid-column: span 6;">
        <label class="field-label" id="lblChatluongQ">Chọn số tiền theo Chất lượng Q <span class="required">*</span></label>
        <select id="chatluongQ" class="executor-input" style="height:40px;width:100%;cursor:pointer;" required>
          <option value="" disabled selected>-- Chọn loại & số tiền --</option>
          <option value="WoS Q1">WoS Q1: 100.000.000 VNĐ</option>
          <option value="WoS Q2">WoS Q2: 75.000.000 VNĐ</option>
          <option value="WoS Q3">WoS Q3: 60.000.000 VNĐ</option>
          <option value="WoS Q4">WoS Q4: 50.000.000 VNĐ</option>
          <option value="ESCI">ESCI: 35.000.000 VNĐ</option>
          <option value="Scopus Q1">Scopus Q1: 60.000.000 VNĐ</option>
          <option value="Scopus Q2">Scopus Q2: 50.000.000 VNĐ</option>
          <option value="Scopus Q3">Scopus Q3: 45.000.000 VNĐ</option>
          <option value="Scopus Q4">Scopus Q4: 40.000.000 VNĐ</option>
          <option value="Scopus Không Q">Scopus Không Q: 20.000.000 VNĐ</option>
        </select>
      </div>

      <!-- Số tiền khen thưởng (read-only) -->
      <div style="grid-column: span 3;">
        <label class="field-label">Số tiền khen thưởng <br><span style="font-size:11px;visibility:hidden">&nbsp;</span></label>
        <input type="text" id="sotienKhenthuong" class="executor-input" style="height:40px;width:100%;background:#f0f5ff;text-align:center;" readonly value="0 VNĐ">
      </div>

      <!-- Thành tiền (thực chi / Chưa chi) -->
      <div style="grid-column: span 3;">
        <label class="field-label" id="lblThanhtien">Thành tiền <br><span style="font-size:11px;visibility:hidden">&nbsp;</span></label>
        <input type="text" id="thanhtienVal" class="executor-input" style="height:40px;width:100%;background:#f0f5ff;font-weight:bold;color:#005F9E;text-align:center;" readonly value="0 VNĐ">
      </div>
      
      <!-- Form actions -->
      <div style="grid-column: span 12; display:flex; justify-content:flex-end; gap:12px; margin-top:8px;">
        <button type="button" id="btn-reset-form" class="btn btn-ghost" style="padding:10px 20px;">Làm mới</button>
        <button type="submit" class="btn btn-primary" style="padding:10px 24px;">Đăng ký bài báo</button>
      </div>
      
    </form>
  `;

  main.appendChild(formCard);

  // Gắn trigger tính tiền tự động cho Form đăng ký
  const triggerInputs = ['hientrang', 'slTacgia', 'chatluongQ'];
  triggerInputs.forEach(id => {
    document.getElementById(id).addEventListener('change', updateFormCalculation);
  });
  document.getElementById('slTacgia').addEventListener('input', updateFormCalculation);

  // --- BỘ LỌC TÌM KIẾM ---
  const filterCard = document.createElement('div');
  filterCard.style.background = '#f0f5ff';
  filterCard.style.padding = '16px 20px';
  filterCard.style.borderRadius = '10px';
  filterCard.style.marginBottom = '20px';
  filterCard.style.display = 'grid';
  filterCard.style.gridTemplateColumns = 'repeat(12, 1fr)';
  filterCard.style.gap = '12px';
  filterCard.style.alignItems = 'end';

  filterCard.innerHTML = `
    <div style="grid-column: span 5;">
      <label style="display:block;font-size:12px;color:#52657a;margin-bottom:4px;font-weight:600">Tìm kiếm bài báo / Tác giả</label>
      <input type="text" id="searchKeyword" class="executor-input" style="height:38px;padding:8px 10px;font-size:13px;width:100%" placeholder="Nhập từ khóa cần tìm...">
    </div>
    
    <div style="grid-column: span 3;">
      <label style="display:block;font-size:12px;color:#52657a;margin-bottom:4px;font-weight:600">Lọc theo tháng</label>
      <select id="filterThang" class="executor-input" style="height:38px;padding:8px 10px;font-size:13px;width:100%;cursor:pointer;">
        <option value="">Tất cả</option>
        ${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">Tháng ${i + 1}</option>`).join('')}
      </select>
    </div>
    
    <div style="grid-column: span 4;">
      <label style="display:block;font-size:12px;color:#52657a;margin-bottom:4px;font-weight:600">Lọc hiện trạng</label>
      <select id="filterHientrang" class="executor-input" style="height:38px;padding:8px 10px;font-size:13px;width:100%;cursor:pointer;">
        <option value="">Tất cả</option>
        <option value="Online và Index Source">Online và Index Source</option>
        <option value="Submitted">Submitted</option>
        <option value="Review">Review</option>
        <option value="Accept">Accept</option>
        <option value="Chỉ online">Chỉ online</option>
      </select>
    </div>
  `;
  main.appendChild(filterCard);

  // --- BẢNG HIỂN THỊ DANH SÁCH ---
  const listContainer = document.createElement('div');
  main.appendChild(listContainer);

  // Hàm hiển thị danh sách
  const renderList = async () => {
    listContainer.innerHTML = '';

    const allDocs = await getAllDocs();
    let articles = allDocs.filter(doc => doc.type === 'dangkybaibao');

    // Sắp xếp tăng dần theo STT
    articles.sort((a, b) => (parseInt(a.no) || 0) - (parseInt(b.no) || 0));

    // Nếu không phải admin thì chỉ xem bài viết do mình đăng ký
    if (cur.role !== 'admin') {
      articles = articles.filter(doc => doc.authorEmail === cur.email);
    }

    // Lọc theo từ khóa
    const keyword = document.getElementById('searchKeyword').value.trim().toLowerCase();
    if (keyword) {
      articles = articles.filter(doc =>
        (doc.tenBaibao || '').toLowerCase().includes(keyword) ||
        (doc.tacgiaDangky || '').toLowerCase().includes(keyword)
      );
    }

    // Lọc theo tháng
    const filterThangVal = document.getElementById('filterThang').value;
    if (filterThangVal) {
      articles = articles.filter(doc => String(doc.thang) === filterThangVal);
    }

    // Lọc theo hiện trạng
    const filterHientrangVal = document.getElementById('filterHientrang').value;
    if (filterHientrangVal) {
      articles = articles.filter(doc => doc.hientrang === filterHientrangVal);
    }

    if (articles.length === 0) {
      listContainer.innerHTML = '<div class="archive-empty" style="padding:40px;text-align:center;color:#6b7a8a;border:1px dashed #d8e7ff;border-radius:12px;background:#fff">(Không tìm thấy bài báo nào đã đăng ký)</div>';
      return;
    }

    // Tạo bảng hiển thị
    const tableCard = document.createElement('div');
    tableCard.style.background = '#fff';
    tableCard.style.border = '1px solid #d8e7ff';
    tableCard.style.borderRadius = '12px';
    tableCard.style.padding = '18px';
    tableCard.style.boxShadow = '0 2px 8px rgba(0,95,158,0.08)';
    tableCard.style.overflowX = 'auto';

    const headerTitle = document.createElement('h3');
    headerTitle.style.color = '#005F9E';
    headerTitle.style.fontSize = '16px';
    headerTitle.style.marginBottom = '14px';
    headerTitle.style.fontWeight = '600';
    headerTitle.textContent = `Danh sách bài báo (${articles.length} kết quả)`;
    tableCard.appendChild(headerTitle);

    const table = document.createElement('table');
    table.className = 'archive-table';

    table.innerHTML = `
      <tr>
        <th style="text-align:center">STT</th>
        <th>Tên bài báo</th>
        <th>Tác giả</th>
        <th style="text-align:center">SL bài</th>
        <th style="text-align:center">Số tác giả</th>
        <th>Chất lượng Q</th>
        <th style="text-align:center">Thành tiền (thực chi)</th>
        <th style="text-align:center">Thành tiền (Chưa chi)</th>
        <th style="text-align:center">Tháng</th>
        <th style="text-align:center">Hiện trạng</th>
        ${cur.role === 'admin' ? '<th>Người đăng ký</th>' : ''}
        <th style="text-align:center">Hành động</th>
      </tr>
    `;

    articles.forEach(art => {
      const tr = document.createElement('tr');

      // Định dạng badge trạng thái
      let badgeClass = 'status-badge';
      if (art.hientrang === 'Online và Index Source') badgeClass += ' status-online-index';
      else if (art.hientrang === 'Submitted') badgeClass += ' status-submitted';
      else if (art.hientrang === 'Review') badgeClass += ' status-review';
      else if (art.hientrang === 'Accept') badgeClass += ' status-accept';
      else if (art.hientrang === 'Chỉ online') badgeClass += ' status-chionline';

      // Phân bổ cột thành tiền
      const thanhtienThucChi = art.loaiThanhtien === 'thực chi' ? (art.thanhtien || 0).toLocaleString('vi-VN') + ' VNĐ' : '-';
      const thanhtienChuaChi = art.loaiThanhtien === 'Chưa chi' ? (art.thanhtien || 0).toLocaleString('vi-VN') + ' VNĐ' : '-';

      tr.innerHTML = `
        <td style="text-align:center;font-weight:600;color:#005F9E">${art.no || ''}</td>
        <td style="font-weight:500;max-width:200px;word-break:break-word">${art.tenBaibao || ''}</td>
        <td style="color:#0b1a2b;font-weight:500">${art.tacgiaDangky || ''}</td>
        <td style="text-align:center">${art.slBaibao || '1'}</td>
        <td style="text-align:center">${art.slTacgia || '1'}</td>
        <td style="white-space:nowrap">${art.chatluongQ || ''} <br><span style="font-size:11px;color:#6b7a8a">(${(art.sotien || 0).toLocaleString('vi-VN')} đ)</span></td>
        <td style="text-align:center;font-weight:600;color:#2e7d32">${thanhtienThucChi}</td>
        <td style="text-align:center;font-weight:600;color:#e65100">${thanhtienChuaChi}</td>
        <td style="text-align:center;font-weight:600">T${art.thang || ''}</td>
        <td style="text-align:center"><span class="${badgeClass}">${art.hientrang || ''}</span></td>
        ${cur.role === 'admin' ? `<td style="font-size:12px;color:#6b7a8a">${art.authorEmail || ''}</td>` : ''}
        <td style="text-align:center;white-space:nowrap">
          <button class="btn btn-edit-art" data-id="${art.id}" style="padding:4px 8px;background:#007BFF;color:#fff;margin-right:4px;font-size:12px">Sửa</button>
          <button class="btn btn-delete-art" data-id="${art.id}" style="padding:4px 8px;background:#dc3545;color:#fff;font-size:12px">Xóa</button>
        </td>
      `;
      table.appendChild(tr);
    });

    tableCard.appendChild(table);
    listContainer.appendChild(tableCard);

    // Sự kiện nút Sửa
    table.querySelectorAll('.btn-edit-art').forEach(btn => {
      btn.onclick = async () => {
        const artId = btn.dataset.id;
        const entry = await getDocById(artId);
        if (entry) {
          showEditArticleModal(entry, renderList);
        }
      };
    });

    // Sự kiện nút Xóa
    table.querySelectorAll('.btn-delete-art').forEach(btn => {
      btn.onclick = async () => {
        const artId = btn.dataset.id;
        if (confirm('Bạn có chắc chắn muốn xóa bài báo khoa học này không?')) {
          await deleteDocFromDB(artId);
          renderList();
        }
      };
    });
  };

  renderList();

  // Gắn các sự kiện tìm kiếm và lọc
  document.getElementById('searchKeyword').addEventListener('input', renderList);
  document.getElementById('filterThang').addEventListener('change', renderList);
  document.getElementById('filterHientrang').addEventListener('change', renderList);

  // Xử lý Làm mới Form
  document.getElementById('btn-reset-form').onclick = () => {
    document.getElementById('article-form').reset();
    document.getElementById('tacgiaDangky').value = cur.scientist_name || '';
    updateFormCalculation();
  };

  // Submit Form đăng ký
  document.getElementById('article-form').onsubmit = async (e) => {
    e.preventDefault();

    if (!canCurrentUserSave()) {
      alert('Tài khoản của bạn chưa được cấp quyền đăng ký bài viết!');
      return;
    }

    const tenBaibao = document.getElementById('tenBaibao').value.trim();
    const tacgiaDangky = document.getElementById('tacgiaDangky').value.trim();
    const slTacgia = parseInt(document.getElementById('slTacgia').value) || 1;
    const slBaibao = parseInt(document.getElementById('slBaibao').value) || 1;
    const tenTapchi = document.getElementById('tenTapchi').value.trim();
    const issn = document.getElementById('issn').value.trim();
    const hesoChatluong = document.getElementById('hesoChatluong').value.trim();
    const thang = parseInt(document.getElementById('thang').value);
    const hientrang = document.getElementById('hientrang').value;
    const chatluongQ = document.getElementById('chatluongQ').value;

    if (!tenBaibao || !tacgiaDangky || !tenTapchi || !issn || !thang || !hientrang || !chatluongQ) {
      alert('Vui lòng điền đầy đủ các trường bắt buộc!');
      return;
    }

    // Tính toán số tiền lưu trữ
    const basePrice = Q_PRICES[chatluongQ] || 0;
    const thanhtien = basePrice / slTacgia;
    const loaiThanhtien = (hientrang === 'Online và Index Source') ? 'thực chi' : 'Chưa chi';

    // Tự tăng STT
    const allDocs = await getAllDocs();
    const existing = allDocs.filter(doc => doc.type === 'dangkybaibao');
    let maxNo = 0;
    existing.forEach(doc => {
      const docNo = parseInt(doc.no);
      if (!isNaN(docNo) && docNo > maxNo) {
        maxNo = docNo;
      }
    });
    const nextNo = maxNo + 1;

    const articleData = {
      no: nextNo,
      tenBaibao,
      tacgiaDangky,
      slTacgia,
      slBaibao,
      tenTapchi,
      issn,
      hesoChatluong,
      thang,
      hientrang,
      chatluongQ,
      sotien: basePrice,
      thanhtien: thanhtien,
      loaiThanhtien: loaiThanhtien,
      currentUser: cur
    };

    try {
      await saveArticle(articleData);
      alert(`Đã đăng ký thành công bài báo khoa học! Số thứ tự: ${nextNo}`);

      // Reset Form
      document.getElementById('article-form').reset();
      document.getElementById('tacgiaDangky').value = cur.scientist_name || '';
      updateFormCalculation();

      // Refresh danh sách
      renderList();
    } catch (err) {
      alert('Lỗi khi đăng ký bài báo: ' + err.message);
    }
  };

  // Khởi chạy tính toán lần đầu để set trạng thái mặc định
  updateFormCalculation();
}

// Cập nhật nhãn và tiền tự động trong modal chỉnh sửa
function updateEditCalculation(modalContent) {
  const hientrang = modalContent.querySelector('#edit-hientrang').value;
  const slTacgia = parseInt(modalContent.querySelector('#edit-slTacgia').value) || 1;
  const qVal = modalContent.querySelector('#edit-chatluongQ').value;

  const lblChatluongQ = modalContent.querySelector('#edit-lblChatluongQ');
  const lblThanhtien = modalContent.querySelector('#edit-lblThanhtien');
  const sotienKhenthuong = modalContent.querySelector('#edit-sotienKhenthuong');
  const thanhtienVal = modalContent.querySelector('#edit-thanhtienVal');

  if (hientrang === 'Online và Index Source') {
    lblChatluongQ.innerHTML = 'Chọn số tiền theo Chất lượng Q <br><span style="font-size:11px;color:#006064;font-weight:bold;">Hiện trạng: Bài báo Online và Index Source</span>';
    lblThanhtien.innerHTML = 'Thành tiền (thực chi) <br><span style="font-size:11px;visibility:hidden">&nbsp;</span>';
  } else {
    lblChatluongQ.innerHTML = 'Chọn số tiền theo Chất lượng Q <br><span style="font-size:11px;color:#e65100;font-weight:bold;">Hiện trạng: Submission/Review/Accepted/Proof/Online Nhưng chưa Index source</span>';
    lblThanhtien.innerHTML = 'Thành tiền (Chưa chi) <br><span style="font-size:11px;visibility:hidden">&nbsp;</span>';
  }

  const basePrice = Q_PRICES[qVal] || 0;
  if (sotienKhenthuong) {
    sotienKhenthuong.value = basePrice.toLocaleString('vi-VN') + ' VNĐ';
  }

  if (thanhtienVal) {
    const result = basePrice / slTacgia;
    thanhtienVal.value = result.toLocaleString('vi-VN') + ' VNĐ';
  }
}

// ======= MODAL SỬA THÔNG TIN BÀI BÁO =======
function showEditArticleModal(entry, onSuccess) {
  const modal = document.createElement('div');
  modal.style.position = 'fixed';
  modal.style.top = '0';
  modal.style.left = '0';
  modal.style.width = '100%';
  modal.style.height = '100%';
  modal.style.background = 'rgba(0,0,0,0.5)';
  modal.style.display = 'flex';
  modal.style.justifyContent = 'center';
  modal.style.alignItems = 'center';
  modal.style.zIndex = '10000';

  const modalContent = document.createElement('div');
  modalContent.style.background = '#fff';
  modalContent.style.borderRadius = '12px';
  modalContent.style.padding = '24px';
  modalContent.style.maxWidth = '600px';
  modalContent.style.width = '90%';
  modalContent.style.maxHeight = '90vh';
  modalContent.style.overflowY = 'auto';
  modalContent.style.boxShadow = '0 4px 20px rgba(0,0,0,0.3)';

  modalContent.innerHTML = `
    <h3 style="color:#005F9E;margin-bottom:20px;font-weight:600">Chỉnh sửa bài báo (STT: ${entry.no})</h3>
    
    <form id="edit-article-form" style="display:grid;grid-template-columns:repeat(12, 1fr);gap:14px;">
      
      <div style="grid-column: span 12;">
        <label class="field-label">Tên bài báo <span class="required">*</span></label>
        <input type="text" id="edit-tenBaibao" class="executor-input" style="height:38px;width:100%" value="${entry.tenBaibao || ''}" required>
      </div>
      
      <div style="grid-column: span 6;">
        <label class="field-label">Tên tác giả đăng ký <span class="required">*</span></label>
        <input type="text" id="edit-tacgiaDangky" class="executor-input" style="height:38px;width:100%" value="${entry.tacgiaDangky || ''}" required>
      </div>
      
      <div style="grid-column: span 3;">
        <label class="field-label">Số tác giả <span class="required">*</span></label>
        <input type="number" id="edit-slTacgia" class="executor-input" style="height:38px;width:100%;text-align:center" min="1" value="${entry.slTacgia || 1}" required>
      </div>

      <div style="grid-column: span 3;">
        <label class="field-label">SL bài báo <span class="required">*</span></label>
        <input type="number" id="edit-slBaibao" class="executor-input" style="height:38px;width:100%;text-align:center" min="1" value="${entry.slBaibao || 1}" required>
      </div>
      
      <div style="grid-column: span 6;">
        <label class="field-label">Tên tạp chí <span class="required">*</span></label>
        <input type="text" id="edit-tenTapchi" class="executor-input" style="height:38px;width:100%" value="${entry.tenTapchi || ''}" required>
      </div>
      
      <div style="grid-column: span 3;">
        <label class="field-label">ISSN <span class="required">*</span></label>
        <input type="text" id="edit-issn" class="executor-input" style="height:38px;width:100%;text-align:center" value="${entry.issn || ''}" required>
      </div>
      
      <div style="grid-column: span 3;">
        <label class="field-label">Hệ số chất lượng <span class="required">*</span></label>
        <input type="text" id="edit-hesoChatluong" class="executor-input" style="height:38px;width:100%;text-align:center" value="${entry.hesoChatluong || ''}" required>
      </div>
      
      <div style="grid-column: span 6;">
        <label class="field-label">Tháng <span class="required">*</span></label>
        <select id="edit-thang" class="executor-input" style="height:38px;width:100%;cursor:pointer" required>
          ${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${entry.thang === i + 1 ? 'selected' : ''}>Tháng ${i + 1}</option>`).join('')}
        </select>
      </div>
      
      <div style="grid-column: span 6;">
        <label class="field-label">Hiện trạng <span class="required">*</span></label>
        <select id="edit-hientrang" class="executor-input" style="height:38px;width:100%;cursor:pointer" required>
          <option value="Online và Index Source" ${entry.hientrang === 'Online và Index Source' ? 'selected' : ''}>Online và Index Source</option>
          <option value="Submitted" ${entry.hientrang === 'Submitted' ? 'selected' : ''}>Submitted</option>
          <option value="Review" ${entry.hientrang === 'Review' ? 'selected' : ''}>Review</option>
          <option value="Accept" ${entry.hientrang === 'Accept' ? 'selected' : ''}>Accept</option>
          <option value="Chỉ online" ${entry.hientrang === 'Chỉ online' ? 'selected' : ''}>Chỉ online</option>
        </select>
      </div>

      <!-- Chọn số tiền theo Chất lượng Q -->
      <div style="grid-column: span 6;">
        <label class="field-label" id="edit-lblChatluongQ">Chọn số tiền theo Chất lượng Q <span class="required">*</span></label>
        <select id="edit-chatluongQ" class="executor-input" style="height:38px;width:100%;cursor:pointer;" required>
          <option value="WoS Q1" ${entry.chatluongQ === 'WoS Q1' ? 'selected' : ''}>WoS Q1: 100.000.000 VNĐ</option>
          <option value="WoS Q2" ${entry.chatluongQ === 'WoS Q2' ? 'selected' : ''}>WoS Q2: 75.000.000 VNĐ</option>
          <option value="WoS Q3" ${entry.chatluongQ === 'WoS Q3' ? 'selected' : ''}>WoS Q3: 60.000.000 VNĐ</option>
          <option value="WoS Q4" ${entry.chatluongQ === 'WoS Q4' ? 'selected' : ''}>WoS Q4: 50.000.000 VNĐ</option>
          <option value="ESCI" ${entry.chatluongQ === 'ESCI' ? 'selected' : ''}>ESCI: 35.000.000 VNĐ</option>
          <option value="Scopus Q1" ${entry.chatluongQ === 'Scopus Q1' ? 'selected' : ''}>Scopus Q1: 60.000.000 VNĐ</option>
          <option value="Scopus Q2" ${entry.chatluongQ === 'Scopus Q2' ? 'selected' : ''}>Scopus Q2: 50.000.000 VNĐ</option>
          <option value="Scopus Q3" ${entry.chatluongQ === 'Scopus Q3' ? 'selected' : ''}>Scopus Q3: 45.000.000 VNĐ</option>
          <option value="Scopus Q4" ${entry.chatluongQ === 'Scopus Q4' ? 'selected' : ''}>Scopus Q4: 40.000.000 VNĐ</option>
          <option value="Scopus Không Q" ${entry.chatluongQ === 'Scopus Không Q' ? 'selected' : ''}>Scopus Không Q: 20.000.000 VNĐ</option>
        </select>
      </div>

      <!-- Số tiền khen thưởng (read-only) -->
      <div style="grid-column: span 3;">
        <label class="field-label">Số tiền khen thưởng <br><span style="font-size:11px;visibility:hidden">&nbsp;</span></label>
        <input type="text" id="edit-sotienKhenthuong" class="executor-input" style="height:38px;width:100%;background:#f0f5ff;text-align:center" readonly value="0 VNĐ">
      </div>

      <!-- Thành tiền (thực chi / Chưa chi) -->
      <div style="grid-column: span 3;">
        <label class="field-label" id="edit-lblThanhtien">Thành tiền <br><span style="font-size:11px;visibility:hidden">&nbsp;</span></label>
        <input type="text" id="edit-thanhtienVal" class="executor-input" style="height:38px;width:100%;background:#f0f5ff;font-weight:bold;color:#005F9E;text-align:center" readonly value="0 VNĐ">
      </div>
      
      <div style="grid-column: span 12; display:flex; gap:12px; justify-content:flex-end; margin-top:10px">
        <button type="button" id="edit-btn-cancel" class="btn btn-ghost" style="padding:8px 16px">Hủy</button>
        <button type="submit" class="btn btn-primary" style="padding:8px 20px">Lưu thay đổi</button>
      </div>
      
    </form>
  `;

  modal.appendChild(modalContent);
  document.body.appendChild(modal);

  // Trigger tính toán tự động trong Modal sửa
  const modalInputs = ['edit-hientrang', 'edit-slTacgia', 'edit-chatluongQ'];
  modalInputs.forEach(id => {
    modalContent.querySelector('#' + id).addEventListener('change', () => updateEditCalculation(modalContent));
  });
  modalContent.querySelector('#edit-slTacgia').addEventListener('input', () => updateEditCalculation(modalContent));

  // Khởi tạo tính toán ban đầu cho modal sửa
  updateEditCalculation(modalContent);

  modalContent.querySelector('#edit-btn-cancel').onclick = () => {
    document.body.removeChild(modal);
  };

  modalContent.querySelector('#edit-article-form').onsubmit = async (e) => {
    e.preventDefault();

    const hientrang = modalContent.querySelector('#edit-hientrang').value;
    const slTacgia = parseInt(modalContent.querySelector('#edit-slTacgia').value) || 1;
    const chatluongQ = modalContent.querySelector('#edit-chatluongQ').value;

    const basePrice = Q_PRICES[chatluongQ] || 0;
    const thanhtien = basePrice / slTacgia;
    const loaiThanhtien = (hientrang === 'Online và Index Source') ? 'thực chi' : 'Chưa chi';

    const updates = {
      tenBaibao: modalContent.querySelector('#edit-tenBaibao').value.trim(),
      tacgiaDangky: modalContent.querySelector('#edit-tacgiaDangky').value.trim(),
      slTacgia: slTacgia,
      slBaibao: parseInt(modalContent.querySelector('#edit-slBaibao').value) || 1,
      tenTapchi: modalContent.querySelector('#edit-tenTapchi').value.trim(),
      issn: modalContent.querySelector('#edit-issn').value.trim(),
      hesoChatluong: modalContent.querySelector('#edit-hesoChatluong').value.trim(),
      thang: parseInt(modalContent.querySelector('#edit-thang').value) || 1,
      hientrang: hientrang,
      chatluongQ: chatluongQ,
      sotien: basePrice,
      thanhtien: thanhtien,
      loaiThanhtien: loaiThanhtien
    };

    try {
      await updateDoc(entry.id, updates);
      alert('Cập nhật thông tin bài báo thành công!');
      document.body.removeChild(modal);
      if (onSuccess) onSuccess();
    } catch (err) {
      alert('Lỗi khi cập nhật bài báo: ' + err.message);
    }
  };

  modal.onclick = (e) => {
    if (e.target === modal) {
      document.body.removeChild(modal);
    }
  };
}

// ======= QUẢN LÝ NGƯỜI DÙNG =======
function renderAdminPage() {
  const main = document.getElementById('app-content');
  main.innerHTML = '<h2>Quản lý tài khoản người dùng</h2>';

  const users = JSON.parse(localStorage.getItem('users') || '{}');

  const tableCard = document.createElement('div');
  tableCard.style.background = '#fff';
  tableCard.style.border = '1px solid #d8e7ff';
  tableCard.style.borderRadius = '12px';
  tableCard.style.padding = '20px';
  tableCard.style.boxShadow = '0 2px 8px rgba(0,95,158,0.08)';
  tableCard.style.overflowX = 'auto';

  const t = document.createElement('table');
  t.className = 'user-table';
  t.innerHTML = '<tr><th>Email</th><th>Tên nhà khoa học</th><th>Đơn vị</th><th>Vai trò</th><th style="text-align:center">Cho phép đăng ký</th><th style="text-align:center">Cho phép đăng nhập</th></tr>';

  Object.keys(users).forEach(e => {
    const u = users[e];
    const tr = document.createElement('tr');

    const allowSaveChecked = (u.allowSave !== false) ? 'checked' : '';
    const allowLoginChecked = (u.role === 'client')
      ? ((u.allowLogin === true) ? 'checked' : '')
      : ((u.allowLogin !== false) ? 'checked' : '');

    tr.innerHTML = `
      <td style="font-weight:600">${e}</td>
      <td>${u.scientist_name || ''}</td>
      <td style="font-weight:600;color:#005F9E">${u.donvi || 'Đơn vị khác'}</td>
      <td style="font-weight:600;color:${u.role === 'admin' ? '#d32f2f' : '#1976d2'}">${u.role.toUpperCase()}</td>
      <td style="text-align:center"><input type="checkbox" ${allowSaveChecked} data-email="${e}" data-action="save"></td>
      <td style="text-align:center"><input type="checkbox" ${allowLoginChecked} data-email="${e}" data-action="login"></td>
    `;
    t.appendChild(tr);
  });

  tableCard.appendChild(t);
  main.appendChild(tableCard);

  t.querySelectorAll('input[type=checkbox]').forEach(cb => {
    cb.onchange = () => {
      const users = JSON.parse(localStorage.getItem('users') || '{}');
      const u = users[cb.dataset.email];
      if (!u) return;

      if (cb.dataset.action === 'save') {
        u.allowSave = cb.checked;
        localStorage.setItem('users', JSON.stringify(users));
        alert('Đã cập nhật quyền đăng ký bài viết cho ' + cb.dataset.email);
      } else if (cb.dataset.action === 'login') {
        u.allowLogin = cb.checked;
        localStorage.setItem('users', JSON.stringify(users));
        alert('Đã cập nhật quyền đăng nhập cho ' + cb.dataset.email);

        const cur = getCurrentUser();
        if (!cb.checked && cur && cur.email === cb.dataset.email) {
          alert('Tài khoản của bạn đã bị vô hiệu hóa. Bạn sẽ bị đăng xuất.');
          localStorage.removeItem('currentUser');
          location = 'index.html';
        }
      }
    };
  });
}

// ======= TRANG THỐNG KÊ (Biểu đồ + Tổng tiền) =======
function renderThongKePage() {
  const main = document.getElementById('app-content');
  main.innerHTML = '<h2>Thống kê bài báo khoa học</h2>';

  // Chọn năm lọc
  const yearFilterDiv = document.createElement('div');
  yearFilterDiv.style.marginBottom = '20px';
  yearFilterDiv.style.padding = '16px 20px';
  yearFilterDiv.style.background = '#f0f5ff';
  yearFilterDiv.style.borderRadius = '10px';
  yearFilterDiv.style.display = 'flex';
  yearFilterDiv.style.gap = '20px';
  yearFilterDiv.style.alignItems = 'center';
  yearFilterDiv.style.flexWrap = 'wrap';

  const yearLabel = document.createElement('label');
  yearLabel.textContent = 'Chọn năm đăng ký:';
  yearLabel.style.fontWeight = '600';
  yearLabel.style.color = '#005F9E';
  yearLabel.style.fontSize = '14px';

  const yearSelect = document.createElement('select');
  yearSelect.className = 'executor-input';
  yearSelect.style.padding = '6px 12px';
  yearSelect.style.fontSize = '14px';
  yearSelect.style.fontWeight = '600';
  yearSelect.style.color = '#005F9E';
  yearSelect.style.cursor = 'pointer';
  yearSelect.style.width = 'auto';
  yearSelect.style.height = '38px';
  yearSelect.style.minWidth = '120px';

  const currentYear = new Date().getFullYear();
  for (let y = currentYear + 1; y >= 2020; y--) {
    const option = document.createElement('option');
    option.value = y;
    option.textContent = 'Năm ' + y;
    if (y === currentYear) option.selected = true;
    yearSelect.appendChild(option);
  }

  yearFilterDiv.appendChild(yearLabel);
  yearFilterDiv.appendChild(yearSelect);

  // Hộp tài chính tổng hợp
  const financeDiv = document.createElement('div');
  financeDiv.style.display = 'flex';
  financeDiv.style.gap = '16px';
  financeDiv.style.marginLeft = 'auto';
  financeDiv.style.flexWrap = 'wrap';

  financeDiv.innerHTML = `
    <div style="background:#e8f5e9;border:1px solid #a5d6a7;border-radius:8px;padding:8px 16px;min-width:200px;box-shadow:0 1px 4px rgba(0,0,0,0.05)">
      <div style="font-size:11px;color:#2e7d32;font-weight:600;text-transform:uppercase">Tổng thực chi</div>
      <div id="totalThucChi" style="font-size:18px;font-weight:bold;color:#1b5e20;margin-top:2px">0 VNĐ</div>
    </div>
    <div style="background:#fff3e0;border:1px solid #ffb74d;border-radius:8px;padding:8px 16px;min-width:200px;box-shadow:0 1px 4px rgba(0,0,0,0.05)">
      <div style="font-size:11px;color:#e65100;font-weight:600;text-transform:uppercase">Tổng chưa chi</div>
      <div id="totalChuaChi" style="font-size:18px;font-weight:bold;color:#bf360c;margin-top:2px">0 VNĐ</div>
    </div>
  `;

  yearFilterDiv.appendChild(financeDiv);
  main.appendChild(yearFilterDiv);

  // Layout 2 biểu đồ
  const chartsContainer = document.createElement('div');
  chartsContainer.style.display = 'grid';
  chartsContainer.style.gridTemplateColumns = 'repeat(auto-fit, minmax(400px, 1fr))';
  chartsContainer.style.gap = '24px';

  // Biểu đồ 1: Hiện trạng
  const chart1Container = document.createElement('div');
  chart1Container.style.background = '#fff';
  chart1Container.style.padding = '20px';
  chart1Container.style.borderRadius = '12px';
  chart1Container.style.border = '1px solid #d8e7ff';
  chart1Container.style.boxShadow = '0 2px 8px rgba(0,95,158,0.08)';

  const chart1Title = document.createElement('h3');
  chart1Title.textContent = 'Tỉ lệ bài báo theo hiện trạng';
  chart1Title.style.color = '#005F9E';
  chart1Title.style.marginBottom = '18px';
  chart1Title.style.fontSize = '16px';
  chart1Title.style.fontWeight = '600';
  chart1Container.appendChild(chart1Title);

  const chart1Canvas = document.createElement('canvas');
  chart1Canvas.id = 'chartStatus';
  chart1Canvas.style.maxHeight = '320px';
  chart1Container.appendChild(chart1Canvas);

  chartsContainer.appendChild(chart1Container);

  // Biểu đồ 3: Theo tháng (Đặt cạnh biểu đồ hiện trạng trong grid)
  const chart3Container = document.createElement('div');
  chart3Container.style.background = '#fff';
  chart3Container.style.padding = '20px';
  chart3Container.style.borderRadius = '12px';
  chart3Container.style.border = '1px solid #d8e7ff';
  chart3Container.style.boxShadow = '0 2px 8px rgba(0,95,158,0.08)';

  const chart3Title = document.createElement('h3');
  chart3Title.textContent = 'Số lượng bài báo đăng ký theo từng tháng trong năm';
  chart3Title.style.color = '#005F9E';
  chart3Title.style.marginBottom = '18px';
  chart3Title.style.fontSize = '16px';
  chart3Title.style.fontWeight = '600';
  chart3Container.appendChild(chart3Title);

  const chart3Canvas = document.createElement('canvas');
  chart3Canvas.id = 'chartMonthly';
  chart3Canvas.style.maxHeight = '320px';
  chart3Container.appendChild(chart3Canvas);

  chartsContainer.appendChild(chart3Container);
  main.appendChild(chartsContainer);

  let chart1Instance = null;
  let chart3Instance = null;

  const renderCharts = async (year) => {
    const allDocs = await getAllDocs();
    const articles = allDocs.filter(doc => doc.type === 'dangkybaibao');

    // Lọc theo năm đăng ký
    const filteredArticles = articles.filter(doc => {
      const docYear = new Date(doc.createdAt).getFullYear();
      return docYear === parseInt(year);
    });

    // Tính toán tài chính tổng hợp cho năm được chọn
    let sumThucChi = 0;
    let sumChuaChi = 0;
    filteredArticles.forEach(doc => {
      if (doc.loaiThanhtien === 'thực chi') {
        sumThucChi += doc.thanhtien || 0;
      } else if (doc.loaiThanhtien === 'Chưa chi') {
        sumChuaChi += doc.thanhtien || 0;
      }
    });
    document.getElementById('totalThucChi').textContent = sumThucChi.toLocaleString('vi-VN') + ' VNĐ';
    document.getElementById('totalChuaChi').textContent = sumChuaChi.toLocaleString('vi-VN') + ' VNĐ';

    // 1. Thống kê hiện trạng
    const statusStats = {
      'Online và Index Source': 0,
      'Submitted': 0,
      'Review': 0,
      'Accept': 0,
      'Chỉ online': 0
    };

    filteredArticles.forEach(doc => {
      if (statusStats.hasOwnProperty(doc.hientrang)) {
        statusStats[doc.hientrang]++;
      }
    });

    const statusLabels = Object.keys(statusStats);
    const statusData = Object.values(statusStats);
    const statusColors = [
      'rgba(0, 96, 100, 0.75)',    // Online và Index Source
      'rgba(13, 71, 161, 0.75)',   // Submitted
      'rgba(230, 81, 0, 0.75)',    // Review
      'rgba(27, 94, 32, 0.75)',    // Accept
      'rgba(97, 97, 97, 0.75)'     // Chỉ online
    ];

    if (chart1Instance) chart1Instance.destroy();
    const ctx1 = chart1Canvas.getContext('2d');
    chart1Instance = new Chart(ctx1, {
      type: 'doughnut',
      data: {
        labels: statusLabels,
        datasets: [{
          data: statusData,
          backgroundColor: statusColors,
          borderColor: '#fff',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { size: 12 },
              color: '#0b1a2b',
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 10
            }
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                const val = context.raw || 0;
                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                return `${context.label}: ${val} bài (${pct}%)`;
              }
            }
          },
          datalabels: {
            color: '#fff',
            font: { weight: 'bold', size: 12 },
            formatter: (value, ctx) => {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
              return value > 0 ? `${value}\n(${pct}%)` : '';
            },
            textAlign: 'center'
          }
        }
      },
      plugins: [ChartDataLabels]
    });

    // 3. Thống kê theo tháng trong năm
    const monthlyStats = Array(12).fill(0);
    filteredArticles.forEach(doc => {
      const m = parseInt(doc.thang);
      if (m >= 1 && m <= 12) {
        monthlyStats[m - 1]++;
      }
    });

    const monthLabels = Array.from({ length: 12 }, (_, i) => `T${i + 1}`);

    if (chart3Instance) chart3Instance.destroy();
    const ctx3 = chart3Canvas.getContext('2d');
    chart3Instance = new Chart(ctx3, {
      type: 'bar',
      data: {
        labels: monthLabels,
        datasets: [{
          label: 'Số lượng bài báo',
          data: monthlyStats,
          backgroundColor: 'rgba(0, 95, 158, 0.75)',
          borderColor: 'rgba(0, 95, 158, 1)',
          borderWidth: 1.5,
          barThickness: 15
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        aspectRatio: 1.5,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => `Số lượng: ${context.parsed.y} bài báo`
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1, color: '#6b7a8a' },
            grid: { color: '#eef3fb' }
          },
          x: {
            ticks: {
              color: '#0b1a2b',
              font: { weight: '600', size: 10 },
              maxRotation: 0,
              minRotation: 0,
              autoSkip: false
            },
            grid: { display: false }
          }
        }
      }
    });
  };

  renderCharts(yearSelect.value);
  yearSelect.addEventListener('change', () => renderCharts(yearSelect.value));
}

// ======= HÀM ĐIỀU HƯỚNG TABS =======
let currentRoute = 'dangkybaibao';
function navigateTo(r) {
  currentRoute = r;
  document.querySelectorAll('#app-menu a')
    .forEach(a => a.classList.toggle('active', a.dataset.key === r));

  if (r === 'thongke') {
    renderThongKePage();
  } else if (r === 'quanly') {
    renderAdminPage();
  } else if (r === 'dangkybaibao') {
    renderDangKyBaiBaoPage();
  }
}

// ======= KHỞI TẠO GIAO DIỆN =======
function initClientUI() {
  const cur = getCurrentUser();
  if (!cur) { alert('Vui lòng đăng nhập'); location = 'index.html'; return; }
  if (!canCurrentUserLogin(cur.email)) {
    alert('Tài khoản của bạn chưa được cấp phép đăng nhập. Vui lòng liên hệ Admin.');
    localStorage.removeItem('currentUser');
    location = 'index.html';
    return;
  }

  // Client mặc định vào trang Đăng ký bài báo
  const defaultRoute = 'dangkybaibao';
  renderMenu(defaultRoute);
  navigateTo(defaultRoute);

  document.getElementById('btn-logout').onclick = () => {
    localStorage.removeItem('currentUser');
    location = 'index.html';
  };
}

function initAdminUI() {
  const cur = getCurrentUser();
  if (!cur || cur.role !== 'admin') { alert('Không có quyền truy cập'); location = 'index.html'; return; }

  // Admin mặc định vào trang Đăng ký bài báo
  const defaultRoute = 'dangkybaibao';
  renderMenu(defaultRoute);
  navigateTo(defaultRoute);

  document.getElementById('btn-logout').onclick = () => {
    localStorage.removeItem('currentUser');
    location = 'index.html';
  };
}

// ======= XUẤT EXCEL =======
async function exportToExcel() {
  try {
    const wb = XLSX.utils.book_new();
    const allDocs = await getAllDocs();
    const articles = allDocs.filter(d => d.type === 'dangkybaibao');

    // Sắp xếp tăng dần theo STT
    articles.sort((a, b) => {
      const noA = parseInt(a.no) || 0;
      const noB = parseInt(b.no) || 0;
      return noA - noB;
    });

    const users = JSON.parse(localStorage.getItem('users') || '{}');
    const getDonViOfArticle = (art) => {
      if (!art.authorEmail) return 'Đơn vị khác';
      const email = art.authorEmail.trim().toLowerCase();
      const u = users[email];
      return (u && u.donvi) ? u.donvi : 'Đơn vị khác';
    };

    // Tìm các tháng có dữ liệu
    const activeMonths = new Set();
    articles.forEach(art => {
      const m = parseInt(art.thang);
      if (m >= 1 && m <= 12) {
        activeMonths.add(m);
      }
    });

    // Nếu không có tháng nào, mặc định là tháng 5
    if (activeMonths.size === 0) {
      activeMonths.add(5);
    }

    const sortedMonths = Array.from(activeMonths).sort((a, b) => a - b);
    const units = ['Đơn vị khác', 'TTTS&QHCC'];

    units.forEach(unit => {
      sortedMonths.forEach(m => {
        const sheetName = `Tháng ${m} ${unit}`;

        // Lọc các bài báo thuộc tháng m và thuộc đơn vị này
        const sheetArticles = articles.filter(art => {
          const artMonth = parseInt(art.thang);
          const artUnit = getDonViOfArticle(art);
          return artMonth === m && artUnit === unit;
        });

        // 20 cột tiêu đề
        const headers = [
          'Số lượng Bài báo Online và Index Source (Điền số 1 mỗi lần nhập 1 bài báo)',
          'Số lượng bài báo Submission/ Review/ Accepted/ Proof/Online (Điền số 1 mỗi lần nhập 1 bài báo)',
          'Tên tác giả đăng ký',
          '',
          'Tên bài báo',
          '',
          `Tháng ${m}`,
          'Số lượng tác giả trong bài báo (nếu là tác giả chính hoặc tác giả liên hệ điền hệ số 1)',
          'Tên tạp chí',
          'ISSN',
          'Hệ số Chất lượng - WoS, Q, IF Ví dụ: WoS, Q1, 1.5 - Scopus, Q, CiteScore Ví dụ: Scopus, Q1, 110.6',
          'Hãy chọn số tiền theo Chất lượng Q\n- Hiện trạng:\nBài báo Online và Index Source\n- Số tiền khen thưởng\nWoS Q1: 100.000.000\nWoS Q2: 75.000.000\nWoS Q3: 60.000.000\nWoS Q4: 50.000.000\nCSCD: 25.000.000\nScopus Q1: 60.000.000\nScopus Q2: 50.000.000\nScopus Q3: 45.000.000\nScopus Q4: 40.000.000\nScopus Không Q: 20.000.000',
          '',
          'Thành tiền (thực chi)',
          '',
          'Hãy chọn số tiền theo Chất lượng Q\n- Hiện trạng:\nSubmission/Review/Accepted/Proof/Online Nhưng chưa Index source\n- Số tiền khen thưởng\nWoS Q1: 100.000.000\nWoS Q2: 75.000.000\nWoS Q3: 60.000.000\nWoS Q4: 50.000.000\nESCI: 35.000.000\nScopus Q1: 60.000.000\nScopus Q2: 50.000.000\nScopus Q3: 45.000.000\nScopus Q4: 40.000.000\nScopus Không Q: 20.000.000',
          '',
          'Thành tiền (Chưa chi)',
          '',
          'Ghi chú'
        ];

        const sheetData = [headers];

        sheetArticles.forEach(art => {
          const isOnlineIndex = (art.hientrang === 'Online và Index Source');
          const slOnlineIndex = isOnlineIndex ? 1 : '';
          const slOthers = !isOnlineIndex ? 1 : '';

          const sotienThucChi = (art.loaiThanhtien === 'thực chi') ? (art.sotien || 0) : '';
          const thanhtienThucChi = (art.loaiThanhtien === 'thực chi') ? (art.thanhtien || 0) : '';
          const sotienChuaChi = (art.loaiThanhtien === 'Chưa chi') ? (art.sotien || 0) : '';
          const thanhtienChuaChi = (art.loaiThanhtien === 'Chưa chi') ? (art.thanhtien || 0) : '';

          sheetData.push([
            slOnlineIndex,
            slOthers,
            art.tacgiaDangky || '',
            '', // Tr
            art.tenBaibao || '',
            '', // th
            art.hientrang || '',
            parseInt(art.slTacgia) || 1,
            art.tenTapchi || '',
            art.issn || '',
            art.hesoChatluong || '',
            sotienThucChi,
            '', // Tr
            thanhtienThucChi,
            '', // th
            sotienChuaChi,
            '', // Tr
            thanhtienChuaChi,
            '', // Tr
            ''  // Ghi chú
          ]);
        });

        const ws = XLSX.utils.aoa_to_sheet(sheetData);

        // Định dạng cột số và tiền
        const moneyCols = [11, 13, 15, 17];
        const intCols = [0, 1, 7];

        const ref = ws['!ref'];
        if (ref) {
          const range = XLSX.utils.decode_range(ref);
          for (let r = range.s.r + 1; r <= range.e.r; ++r) {
            moneyCols.forEach(c => {
              const cellRef = XLSX.utils.encode_cell({ r: r, c: c });
              if (ws[cellRef] && typeof ws[cellRef].v === 'number') {
                ws[cellRef].t = 'n';
                ws[cellRef].z = '#,##0';
              }
            });
            intCols.forEach(c => {
              const cellRef = XLSX.utils.encode_cell({ r: r, c: c });
              if (ws[cellRef] && typeof ws[cellRef].v === 'number') {
                ws[cellRef].t = 'n';
                ws[cellRef].z = '0';
              }
            });
          }
        }

        // Độ rộng cột
        ws['!cols'] = [
          { wch: 15 }, // A
          { wch: 15 }, // B
          { wch: 25 }, // C
          { wch: 3 },  // D
          { wch: 40 }, // E
          { wch: 3 },  // F
          { wch: 25 }, // G
          { wch: 10 }, // H
          { wch: 25 }, // I
          { wch: 15 }, // J
          { wch: 20 }, // K
          { wch: 20 }, // L
          { wch: 3 },  // M
          { wch: 22 }, // N
          { wch: 3 },  // O
          { wch: 20 }, // P
          { wch: 3 },  // Q
          { wch: 22 }, // R
          { wch: 3 },  // S
          { wch: 20 }  // T
        ];

        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      });
    });

    const today = new Date();
    const filename = `BaoCaoDangKyBaiBao_${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}.xlsx`;
    XLSX.writeFile(wb, filename);

    alert('Xuất báo cáo Excel thành công!');
  } catch (e) {
    console.error('Lỗi xuất Excel:', e);
    alert('Có lỗi xảy ra khi xuất Excel: ' + e.message);
  }
}

window.app = { initClientUI, initAdminUI, navigateTo, exportToExcel };