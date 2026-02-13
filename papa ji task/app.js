// ============================================================
// Student Fee Manager — Application Logic
// ============================================================

// ---- DATA MODEL ----
let appData = {
  courses: [],
  activeCourseId: null
};

// ---- INIT ----
function init() {
  loadData();
  renderCourseList();
  if (appData.activeCourseId) {
    selectCourse(appData.activeCourseId);
  } else if (appData.courses.length > 0) {
    selectCourse(appData.courses[0].id);
  } else {
    showNoCourseState();
  }
}

// ---- PERSISTENCE ----
function saveData() {
  localStorage.setItem('feeManagerData', JSON.stringify(appData));
}

function loadData() {
  const saved = localStorage.getItem('feeManagerData');
  if (saved) {
    try {
      appData = JSON.parse(saved);
      // Migrate old data: convert single `fees` to `sem1Fees` + `sem2Fees`
      appData.courses.forEach(course => {
        course.students.forEach(student => {
          if (student.fees !== undefined && student.sem1Fees === undefined) {
            const half = Math.round(student.fees / 2);
            student.sem1Fees = half;
            student.sem2Fees = student.fees - half;
            delete student.fees;
          }
        });
      });
    } catch (e) {
      appData = { courses: [], activeCourseId: null };
    }
  }
}

