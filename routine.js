(() => {
  'use strict';

  function init(deps) {
    const {
      tr,
      trNum,
      getLangCode,
      toDateKey,
      apiRequest,
      syncToApi,
      showToast,
      isApiMode,
      isRoutineViewActive,
      getHabits,
      onBlocksChange,
    } = deps;

    const STORAGE_KEY = 'cadence_routine_v1';
    const VALID_COLORS = ['#0f766e', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];

    const STARTER_TEMPLATES = {
      balanced: [
        { title: 'Wake Up & Hydrate', startTime: '06:30', endTime: '07:00', days: [0, 1, 2, 3, 4, 5, 6], color: '#0891b2', note: 'Glass of water, sunlight, no phone' },
        { title: 'Morning Workout', startTime: '07:00', endTime: '07:45', days: [1, 2, 3, 4, 5, 6], color: '#0f766e', note: 'Walk, run, or strength training' },
        { title: 'Deep Focus Block', startTime: '09:00', endTime: '11:30', days: [1, 2, 3, 4, 5], color: '#2563eb', note: 'Most important work of the day' },
        { title: 'Lunch & Recharge', startTime: '13:00', endTime: '14:00', days: [0, 1, 2, 3, 4, 5, 6], color: '#d97706', note: 'Step away from screens' },
        { title: 'Evening Walk & Unwind', startTime: '18:00', endTime: '18:45', days: [0, 1, 2, 3, 4, 5, 6], color: '#0f766e', note: 'Fresh air & reset' },
        { title: 'Reading & Sleep Prep', startTime: '22:00', endTime: '22:45', days: [0, 1, 2, 3, 4, 5, 6], color: '#7c3aed', note: '20 pages, dim lights' },
      ],
      student: [
        { title: 'Morning Review', startTime: '07:00', endTime: '08:00', days: [0, 1, 2, 3, 4, 5, 6], color: '#0f766e', note: 'Flashcards & key formulas' },
        { title: 'Classes / Lectures', startTime: '09:00', endTime: '13:00', days: [0, 1, 2, 3, 4], color: '#2563eb', note: 'Active notes & questions' },
        { title: 'Lunch & Short Rest', startTime: '13:30', endTime: '15:00', days: [0, 1, 2, 3, 4, 5, 6], color: '#d97706', note: '20-min power nap' },
        { title: 'Focused Study Session', startTime: '16:00', endTime: '18:00', days: [0, 1, 2, 3, 4, 5, 6], color: '#7c3aed', note: 'Practice problems & assignments' },
        { title: 'Exercise / Sports', startTime: '18:15', endTime: '19:00', days: [0, 1, 2, 3, 4, 5, 6], color: '#0891b2', note: 'Move your body' },
        { title: 'Revision & Next-Day Plan', startTime: '21:00', endTime: '22:15', days: [0, 1, 2, 3, 4, 5, 6], color: '#0f766e', note: 'Pack bag & prep tomorrow' },
      ],
      deepwork: [
        { title: 'Morning Ritual', startTime: '07:00', endTime: '08:00', days: [1, 2, 3, 4, 5], color: '#0891b2', note: 'Coffee, journal, top 3 priorities' },
        { title: 'Deep Work Sprint 1', startTime: '08:30', endTime: '11:00', days: [1, 2, 3, 4, 5], color: '#0f766e', note: 'Zero notifications, maker time' },
        { title: 'Comms & Meetings', startTime: '11:30', endTime: '12:30', days: [1, 2, 3, 4, 5], color: '#d97706', note: 'Email, messages, syncs' },
        { title: 'Deep Work Sprint 2', startTime: '14:00', endTime: '16:30', days: [1, 2, 3, 4, 5], color: '#2563eb', note: 'Shipping & execution' },
        { title: 'Shutdown & Reflection', startTime: '17:30', endTime: '18:00', days: [1, 2, 3, 4, 5], color: '#7c3aed', note: 'Log wins & close tabs' },
      ],
    };

    const DAY_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const DAY_SHORT_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];

    // DOM elements
    const routineBadge = document.getElementById('routineCountBadge');
    const routineProgressPill = document.getElementById('routineProgressPill');
    const routineBudgetPill = document.getElementById('routineBudgetPill');
    const routineNextUpPill = document.getElementById('routineNextUpPill');
    const routineDayStrip = document.getElementById('routineDayStrip');
    const openAddRoutineBtn = document.getElementById('openAddRoutineBtn');
    const routineTimeline = document.getElementById('routineTimeline');
    const emptyRoutineState = document.getElementById('emptyRoutineState');
    const emptyRoutineTitle = document.getElementById('emptyRoutineTitle');
    const emptyRoutineSub = document.getElementById('emptyRoutineSub');
    const routineStarterTemplates = document.getElementById('routineStarterTemplates');

    // Unified Add / Edit Modal DOM
    const editRoutineModal = document.getElementById('editRoutineModal');
    const editRoutineModalTitle = document.getElementById('editRoutineModalTitle');
    const routineImportHabitWrap = document.getElementById('routineImportHabitWrap');
    const routineImportHabitBtn = document.getElementById('routineImportHabitBtn');
    const routineImportHabitMenu = document.getElementById('routineImportHabitMenu');
    const editRoutineForm = document.getElementById('editRoutineForm');
    const editRoutineId = document.getElementById('editRoutineId');
    const editRoutineTitle = document.getElementById('editRoutineTitle');
    const editRoutineStart = document.getElementById('editRoutineStart');
    const editRoutineEnd = document.getElementById('editRoutineEnd');
    const rtStartTrigger = document.getElementById('rtStartTrigger');
    const rtStartDisplay = document.getElementById('rtStartDisplay');
    const rtEndTrigger = document.getElementById('rtEndTrigger');
    const rtEndDisplay = document.getElementById('rtEndDisplay');
    const rtClearEndBtn = document.getElementById('rtClearEndBtn');
    const rtEnableEndBtn = document.getElementById('rtEnableEndBtn');
    const rtWheelPanel = document.getElementById('rtWheelPanel');
    const rtWheelTitle = document.getElementById('rtWheelTitle');
    const rtPickerModeTabs = document.getElementById('rtPickerModeTabs');
    const rtWheelDoneBtn = document.getElementById('rtWheelDoneBtn');
    const rtClockView = document.getElementById('rtClockView');
    const rtClockHourBtn = document.getElementById('rtClockHourBtn');
    const rtClockMinBtn = document.getElementById('rtClockMinBtn');
    const rtClockAmpm = document.getElementById('rtClockAmpm');
    const rtClockHand = document.getElementById('rtClockHand');
    const rtClockNumbers = document.getElementById('rtClockNumbers');
    const rtWheelStage = document.getElementById('rtWheelStage');
    const rtWheelHour = document.getElementById('rtWheelHour');
    const rtWheelMin = document.getElementById('rtWheelMin');
    const rtWheelAmpm = document.getElementById('rtWheelAmpm');
    const rtDurationChips = document.getElementById('rtDurationChips');
    const rtDurationReadout = document.getElementById('rtDurationReadout');
    const routineConflictAlert = document.getElementById('routineConflictAlert');
    const editRoutineNote = document.getElementById('editRoutineNote');
    const editRoutinePresets = document.getElementById('editRoutinePresets');
    const editRoutineDays = document.getElementById('editRoutineDays');
    const editRoutineColors = document.getElementById('editRoutineColors');
    const saveRoutineModalBtn = document.getElementById('saveRoutineModalBtn');
    const closeEditRoutineBtn = document.getElementById('closeEditRoutineBtn');
    const cancelEditRoutineBtn = document.getElementById('cancelEditRoutineBtn');

    // Focus / Zen Mode Overlay DOM
    const routineFocusOverlay = document.getElementById('routineFocusOverlay');
    const rtFocusCloseBtn = document.getElementById('rtFocusCloseBtn');
    const rtFocusRingFill = document.getElementById('rtFocusRingFill');
    const rtFocusTimer = document.getElementById('rtFocusTimer');
    const rtFocusUntil = document.getElementById('rtFocusUntil');
    const rtFocusTitle = document.getElementById('rtFocusTitle');
    const rtFocusNote = document.getElementById('rtFocusNote');
    const rtFocusCompleteBtn = document.getElementById('rtFocusCompleteBtn');
    const rtFocusCompleteLabel = document.getElementById('rtFocusCompleteLabel');

    let blocks = [];
    let selectedDay = new Date().getDay(); // 0..6 or 'all'
    let editColor = '#0f766e';
    let editDays = [0, 1, 2, 3, 4, 5, 6];
    let lastDurationMins = 60;
    let activeTimeTarget = null; // 'start' | 'end' | null
    let focusBlockId = null;
    let focusTicker = null;
    let liveTicker = null;

    const WHEEL_ITEM_H = 36;
    const WHEEL_HOURS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
    const WHEEL_MINS = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];
    const WHEEL_AMPM = ['AM', 'PM'];
    let wheelHourVal = '8';
    let wheelMinVal = '00';
    let wheelAmpmVal = 'AM';
    let pickerMode = 'clock'; // 'clock' | 'wheel'
    let clockStep = 'hour'; // 'hour' | 'min'
    let wheelProgrammatic = false;
    let wheelScrollTimer = null;

    function renderClockDial() {
      if (!rtClockNumbers || !rtClockHand) return;
      const isHour = clockStep === 'hour';
      if (rtClockHourBtn) {
        rtClockHourBtn.textContent = wheelHourVal;
        rtClockHourBtn.classList.toggle('active', isHour);
      }
      if (rtClockMinBtn) {
        rtClockMinBtn.textContent = wheelMinVal;
        rtClockMinBtn.classList.toggle('active', !isHour);
      }
      if (rtClockAmpm) {
        rtClockAmpm.querySelectorAll('.rt-clock-ampm-btn').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.clockAmpm === wheelAmpmVal);
        });
      }

      const items = isHour
        ? ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']
        : ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];
      const activeVal = isHour ? wheelHourVal : wheelMinVal;
      const activeIdx = Math.max(0, items.indexOf(activeVal));
      const angleDeg = activeIdx * 30;
      rtClockHand.style.transform = `translate(-50%, -100%) rotate(${angleDeg}deg)`;

      const radius = 60;
      rtClockNumbers.innerHTML = items
        .map((label, idx) => {
          const rad = ((idx * 30 - 90) * Math.PI) / 180;
          const x = Math.round(Math.cos(rad) * radius);
          const y = Math.round(Math.sin(rad) * radius);
          const active = label === activeVal;
          return `<button type="button" class="rt-clock-num${active ? ' active' : ''}" data-clock-val="${label}" style="transform:translate(calc(-50% + ${x}px), calc(-50% + ${y}px))" role="option" aria-selected="${active}">${label}</button>`;
        })
        .join('');
    }

    function setPickerMode(mode) {
      pickerMode = mode === 'wheel' ? 'wheel' : 'clock';
      if (rtPickerModeTabs) {
        rtPickerModeTabs.querySelectorAll('.rt-mode-btn').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.pickerMode === pickerMode);
        });
      }
      if (rtClockView) rtClockView.classList.toggle('hidden', pickerMode !== 'clock');
      if (rtWheelStage) rtWheelStage.classList.toggle('hidden', pickerMode !== 'wheel');
      if (pickerMode === 'clock') {
        renderClockDial();
      } else {
        wheelProgrammatic = true;
        requestAnimationFrame(() => {
          scrollWheelToValue(rtWheelHour, WHEEL_HOURS, wheelHourVal, false);
          scrollWheelToValue(rtWheelMin, WHEEL_MINS, wheelMinVal, false);
          scrollWheelToValue(rtWheelAmpm, WHEEL_AMPM, wheelAmpmVal, false);
          setTimeout(() => {
            wheelProgrammatic = false;
          }, 80);
        });
      }
    }

    function minutesToHHMM(totalMins) {
      const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMins));
      const h = Math.floor(clamped / 60);
      const m = clamped % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    function to24h(hour12, minStr, ampm) {
      let h = Number(hour12) % 12;
      if (ampm === 'PM') h += 12;
      return `${String(h).padStart(2, '0')}:${String(minStr).padStart(2, '0')}`;
    }

    function buildWheelColumn(el, values, colKey) {
      if (!el) return;
      el.innerHTML = values
        .map(
          (v, idx) =>
            `<button type="button" class="rt-wheel-item" data-wheel-col="${colKey}" data-wheel-idx="${idx}" data-wheel-val="${v}" role="option">${v}</button>`
        )
        .join('');
    }

    function updateWheelActiveClass(el, selectedIdx) {
      if (!el) return;
      el.querySelectorAll('.rt-wheel-item').forEach((btn, idx) => {
        const active = idx === selectedIdx;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
    }

    function scrollWheelToValue(el, values, val, smooth = false) {
      if (!el) return;
      let idx = values.indexOf(val);
      if (idx < 0) idx = 0;
      el.scrollTo({ top: idx * WHEEL_ITEM_H, behavior: smooth ? 'smooth' : 'instant' });
      updateWheelActiveClass(el, idx);
    }

    function closeTimePopover() {
      activeTimeTarget = null;
      if (rtWheelPanel) rtWheelPanel.classList.add('hidden');
      if (rtStartTrigger) {
        rtStartTrigger.classList.remove('active');
        rtStartTrigger.setAttribute('aria-expanded', 'false');
      }
      if (rtEndTrigger) {
        rtEndTrigger.classList.remove('active');
        rtEndTrigger.setAttribute('aria-expanded', 'false');
      }
    }

    function openWheelFor(target) {
      if (activeTimeTarget === target) {
        closeTimePopover();
        return;
      }
      activeTimeTarget = target;
      if (rtWheelTitle) {
        rtWheelTitle.textContent =
          target === 'end' ? tr('routineEndLabel') || 'End Time' : tr('routineStartLabel') || 'Start Time';
      }
      if (rtStartTrigger) {
        rtStartTrigger.classList.toggle('active', target === 'start');
        rtStartTrigger.setAttribute('aria-expanded', String(target === 'start'));
      }
      if (rtEndTrigger) {
        rtEndTrigger.classList.toggle('active', target === 'end');
        rtEndTrigger.setAttribute('aria-expanded', String(target === 'end'));
      }

      const raw = target === 'end' ? editRoutineEnd?.value || '09:00' : editRoutineStart?.value || '08:00';
      const [h24, m] = sanitizeTime(raw, false).split(':').map(Number);
      wheelAmpmVal = h24 >= 12 ? 'PM' : 'AM';
      wheelHourVal = String(h24 % 12 || 12);
      const snappedMin = String(Math.round(m / 5) * 5 % 60).padStart(2, '0');
      wheelMinVal = WHEEL_MINS.includes(snappedMin) ? snappedMin : '00';

      if (rtWheelPanel) rtWheelPanel.classList.remove('hidden');
      clockStep = 'hour';
      setPickerMode(pickerMode);
    }

    function commitWheelValues() {
      if (!activeTimeTarget) return;
      const hhmm = to24h(wheelHourVal, wheelMinVal, wheelAmpmVal);
      if (activeTimeTarget === 'start') {
        editRoutineStart.value = hhmm;
        if (editRoutineEnd?.value) {
          const sMins = toMinutes(hhmm);
          editRoutineEnd.value = minutesToHHMM(Math.min(23 * 60 + 55, sMins + Math.max(15, lastDurationMins || 60)));
        }
      } else {
        editRoutineEnd.value = hhmm;
      }
      syncTimePickersFromHidden();
      updateModalConflictUi();
    }

    function syncTimePickersFromHidden() {
      const startVal = sanitizeTime(editRoutineStart?.value, false);
      editRoutineStart.value = startVal;
      if (rtStartDisplay) rtStartDisplay.textContent = formatDisplayTime(startVal);

      const endVal = sanitizeTime(editRoutineEnd?.value, true);
      const hasEnd = Boolean(endVal);
      if (rtEndTrigger) rtEndTrigger.classList.toggle('hidden', !hasEnd);
      if (rtClearEndBtn) rtClearEndBtn.classList.toggle('hidden', !hasEnd);
      if (rtEnableEndBtn) rtEnableEndBtn.classList.toggle('hidden', hasEnd);
      if (hasEnd && rtEndDisplay) rtEndDisplay.textContent = formatDisplayTime(endVal);

      syncDurationChipsUi();
    }

    function syncDurationChipsUi() {
      const s = toMinutes(editRoutineStart?.value || '');
      const e = toMinutes(editRoutineEnd?.value || '');
      const diff = e > s ? e - s : 0;
      if (diff > 0) lastDurationMins = diff;
      if (rtDurationChips) {
        rtDurationChips.querySelectorAll('.rt-dur-chip').forEach((btn) => {
          const active = diff > 0 && Number(btn.dataset.dur) === diff;
          btn.classList.toggle('active', active);
        });
      }
      if (rtDurationReadout) {
        rtDurationReadout.textContent = diff > 0 ? formatDuration(editRoutineStart.value, editRoutineEnd.value) : '';
      }
    }

    function uid() {
      if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
      return 'rt-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function sanitizeTime(raw, allowEmpty = false) {
      const s = String(raw || '').trim();
      if (!s && allowEmpty) return '';
      if (!/^\d{2}:\d{2}$/.test(s)) return allowEmpty ? '' : '08:00';
      return s;
    }

    function sanitizeDays(raw) {
      const arr = Array.isArray(raw) ? raw.map(Number) : [0, 1, 2, 3, 4, 5, 6];
      const clean = [...new Set(arr.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
      return clean.length ? clean : [0, 1, 2, 3, 4, 5, 6];
    }

    function normalizeBlock(raw) {
      return {
        id: String(raw?.id || uid()),
        title: String(raw?.title || '').trim().slice(0, 140),
        startTime: sanitizeTime(raw?.startTime, false),
        endTime: sanitizeTime(raw?.endTime, true),
        days: sanitizeDays(raw?.days),
        color: VALID_COLORS.includes(raw?.color) ? raw.color : '#0f766e',
        note: String(raw?.note || '').trim().slice(0, 300),
        completedDates: Array.isArray(raw?.completedDates)
          ? [...new Set(raw.completedDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().slice(-90)
          : [],
      };
    }

    function toMinutes(hhmm) {
      if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return -1;
      const [h, m] = hhmm.split(':').map(Number);
      return h * 60 + m;
    }

    function formatDisplayTime(hhmm) {
      if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return '';
      const [h24, m] = hhmm.split(':').map(Number);
      const isBn = getLangCode && getLangCode() === 'bn';
      const period = h24 >= 12 ? (isBn ? 'PM' : 'PM') : (isBn ? 'AM' : 'AM');
      const h12 = h24 % 12 || 12;
      const mm = String(m).padStart(2, '0');
      const timeStr = `${h12}:${mm}`;
      return `${trNum ? trNum(timeStr) : timeStr} ${period}`;
    }

    function formatDuration(startTime, endTime) {
      const s = toMinutes(startTime);
      const e = toMinutes(endTime);
      if (s < 0 || e < 0 || e <= s) return '';
      const diff = e - s;
      const hrs = Math.floor(diff / 60);
      const mins = diff % 60;
      const isBn = getLangCode && getLangCode() === 'bn';
      if (hrs > 0 && mins > 0) {
        return isBn ? `${trNum(hrs)}ঘ ${trNum(mins)}মি` : `${hrs}h ${mins}m`;
      }
      if (hrs > 0) {
        return isBn ? `${trNum(hrs)} ঘণ্টা` : `${hrs}h`;
      }
      return isBn ? `${trNum(mins)} মি` : `${mins}m`;
    }

    function getDayPeriod(startTime) {
      const mins = toMinutes(startTime);
      if (mins >= 300 && mins < 720) return 'morning'; // 05:00 - 11:59
      if (mins >= 720 && mins < 1020) return 'afternoon'; // 12:00 - 16:59
      if (mins >= 1020 && mins < 1260) return 'evening'; // 17:00 - 20:59
      return 'night'; // 21:00 - 04:59
    }

    function formatRepeatLabel(days) {
      const isBn = getLangCode && getLangCode() === 'bn';
      const labels = isBn ? DAY_SHORT_BN : DAY_SHORT_EN;
      if (days.length === 7) return tr('routineDaily');
      const key = days.join(',');
      if (key === '1,2,3,4,5') return tr('routineWeekdays');
      if (key === '0,6') return tr('routineWeekends');
      return days.map((d) => labels[d]).join(' · ');
    }

    function sortBlocks(list) {
      return [...list].sort((a, b) => {
        const diff = toMinutes(a.startTime) - toMinutes(b.startTime);
        if (diff !== 0) return diff;
        return a.title.localeCompare(b.title);
      });
    }

    function saveLocal() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(blocks));
      } catch {
        // ignore quota errors
      }
      if (typeof onBlocksChange === 'function') onBlocksChange(blocks);
    }

    function loadLocal() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return sortBlocks(parsed.map(normalizeBlock).filter((b) => b.title));
      } catch {
        return [];
      }
    }

    async function loadFromApi() {
      if (!isApiMode()) {
        blocks = loadLocal();
        render();
        if (typeof onBlocksChange === 'function') onBlocksChange(blocks);
        return;
      }
      try {
        const data = await apiRequest('/api/routine');
        if (data && Array.isArray(data.blocks)) {
          blocks = sortBlocks(data.blocks.map(normalizeBlock));
          saveLocal();
        }
      } catch {
        if (!blocks.length) blocks = loadLocal();
      }
      render();
      if (typeof onBlocksChange === 'function') onBlocksChange(blocks);
    }

    function findTimeConflict(candidate, ignoreId = '') {
      const sA = toMinutes(candidate.startTime);
      const eA = toMinutes(candidate.endTime);
      if (sA < 0) return null;
      if (candidate.endTime && eA <= sA) {
        return { invalidRange: true };
      }
      const endA = eA > sA ? eA : sA + 1;
      const daysA = sanitizeDays(candidate.days);

      for (const b of blocks) {
        if (ignoreId && b.id === ignoreId) continue;
        const sharedDays = daysA.filter((d) => b.days.includes(d));
        if (!sharedDays.length) continue;

        const sB = toMinutes(b.startTime);
        const eB = toMinutes(b.endTime);
        const endB = eB > sB ? eB : sB + 1;

        if (sA < endB && sB < endA) {
          return { block: b, sharedDays };
        }
      }
      return null;
    }

    function updateModalConflictUi() {
      if (!routineConflictAlert) return null;
      const conflict = findTimeConflict(
        {
          startTime: editRoutineStart?.value || '',
          endTime: editRoutineEnd?.value || '',
          days: editDays,
        },
        editRoutineId?.value || ''
      );

      if (!conflict) {
        routineConflictAlert.classList.add('hidden');
        routineConflictAlert.textContent = '';
        if (saveRoutineModalBtn) saveRoutineModalBtn.disabled = false;
        return null;
      }

      if (conflict.invalidRange) {
        routineConflictAlert.textContent = tr('routineInvalidTimeRange') || 'End time must be after start time.';
      } else {
        const b = conflict.block;
        const range = b.endTime
          ? `${formatDisplayTime(b.startTime)} – ${formatDisplayTime(b.endTime)}`
          : formatDisplayTime(b.startTime);
        const daysLabel = formatRepeatLabel(conflict.sharedDays);
        routineConflictAlert.textContent = tr('routineTimeConflictMsg', {
          title: b.title,
          time: range,
          days: daysLabel,
        });
      }
      routineConflictAlert.classList.remove('hidden');
      if (saveRoutineModalBtn) saveRoutineModalBtn.disabled = true;
      return conflict;
    }

    function syncEditDaysUi() {
      if (editRoutineDays) {
        editRoutineDays.querySelectorAll('.routine-day-toggle').forEach((btn) => {
          const d = Number(btn.dataset.day);
          const active = editDays.includes(d);
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
      }
      if (editRoutinePresets) {
        const key = [...editDays].sort((a, b) => a - b).join(',');
        editRoutinePresets.querySelectorAll('.routine-preset-btn').forEach((btn) => {
          const p = btn.dataset.dayPreset;
          const isMatch =
            (p === 'daily' && key === '0,1,2,3,4,5,6') ||
            (p === 'weekdays' && key === '1,2,3,4,5') ||
            (p === 'weekends' && key === '0,6');
          btn.classList.toggle('active', isMatch);
        });
      }
    }

    function syncEditColorUi() {
      if (!editRoutineColors) return;
      editRoutineColors.querySelectorAll('.cl-color-dot').forEach((btn) => {
        const active = btn.dataset.rtColor === editColor;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }

    function createBlock(payload, silent = false) {
      const title = String(payload?.title || '').trim().slice(0, 140);
      if (!title) return null;
      const block = normalizeBlock({
        id: payload?.id || uid(),
        title,
        startTime: payload?.startTime || '08:00',
        endTime: payload?.endTime || '',
        days: payload?.days || [0, 1, 2, 3, 4, 5, 6],
        color: payload?.color || '#0f766e',
        note: payload?.note || '',
        completedDates: payload?.completedDates || [],
      });
      blocks = sortBlocks([...blocks, block]);
      saveLocal();
      render();
      syncToApi(() => apiRequest('/api/routine', 'POST', block));
      if (!silent) showToast(tr('routineAddedToast'));
      return block;
    }

    function updateBlock(id, patch) {
      const idx = blocks.findIndex((b) => b.id === id);
      if (idx === -1) return;
      const updated = normalizeBlock({ ...blocks[idx], ...patch, id });
      blocks[idx] = updated;
      blocks = sortBlocks(blocks);
      saveLocal();
      render();
      syncToApi(() => apiRequest(`/api/routine/${encodeURIComponent(id)}`, 'PUT', updated));
    }

    function toggleBlockDoneToday(id) {
      const block = blocks.find((b) => b.id === id);
      if (!block) return;
      const todayKey = toDateKey(new Date());
      const has = block.completedDates.includes(todayKey);
      const nextDates = has
        ? block.completedDates.filter((d) => d !== todayKey)
        : [...block.completedDates, todayKey];
      updateBlock(id, { completedDates: nextDates });
    }

    function deleteBlock(id) {
      const idx = blocks.findIndex((b) => b.id === id);
      if (idx === -1) return;
      const removed = blocks[idx];
      blocks.splice(idx, 1);
      saveLocal();
      render();
      syncToApi(() => apiRequest(`/api/routine/${encodeURIComponent(id)}`, 'DELETE'));
      showToast(tr('routineDeletedToast'), {
        actionLabel: tr('undo') || 'Undo',
        onAction: () => {
          blocks = sortBlocks([...blocks, removed]);
          saveLocal();
          render();
          syncToApi(() => apiRequest('/api/routine', 'POST', removed));
        },
      });
    }

    function closeHabitImportMenu() {
      if (routineImportHabitMenu) routineImportHabitMenu.classList.add('hidden');
      if (routineImportHabitBtn) routineImportHabitBtn.setAttribute('aria-expanded', 'false');
    }

    function populateHabitImportSelect() {
      if (!routineImportHabitWrap || !routineImportHabitMenu) return;
      closeHabitImportMenu();
      const habits = typeof getHabits === 'function' ? getHabits() : [];
      if (!habits.length) {
        routineImportHabitWrap.classList.add('hidden');
        return;
      }
      routineImportHabitWrap.classList.remove('hidden');
      routineImportHabitMenu.innerHTML = habits
        .map(
          (h) =>
            `<button type="button" class="rt-import-item" data-import-habit-id="${escapeHtml(h.id)}" role="option">
              <span class="rt-import-dot" style="background:${escapeHtml(VALID_COLORS.includes(h.color) ? h.color : '#0f766e')}" aria-hidden="true"></span>
              <span class="rt-import-name">${escapeHtml(h.name)}</span>
            </button>`
        )
        .join('');
    }

    function openAddModal() {
      if (!editRoutineModal) return;
      editRoutineId.value = '';
      editRoutineTitle.value = '';
      editRoutineStart.value = '08:00';
      editRoutineEnd.value = '09:00';
      editRoutineNote.value = '';
      editDays = selectedDay === 'all' ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6];
      editColor = '#0f766e';
      if (editRoutineModalTitle) editRoutineModalTitle.textContent = tr('routineNewTitle') || 'New Routine Block';
      if (saveRoutineModalBtn) saveRoutineModalBtn.textContent = tr('routineAddBtn') || 'Add Block';
      populateHabitImportSelect();
      closeTimePopover();
      syncTimePickersFromHidden();
      syncEditDaysUi();
      syncEditColorUi();
      updateModalConflictUi();
      editRoutineModal.classList.remove('hidden');
      setTimeout(() => editRoutineTitle.focus(), 30);
    }

    function openEditModal(id) {
      const block = blocks.find((b) => b.id === id);
      if (!block || !editRoutineModal) return;
      if (routineImportHabitWrap) routineImportHabitWrap.classList.add('hidden');
      editRoutineId.value = block.id;
      editRoutineTitle.value = block.title;
      editRoutineStart.value = block.startTime;
      editRoutineEnd.value = block.endTime || '';
      editRoutineNote.value = block.note || '';
      editDays = [...block.days];
      editColor = block.color || '#0f766e';
      if (editRoutineModalTitle) editRoutineModalTitle.textContent = tr('routineEditTitle') || 'Edit Routine Block';
      if (saveRoutineModalBtn) saveRoutineModalBtn.textContent = tr('saveChanges') || 'Save Changes';
      closeTimePopover();
      syncTimePickersFromHidden();
      syncEditDaysUi();
      syncEditColorUi();
      updateModalConflictUi();
      editRoutineModal.classList.remove('hidden');
      setTimeout(() => editRoutineTitle.focus(), 30);
    }

    function closeEditModal() {
      closeTimePopover();
      closeHabitImportMenu();
      if (editRoutineModal) editRoutineModal.classList.add('hidden');
    }

    function renderDayStrip() {
      if (!routineDayStrip) return;
      const todayDow = new Date().getDay();
      const isBn = getLangCode && getLangCode() === 'bn';
      const dayNames = isBn ? DAY_SHORT_BN : DAY_SHORT_EN;

      const pills = dayNames.map((label, idx) => {
        const isToday = idx === todayDow;
        const isActive = selectedDay === idx;
        const count = blocks.filter((b) => b.days.includes(idx)).length;
        return `
          <button type="button" class="routine-day-pill${isActive ? ' active' : ''}${isToday ? ' is-today' : ''}" data-day-tab="${idx}" aria-pressed="${isActive}">
            <span class="routine-day-pill-name">${label}</span>
            ${isToday ? '<span class="routine-today-dot" aria-hidden="true"></span>' : ''}
            ${count > 0 ? `<span class="routine-day-pill-count">${trNum ? trNum(count) : count}</span>` : ''}
          </button>
        `;
      });

      pills.push(`
        <button type="button" class="routine-day-pill routine-day-pill-all${selectedDay === 'all' ? ' active' : ''}" data-day-tab="all" aria-pressed="${selectedDay === 'all'}">
          <span class="routine-day-pill-name">${escapeHtml(tr('routineAllWeek'))}</span>
          ${blocks.length > 0 ? `<span class="routine-day-pill-count">${trNum ? trNum(blocks.length) : blocks.length}</span>` : ''}
        </button>
      `);

      routineDayStrip.innerHTML = pills.join('');
    }

    const FOCUS_RING_CIRCUMFERENCE = 2 * Math.PI * 98;

    function updateFocusOverlay() {
      if (!focusBlockId || !routineFocusOverlay) return;
      const block = blocks.find((b) => b.id === focusBlockId);
      if (!block) {
        closeFocusMode();
        return;
      }

      routineFocusOverlay.style.setProperty('--rt-accent', block.color || '#0f766e');
      if (rtFocusTitle) rtFocusTitle.textContent = block.title;
      if (rtFocusNote) {
        rtFocusNote.textContent = block.note || '';
        rtFocusNote.classList.toggle('hidden', !block.note);
      }

      const now = new Date();
      const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      const sMin = toMinutes(block.startTime);
      const eMin = toMinutes(block.endTime) > sMin ? toMinutes(block.endTime) : sMin + 30;
      const startSec = sMin * 60;
      const endSec = eMin * 60;
      const totalSec = Math.max(60, endSec - startSec);
      const remSec = Math.max(0, endSec - nowSec);
      const elapsedSec = Math.max(0, Math.min(totalSec, nowSec - startSec));
      const pct = Math.max(0, Math.min(1, elapsedSec / totalSec));

      const hrs = Math.floor(remSec / 3600);
      const mins = Math.floor((remSec % 3600) / 60);
      const secs = remSec % 60;
      const clockStr =
        hrs > 0
          ? `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
          : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

      if (rtFocusTimer) rtFocusTimer.textContent = trNum ? trNum(clockStr) : clockStr;
      if (rtFocusUntil) {
        const endLabel = formatDisplayTime(minutesToHHMM(eMin));
        rtFocusUntil.textContent = `${tr('routineUntilLabel') || 'until'} ${endLabel}`;
      }
      if (rtFocusRingFill) {
        rtFocusRingFill.style.strokeDasharray = String(FOCUS_RING_CIRCUMFERENCE);
        rtFocusRingFill.style.strokeDashoffset = String(FOCUS_RING_CIRCUMFERENCE * (1 - pct));
      }

      const todayKey = toDateKey(now);
      const isDone = block.completedDates.includes(todayKey);
      if (rtFocusCompleteBtn) rtFocusCompleteBtn.classList.toggle('is-completed', isDone);
      if (rtFocusCompleteLabel) {
        rtFocusCompleteLabel.textContent = isDone
          ? tr('routineCompletedLabel') || 'Completed'
          : tr('routineMarkComplete') || 'Mark Complete';
      }
    }

    function openFocusMode(id) {
      const block = blocks.find((b) => b.id === id);
      if (!block || !routineFocusOverlay) return;
      focusBlockId = block.id;
      routineFocusOverlay.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      updateFocusOverlay();
      clearInterval(focusTicker);
      focusTicker = setInterval(updateFocusOverlay, 1000);
    }

    function closeFocusMode() {
      focusBlockId = null;
      clearInterval(focusTicker);
      focusTicker = null;
      if (routineFocusOverlay) routineFocusOverlay.classList.add('hidden');
      document.body.style.overflow = '';
    }

    function getActiveBlockProgress(block) {
      if (!block) return null;
      const now = new Date();
      const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      const sMin = toMinutes(block.startTime);
      const eMin = toMinutes(block.endTime) > sMin ? toMinutes(block.endTime) : sMin + 30;
      const startSec = sMin * 60;
      const endSec = eMin * 60;
      const totalSec = Math.max(60, endSec - startSec);
      const elapsedSec = Math.max(0, Math.min(totalSec, nowSec - startSec));
      const pct = Math.max(0, Math.min(100, (elapsedSec / totalSec) * 100));
      const remMins = Math.max(1, Math.ceil((endSec - nowSec) / 60));
      const hrs = Math.floor(remMins / 60);
      const mins = remMins % 60;
      const isBn = getLangCode && getLangCode() === 'bn';
      const leftLabel =
        hrs > 0 && mins > 0
          ? isBn
            ? `${trNum(hrs)}ঘ ${trNum(mins)}মি বাকি`
            : `${hrs}h ${mins}m left`
          : hrs > 0
            ? isBn
              ? `${trNum(hrs)} ঘণ্টা বাকি`
              : `${hrs}h left`
            : isBn
              ? `${trNum(mins)} মি বাকি`
              : `${mins}m left`;
      return { pct, leftLabel };
    }

    function getActiveAndNextBlock(todayBlocks) {
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      let currentBlock = null;
      let nextBlock = null;

      for (const b of todayBlocks) {
        const s = toMinutes(b.startTime);
        const e = toMinutes(b.endTime) > s ? toMinutes(b.endTime) : s + 30;
        if (nowMins >= s && nowMins < e) {
          currentBlock = b;
          break;
        }
        if (s > nowMins && !nextBlock) {
          nextBlock = b;
        }
      }
      return { currentBlock, nextBlock, nowMins };
    }

    function formatMinutesCompact(totalMins) {
      if (!totalMins || totalMins <= 0) return '';
      const hrs = Math.floor(totalMins / 60);
      const mins = totalMins % 60;
      const isBn = getLangCode && getLangCode() === 'bn';
      if (hrs > 0 && mins > 0) return isBn ? `${trNum(hrs)}ঘ ${trNum(mins)}মি` : `${hrs}h ${mins}m`;
      if (hrs > 0) return isBn ? `${trNum(hrs)} ঘণ্টা` : `${hrs}h`;
      return isBn ? `${trNum(mins)} মি` : `${mins}m`;
    }

    function updateSummaryAndBadge() {
      const now = new Date();
      const todayDow = now.getDay();
      const todayKey = toDateKey(now);
      const todayBlocks = blocks.filter((b) => b.days.includes(todayDow));
      const doneToday = todayBlocks.filter((b) => b.completedDates.includes(todayKey)).length;
      const remaining = Math.max(0, todayBlocks.length - doneToday);

      if (routineBadge) {
        if (remaining > 0) {
          const badgeStr = remaining > 99 ? `${trNum ? trNum(99) : '99'}+` : (trNum ? trNum(remaining) : String(remaining));
          routineBadge.textContent = badgeStr;
          routineBadge.classList.remove('hidden');
        } else {
          routineBadge.classList.add('hidden');
        }
      }

      if (routineProgressPill) {
        if (todayBlocks.length > 0) {
          routineProgressPill.textContent = tr('routineTodayProgress', {
            done: trNum ? trNum(doneToday) : doneToday,
            total: trNum ? trNum(todayBlocks.length) : todayBlocks.length,
          });
          routineProgressPill.classList.remove('hidden');
        } else {
          routineProgressPill.classList.add('hidden');
        }
      }

      if (routineBudgetPill) {
        if (selectedDay !== 'all') {
          const dayBlocks = blocks.filter((b) => b.days.includes(selectedDay));
          const totalPlannedMins = dayBlocks.reduce((acc, b) => {
            const s = toMinutes(b.startTime);
            const e = toMinutes(b.endTime);
            return e > s ? acc + (e - s) : acc;
          }, 0);
          if (totalPlannedMins > 0) {
            routineBudgetPill.textContent = tr('routinePlannedBudget', {
              time: formatMinutesCompact(totalPlannedMins),
            });
            routineBudgetPill.classList.remove('hidden');
          } else {
            routineBudgetPill.classList.add('hidden');
          }
        } else {
          routineBudgetPill.classList.add('hidden');
        }
      }

      if (routineNextUpPill) {
        const { currentBlock, nextBlock, nowMins } = getActiveAndNextBlock(todayBlocks);
        if (currentBlock) {
          routineNextUpPill.innerHTML = `<span class="routine-live-dot" aria-hidden="true"></span><span>${escapeHtml(tr('routineNowLabel'))}: <strong>${escapeHtml(currentBlock.title)}</strong></span>`;
          routineNextUpPill.dataset.focusBlockId = currentBlock.id;
          routineNextUpPill.classList.add('is-clickable');
          routineNextUpPill.setAttribute('role', 'button');
          routineNextUpPill.setAttribute('tabindex', '0');
          routineNextUpPill.title = tr('routineFocusMode') || 'Focus Mode';
          routineNextUpPill.classList.remove('hidden');
        } else if (nextBlock) {
          delete routineNextUpPill.dataset.focusBlockId;
          routineNextUpPill.classList.remove('is-clickable');
          routineNextUpPill.removeAttribute('role');
          routineNextUpPill.removeAttribute('tabindex');
          routineNextUpPill.removeAttribute('title');
          const diff = toMinutes(nextBlock.startTime) - nowMins;
          const hrs = Math.floor(diff / 60);
          const mins = diff % 60;
          const isBn = getLangCode && getLangCode() === 'bn';
          const eta =
            hrs > 0
              ? isBn
                ? `${trNum(hrs)}ঘ ${trNum(mins)}মি`
                : `${hrs}h ${mins}m`
              : isBn
                ? `${trNum(mins)} মি`
                : `${mins}m`;
          routineNextUpPill.innerHTML = `<span>${escapeHtml(tr('routineNextLabel'))}: <strong>${escapeHtml(nextBlock.title)}</strong> · ${escapeHtml(eta)}</span>`;
          routineNextUpPill.classList.remove('hidden');
        } else {
          routineNextUpPill.classList.add('hidden');
        }
      }
    }

    function render() {
      renderDayStrip();
      updateSummaryAndBadge();

      if (!routineTimeline) return;

      const now = new Date();
      const todayDow = now.getDay();
      const todayKey = toDateKey(now);
      const isViewingToday = selectedDay === todayDow;
      const visibleBlocks =
        selectedDay === 'all' ? blocks : blocks.filter((b) => b.days.includes(selectedDay));

      if (!visibleBlocks.length) {
        routineTimeline.innerHTML = '';
        if (emptyRoutineState) {
          emptyRoutineState.classList.remove('hidden');
          if (emptyRoutineTitle) {
            emptyRoutineTitle.textContent = blocks.length === 0 ? tr('routineEmptyTitle') : tr('routineEmptyDayTitle');
          }
          if (emptyRoutineSub) {
            emptyRoutineSub.textContent = blocks.length === 0 ? tr('routineEmptySub') : tr('routineEmptyDaySub');
          }
          if (routineStarterTemplates) {
            routineStarterTemplates.classList.toggle('hidden', blocks.length > 0);
          }
        }
        return;
      }

      if (emptyRoutineState) emptyRoutineState.classList.add('hidden');

      const { currentBlock } = isViewingToday ? getActiveAndNextBlock(visibleBlocks) : { currentBlock: null };
      const groups = [
        { key: 'morning', label: tr('routineMorning'), items: [] },
        { key: 'afternoon', label: tr('routineAfternoon'), items: [] },
        { key: 'evening', label: tr('routineEvening'), items: [] },
        { key: 'night', label: tr('routineNight'), items: [] },
      ];

      visibleBlocks.forEach((b) => {
        const period = getDayPeriod(b.startTime);
        const g = groups.find((x) => x.key === period);
        if (g) g.items.push(b);
      });

      const html = groups
        .filter((g) => g.items.length > 0)
        .map((group) => {
          const rowsHtml = group.items
            .map((b, idx) => {
              const isNow = currentBlock && currentBlock.id === b.id;
              const nowProg = isNow ? getActiveBlockProgress(b) : null;
              const isDone = isViewingToday && b.completedDates.includes(todayKey);
              const dur = formatDuration(b.startTime, b.endTime);
              const repeatText = formatRepeatLabel(b.days);

              const showRepeat = selectedDay === 'all';
              const editLabel = tr('edit') !== 'edit' ? tr('edit') : 'Edit';
              const deleteLabel = tr('delete') !== 'delete' ? tr('delete') : 'Delete';

              let gapHtml = '';
              if (selectedDay !== 'all' && idx < group.items.length - 1) {
                const curEnd = toMinutes(b.endTime);
                const nextStart = toMinutes(group.items[idx + 1].startTime);
                const gapMins = curEnd > 0 && nextStart > curEnd ? nextStart - curEnd : 0;
                if (gapMins >= 45) {
                  gapHtml = `
                    <div class="routine-gap-row" aria-hidden="true">
                      <div class="routine-gap-spacer"></div>
                      <div class="routine-gap-rail"></div>
                      <div class="routine-gap-label">${escapeHtml(tr('routineFreeGap', { time: formatMinutesCompact(gapMins) }))}</div>
                    </div>
                  `;
                }
              }

              return `
                <article class="routine-row${isNow ? ' is-now' : ''}${isDone ? ' is-done' : ''}" data-routine-id="${escapeHtml(b.id)}" style="--rt-accent:${escapeHtml(b.color)}">
                  <div class="routine-time-col">
                    <span class="routine-time-start">${escapeHtml(formatDisplayTime(b.startTime))}</span>
                    ${dur ? `<span class="routine-time-dur">${escapeHtml(dur)}</span>` : b.endTime ? `<span class="routine-time-end">${escapeHtml(formatDisplayTime(b.endTime))}</span>` : ''}
                  </div>
                  <div class="routine-rail" aria-hidden="true">
                    <span class="routine-rail-dot"></span>
                    <span class="routine-rail-line"></span>
                  </div>
                  <div class="routine-card">
                    ${isNow && nowProg ? `<div class="routine-now-fill" style="width:${nowProg.pct.toFixed(2)}%" aria-hidden="true"></div>` : ''}
                    ${
                      isViewingToday
                        ? `<button type="button" class="routine-check${isDone ? ' checked' : ''}" data-rt-action="toggle" aria-label="${escapeHtml(tr('routineToggleDone'))}" aria-pressed="${isDone}">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
                          </button>`
                        : ''
                    }
                    <div class="routine-card-body">
                      <div class="routine-card-top">
                        <h4 class="routine-card-title">${escapeHtml(b.title)}</h4>
                        ${b.note ? `<span class="routine-card-note-sep" aria-hidden="true">·</span><span class="routine-card-note">${escapeHtml(b.note)}</span>` : ''}
                        ${isNow ? `<span class="routine-now-badge">${escapeHtml(tr('routineNowBadge'))}</span>` : ''}
                        ${isNow && nowProg ? `<span class="routine-now-left">${escapeHtml(nowProg.leftLabel)}</span>` : ''}
                        ${showRepeat ? `<span class="routine-repeat-pill">${escapeHtml(repeatText)}</span>` : ''}
                      </div>
                    </div>
                    <div class="routine-card-actions${isNow ? ' is-now-actions' : ''}">
                      ${
                        isNow
                          ? `<button type="button" class="icon-btn icon-btn-xs routine-focus-btn" data-rt-action="focus" title="${escapeHtml(tr('routineFocusMode') || 'Focus Mode')}" aria-label="${escapeHtml(tr('routineFocusMode') || 'Focus Mode')}">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>
                            </button>`
                          : ''
                      }
                      <button type="button" class="icon-btn icon-btn-xs" data-rt-action="edit" title="${escapeHtml(editLabel)}" aria-label="${escapeHtml(editLabel)}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                      </button>
                      <button type="button" class="icon-btn icon-btn-xs routine-delete-btn" data-rt-action="delete" title="${escapeHtml(deleteLabel)}" aria-label="${escapeHtml(deleteLabel)}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                      </button>
                    </div>
                  </div>
                </article>
                ${gapHtml}
              `;
            })
            .join('');

          return `
            <div class="routine-period-group">
              <div class="routine-period-header">
                <span class="routine-period-title">${escapeHtml(group.label)}</span>
                <span class="routine-period-count">${trNum ? trNum(group.items.length) : group.items.length}</span>
              </div>
              <div class="routine-period-list">
                ${rowsHtml}
              </div>
            </div>
          `;
        })
        .join('');

      routineTimeline.innerHTML = html;
    }

    // Event wiring
    if (routineDayStrip) {
      routineDayStrip.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-day-tab]');
        if (!btn) return;
        const val = btn.dataset.dayTab;
        selectedDay = val === 'all' ? 'all' : Number(val);
        render();
      });
    }

    if (openAddRoutineBtn) {
      openAddRoutineBtn.addEventListener('click', openAddModal);
    }

    if (routineImportHabitBtn && routineImportHabitMenu) {
      routineImportHabitBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = routineImportHabitMenu.classList.contains('hidden');
        routineImportHabitMenu.classList.toggle('hidden', !willOpen);
        routineImportHabitBtn.setAttribute('aria-expanded', String(willOpen));
      });

      routineImportHabitMenu.addEventListener('click', (e) => {
        const item = e.target.closest('[data-import-habit-id]');
        if (!item || typeof getHabits !== 'function') return;
        const habit = getHabits().find((h) => String(h.id) === String(item.dataset.importHabitId));
        if (!habit) return;
        editRoutineTitle.value = habit.name || '';
        const noteParts = [];
        if (habit.targetCount > 1) noteParts.push(`${habit.targetCount}×/day`);
        if (habit.goal) noteParts.push(habit.goal);
        editRoutineNote.value = noteParts.join(' · ');
        editDays = sanitizeDays(habit.scheduleDays);
        editColor = VALID_COLORS.includes(habit.color) ? habit.color : '#0f766e';
        syncEditDaysUi();
        syncEditColorUi();
        updateModalConflictUi();
        closeHabitImportMenu();
      });

      document.addEventListener('click', (e) => {
        if (!routineImportHabitWrap?.contains(e.target)) {
          closeHabitImportMenu();
        }
      });
    }

    function bindWheelColumn(el, values, setter) {
      if (!el) return;
      el.addEventListener('click', (e) => {
        const item = e.target.closest('.rt-wheel-item');
        if (!item) return;
        const idx = Number(item.dataset.wheelIdx);
        if (Number.isNaN(idx)) return;
        setter(values[idx]);
        wheelProgrammatic = true;
        scrollWheelToValue(el, values, values[idx], true);
        commitWheelValues();
        setTimeout(() => {
          wheelProgrammatic = false;
        }, 220);
      });

      el.addEventListener('scroll', () => {
        if (wheelProgrammatic) return;
        const idx = Math.max(0, Math.min(values.length - 1, Math.round(el.scrollTop / WHEEL_ITEM_H)));
        setter(values[idx]);
        updateWheelActiveClass(el, idx);
        clearTimeout(wheelScrollTimer);
        wheelScrollTimer = setTimeout(() => {
          commitWheelValues();
        }, 45);
      }, { passive: true });
    }

    buildWheelColumn(rtWheelHour, WHEEL_HOURS, 'hour');
    buildWheelColumn(rtWheelMin, WHEEL_MINS, 'min');
    buildWheelColumn(rtWheelAmpm, WHEEL_AMPM, 'ampm');

    bindWheelColumn(rtWheelHour, WHEEL_HOURS, (v) => { wheelHourVal = v; });
    bindWheelColumn(rtWheelMin, WHEEL_MINS, (v) => { wheelMinVal = v; });
    bindWheelColumn(rtWheelAmpm, WHEEL_AMPM, (v) => { wheelAmpmVal = v; });

    if (rtStartTrigger) rtStartTrigger.addEventListener('click', () => openWheelFor('start'));
    if (rtEndTrigger) rtEndTrigger.addEventListener('click', () => openWheelFor('end'));
    if (rtWheelDoneBtn) rtWheelDoneBtn.addEventListener('click', closeTimePopover);

    if (rtPickerModeTabs) {
      rtPickerModeTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-picker-mode]');
        if (!btn) return;
        setPickerMode(btn.dataset.pickerMode);
      });
    }

    if (rtClockHourBtn) {
      rtClockHourBtn.addEventListener('click', () => {
        clockStep = 'hour';
        renderClockDial();
      });
    }

    if (rtClockMinBtn) {
      rtClockMinBtn.addEventListener('click', () => {
        clockStep = 'min';
        renderClockDial();
      });
    }

    if (rtClockAmpm) {
      rtClockAmpm.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-clock-ampm]');
        if (!btn) return;
        wheelAmpmVal = btn.dataset.clockAmpm;
        renderClockDial();
        commitWheelValues();
      });
    }

    if (rtClockNumbers) {
      rtClockNumbers.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-clock-val]');
        if (!btn) return;
        const val = btn.dataset.clockVal;
        if (clockStep === 'hour') {
          wheelHourVal = val;
          commitWheelValues();
          clockStep = 'min';
          renderClockDial();
        } else {
          wheelMinVal = val;
          renderClockDial();
          commitWheelValues();
        }
      });
    }

    if (rtClearEndBtn) {
      rtClearEndBtn.addEventListener('click', () => {
        if (activeTimeTarget === 'end') closeTimePopover();
        editRoutineEnd.value = '';
        syncTimePickersFromHidden();
        updateModalConflictUi();
      });
    }

    if (rtEnableEndBtn) {
      rtEnableEndBtn.addEventListener('click', () => {
        const sMins = toMinutes(editRoutineStart?.value || '08:00');
        editRoutineEnd.value = minutesToHHMM(Math.min(23 * 60 + 55, sMins + Math.max(15, lastDurationMins || 60)));
        syncTimePickersFromHidden();
        updateModalConflictUi();
      });
    }

    if (rtDurationChips) {
      rtDurationChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.rt-dur-chip');
        if (!chip) return;
        const mins = Number(chip.dataset.dur);
        if (!mins) return;
        lastDurationMins = mins;
        const sMins = toMinutes(editRoutineStart?.value || '08:00');
        editRoutineEnd.value = minutesToHHMM(Math.min(23 * 60 + 55, sMins + mins));
        syncTimePickersFromHidden();
        updateModalConflictUi();
        if (activeTimeTarget === 'end') {
          const [h24, m] = editRoutineEnd.value.split(':').map(Number);
          wheelAmpmVal = h24 >= 12 ? 'PM' : 'AM';
          wheelHourVal = String(h24 % 12 || 12);
          wheelMinVal = String(Math.round(m / 5) * 5 % 60).padStart(2, '0');
          wheelProgrammatic = true;
          scrollWheelToValue(rtWheelHour, WHEEL_HOURS, wheelHourVal, true);
          scrollWheelToValue(rtWheelMin, WHEEL_MINS, wheelMinVal, true);
          scrollWheelToValue(rtWheelAmpm, WHEEL_AMPM, wheelAmpmVal, true);
          setTimeout(() => { wheelProgrammatic = false; }, 220);
        }
      });
    }

    if (editRoutinePresets) {
      editRoutinePresets.addEventListener('click', (e) => {
        const preset = e.target.closest('[data-day-preset]');
        if (!preset) return;
        const p = preset.dataset.dayPreset;
        if (p === 'daily') editDays = [0, 1, 2, 3, 4, 5, 6];
        else if (p === 'weekdays') editDays = [1, 2, 3, 4, 5];
        else if (p === 'weekends') editDays = [0, 6];
        syncEditDaysUi();
        updateModalConflictUi();
      });
    }

    if (routineTimeline) {
      routineTimeline.addEventListener('click', (e) => {
        const actionBtn = e.target.closest('[data-rt-action]');
        if (!actionBtn) return;
        const row = actionBtn.closest('[data-routine-id]');
        if (!row) return;
        const id = row.dataset.routineId;
        const action = actionBtn.dataset.rtAction;
        if (action === 'toggle') toggleBlockDoneToday(id);
        else if (action === 'focus') openFocusMode(id);
        else if (action === 'edit') openEditModal(id);
        else if (action === 'delete') deleteBlock(id);
      });
    }

    if (routineNextUpPill) {
      routineNextUpPill.addEventListener('click', () => {
        if (routineNextUpPill.dataset.focusBlockId) {
          openFocusMode(routineNextUpPill.dataset.focusBlockId);
        }
      });
      routineNextUpPill.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && routineNextUpPill.dataset.focusBlockId) {
          e.preventDefault();
          openFocusMode(routineNextUpPill.dataset.focusBlockId);
        }
      });
    }

    if (rtFocusCloseBtn) rtFocusCloseBtn.addEventListener('click', closeFocusMode);
    if (rtFocusCompleteBtn) {
      rtFocusCompleteBtn.addEventListener('click', () => {
        if (!focusBlockId) return;
        toggleBlockDoneToday(focusBlockId);
        updateFocusOverlay();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && focusBlockId) {
        closeFocusMode();
      }
    });

    if (routineStarterTemplates) {
      routineStarterTemplates.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-rt-template]');
        if (!btn) return;
        const key = btn.dataset.rtTemplate;
        const list = STARTER_TEMPLATES[key];
        if (!list) return;
        list.forEach((item) => createBlock(item, true));
        showToast(tr('routineTemplateAdded'));
      });
    }

    if (editRoutineDays) {
      editRoutineDays.addEventListener('click', (e) => {
        const btn = e.target.closest('.routine-day-toggle');
        if (!btn) return;
        const d = Number(btn.dataset.day);
        if (editDays.includes(d)) {
          if (editDays.length > 1) editDays = editDays.filter((x) => x !== d);
        } else {
          editDays = [...editDays, d].sort((a, b) => a - b);
        }
        syncEditDaysUi();
        updateModalConflictUi();
      });
    }

    if (editRoutineColors) {
      editRoutineColors.addEventListener('click', (e) => {
        const dot = e.target.closest('.cl-color-dot');
        if (!dot) return;
        editColor = dot.dataset.rtColor || '#0f766e';
        syncEditColorUi();
      });
    }

    if (editRoutineForm) {
      editRoutineForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = editRoutineId.value;
        const title = editRoutineTitle.value.trim();
        if (!title) return;
        const conflict = updateModalConflictUi();
        if (conflict) return;
        const payload = {
          title,
          startTime: editRoutineStart.value || '08:00',
          endTime: editRoutineEnd.value || '',
          note: editRoutineNote.value.trim(),
          days: editDays,
          color: editColor,
        };
        if (id) {
          updateBlock(id, payload);
          showToast(tr('routineUpdatedToast'));
        } else {
          createBlock(payload);
        }
        closeEditModal();
      });
    }

    if (closeEditRoutineBtn) closeEditRoutineBtn.addEventListener('click', closeEditModal);
    if (cancelEditRoutineBtn) cancelEditRoutineBtn.addEventListener('click', closeEditModal);
    if (editRoutineModal) {
      editRoutineModal.addEventListener('click', (e) => {
        if (e.target === editRoutineModal) closeEditModal();
      });
    }

    // Keep live "NOW" time-lapse fill & countdown fresh every 10s
    liveTicker = setInterval(() => {
      if (isRoutineViewActive && isRoutineViewActive()) {
        render();
      } else {
        updateSummaryAndBadge();
      }
    }, 10000);

    blocks = loadLocal();
    render();

    return {
      loadFromApi,
      render,
      getBlocks: () => blocks.slice(),
      destroy: () => {
        clearInterval(liveTicker);
        clearInterval(focusTicker);
      },
    };
  }

  window.CadenceRoutine = { init };
})();