// ---- TOAST NOTIFICATIONS ----
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || '✅'}</span> ${message}`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// ---- CONFIRM DIALOG ----
let pendingConfirmAction = null;

function showConfirm(title, message, action) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  document.getElementById('confirmDialog').classList.add('active');
  pendingConfirmAction = action;
}

function closeConfirm() {
  document.getElementById('confirmDialog').classList.remove('active');
  pendingConfirmAction = null;
}

function confirmAction() {
  if (pendingConfirmAction) pendingConfirmAction();
  closeConfirm();
}

// ---- COURSE MANAGEMENT ----
function renderCourseList() {
  const list = document.getElementById('courseList');
  list.innerHTML = '';
  appData.courses.forEach(course => {
    const li = document.createElement('li');
    li.className = `course-item ${course.id === appData.activeCourseId ? 'active' : ''}`;
    li.innerHTML = `
      <div class="course-name" onclick="selectCourse('${course.id}')">
        <span class="course-icon">📖</span>
        <span>${escapeHtml(course.name)}</span>
      </div>
      <span class="student-count">${course.students.length}</span>
      <div class="course-actions">
        <button onclick="editCourse('${course.id}')" title="Rename">✏️</button>
        <button class="delete-btn" onclick="deleteCourse('${course.id}')" title="Delete">🗑️</button>
      </div>
    `;
    list.appendChild(li);
  });
}

function selectCourse(courseId) {
  appData.activeCourseId = courseId;
  saveData();
  renderCourseList();
  const course = getCourse(courseId);
  if (course) {
    document.getElementById('noCourseState').style.display = 'none';
    document.getElementById('courseView').style.display = 'flex';
    document.getElementById('courseTitle').textContent = course.name;
    document.getElementById('courseBreadcrumb').textContent = `Fee Management • ${course.students.length} students`;
    renderStudentTable();
    updateStats();
  }
}

function showNoCourseState() {
  document.getElementById('noCourseState').style.display = 'flex';
  document.getElementById('courseView').style.display = 'none';
  appData.activeCourseId = null;
  saveData();
}

function getCourse(id) {
  return appData.courses.find(c => c.id === id);
}

function openCourseModal(courseId) {
  const modal = document.getElementById('courseModal');
  const title = document.getElementById('courseModalTitle');
  const btn = document.getElementById('courseSubmitBtn');
  const nameInput = document.getElementById('fCourseName');
  const editId = document.getElementById('editCourseId');

  if (courseId) {
    const course = getCourse(courseId);
    title.textContent = 'Rename Course';
    btn.textContent = 'Save Changes';
    nameInput.value = course.name;
    editId.value = courseId;
  } else {
    title.textContent = 'Add Course';
    btn.textContent = 'Add Course';
    nameInput.value = '';
    editId.value = '';
  }
  modal.classList.add('active');
  setTimeout(() => nameInput.focus(), 100);
}

function closeCourseModal() {
  document.getElementById('courseModal').classList.remove('active');
  document.getElementById('courseForm').reset();
}

function saveCourse(e) {
  e.preventDefault();
  const name = document.getElementById('fCourseName').value.trim();
  const editId = document.getElementById('editCourseId').value;

  if (!name) return;

  if (editId) {
    const course = getCourse(editId);
    course.name = name;
    showToast('Course renamed successfully');
  } else {
    const newCourse = {
      id: generateId(),
      name: name,
      students: []
    };
    appData.courses.push(newCourse);
    showToast('Course added successfully');
    selectCourse(newCourse.id);
  }

  saveData();
  renderCourseList();
  closeCourseModal();
  if (appData.activeCourseId) {
    selectCourse(appData.activeCourseId);
  }
}

function editCourse(courseId) {
  openCourseModal(courseId);
}

function deleteCourse(courseId) {
  const course = getCourse(courseId);
  showConfirm(
    'Delete Course',
    `Are you sure you want to delete "${course.name}" and all ${course.students.length} students?`,
    () => {
      appData.courses = appData.courses.filter(c => c.id !== courseId);
      if (appData.activeCourseId === courseId) {
        if (appData.courses.length > 0) {
          selectCourse(appData.courses[0].id);
        } else {
          showNoCourseState();
        }
      }
      saveData();
      renderCourseList();
      showToast('Course deleted', 'info');
    }
  );
}

// ---- STUDENT MANAGEMENT ----
function openStudentModal(studentId) {
  const modal = document.getElementById('studentModal');
  const title = document.getElementById('studentModalTitle');
  const btn = document.getElementById('studentSubmitBtn');
  const editId = document.getElementById('editStudentId');

  // Reset form
  document.getElementById('studentForm').reset();
  editId.value = '';

  if (studentId) {
    const course = getCourse(appData.activeCourseId);
    const student = course.students.find(s => s.id === studentId);
    if (!student) return;

    title.textContent = 'Edit Student';
    btn.textContent = 'Save Changes';
    editId.value = studentId;

    document.getElementById('fStudentName').value = student.name;
    document.getElementById('fFatherName').value = student.fatherName;
    document.getElementById('fPhoneNumber').value = student.phone || '';
    document.getElementById('fSem1Fees').value = student.sem1Fees;
    document.getElementById('fSem2Fees').value = student.sem2Fees;

    // Sem 1 deposits
    for (let i = 0; i < 3; i++) {
      const dep = student.sem1Deposits[i] || {};
      document.getElementById(`fS1D${i + 1}Amt`).value = dep.amount || '';
      document.getElementById(`fS1D${i + 1}Date`).value = dep.date || '';
    }
    // Sem 2 deposits
    for (let i = 0; i < 3; i++) {
      const dep = student.sem2Deposits[i] || {};
      document.getElementById(`fS2D${i + 1}Amt`).value = dep.amount || '';
      document.getElementById(`fS2D${i + 1}Date`).value = dep.date || '';
    }
  } else {
    title.textContent = 'Add Student';
    btn.textContent = 'Add Student';
  }

  modal.classList.add('active');
  setTimeout(() => document.getElementById('fStudentName').focus(), 100);
}

function closeStudentModal() {
  document.getElementById('studentModal').classList.remove('active');
  document.getElementById('studentForm').reset();
}

function saveStudent(e) {
  e.preventDefault();

  const name = document.getElementById('fStudentName').value.trim();
  const fatherName = document.getElementById('fFatherName').value.trim();
  const phone = document.getElementById('fPhoneNumber').value.trim();
  const sem1Fees = parseFloat(document.getElementById('fSem1Fees').value) || 0;
  const sem2Fees = parseFloat(document.getElementById('fSem2Fees').value) || 0;
  const editId = document.getElementById('editStudentId').value;

  if (!name || !fatherName) return;

  // Collect deposits
  const sem1Deposits = [];
  for (let i = 1; i <= 3; i++) {
    sem1Deposits.push({
      amount: parseFloat(document.getElementById(`fS1D${i}Amt`).value) || 0,
      date: document.getElementById(`fS1D${i}Date`).value || ''
    });
  }

  const sem2Deposits = [];
  for (let i = 1; i <= 3; i++) {
    sem2Deposits.push({
      amount: parseFloat(document.getElementById(`fS2D${i}Amt`).value) || 0,
      date: document.getElementById(`fS2D${i}Date`).value || ''
    });
  }

  const course = getCourse(appData.activeCourseId);
  if (!course) return;

  if (editId) {
    const student = course.students.find(s => s.id === editId);
    if (student) {
      student.name = name;
      student.fatherName = fatherName;
      student.phone = phone;
      student.sem1Fees = sem1Fees;
      student.sem2Fees = sem2Fees;
      student.sem1Deposits = sem1Deposits;
      student.sem2Deposits = sem2Deposits;
      showToast('Student updated successfully');
    }
  } else {
    course.students.push({
      id: generateId(),
      name: name,
      fatherName: fatherName,
      phone: phone,
      sem1Fees: sem1Fees,
      sem2Fees: sem2Fees,
      sem1Deposits: sem1Deposits,
      sem2Deposits: sem2Deposits
    });
    showToast('Student added successfully');
  }

  saveData();
  renderStudentTable();
  updateStats();
  closeStudentModal();
  // Update breadcrumb
  document.getElementById('courseBreadcrumb').textContent = `Fee Management • ${course.students.length} students`;
  renderCourseList();
}

function deleteStudent(studentId) {
  const course = getCourse(appData.activeCourseId);
  const student = course.students.find(s => s.id === studentId);
  showConfirm(
    'Delete Student',
    `Are you sure you want to delete "${student.name}"? This cannot be undone.`,
    () => {
      course.students = course.students.filter(s => s.id !== studentId);
      saveData();
      renderStudentTable();
      updateStats();
      renderCourseList();
      document.getElementById('courseBreadcrumb').textContent = `Fee Management • ${course.students.length} students`;
      showToast('Student deleted', 'info');
    }
  );
}

// ---- CALCULATIONS ----
function calcSem1Total(student) {
  return student.sem1Deposits.reduce((s, d) => s + (d.amount || 0), 0);
}

function calcSem2Total(student) {
  return student.sem2Deposits.reduce((s, d) => s + (d.amount || 0), 0);
}

function calcSem1Balance(student) {
  return student.sem1Fees - calcSem1Total(student);
}

function calcSem2Balance(student) {
  return student.sem2Fees - calcSem2Total(student);
}

// ---- RENDER TABLE ----
function renderStudentTable() {
  const course = getCourse(appData.activeCourseId);
  if (!course) return;

  const tbody = document.getElementById('studentTableBody');
  const emptyState = document.getElementById('emptyState');
  const searchQuery = (document.getElementById('searchInput').value || '').toLowerCase();

  let students = course.students;
  if (searchQuery) {
    students = students.filter(s =>
      s.name.toLowerCase().includes(searchQuery) ||
      s.fatherName.toLowerCase().includes(searchQuery) ||
      (s.phone && s.phone.includes(searchQuery))
    );
  }

  if (students.length === 0) {
    tbody.innerHTML = '';
    emptyState.style.display = 'block';
    return;
  }

  emptyState.style.display = 'none';

  tbody.innerHTML = students.map((student, idx) => {
    const sem1Bal = calcSem1Balance(student);
    const sem2Bal = calcSem2Balance(student);

    const depositCells = (deposits) => {
      return deposits.map(d => {
        const amt = d.amount || 0;
        const date = d.date ? formatDateDisplay(d.date) : '';
        return `
          <td class="deposit-amount">${amt > 0 ? '₹' + amt.toLocaleString('en-IN') : '—'}</td>
        `;
      }).join('');
    };

    const balanceClass = (bal) => bal <= 0 ? 'zero' : 'pending';

    return `
      <tr>
        <td style="text-align:center; color:var(--text-muted); font-weight:600;">${idx + 1}</td>
        <td class="student-name">${escapeHtml(student.name)}</td>
        <td class="father-name">${escapeHtml(student.fatherName)}</td>
        <td class="phone-col">${student.phone ? escapeHtml(student.phone) : '—'}</td>
        <td class="fees-col">₹${student.sem1Fees.toLocaleString('en-IN')}</td>
        ${depositCells(student.sem1Deposits)}
        <td class="balance-col ${balanceClass(sem1Bal)}">
          ${sem1Bal <= 0 ? '0' : '₹' + sem1Bal.toLocaleString('en-IN')}
        </td>
        <td class="fees-col">₹${student.sem2Fees.toLocaleString('en-IN')}</td>
        ${depositCells(student.sem2Deposits)}
        <td class="balance-col ${balanceClass(sem2Bal)}">
          ${sem2Bal <= 0 ? '0' : '₹' + sem2Bal.toLocaleString('en-IN')}
        </td>
        <td class="actions-col">
          <div class="row-actions">
            <button class="edit-btn" onclick="openStudentModal('${student.id}')" title="Edit">✏️</button>
            <button class="delete-btn" onclick="deleteStudent('${student.id}')" title="Delete">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function filterStudents() {
  renderStudentTable();
}

// ---- STATS ----
function updateStats() {
  const course = getCourse(appData.activeCourseId);
  if (!course) return;

  const students = course.students;
  const totalStudents = students.length;
  let totalCollected = 0;
  let totalPending = 0;
  let fullyPaid = 0;

  students.forEach(s => {
    const collected = calcSem1Total(s) + calcSem2Total(s);
    const totalFees = s.sem1Fees + s.sem2Fees;
    const pending = totalFees - collected;
    totalCollected += collected;
    totalPending += Math.max(0, pending);
    if (pending <= 0) fullyPaid++;
  });

  document.getElementById('statTotal').textContent = totalStudents;
  document.getElementById('statCollected').textContent = '₹' + totalCollected.toLocaleString('en-IN');
  document.getElementById('statPending').textContent = '₹' + totalPending.toLocaleString('en-IN');
  document.getElementById('statPaid').textContent = fullyPaid;
  document.getElementById('statPaidPercent').textContent = totalStudents > 0
    ? Math.round((fullyPaid / totalStudents) * 100) + '% of students'
    : '0% of students';
}

// ---- EXCEL EXPORT ----
function buildCourseSheetData(course) {
  // Columns (A-O, 15 total):
  // A: S.L.No | B: STUDENT'S NAME | C: FATHER'S NAME | D: PHONE NO.
  // E: Sem1 Fees | F: Rs./Date | G: Dep1 | H: Dep2 | I: Dep3 | J: BALANCE
  // K: Sem2 Fees | L: Dep4 | M: Dep5 | N: Dep6 | O: BALANCE

  const wsData = [];

  // Row 1: Title (will be merged across all 15 columns)
  wsData.push([course.name, '', '', '', '', '', '', '', '', '', '', '', '', '', '']);

  // Row 2: Headers (15 columns to match data)
  wsData.push([
    'S.L.No', "STUDENT'S NAME", "FATHER'S NAME", 'PHONE NO.',
    'SEM 1 FEES', '',
    'DEPOSIT', 'DEPOSIT', 'DEPOSIT', 'BALANCE',
    'SEM 2 FEES',
    'DEPOSIT', 'DEPOSIT', 'DEPOSIT', 'BALANCE'
  ]);

  // Student rows: 2 rows per student (Rs. row + Date row)
  course.students.forEach((student, idx) => {
    const sem1Bal = calcSem1Balance(student);
    const sem2Bal = calcSem2Balance(student);

    // Get deposit amounts (use number or empty string)
    const s1d1 = student.sem1Deposits[0]?.amount || 0;
    const s1d2 = student.sem1Deposits[1]?.amount || 0;
    const s1d3 = student.sem1Deposits[2]?.amount || 0;
    const s2d1 = student.sem2Deposits[0]?.amount || 0;
    const s2d2 = student.sem2Deposits[1]?.amount || 0;
    const s2d3 = student.sem2Deposits[2]?.amount || 0;

    // Rs. row (amounts)
    wsData.push([
      idx + 1,
      student.name.toUpperCase(),
      student.fatherName.toUpperCase(),
      student.phone || '',
      student.sem1Fees,
      'Rs.',
      s1d1 || '',   // Deposit 1 amount
      s1d2 || '',   // Deposit 2 amount
      s1d3 || '',   // Deposit 3 amount
      Math.max(0, sem1Bal),  // Sem 1 Balance
      student.sem2Fees,
      s2d1 || '',   // Deposit 4 amount
      s2d2 || '',   // Deposit 5 amount
      s2d3 || '',   // Deposit 6 amount
      Math.max(0, sem2Bal)   // Sem 2 Balance
    ]);

    // Date row
    wsData.push([
      '', '', '', '', '',
      'Date',
      formatDateExcel(student.sem1Deposits[0]?.date),
      formatDateExcel(student.sem1Deposits[1]?.date),
      formatDateExcel(student.sem1Deposits[2]?.date),
      '',
      '',
      formatDateExcel(student.sem2Deposits[0]?.date),
      formatDateExcel(student.sem2Deposits[1]?.date),
      formatDateExcel(student.sem2Deposits[2]?.date),
      ''
    ]);
  });

  return wsData;
}

function createWorksheet(wsData) {
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Column widths matching the original Excel
  ws['!cols'] = [
    { wch: 7 },   // A: S.L.No
    { wch: 24 },  // B: Student Name
    { wch: 24 },  // C: Father Name
    { wch: 14 },  // D: Phone No.
    { wch: 10 },  // E: Sem 1 Fees
    { wch: 6 },   // F: Rs./Date label
    { wch: 12 },  // G: Deposit 1
    { wch: 12 },  // H: Deposit 2
    { wch: 12 },  // I: Deposit 3
    { wch: 10 },  // J: Balance (Sem 1)
    { wch: 10 },  // K: Sem 2 Fees
    { wch: 12 },  // L: Deposit 4
    { wch: 12 },  // M: Deposit 5
    { wch: 12 },  // N: Deposit 6
    { wch: 10 },  // O: Balance (Sem 2)
  ];

  // Merge title row across all 15 columns (A1:O1)
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 14 } }
  ];

  // Row heights (optional but helps readability)
  ws['!rows'] = [
    { hpt: 28 },  // Title row height
    { hpt: 20 },  // Header row height
  ];

  return ws;
}

function exportToExcel() {
  if (typeof XLSX === 'undefined') {
    showToast('Excel library not loaded. Please check your internet connection.', 'error');
    return;
  }

  const course = getCourse(appData.activeCourseId);
  if (!course || course.students.length === 0) {
    showToast('No students to export', 'error');
    return;
  }

  const wb = XLSX.utils.book_new();
  const wsData = buildCourseSheetData(course);
  const ws = createWorksheet(wsData);

  // Safe sheet name (max 31 chars, no special chars)
  const sheetName = course.name.substring(0, 31).replace(/[\\\/\?\*\[\]:]/g, '');
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const fileName = course.name.replace(/[^a-zA-Z0-9 ]/g, '').trim() + '_Fee_Record.xlsx';
  XLSX.writeFile(wb, fileName);
  showToast('Excel file exported successfully! 📥');
}

// ---- EXPORT ALL COURSES ----
function exportAllCourses() {
  if (typeof XLSX === 'undefined') {
    showToast('Excel library not loaded.', 'error');
    return;
  }

  if (appData.courses.length === 0) {
    showToast('No courses to export', 'error');
    return;
  }

  const wb = XLSX.utils.book_new();
  const usedNames = new Set();

  appData.courses.forEach(course => {
    const wsData = buildCourseSheetData(course);
    const ws = createWorksheet(wsData);

    // Ensure unique sheet name
    let sheetName = course.name.substring(0, 31).replace(/[\\\/\?\*\[\]:]/g, '');
    let counter = 1;
    while (usedNames.has(sheetName)) {
      sheetName = course.name.substring(0, 28).replace(/[\\\/\?\*\[\]:]/g, '') + '_' + counter;
      counter++;
    }
    usedNames.add(sheetName);

    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });

  XLSX.writeFile(wb, 'All_Courses_Fee_Record.xlsx');
  showToast('All courses exported successfully! 📥');
}

// ---- UTILITY ----
function generateId() {
  return 'id_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatDateDisplay(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const day = d.getDate();
  const month = d.getMonth() + 1;
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

function formatDateExcel(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const day = d.getDate();
  const month = d.getMonth() + 1;
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

// ---- KEYBOARD SHORTCUTS ----
document.addEventListener('keydown', (e) => {
  // Escape to close modals
  if (e.key === 'Escape') {
    closeStudentModal();
    closeCourseModal();
    closeConfirm();
  }
});

// ---- START ----
document.addEventListener('DOMContentLoaded', init);
