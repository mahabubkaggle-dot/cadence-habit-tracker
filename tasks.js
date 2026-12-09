(() => {
  'use strict';

  function init(deps) {
    const {
      tr,
      trNum,
      getLangCode,
      toDateKey,
      fromDateKey,
      addDays,
      formatDateLabel,
      apiRequest,
      syncToApi,
      showToast,
      isApiMode,
      isTasksViewActive,
      onSummaryChange,
    } = deps;

  const TASKS_STORAGE_KEY = 'cadence_tasks_v1';
  const TASKS_VIEW_STORAGE_KEY = 'cadence_tasks_view_v1';
  const TASKS_SORT_STORAGE_KEY = 'cadence_tasks_sort_v1';
  const tasksOpenBadge = document.getElementById('tasksOpenBadge');
  const tasksOpenCount = document.getElementById('tasksOpenCount');
  const tasksDueTodayFoot = document.getElementById('tasksDueTodayFoot');
  const tasksCompletedCount = document.getElementById('tasksCompletedCount');
  const tasksCompletionPct = document.getElementById('tasksCompletionPct');
  const tasksCompletionBarFill = document.getElementById('tasksCompletionBarFill');
  const clearCompletedTasksBtn = document.getElementById('clearCompletedTasksBtn');
  const taskQuickAddForm = document.getElementById('taskQuickAddForm');
  const taskQuickPlusBtn = document.getElementById('taskQuickPlusBtn');
  const taskTitleInput = document.getElementById('taskTitleInput');
  const taskTitleClearBtn = document.getElementById('taskTitleClearBtn');
  const taskTitleCharCount = document.getElementById('taskTitleCharCount');
  const taskAddBtn = document.getElementById('taskAddBtn');
  const taskPriorityInput = document.getElementById('taskPriorityInput');
  const taskDueDateInput = document.getElementById('taskDueDateInput');
  const taskQuickDueGroup = document.getElementById('taskQuickDueGroup');
  const taskDateChipLabel = document.getElementById('taskDateChipLabel');
  const taskDateChipText = document.getElementById('taskDateChipText');
  const taskClearDateBtn = document.getElementById('taskClearDateBtn');
  const taskQuickTagInput = document.getElementById('taskQuickTagInput');
  const taskQuickTagsList = document.getElementById('taskQuickTagsList');
  const taskQuickPriorityGroup = document.getElementById('taskQuickPriorityGroup');
  const taskFilterBar = document.getElementById('taskFilterBar');
  const taskSearchInput = document.getElementById('taskSearchInput');
  const taskSearchClearBtn = document.getElementById('taskSearchClearBtn');
  const taskSortSelect = document.getElementById('taskSortSelect');
  const taskViewToggle = document.getElementById('taskViewToggle');
  const taskTagFilterBar = document.getElementById('taskTagFilterBar');
  const taskFilterCountAll = document.getElementById('taskFilterCountAll');
  const taskFilterCountToday = document.getElementById('taskFilterCountToday');
  const taskFilterCountUpcoming = document.getElementById('taskFilterCountUpcoming');
  const taskFilterCountCompleted = document.getElementById('taskFilterCountCompleted');
  const tasksListEl = document.getElementById('tasksList');
  const emptyTasksState = document.getElementById('emptyTasksState');
  const emptyTasksTitle = document.getElementById('emptyTasksTitle');
  const emptyTasksSub = document.getElementById('emptyTasksSub');
  const clearTaskTagFilterBtn = document.getElementById('clearTaskTagFilterBtn');

  // Edit Task Modal refs
  const taskEditModalBackdrop = document.getElementById('taskEditModalBackdrop');
  const closeTaskEditModalBtn = document.getElementById('closeTaskEditModalBtn');
  const cancelTaskEditBtn = document.getElementById('cancelTaskEditBtn');
  const deleteTaskModalBtn = document.getElementById('deleteTaskModalBtn');
  const taskEditForm = document.getElementById('taskEditForm');
  const editTaskIdInput = document.getElementById('editTaskIdInput');
  const editTaskTitleInput = document.getElementById('editTaskTitleInput');
  const editTaskPriorityInput = document.getElementById('editTaskPriorityInput');
  const editTaskPriorityGroup = document.getElementById('editTaskPriorityGroup');
  const editTaskDueDateInput = document.getElementById('editTaskDueDateInput');
  const editTaskDateTrigger = document.getElementById('editTaskDateTrigger');
  const editTaskDateText = document.getElementById('editTaskDateText');
  const editTaskDateClearBtn = document.getElementById('editTaskDateClearBtn');
  const editTaskQuickDueRow = document.getElementById('editTaskQuickDueRow');
  const editTaskCalendarWrap = document.getElementById('editTaskCalendarWrap');
  const editCalPrevMonthBtn = document.getElementById('editCalPrevMonthBtn');
  const editCalNextMonthBtn = document.getElementById('editCalNextMonthBtn');
  const editCalMonthLabel = document.getElementById('editCalMonthLabel');
  const editCalWeekdays = document.getElementById('editCalWeekdays');
  const editCalDaysGrid = document.getElementById('editCalDaysGrid');
  let editCalYear = new Date().getFullYear();
  let editCalMonth = new Date().getMonth();
  const editTaskTagsChips = document.getElementById('editTaskTagsChips');
  const editTaskTagsInput = document.getElementById('editTaskTagsInput');
  const editTaskTagSuggestions = document.getElementById('editTaskTagSuggestions');

  function normalizeTaskSubtasks(raw) {
    const arr = Array.isArray(raw) ? raw : [];
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const item = arr[i];
      if (!item || typeof item !== 'object') continue;
      const title = String(item.title || '').trim().slice(0, 140);
      if (!title) continue;
      const id = String(item.id || `st_${Date.now()}_${i}`).slice(0, 48);
      out.push({ id, title, completed: Boolean(item.completed) });
      if (out.length >= 12) break;
    }
    return out;
  }

  function normalizeTaskTags(raw) {
    const arr = Array.isArray(raw) ? raw : typeof raw === 'string' && raw.trim() ? raw.split(',') : [];
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      const cleaned = String(item || '')
        .replace(/^#+/, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 24);
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
      if (out.length >= 5) break;
    }
    return out;
  }

  function extractInlineHashtags(rawTitle) {
    const extracted = [];
    const stripped = String(rawTitle || '').replace(/(^|\s)#([^\s#,]{1,24})/g, (match, lead, tag) => {
      extracted.push(tag);
      return lead;
    }).replace(/\s{2,}/g, ' ').trim();
    if (!stripped) return { title: String(rawTitle || '').trim(), tags: [] };
    return { title: stripped, tags: normalizeTaskTags(extracted) };
  }

  function getAllTaskTagCounts() {
    const map = new Map();
    for (const t of tasksData) {
      for (const tag of normalizeTaskTags(t.tags)) {
        const key = tag.toLowerCase();
        const prev = map.get(key);
        if (prev) prev.count += 1;
        else map.set(key, { key, label: tag, count: 1 });
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }

  let tasksData = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(TASKS_STORAGE_KEY) || '[]');
      return Array.isArray(saved)
        ? saved.map((t) => ({
            ...t,
            tags: normalizeTaskTags(t.tags),
            subtasks: normalizeTaskSubtasks(t.subtasks),
          }))
        : [];
    } catch {
      return [];
    }
  })();
  let taskFilter = 'all';
  let taskViewMode = (() => {
    try {
      return localStorage.getItem(TASKS_VIEW_STORAGE_KEY) === 'tile' ? 'tile' : 'list';
    } catch {
      return 'list';
    }
  })();
  let taskSortMode = (() => {
    try {
      const saved = localStorage.getItem(TASKS_SORT_STORAGE_KEY);
      return ['smart', 'priority', 'due', 'newest'].includes(saved) ? saved : 'smart';
    } catch {
      return 'smart';
    }
  })();
  if (taskSortSelect) taskSortSelect.value = taskSortMode;
  let activeTaskTag = '';
  let taskSearchQuery = '';
  let quickDraftTags = [];
  let editModalTags = [];
  const expandedSubtaskCards = new Set();
  let inlineNotesCardId = null;
  let openCardMenuId = null;
  let activeTaskCardId = null;
  let completedGroupCollapsed = false;
  let lastTaskEditTrigger = null;
  let pendingTaskDelete = null;

  function flushPendingTaskDelete() {
    if (!pendingTaskDelete) return;
    const job = pendingTaskDelete;
    pendingTaskDelete = null;
    clearTimeout(job.timer);
    job.commit();
  }

  function scheduleTaskDeleteWithUndo(toastMsg, snapshotTasks, commitFn) {
    flushPendingTaskDelete();
    const timer = setTimeout(() => {
      if (pendingTaskDelete && pendingTaskDelete.timer === timer) {
        pendingTaskDelete = null;
        commitFn();
      }
    }, 5000);
    pendingTaskDelete = { timer, commit: commitFn };
    showToast(toastMsg, {
      actionLabel: tr('undo'),
      duration: 5000,
      onAction: () => {
        if (pendingTaskDelete && pendingTaskDelete.timer === timer) {
          clearTimeout(timer);
          pendingTaskDelete = null;
        }
        tasksData = snapshotTasks;
        saveTasksLocal();
        renderTasksView();
        showToast(tr('taskRestoredToast'));
      },
    });
  }

  window.addEventListener('beforeunload', () => {
    flushPendingTaskDelete();
  });

  function saveTasksLocal() {
    try {
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasksData));
    } catch { /* ignore */ }
  }

  async function loadTasksFromApi() {
    if (!isApiMode()) {
      renderTasksView();
      return;
    }
    try {
      const prevTagsById = new Map(tasksData.map((t) => [t.id, normalizeTaskTags(t.tags)]));
      const prevSubtasksById = new Map(tasksData.map((t) => [t.id, normalizeTaskSubtasks(t.subtasks)]));
      const data = await apiRequest('/api/tasks');
      tasksData = Array.isArray(data.tasks)
        ? data.tasks.map((t) => ({
            ...t,
            tags: t.tags !== undefined ? normalizeTaskTags(t.tags) : (prevTagsById.get(t.id) || []),
            subtasks: t.subtasks !== undefined ? normalizeTaskSubtasks(t.subtasks) : (prevSubtasksById.get(t.id) || []),
          }))
        : [];
      saveTasksLocal();
      renderTasksView();
    } catch { /* ignore */ }
  }

  function formatTaskPriority(priority) {
    if (priority === 'high') return tr('priorityHigh');
    if (priority === 'low') return tr('priorityLow');
    return tr('priorityMedium');
  }

  function syncQuickDateChips() {
    const val = taskDueDateInput?.value || '';
    const todayKey = toDateKey(new Date());
    const tomorrowKey = addDays(todayKey, 1);
    const nextWeekKey = addDays(todayKey, 7);

    taskQuickDueGroup?.querySelectorAll('[data-quick-due]').forEach((btn) => {
      const mode = btn.dataset.quickDue;
      const matched =
        (mode === 'today' && val === todayKey) ||
        (mode === 'tomorrow' && val === tomorrowKey) ||
        (mode === 'nextweek' && val === nextWeekKey);
      btn.classList.toggle('active', matched);
      btn.setAttribute('aria-pressed', String(matched));
    });

    const isCustomDate = Boolean(val && val !== todayKey && val !== tomorrowKey && val !== nextWeekKey);
    if (taskDateChipLabel) {
      taskDateChipLabel.classList.toggle('active', isCustomDate);
    }
    if (taskDateChipText) {
      taskDateChipText.textContent = isCustomDate ? formatDateLabel(val) : tr('pickDate');
    }
    if (taskClearDateBtn) {
      taskClearDateBtn.classList.toggle('hidden', !val);
    }
    if (typeof syncQuickAddExpandedState === 'function') syncQuickAddExpandedState();
  }

  function setTaskFilter(nextFilter) {
    taskFilter = nextFilter;
    taskFilterBar?.querySelectorAll('[data-task-filter]').forEach((b) => {
      const active = b.dataset.taskFilter === taskFilter;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.task-stat-btn[data-stat-filter]').forEach((b) => {
      const active = b.dataset.statFilter === taskFilter;
      b.setAttribute('aria-pressed', String(active));
    });
    renderTasksView();
  }

  function renderDraftTagChips(container, tags, onRemove) {
    if (!container) return;
    container.innerHTML = '';
    for (const tag of tags) {
      const chip = document.createElement('span');
      chip.className = 'task-draft-tag';
      const label = document.createElement('span');
      label.textContent = `#${tag}`;
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'task-draft-tag-remove';
      removeBtn.setAttribute('aria-label', `Remove tag ${tag}`);
      removeBtn.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
      removeBtn.addEventListener('click', () => onRemove(tag));
      chip.append(label, removeBtn);
      container.appendChild(chip);
    }
  }

  function renderQuickDraftTags() {
    renderDraftTagChips(taskQuickTagsList, quickDraftTags, (tag) => {
      quickDraftTags = quickDraftTags.filter((t) => t.toLowerCase() !== tag.toLowerCase());
      renderQuickDraftTags();
    });
    if (typeof syncQuickAddExpandedState === 'function') syncQuickAddExpandedState();
  }

  function renderEditModalTags() {
    renderDraftTagChips(editTaskTagsChips, editModalTags, (tag) => {
      editModalTags = editModalTags.filter((t) => t.toLowerCase() !== tag.toLowerCase());
      renderEditModalTags();
    });
    if (!editTaskTagSuggestions) return;
    const allTags = getAllTaskTagCounts();
    const selectedSet = new Set(editModalTags.map((t) => t.toLowerCase()));
    const available = allTags.filter((item) => !selectedSet.has(item.key));
    editTaskTagSuggestions.innerHTML = '';
    if (available.length === 0 || editModalTags.length >= 5) {
      editTaskTagSuggestions.classList.add('hidden');
      return;
    }
    editTaskTagSuggestions.classList.remove('hidden');
    for (const item of available.slice(0, 8)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'task-tag-suggestion';
      btn.textContent = `+ #${item.label}`;
      btn.addEventListener('click', () => {
        editModalTags = normalizeTaskTags([...editModalTags, item.label]);
        renderEditModalTags();
      });
      editTaskTagSuggestions.appendChild(btn);
    }
  }

  function closeEditTaskCalendar() {
    if (!editTaskCalendarWrap) return;
    editTaskCalendarWrap.classList.add('hidden');
    editTaskDateTrigger?.classList.remove('is-open');
    editTaskDateTrigger?.setAttribute('aria-expanded', 'false');
  }

  function renderEditTaskCalendar() {
    if (!editCalDaysGrid || !editCalMonthLabel || !editCalWeekdays) return;
    const isBn = getLangCode() === 'bn';
    const locale = isBn ? 'bn-BD' : 'en-US';
    const todayKey = toDateKey(new Date());
    const selectedVal = editTaskDueDateInput?.value || '';

    const monthDate = new Date(editCalYear, editCalMonth, 1);
    const monthStr = monthDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    editCalMonthLabel.textContent = isBn ? trNum(monthStr) : monthStr;

    const wdLabels = isBn ? ['র', 'সো', 'ম', 'বু', 'বৃ', 'শু', 'শ'] : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    editCalWeekdays.innerHTML = wdLabels.map((w) => `<span>${w}</span>`).join('');

    const firstWeekday = monthDate.getDay();
    const daysInMonth = new Date(editCalYear, editCalMonth + 1, 0).getDate();
    editCalDaysGrid.innerHTML = '';

    for (let i = 0; i < firstWeekday; i++) {
      const pad = document.createElement('span');
      pad.className = 'cal-day-pad';
      editCalDaysGrid.appendChild(pad);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const key = toDateKey(new Date(editCalYear, editCalMonth, day));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cal-day-btn';
      if (key === todayKey) btn.classList.add('today');
      if (key === selectedVal) btn.classList.add('selected');
      btn.setAttribute('aria-label', formatDateLabel(key));
      btn.textContent = trNum(day);
      btn.addEventListener('click', () => {
        if (editTaskDueDateInput) editTaskDueDateInput.value = key;
        syncEditModalChips();
        closeEditTaskCalendar();
      });
      editCalDaysGrid.appendChild(btn);
    }
  }

  function openEditTaskCalendar() {
    if (!editTaskCalendarWrap) return;
    const base = editTaskDueDateInput?.value ? fromDateKey(editTaskDueDateInput.value) : new Date();
    editCalYear = base.getFullYear();
    editCalMonth = base.getMonth();
    renderEditTaskCalendar();
    editTaskCalendarWrap.classList.remove('hidden');
    editTaskDateTrigger?.classList.add('is-open');
    editTaskDateTrigger?.setAttribute('aria-expanded', 'true');
  }

  function syncEditModalChips() {
    const prio = editTaskPriorityInput?.value || 'medium';
    editTaskPriorityGroup?.querySelectorAll('[data-edit-priority]').forEach((btn) => {
      const active = btn.dataset.editPriority === prio;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    const dueVal = editTaskDueDateInput?.value || '';
    const todayKey = toDateKey(new Date());
    const tomorrowKey = addDays(todayKey, 1);
    const nextWeekKey = addDays(todayKey, 7);
    editTaskQuickDueRow?.querySelectorAll('[data-edit-due]').forEach((btn) => {
      const mode = btn.dataset.editDue;
      const active =
        (mode === 'today' && dueVal === todayKey) ||
        (mode === 'tomorrow' && dueVal === tomorrowKey) ||
        (mode === 'nextweek' && dueVal === nextWeekKey);
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (editTaskDateTrigger && editTaskDateText) {
      const isOverdue = Boolean(dueVal && dueVal < todayKey);
      const isToday = dueVal === todayKey;
      const isTomorrow = dueVal === tomorrowKey;
      const isUpcoming = Boolean(dueVal && dueVal > todayKey);
      editTaskDateTrigger.classList.toggle('is-empty', !dueVal);
      editTaskDateTrigger.classList.toggle('is-overdue', isOverdue);
      editTaskDateTrigger.classList.toggle('is-today', isToday);
      editTaskDateTrigger.classList.toggle('is-upcoming', isUpcoming);
      if (!dueVal) {
        editTaskDateText.textContent = tr('pickDate');
      } else {
        const dt = fromDateKey(dueVal);
        const locale = getLangCode() === 'bn' ? 'bn-BD' : 'en-US';
        const shortDate = dt.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
        if (isOverdue) editTaskDateText.textContent = `${tr('overdue')} · ${shortDate}`;
        else if (isToday) editTaskDateText.textContent = `${tr('today')} · ${shortDate}`;
        else if (isTomorrow) editTaskDateText.textContent = `${tr('tomorrow')} · ${shortDate}`;
        else editTaskDateText.textContent = formatDateLabel(dueVal);
      }
    }
    if (editTaskDateClearBtn) {
      editTaskDateClearBtn.classList.toggle('hidden', !dueVal);
    }
    if (editTaskCalendarWrap && !editTaskCalendarWrap.classList.contains('hidden')) {
      const base = dueVal ? fromDateKey(dueVal) : new Date();
      editCalYear = base.getFullYear();
      editCalMonth = base.getMonth();
      renderEditTaskCalendar();
    }
  }

  function openTaskEditModal(task, triggerEl = null) {
    if (!taskEditModalBackdrop || !task) return;
    lastTaskEditTrigger = triggerEl || document.activeElement;
    editTaskIdInput.value = task.id;
    editTaskTitleInput.value = task.title || '';
    editTaskPriorityInput.value = task.priority || 'medium';
    editTaskDueDateInput.value = task.dueDate || '';
    editModalTags = normalizeTaskTags(task.tags);
    if (editTaskTagsInput) editTaskTagsInput.value = '';
    closeEditTaskCalendar();
    syncEditModalChips();
    renderEditModalTags();
    taskEditModalBackdrop.classList.remove('hidden');
    editTaskTitleInput.focus();
  }

  function closeTaskEditModal() {
    if (!taskEditModalBackdrop) return;
    taskEditModalBackdrop.classList.add('hidden');
    if (lastTaskEditTrigger && typeof lastTaskEditTrigger.focus === 'function' && document.contains(lastTaskEditTrigger)) {
      lastTaskEditTrigger.focus();
    }
    lastTaskEditTrigger = null;
  }

  function sortTasksForDisplay(list) {
    const prioWeight = { high: 0, medium: 1, low: 2 };
    return [...list].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (taskSortMode === 'priority') {
        const pd = (prioWeight[a.priority] ?? 1) - (prioWeight[b.priority] ?? 1);
        if (pd !== 0) return pd;
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
        if (a.dueDate && !b.dueDate) return -1;
        if (!a.dueDate && b.dueDate) return 1;
        return 0;
      }
      if (taskSortMode === 'newest') {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (ta !== tb) return tb - ta;
        return String(b.id).localeCompare(String(a.id));
      }
      // 'smart' and 'due': dueDate earliest first, then priority
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      return (prioWeight[a.priority] ?? 1) - (prioWeight[b.priority] ?? 1);
    });
  }

  function createInlineClearCompletedBtn() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'clearCompletedTasksBtn';
    btn.className = 'task-group-clear-btn';
    btn.textContent = tr('clearCompleted');

    let clearArmTimer = null;
    const disarmClear = () => {
      clearTimeout(clearArmTimer);
      clearArmTimer = null;
      btn.classList.remove('is-armed');
      btn.textContent = tr('clearCompleted');
    };
    btn.addEventListener('blur', disarmClear);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const completedCount = tasksData.filter((t) => t.completed).length;
      if (completedCount === 0) return;
      if (!btn.classList.contains('is-armed')) {
        btn.classList.add('is-armed');
        btn.textContent = tr('confirmClearCount', { count: completedCount });
        clearArmTimer = setTimeout(disarmClear, 3200);
        return;
      }
      disarmClear();
      const snapshot = tasksData.map((t) => ({ ...t }));
      tasksData = tasksData.filter((t) => !t.completed);
      saveTasksLocal();
      renderTasksView();
      scheduleTaskDeleteWithUndo(tr('tasksClearedToast'), snapshot, () => {
        syncToApi(() => apiRequest('/api/tasks/completed', 'DELETE'));
      });
    });
    return btn;
  }

  function buildTaskRowElement(task, todayKey) {
    const isOverdue = !task.completed && Boolean(task.dueDate && task.dueDate < todayKey);
    const isToday = !task.completed && task.dueDate === todayKey;
    const isUpcoming = !task.completed && Boolean(task.dueDate && task.dueDate > todayKey);
    const isHigh = !task.completed && task.priority === 'high';
    const row = document.createElement('article');
    row.dataset.taskId = task.id;
    const isMenuOpen = openCardMenuId === task.id;
    row.className = `task-item${task.completed ? ' completed' : ''}${isOverdue ? ' is-overdue' : ''}${isToday ? ' is-today' : ''}${isHigh ? ' is-high' : ''}${activeTaskCardId === task.id || isMenuOpen ? ' is-active' : ''}${isMenuOpen ? ' menu-open' : ''}`;
    row.addEventListener('click', (e) => {
      if (e.target.closest('button, input, label, a')) return;
      const nextActive = activeTaskCardId === task.id ? null : task.id;
      activeTaskCardId = nextActive;
      tasksListEl?.querySelectorAll('.task-item.is-active').forEach((el) => {
        if (el !== row) el.classList.remove('is-active');
      });
      row.classList.toggle('is-active', activeTaskCardId === task.id);
    });

    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'task-check-btn';
    checkBtn.setAttribute('aria-pressed', String(task.completed));
    checkBtn.setAttribute('aria-label', `Mark ${task.title} as ${task.completed ? 'incomplete' : 'complete'}`);
    checkBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;
    checkBtn.addEventListener('click', () => {
      const nextCompleted = !task.completed;
      task.completed = nextCompleted;
      saveTasksLocal();
      renderTasksView();
      syncToApi(() => apiRequest(`/api/tasks/${encodeURIComponent(task.id)}`, 'PUT', { completed: task.completed }));
      if (nextCompleted) {
        showToast(tr('taskCompletedToast'), {
          actionLabel: tr('undo'),
          duration: 4500,
          onAction: () => {
            task.completed = false;
            saveTasksLocal();
            renderTasksView();
            syncToApi(() => apiRequest(`/api/tasks/${encodeURIComponent(task.id)}`, 'PUT', { completed: false }));
          },
        });
      }
    });

    const main = document.createElement('div');
    main.className = 'task-main';

    const titleEl = document.createElement('button');
    titleEl.type = 'button';
    titleEl.className = 'task-title';
    titleEl.textContent = task.title;
    titleEl.addEventListener('click', (e) => {
      if (window.getSelection && String(window.getSelection()).trim()) return;
      const isTouchOnly = window.matchMedia && window.matchMedia('(hover: none)').matches;
      if (isTouchOnly && activeTaskCardId !== task.id) {
        e.stopPropagation();
        activeTaskCardId = task.id;
        tasksListEl?.querySelectorAll('.task-item.is-active').forEach((el) => {
          if (el !== row) el.classList.remove('is-active');
        });
        row.classList.add('is-active');
        return;
      }
      openTaskEditModal(task, titleEl);
    });
    main.appendChild(titleEl);

    if (task.notes && task.notes.trim()) {
      const notesEl = document.createElement('p');
      notesEl.className = 'task-notes-preview';
      notesEl.textContent = task.notes.trim();
      main.appendChild(notesEl);
    }

    const meta = document.createElement('div');
    meta.className = 'task-meta';

    const prioEl = document.createElement('span');
    prioEl.className = `priority-pill ${task.priority || 'medium'}`;
    prioEl.textContent = formatTaskPriority(task.priority);
    meta.appendChild(prioEl);

    if (task.dueDate) {
      const dueEl = document.createElement('span');
      dueEl.className = `task-due-pill${isOverdue ? ' overdue' : isToday ? ' today' : isUpcoming ? ' upcoming' : ''}`;
      const calSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/></svg>`;
      if (isOverdue) {
        const dt = fromDateKey(task.dueDate);
        const locale = getLangCode() === 'bn' ? 'bn-BD' : undefined;
        const shortDate = dt.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
        dueEl.innerHTML = `${calSvg}<span>${tr('overdue')} · ${shortDate}</span>`;
      } else {
        dueEl.innerHTML = `${calSvg}<span>${formatDateLabel(task.dueDate)}</span>`;
      }
      meta.appendChild(dueEl);
    }

    if (task.notes && task.notes.trim()) {
      const noteInd = document.createElement('span');
      noteInd.className = 'task-note-indicator';
      noteInd.title = tr('taskNotesLabel');
      noteInd.setAttribute('aria-hidden', 'true');
      noteInd.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h10"/></svg>`;
      meta.appendChild(noteInd);
    }

    const taskTags = normalizeTaskTags(task.tags);
    for (const tag of taskTags) {
      const tagBtn = document.createElement('button');
      tagBtn.type = 'button';
      const isSelected = activeTaskTag && activeTaskTag === tag.toLowerCase();
      tagBtn.className = `task-tag-pill${isSelected ? ' active' : ''}`;
      tagBtn.textContent = `#${tag}`;
      tagBtn.title = tr('filterByTagTitle', { tag });
      tagBtn.setAttribute('aria-pressed', String(Boolean(isSelected)));
      tagBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        activeTaskTag = activeTaskTag === tag.toLowerCase() ? '' : tag.toLowerCase();
        renderTasksView();
      });
      meta.appendChild(tagBtn);
    }

    const taskSubtasks = normalizeTaskSubtasks(task.subtasks);
    if (taskSubtasks.length > 0) {
      const doneSubCount = taskSubtasks.filter((s) => s.completed).length;
      const allSubsDone = doneSubCount === taskSubtasks.length;
      const isExpanded = expandedSubtaskCards.has(task.id);
      const subPill = document.createElement('button');
      subPill.type = 'button';
      subPill.className = `task-subtasks-pill${allSubsDone ? ' all-done' : ''}${isExpanded ? ' expanded' : ''}`;
      subPill.setAttribute('aria-expanded', String(isExpanded));
      subPill.title = tr('toggleSubtasks');
      subPill.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="3"/><path d="m9 12 2 2 4-4"/></svg><span>${trNum(doneSubCount)}/${trNum(taskSubtasks.length)}</span>`;
      subPill.addEventListener('click', (e) => {
        e.stopPropagation();
        if (expandedSubtaskCards.has(task.id)) expandedSubtaskCards.delete(task.id);
        else expandedSubtaskCards.add(task.id);
        renderTasksView();
      });
      meta.appendChild(subPill);
    }

    main.appendChild(meta);

    if (inlineNotesCardId === task.id) {
      const noteEditor = document.createElement('div');
      noteEditor.className = 'task-inline-notes-editor';
      const ta = document.createElement('textarea');
      ta.className = 'task-inline-notes-input';
      ta.rows = 2;
      ta.maxLength = 2000;
      ta.placeholder = tr('phTaskNotes');
      ta.value = task.notes || '';
      const btnRow = document.createElement('div');
      btnRow.className = 'task-inline-notes-actions';
      const cancelNoteBtn = document.createElement('button');
      cancelNoteBtn.type = 'button';
      cancelNoteBtn.className = 'btn btn-ghost btn-sm';
      cancelNoteBtn.textContent = tr('cancel');
      cancelNoteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        inlineNotesCardId = null;
        renderTasksView();
      });
      const saveNoteBtn = document.createElement('button');
      saveNoteBtn.type = 'button';
      saveNoteBtn.className = 'btn btn-primary btn-sm';
      saveNoteBtn.textContent = tr('saveChanges');
      const commitInlineNote = () => {
        task.notes = (ta.value || '').trim();
        inlineNotesCardId = null;
        saveTasksLocal();
        renderTasksView();
        showToast(tr('taskUpdatedToast'));
        syncToApi(() => apiRequest(`/api/tasks/${encodeURIComponent(task.id)}`, 'PUT', { notes: task.notes }));
      };
      saveNoteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        commitInlineNote();
      });
      ta.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          inlineNotesCardId = null;
          renderTasksView();
        } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          commitInlineNote();
        }
      });
      btnRow.append(cancelNoteBtn, saveNoteBtn);
      noteEditor.append(ta, btnRow);
      main.appendChild(noteEditor);
      requestAnimationFrame(() => ta.focus());
    }

    const isSubtasksPinned = expandedSubtaskCards.has(task.id);
    if (taskSubtasks.length > 0 || isSubtasksPinned) {
      const subWrap = document.createElement('div');
      subWrap.className = `task-subtasks-inline${isSubtasksPinned ? ' is-pinned' : ''}`;

      if (taskSubtasks.length > 0) {
        const doneCount = taskSubtasks.filter((s) => s.completed).length;
        const pct = Math.round((doneCount / taskSubtasks.length) * 100);
        const progTrack = document.createElement('div');
        progTrack.className = 'task-subtasks-progress';
        progTrack.setAttribute('aria-hidden', 'true');
        const progFill = document.createElement('span');
        progFill.className = 'task-subtasks-progress-fill';
        progFill.style.width = `${pct}%`;
        progTrack.appendChild(progFill);
        subWrap.appendChild(progTrack);
      }

      for (const st of taskSubtasks) {
        const subRow = document.createElement('div');
        subRow.className = `task-subtask-row${st.completed ? ' done' : ''}`;
        const labelWrap = document.createElement('label');
        labelWrap.className = 'task-subtask-label';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'task-subtask-native-cb';
        cb.checked = Boolean(st.completed);
        cb.addEventListener('change', () => {
          st.completed = cb.checked;
          task.subtasks = taskSubtasks;
          saveTasksLocal();
          renderTasksView();
          syncToApi(() => apiRequest(`/api/tasks/${encodeURIComponent(task.id)}`, 'PUT', { subtasks: task.subtasks }));
        });
        const checkBox = document.createElement('span');
        checkBox.className = 'task-subtask-box';
        checkBox.setAttribute('aria-hidden', 'true');
        checkBox.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;
        const span = document.createElement('span');
        span.className = 'task-subtask-text';
        span.textContent = st.title;
        labelWrap.append(cb, checkBox, span);

        const rmSubBtn = document.createElement('button');
        rmSubBtn.type = 'button';
        rmSubBtn.className = 'task-subtask-remove-btn';
        rmSubBtn.title = tr('deleteTask');
        rmSubBtn.setAttribute('aria-label', `Remove ${st.title}`);
        rmSubBtn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
        rmSubBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          task.subtasks = taskSubtasks.filter((x) => x.id !== st.id);
          saveTasksLocal();
          renderTasksView();
          syncToApi(() => apiRequest(`/api/tasks/${encodeURIComponent(task.id)}`, 'PUT', { subtasks: task.subtasks }));
        });
        subRow.append(labelWrap, rmSubBtn);
        subWrap.appendChild(subRow);
      }

      if (isSubtasksPinned && taskSubtasks.length < 12) {
        const addSubRow = document.createElement('div');
        addSubRow.className = 'task-subtask-add-inline';
        const plusIcon = document.createElement('span');
        plusIcon.className = 'task-subtask-add-icon';
        plusIcon.setAttribute('aria-hidden', 'true');
        plusIcon.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`;
        const subInput = document.createElement('input');
        subInput.type = 'text';
        subInput.maxLength = 140;
        subInput.className = 'task-subtask-inline-input';
        subInput.placeholder = tr('phAddSubtask');
        const subAddBtn = document.createElement('button');
        subAddBtn.type = 'button';
        subAddBtn.className = 'task-subtask-add-btn';
        subAddBtn.textContent = tr('addTask');
        subAddBtn.disabled = true;
        subInput.addEventListener('input', () => {
          subAddBtn.disabled = !(subInput.value || '').trim();
        });
        const commitInlineSub = () => {
          const val = (subInput.value || '').trim().slice(0, 140);
          if (!val) return;
          const nextSubs = normalizeTaskSubtasks([
            ...taskSubtasks,
            { id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, title: val, completed: false },
          ]);
          task.subtasks = nextSubs;
          saveTasksLocal();
          renderTasksView();
          syncToApi(() => apiRequest(`/api/tasks/${encodeURIComponent(task.id)}`, 'PUT', { subtasks: task.subtasks }));
          requestAnimationFrame(() => {
            const nextInp = tasksListEl?.querySelector(`[data-task-id="${CSS.escape(task.id)}"] .task-subtask-inline-input`);
            nextInp?.focus();
          });
        };
        subAddBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          commitInlineSub();
        });
        subInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            commitInlineSub();
          } else if (e.key === 'Escape') {
            e.stopPropagation();
            expandedSubtaskCards.delete(task.id);
            renderTasksView();
          }
        });
        addSubRow.append(plusIcon, subInput, subAddBtn);
        subWrap.appendChild(addSubRow);
      }
      main.appendChild(subWrap);
    }

    const actions = document.createElement('div');
    actions.className = 'task-actions';

    // Direct quick-note icon on the task card
    const cardNotesBtn = document.createElement('button');
    cardNotesBtn.type = 'button';
    cardNotesBtn.className = 'icon-btn task-card-note-btn';
    cardNotesBtn.title = tr('taskNotesLabel');
    cardNotesBtn.setAttribute('aria-label', `${tr('taskNotesLabel')}: ${task.title}`);
    cardNotesBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" x2="16" y1="13" y2="13"/><line x1="8" x2="14" y1="17" y2="17"/></svg>`;
    cardNotesBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openCardMenuId = null;
      inlineNotesCardId = inlineNotesCardId === task.id ? null : task.id;
      activeTaskCardId = task.id;
      renderTasksView();
    });

    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = `icon-btn task-more-btn${isMenuOpen ? ' open' : ''}`;
    moreBtn.title = tr('taskMoreActions');
    moreBtn.setAttribute('aria-label', `${tr('taskMoreActions')}: ${task.title}`);
    moreBtn.setAttribute('aria-haspopup', 'menu');
    moreBtn.setAttribute('aria-expanded', String(isMenuOpen));
    moreBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>`;
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openCardMenuId = openCardMenuId === task.id ? null : task.id;
      activeTaskCardId = openCardMenuId ? task.id : activeTaskCardId;
      renderTasksView();
    });
    actions.append(cardNotesBtn, moreBtn);

    if (isMenuOpen) {
      const menu = document.createElement('div');
      menu.className = 'task-card-menu';
      menu.setAttribute('role', 'menu');

      // 1. Edit Task icon
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-btn task-menu-icon-btn';
      editBtn.setAttribute('role', 'menuitem');
      editBtn.title = tr('editTask');
      editBtn.setAttribute('aria-label', `${tr('editTask')}: ${task.title}`);
      editBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openCardMenuId = null;
        renderTasksView();
        openTaskEditModal(task, moreBtn);
      });

      // 2. Add Subtasks icon
      const subtasksBtn = document.createElement('button');
      subtasksBtn.type = 'button';
      subtasksBtn.className = 'icon-btn task-menu-icon-btn';
      subtasksBtn.setAttribute('role', 'menuitem');
      subtasksBtn.title = tr('addSubtasksAction');
      subtasksBtn.setAttribute('aria-label', `${tr('addSubtasksAction')}: ${task.title}`);
      subtasksBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="3"/><path d="m9 12 2 2 4-4"/></svg>`;
      subtasksBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openCardMenuId = null;
        expandedSubtaskCards.add(task.id);
        activeTaskCardId = task.id;
        renderTasksView();
        requestAnimationFrame(() => {
          const inp = tasksListEl?.querySelector(`[data-task-id="${CSS.escape(task.id)}"] .task-subtask-inline-input`);
          inp?.focus();
        });
      });

      // 3. Snooze (Move to tomorrow) icon
      const snoozeBtn = document.createElement('button');
      snoozeBtn.type = 'button';
      snoozeBtn.className = 'icon-btn task-menu-icon-btn task-snooze-btn';
      snoozeBtn.setAttribute('role', 'menuitem');
      snoozeBtn.title = tr('snoozeTomorrow');
      snoozeBtn.setAttribute('aria-label', `${tr('snoozeTomorrow')}: ${task.title}`);
      snoozeBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`;
      snoozeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openCardMenuId = null;
        const prevDue = task.dueDate || '';
        const tomorrowKey = addDays(todayKey, 1);
        task.dueDate = tomorrowKey;
        saveTasksLocal();
        renderTasksView();
        syncToApi(() => apiRequest(`/api/tasks/${encodeURIComponent(task.id)}`, 'PUT', { dueDate: tomorrowKey }));
        showToast(tr('snoozedTomorrowToast'), {
          actionLabel: tr('undo'),
          duration: 4500,
          onAction: () => {
            task.dueDate = prevDue;
            saveTasksLocal();
            renderTasksView();
            syncToApi(() => apiRequest(`/api/tasks/${encodeURIComponent(task.id)}`, 'PUT', { dueDate: prevDue }));
          },
        });
      });

      // Visual separator + extra spacing before destructive Delete
      const menuSep = document.createElement('span');
      menuSep.className = 'task-menu-sep';
      menuSep.setAttribute('aria-hidden', 'true');

      // 4. Delete icon (2-tap armed)
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn task-menu-icon-btn task-delete-btn';
      delBtn.setAttribute('role', 'menuitem');
      delBtn.title = tr('deleteTask');
      delBtn.setAttribute('aria-label', `Delete ${task.title}`);
      const trashSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;
      delBtn.innerHTML = trashSvg;
      let delArmTimer = null;
      const disarmDelete = () => {
        clearTimeout(delArmTimer);
        delArmTimer = null;
        delBtn.classList.remove('is-armed');
        delBtn.innerHTML = trashSvg;
        delBtn.setAttribute('aria-label', `Delete ${task.title}`);
      };
      delBtn.addEventListener('blur', disarmDelete);
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!delBtn.classList.contains('is-armed')) {
          delBtn.classList.add('is-armed');
          delBtn.textContent = tr('confirmDeleteShort');
          delBtn.setAttribute('aria-label', `Confirm delete ${task.title}`);
          delArmTimer = setTimeout(disarmDelete, 3200);
          return;
        }
        disarmDelete();
        openCardMenuId = null;
        const snapshot = tasksData.map((t) => ({ ...t }));
        const deletedId = task.id;
        tasksData = tasksData.filter((t) => t.id !== deletedId);
        saveTasksLocal();
        renderTasksView();
        scheduleTaskDeleteWithUndo(tr('taskDeletedToast'), snapshot, () => {
          syncToApi(() => apiRequest(`/api/tasks/${encodeURIComponent(deletedId)}`, 'DELETE'));
        });
      });

      menu.append(delBtn, menuSep, snoozeBtn, subtasksBtn, editBtn);
      actions.appendChild(menu);
    }

    row.append(checkBtn, main, actions);
    return row;
  }

  function renderTasksView() {
    if (!tasksListEl) return;
    const todayKey = toDateKey(new Date());
    const openTasks = tasksData.filter((t) => !t.completed);
    const completedTasks = tasksData.filter((t) => t.completed);
    const overdueTasks = openTasks.filter((t) => t.dueDate && t.dueDate < todayKey);
    const dueTodayTasks = openTasks.filter((t) => t.dueDate && t.dueDate <= todayKey);
    const upcomingTasks = openTasks.filter((t) => !t.dueDate || t.dueDate > todayKey);
    const totalCount = tasksData.length;
    const completionPct = totalCount > 0 ? Math.round((completedTasks.length / totalCount) * 100) : 0;

    if (tasksOpenBadge) {
      tasksOpenBadge.textContent = openTasks.length > 99 ? `${trNum(99)}+` : trNum(openTasks.length);
      tasksOpenBadge.classList.toggle('hidden', openTasks.length === 0);
    }
    if (tasksOpenCount) tasksOpenCount.textContent = trNum(openTasks.length);
    if (tasksDueTodayFoot) {
      if (overdueTasks.length > 0) {
        tasksDueTodayFoot.textContent = tr('overdueCountPill', { count: overdueTasks.length });
        tasksDueTodayFoot.classList.remove('hidden');
      } else {
        tasksDueTodayFoot.textContent = '';
        tasksDueTodayFoot.classList.add('hidden');
      }
    }
    if (tasksCompletedCount) {
      tasksCompletedCount.textContent = `${trNum(completedTasks.length)}/${trNum(totalCount)}`;
    }
    if (typeof onSummaryChange === 'function') {
      onSummaryChange({
        totalCount,
        openCount: openTasks.length,
        dueTodayCount: dueTodayTasks.length,
        overdueCount: overdueTasks.length,
        completedCount: completedTasks.length,
      });
    }
    if (tasksCompletionPct) tasksCompletionPct.textContent = `${trNum(completionPct)}%`;
    if (tasksCompletionBarFill) tasksCompletionBarFill.style.width = `${completionPct}%`;
    if (clearCompletedTasksBtn) {
      clearCompletedTasksBtn.classList.toggle('hidden', completedTasks.length === 0);
    }

    // Update filter counts
    if (taskFilterCountAll) taskFilterCountAll.textContent = trNum(totalCount);
    if (taskFilterCountToday) taskFilterCountToday.textContent = trNum(dueTodayTasks.length);
    if (taskFilterCountUpcoming) taskFilterCountUpcoming.textContent = trNum(upcomingTasks.length);
    if (taskFilterCountCompleted) taskFilterCountCompleted.textContent = trNum(completedTasks.length);

    // Sync stat-card active state
    document.querySelectorAll('.task-stat-btn[data-stat-filter]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.statFilter === taskFilter));
    });

    syncQuickDateChips();

    // Render dynamic tag filter bar when any tags exist
    const allTagCounts = getAllTaskTagCounts();
    if (activeTaskTag && !allTagCounts.some((item) => item.key === activeTaskTag)) {
      activeTaskTag = '';
    }
    if (taskTagFilterBar) {
      if (allTagCounts.length === 0) {
        taskTagFilterBar.classList.add('hidden');
        taskTagFilterBar.innerHTML = '';
      } else {
        taskTagFilterBar.classList.remove('hidden');
        taskTagFilterBar.innerHTML = '';

        const allTagsBtn = document.createElement('button');
        allTagsBtn.type = 'button';
        allTagsBtn.className = `task-tag-filter-pill${activeTaskTag === '' ? ' active' : ''}`;
        allTagsBtn.setAttribute('aria-pressed', String(activeTaskTag === ''));
        allTagsBtn.textContent = tr('allTags');
        allTagsBtn.addEventListener('click', () => {
          activeTaskTag = '';
          renderTasksView();
        });
        taskTagFilterBar.appendChild(allTagsBtn);

        for (const item of allTagCounts) {
          const btn = document.createElement('button');
          btn.type = 'button';
          const isActive = activeTaskTag === item.key;
          btn.className = `task-tag-filter-pill${isActive ? ' active' : ''}`;
          btn.setAttribute('aria-pressed', String(isActive));
          const lbl = document.createElement('span');
          lbl.className = 'task-tag-filter-name';
          lbl.textContent = `#${item.label}`;
          const cnt = document.createElement('span');
          cnt.className = 'filter-count';
          cnt.textContent = trNum(item.count);
          btn.append(lbl, cnt);
          btn.addEventListener('click', () => {
            activeTaskTag = activeTaskTag === item.key ? '' : item.key;
            renderTasksView();
          });
          taskTagFilterBar.appendChild(btn);
        }
      }
    }

    let visible = tasksData;
    if (taskFilter === 'today') {
      visible = dueTodayTasks;
    } else if (taskFilter === 'upcoming') {
      visible = upcomingTasks;
    } else if (taskFilter === 'completed') {
      visible = completedTasks;
    }
    if (activeTaskTag) {
      visible = visible.filter((t) => normalizeTaskTags(t.tags).some((tg) => tg.toLowerCase() === activeTaskTag));
    }
    const q = taskSearchQuery.trim().toLowerCase();
    if (q) {
      visible = visible.filter((t) => {
        const titleMatch = (t.title || '').toLowerCase().includes(q);
        const notesMatch = (t.notes || '').toLowerCase().includes(q);
        const tagsMatch = normalizeTaskTags(t.tags).some((tg) => tg.toLowerCase().includes(q));
        return titleMatch || notesMatch || tagsMatch;
      });
    }
    visible = sortTasksForDisplay(visible);

    tasksListEl.innerHTML = '';
    const isTileView = taskViewMode === 'tile';
    tasksListEl.classList.toggle('view-tile', isTileView);
    tasksListEl.classList.toggle('is-flat-grid', isTileView && taskFilter !== 'all');
    if (taskViewToggle) {
      taskViewToggle.querySelectorAll('[data-task-view]').forEach((b) => {
        const active = b.dataset.taskView === taskViewMode;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
        const label = b.dataset.taskView === 'tile' ? tr('tileView') : tr('listView');
        b.title = label;
        b.setAttribute('aria-label', label);
      });
    }
    if (visible.length === 0) {
      const hasActiveRefinement = Boolean(activeTaskTag || q);
      if (emptyTasksTitle && emptyTasksSub) {
        if (q) {
          emptyTasksTitle.textContent = tr('emptySearchTitle', { query: taskSearchQuery.trim() });
          emptyTasksSub.textContent = tr('emptySearchSub');
        } else if (activeTaskTag) {
          const matchedTag = allTagCounts.find((i) => i.key === activeTaskTag)?.label || activeTaskTag;
          emptyTasksTitle.textContent = tr('emptyTagTitle', { tag: matchedTag });
          emptyTasksSub.textContent = tr('emptyTagSub');
        } else if (taskFilter === 'today') {
          emptyTasksTitle.textContent = tr('emptyTodayTitle');
          emptyTasksSub.textContent = tr('emptyTodaySub');
        } else if (taskFilter === 'upcoming') {
          emptyTasksTitle.textContent = tr('emptyUpcomingTitle');
          emptyTasksSub.textContent = tr('emptyUpcomingSub');
        } else if (taskFilter === 'completed') {
          emptyTasksTitle.textContent = tr('emptyCompletedTitle');
          emptyTasksSub.textContent = tr('emptyCompletedSub');
        } else {
          emptyTasksTitle.textContent = tr('noTasksYet');
          emptyTasksSub.textContent = tr('noTasksSub');
        }
      }
      if (clearTaskTagFilterBtn) {
        clearTaskTagFilterBtn.textContent = q ? tr('clearSearch') : tr('clearTagFilter');
        clearTaskTagFilterBtn.classList.toggle('hidden', !hasActiveRefinement);
      }
      emptyTasksState?.classList.remove('hidden');
      return;
    }
    if (clearTaskTagFilterBtn) clearTaskTagFilterBtn.classList.add('hidden');
    emptyTasksState?.classList.add('hidden');

    if (taskFilter === 'all') {
      const useTemporalGroups = taskSortMode === 'smart' || taskSortMode === 'due';
      const groups = useTemporalGroups
        ? [
            { key: 'overdue', label: tr('groupOverdue'), items: visible.filter((t) => !t.completed && t.dueDate && t.dueDate < todayKey) },
            { key: 'today', label: tr('groupToday'), items: visible.filter((t) => !t.completed && t.dueDate === todayKey) },
            { key: 'upcoming', label: tr('groupUpcoming'), items: visible.filter((t) => !t.completed && t.dueDate && t.dueDate > todayKey) },
            { key: 'anytime', label: tr('groupAnytime'), items: visible.filter((t) => !t.completed && !t.dueDate) },
            { key: 'completed', label: tr('groupCompleted'), items: visible.filter((t) => t.completed), collapsible: true },
          ].filter((g) => g.items.length > 0)
        : [
            { key: 'open', label: tr('tasksOpen'), items: visible.filter((t) => !t.completed) },
            { key: 'completed', label: tr('groupCompleted'), items: visible.filter((t) => t.completed), collapsible: true },
          ].filter((g) => g.items.length > 0);

      const showHeaders = groups.length > 1 || (groups.length === 1 && groups[0].key === 'overdue');
      if (!showHeaders && groups.length === 1 && !groups[0].collapsible) {
        tasksListEl.classList.toggle('is-flat-grid', isTileView);
      }

      for (const group of groups) {
        if (!showHeaders && !group.collapsible) {
          for (const task of group.items) {
            tasksListEl.appendChild(buildTaskRowElement(task, todayKey));
          }
          continue;
        }

        const section = document.createElement('div');
        section.className = `task-group ${group.key}${group.collapsible && completedGroupCollapsed ? ' collapsed' : ''}`;

        const header = document.createElement('div');
        header.className = 'task-group-header';

        if (group.collapsible) {
          const toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = 'task-group-toggle';
          toggleBtn.setAttribute('aria-expanded', String(!completedGroupCollapsed));
          toggleBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg><span>${group.label}</span><span class="task-group-count">${trNum(group.items.length)}</span>`;
          toggleBtn.addEventListener('click', () => {
            completedGroupCollapsed = !completedGroupCollapsed;
            section.classList.toggle('collapsed', completedGroupCollapsed);
            toggleBtn.setAttribute('aria-expanded', String(!completedGroupCollapsed));
          });
          header.appendChild(toggleBtn);
          if (group.key === 'completed' && group.items.length > 0) {
            header.appendChild(createInlineClearCompletedBtn());
          }
        } else {
          const label = document.createElement('span');
          label.className = 'task-group-label';
          label.innerHTML = `<i class="task-group-dot" aria-hidden="true"></i><span>${group.label}</span><span class="task-group-count">${trNum(group.items.length)}</span>`;
          header.appendChild(label);
        }

        const itemsWrap = document.createElement('div');
        itemsWrap.className = 'task-group-items';
        for (const task of group.items) {
          itemsWrap.appendChild(buildTaskRowElement(task, todayKey));
        }

        section.append(header, itemsWrap);
        tasksListEl.appendChild(section);
      }
      return;
    }

    if (taskFilter === 'completed' && visible.length > 0) {
      const header = document.createElement('div');
      header.className = 'task-group-header';
      const label = document.createElement('span');
      label.className = 'task-group-label';
      label.innerHTML = `<i class="task-group-dot" aria-hidden="true"></i><span>${tr('taskGroupCompleted') || 'Completed'}</span><span class="task-group-count">${trNum(visible.length)}</span>`;
      header.append(label, createInlineClearCompletedBtn());
      tasksListEl.appendChild(header);
    }

    for (const task of visible) {
      tasksListEl.appendChild(buildTaskRowElement(task, todayKey));
    }
  }

  // Interactive Summary Overdue pill -> Jump to Today filter
  document.querySelectorAll('[data-stat-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTaskFilter(btn.dataset.statFilter || 'all');
    });
  });

  // Quick Due Date chips
  if (taskQuickDueGroup) {
    taskQuickDueGroup.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-quick-due]');
      if (!chip || !taskDueDateInput) return;
      const todayKey = toDateKey(new Date());
      const map = {
        today: todayKey,
        tomorrow: addDays(todayKey, 1),
        nextweek: addDays(todayKey, 7),
      };
      const targetDate = map[chip.dataset.quickDue] || '';
      taskDueDateInput.value = taskDueDateInput.value === targetDate ? '' : targetDate;
      syncQuickDateChips();
    });
  }

  if (taskDueDateInput) {
    taskDueDateInput.addEventListener('change', syncQuickDateChips);
  }

  // Custom Editorial Date Picker Popover for Tasks Quick-Add
  const taskDatePopover = document.getElementById('taskDatePopover');
  const taskCalPrevMonthBtn = document.getElementById('taskCalPrevMonthBtn');
  const taskCalNextMonthBtn = document.getElementById('taskCalNextMonthBtn');
  const taskCalMonthLabel = document.getElementById('taskCalMonthLabel');
  const taskCalWeekdays = document.getElementById('taskCalWeekdays');
  const taskCalDaysGrid = document.getElementById('taskCalDaysGrid');
  const taskCalTodayBtn = document.getElementById('taskCalTodayBtn');
  const taskCalClearBtn = document.getElementById('taskCalClearBtn');
  let taskCalYear = new Date().getFullYear();
  let taskCalMonth = new Date().getMonth();

  function closeTaskDatePopover() {
    if (!taskDatePopover) return;
    taskDatePopover.classList.add('hidden');
    taskDateChipLabel?.setAttribute('aria-expanded', 'false');
    syncQuickAddExpandedState();
  }

  function renderTaskDatePopover() {
    if (!taskCalDaysGrid || !taskCalMonthLabel || !taskCalWeekdays) return;
    const isBn = getLangCode() === 'bn';
    const locale = isBn ? 'bn-BD' : 'en-US';
    const todayKey = toDateKey(new Date());
    const selectedVal = taskDueDateInput?.value || '';

    const monthDate = new Date(taskCalYear, taskCalMonth, 1);
    const monthStr = monthDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    taskCalMonthLabel.textContent = isBn ? trNum(monthStr) : monthStr;

    const wdLabels = isBn ? ['র', 'সো', 'ম', 'বু', 'বৃ', 'শু', 'শ'] : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    taskCalWeekdays.innerHTML = wdLabels.map((w) => `<span>${w}</span>`).join('');

    const firstWeekday = monthDate.getDay();
    const daysInMonth = new Date(taskCalYear, taskCalMonth + 1, 0).getDate();
    taskCalDaysGrid.innerHTML = '';

    for (let i = 0; i < firstWeekday; i++) {
      const pad = document.createElement('span');
      pad.className = 'cal-day-pad';
      taskCalDaysGrid.appendChild(pad);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const key = toDateKey(new Date(taskCalYear, taskCalMonth, day));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cal-day-btn';
      if (key === todayKey) btn.classList.add('today');
      if (key === selectedVal) btn.classList.add('selected');
      btn.setAttribute('aria-label', formatDateLabel(key));
      btn.textContent = trNum(day);
      btn.addEventListener('click', () => {
        if (taskDueDateInput) taskDueDateInput.value = key;
        syncQuickDateChips();
        closeTaskDatePopover();
      });
      taskCalDaysGrid.appendChild(btn);
    }
  }

  function openTaskDatePopover() {
    if (!taskDatePopover) return;
    const base = taskDueDateInput?.value ? fromDateKey(taskDueDateInput.value) : new Date();
    taskCalYear = base.getFullYear();
    taskCalMonth = base.getMonth();
    renderTaskDatePopover();
    taskDatePopover.classList.remove('hidden');
    taskDateChipLabel?.setAttribute('aria-expanded', 'true');
    syncQuickAddExpandedState();
  }

  function syncQuickAddExpandedState() {
    if (!taskQuickAddForm) return;
    const rawVal = taskTitleInput?.value || '';
    const trimmed = rawVal.trim();
    if (taskAddBtn) taskAddBtn.disabled = !trimmed;
    if (taskTitleClearBtn) taskTitleClearBtn.classList.toggle('hidden', !rawVal);
    if (taskTitleCharCount) {
      const showCount = rawVal.length >= 140;
      taskTitleCharCount.classList.toggle('hidden', !showCount);
      if (showCount) {
        taskTitleCharCount.textContent = `${trNum(rawVal.length)}/${trNum(180)}`;
        taskTitleCharCount.classList.toggle('near-limit', rawVal.length >= 165);
      }
    }
    const isPopoverOpen = Boolean(taskDatePopover && !taskDatePopover.classList.contains('hidden'));
    const hasFocusInside = Boolean(document.activeElement && taskQuickAddForm.contains(document.activeElement));
    taskQuickAddForm.classList.toggle('has-text', Boolean(rawVal));
    taskQuickAddForm.classList.toggle('is-expanded', isPopoverOpen || hasFocusInside);
  }

  if (taskQuickPlusBtn) {
    taskQuickPlusBtn.addEventListener('click', () => {
      taskTitleInput?.focus();
    });
  }

  if (taskTitleClearBtn) {
    taskTitleClearBtn.addEventListener('click', () => {
      if (taskTitleInput) taskTitleInput.value = '';
      syncQuickAddExpandedState();
      taskTitleInput?.focus();
    });
  }

  if (taskTitleInput) {
    taskTitleInput.addEventListener('input', syncQuickAddExpandedState);
  }

  // Expand on interaction inside quick-add; collapse cleanly when clicking outside or pressing Escape
  if (taskQuickAddForm) {
    taskQuickAddForm.addEventListener('pointerdown', () => {
      taskQuickAddForm.classList.add('is-expanded');
    });
    taskQuickAddForm.addEventListener('focusin', () => {
      taskQuickAddForm.classList.add('is-expanded');
    });
    document.addEventListener('pointerdown', (e) => {
      if (openCardMenuId && !e.target.closest('.task-actions')) {
        openCardMenuId = null;
        renderTasksView();
      }
      if (expandedSubtaskCards.size > 0) {
        const clickedCard = e.target.closest('.task-item');
        const clickedId = clickedCard?.dataset?.taskId || null;
        let changed = false;
        for (const id of [...expandedSubtaskCards]) {
          if (id !== clickedId) {
            expandedSubtaskCards.delete(id);
            changed = true;
          }
        }
        if (changed) renderTasksView();
      }
      if (activeTaskCardId && tasksListEl && !tasksListEl.contains(e.target)) {
        activeTaskCardId = null;
        tasksListEl.querySelectorAll('.task-item.is-active').forEach((el) => el.classList.remove('is-active'));
      }
      if (!taskQuickAddForm.contains(e.target)) {
        taskQuickAddForm.classList.remove('is-expanded');
        if (document.activeElement && taskQuickAddForm.contains(document.activeElement) && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
      }
    });
    taskQuickAddForm.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && (!taskDatePopover || taskDatePopover.classList.contains('hidden'))) {
        e.preventDefault();
        if (document.activeElement && taskQuickAddForm.contains(document.activeElement) && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
        resetQuickAddFormState();
        taskQuickAddForm.classList.remove('is-expanded');
      }
    });
  }

  if (taskDateChipLabel && taskDatePopover) {
    taskDateChipLabel.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (taskDatePopover.classList.contains('hidden')) {
        openTaskDatePopover();
      } else {
        closeTaskDatePopover();
      }
    });

    taskCalPrevMonthBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      taskCalMonth -= 1;
      if (taskCalMonth < 0) {
        taskCalMonth = 11;
        taskCalYear -= 1;
      }
      renderTaskDatePopover();
    });

    taskCalNextMonthBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      taskCalMonth += 1;
      if (taskCalMonth > 11) {
        taskCalMonth = 0;
        taskCalYear += 1;
      }
      renderTaskDatePopover();
    });

    taskCalTodayBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (taskDueDateInput) taskDueDateInput.value = toDateKey(new Date());
      syncQuickDateChips();
      closeTaskDatePopover();
    });

    taskCalClearBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (taskDueDateInput) taskDueDateInput.value = '';
      syncQuickDateChips();
      closeTaskDatePopover();
    });

    document.addEventListener('click', (e) => {
      if (
        !taskDatePopover.classList.contains('hidden') &&
        !taskDatePopover.contains(e.target) &&
        !taskDateChipLabel.contains(e.target)
      ) {
        closeTaskDatePopover();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !taskDatePopover.classList.contains('hidden')) {
        closeTaskDatePopover();
        taskDateChipLabel.focus();
      }
    });
  }

  if (taskClearDateBtn) {
    taskClearDateBtn.addEventListener('click', () => {
      if (taskDueDateInput) taskDueDateInput.value = '';
      syncQuickDateChips();
    });
  }

  // Quick Priority chips
  if (taskQuickPriorityGroup) {
    taskQuickPriorityGroup.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-quick-priority]');
      if (!chip) return;
      const val = chip.dataset.quickPriority || 'medium';
      if (taskPriorityInput) taskPriorityInput.value = val;
      taskQuickPriorityGroup.querySelectorAll('[data-quick-priority]').forEach((b) => {
        const active = b.dataset.quickPriority === val;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    });
  }

  if (taskFilterBar) {
    taskFilterBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-task-filter]');
      if (!btn) return;
      setTaskFilter(btn.dataset.taskFilter);
    });
    taskFilterBar.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const tabs = [...taskFilterBar.querySelectorAll('[data-task-filter]')];
      const idx = tabs.indexOf(document.activeElement);
      if (idx === -1) return;
      e.preventDefault();
      const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      next.focus();
      setTaskFilter(next.dataset.taskFilter);
    });
  }

  if (taskSearchInput) {
    const syncSearchUi = () => {
      taskSearchQuery = taskSearchInput.value || '';
      const hasQuery = Boolean(taskSearchQuery.trim());
      if (taskSearchClearBtn) taskSearchClearBtn.classList.toggle('hidden', !hasQuery);
      taskSearchInput.closest('.task-search-wrap')?.classList.toggle('has-query', hasQuery);
      renderTasksView();
    };
    taskSearchInput.addEventListener('input', syncSearchUi);
    taskSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && taskSearchInput.value) {
        e.preventDefault();
        taskSearchInput.value = '';
        syncSearchUi();
      }
    });
  }

  if (taskSearchClearBtn) {
    taskSearchClearBtn.addEventListener('click', () => {
      if (taskSearchInput) taskSearchInput.value = '';
      taskSearchQuery = '';
      taskSearchClearBtn.classList.add('hidden');
      taskSearchInput?.closest('.task-search-wrap')?.classList.remove('has-query');
      renderTasksView();
      taskSearchInput?.focus();
    });
  }

  if (taskSortSelect) {
    taskSortSelect.addEventListener('change', () => {
      const next = taskSortSelect.value;
      taskSortMode = ['smart', 'priority', 'due', 'newest'].includes(next) ? next : 'smart';
      try {
        localStorage.setItem(TASKS_SORT_STORAGE_KEY, taskSortMode);
      } catch { /* ignore */ }
      renderTasksView();
    });
  }

  if (taskViewToggle) {
    taskViewToggle.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-task-view]');
      if (!btn) return;
      const next = btn.dataset.taskView === 'tile' ? 'tile' : 'list';
      if (next === taskViewMode) return;
      taskViewMode = next;
      try {
        localStorage.setItem(TASKS_VIEW_STORAGE_KEY, taskViewMode);
      } catch { /* ignore */ }
      renderTasksView();
    });
  }

  if (editTaskPriorityGroup) {
    editTaskPriorityGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit-priority]');
      if (!btn || !editTaskPriorityInput) return;
      editTaskPriorityInput.value = btn.dataset.editPriority || 'medium';
      syncEditModalChips();
    });
  }

  if (editTaskDateTrigger) {
    editTaskDateTrigger.addEventListener('click', () => {
      if (editTaskCalendarWrap?.classList.contains('hidden')) openEditTaskCalendar();
      else closeEditTaskCalendar();
    });
  }

  if (editTaskDateClearBtn) {
    editTaskDateClearBtn.addEventListener('click', () => {
      if (editTaskDueDateInput) editTaskDueDateInput.value = '';
      syncEditModalChips();
      closeEditTaskCalendar();
    });
  }

  editCalPrevMonthBtn?.addEventListener('click', () => {
    editCalMonth -= 1;
    if (editCalMonth < 0) {
      editCalMonth = 11;
      editCalYear -= 1;
    }
    renderEditTaskCalendar();
  });

  editCalNextMonthBtn?.addEventListener('click', () => {
    editCalMonth += 1;
    if (editCalMonth > 11) {
      editCalMonth = 0;
      editCalYear += 1;
    }
    renderEditTaskCalendar();
  });

  if (editTaskQuickDueRow) {
    editTaskQuickDueRow.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit-due]');
      if (!btn || !editTaskDueDateInput) return;
      const todayKey = toDateKey(new Date());
      const mode = btn.dataset.editDue;
      let target = '';
      if (mode === 'today') target = todayKey;
      else if (mode === 'tomorrow') target = addDays(todayKey, 1);
      else if (mode === 'nextweek') target = addDays(todayKey, 7);
      editTaskDueDateInput.value = editTaskDueDateInput.value === target ? '' : target;
      syncEditModalChips();
    });
  }

  if (taskQuickTagInput) {
    const commitQuickTag = () => {
      const val = (taskQuickTagInput.value || '').trim();
      if (!val) return;
      quickDraftTags = normalizeTaskTags([...quickDraftTags, ...val.split(',')]);
      taskQuickTagInput.value = '';
      renderQuickDraftTags();
    };
    taskQuickTagInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        commitQuickTag();
      } else if (e.key === 'Backspace' && !taskQuickTagInput.value && quickDraftTags.length > 0) {
        quickDraftTags.pop();
        renderQuickDraftTags();
      }
    });
    taskQuickTagInput.addEventListener('blur', commitQuickTag);
  }

  if (editTaskTagsInput) {
    const commitModalTag = () => {
      const val = (editTaskTagsInput.value || '').trim();
      if (!val) return;
      editModalTags = normalizeTaskTags([...editModalTags, ...val.split(',')]);
      editTaskTagsInput.value = '';
      renderEditModalTags();
    };
    editTaskTagsInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        e.stopPropagation();
        commitModalTag();
      } else if (e.key === 'Backspace' && !editTaskTagsInput.value && editModalTags.length > 0) {
        editModalTags.pop();
        renderEditModalTags();
      }
    });
    editTaskTagsInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
      }
    });
    editTaskTagsInput.addEventListener('blur', commitModalTag);
  }

  if (clearTaskTagFilterBtn) {
    clearTaskTagFilterBtn.addEventListener('click', () => {
      activeTaskTag = '';
      taskSearchQuery = '';
      if (taskSearchInput) taskSearchInput.value = '';
      if (taskSearchClearBtn) taskSearchClearBtn.classList.add('hidden');
      renderTasksView();
    });
  }

  function resetQuickAddFormState() {
    if (taskTitleInput) taskTitleInput.value = '';
    if (taskDueDateInput) taskDueDateInput.value = '';
    if (taskQuickTagInput) taskQuickTagInput.value = '';
    if (taskPriorityInput) taskPriorityInput.value = 'medium';
    taskQuickPriorityGroup?.querySelectorAll('[data-quick-priority]').forEach((b) => {
      const active = b.dataset.quickPriority === 'medium';
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    quickDraftTags = [];
    renderQuickDraftTags();
    syncQuickDateChips();
    syncQuickAddExpandedState();
  }

  if (taskQuickAddForm) {
    taskQuickAddForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const rawTitle = (taskTitleInput.value || '').trim();
      if (!rawTitle) {
        taskTitleInput?.focus();
        return;
      }
      const pendingTagText = (taskQuickTagInput?.value || '').trim();
      const parsed = extractInlineHashtags(rawTitle);
      const title = parsed.title;
      const tags = normalizeTaskTags([
        ...quickDraftTags,
        ...parsed.tags,
        ...(pendingTagText ? pendingTagText.split(',') : []),
      ]);
      const priority = taskPriorityInput?.value || 'medium';
      // Smart context default: if adding from "Today" filter with no date chosen, default to today so it doesn't vanish
      const dueDate = taskDueDateInput?.value || (taskFilter === 'today' ? toDateKey(new Date()) : '');
      const newTask = {
        id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        notes: '',
        priority,
        dueDate,
        tags,
        completed: false,
        completedAt: null,
      };
      tasksData.unshift(newTask);
      saveTasksLocal();
      resetQuickAddFormState();
      if (taskFilter === 'completed') {
        setTaskFilter('all');
      } else {
        renderTasksView();
      }
      showToast(tr('taskAddedToast'));
      syncToApi(() => apiRequest('/api/tasks', 'POST', newTask));
    });
  }

  if (clearCompletedTasksBtn) {
    let clearArmTimer = null;
    const disarmClear = () => {
      clearTimeout(clearArmTimer);
      clearArmTimer = null;
      clearCompletedTasksBtn.classList.remove('is-armed');
      clearCompletedTasksBtn.textContent = tr('clearCompleted');
    };
    clearCompletedTasksBtn.addEventListener('blur', disarmClear);
    clearCompletedTasksBtn.addEventListener('click', () => {
      const completedCount = tasksData.filter((t) => t.completed).length;
      if (completedCount === 0) return;
      if (!clearCompletedTasksBtn.classList.contains('is-armed')) {
        clearCompletedTasksBtn.classList.add('is-armed');
        clearCompletedTasksBtn.textContent = tr('confirmClearCount', { count: completedCount });
        clearArmTimer = setTimeout(disarmClear, 3200);
        return;
      }
      disarmClear();
      const snapshot = tasksData.map((t) => ({ ...t }));
      tasksData = tasksData.filter((t) => !t.completed);
      saveTasksLocal();
      renderTasksView();
      scheduleTaskDeleteWithUndo(tr('tasksClearedToast'), snapshot, () => {
        syncToApi(() => apiRequest('/api/tasks/completed', 'DELETE'));
      });
    });
  }

  function isTaskEditModalDirty() {
    const id = editTaskIdInput?.value;
    const task = tasksData.find((t) => t.id === id);
    if (!task) return false;
    const curTitle = (editTaskTitleInput?.value || '').trim();
    const curPrio = editTaskPriorityInput?.value || 'medium';
    const curDue = editTaskDueDateInput?.value || '';
    const origTags = normalizeTaskTags(task.tags).join('|');
    const curTags = normalizeTaskTags([
      ...editModalTags,
      ...((editTaskTagsInput?.value || '').trim() ? editTaskTagsInput.value.split(',') : []),
    ]).join('|');
    return (
      curTitle !== (task.title || '') ||
      curPrio !== (task.priority || 'medium') ||
      curDue !== (task.dueDate || '') ||
      curTags !== origTags
    );
  }

  if (closeTaskEditModalBtn) closeTaskEditModalBtn.addEventListener('click', closeTaskEditModal);
  if (cancelTaskEditBtn) cancelTaskEditBtn.addEventListener('click', closeTaskEditModal);
  if (taskEditModalBackdrop) {
    let backdropPointerDownOnOverlay = false;
    taskEditModalBackdrop.addEventListener('pointerdown', (e) => {
      backdropPointerDownOnOverlay = e.target === taskEditModalBackdrop;
    });
    taskEditModalBackdrop.addEventListener('click', (e) => {
      if (e.target === taskEditModalBackdrop && backdropPointerDownOnOverlay) {
        if (isTaskEditModalDirty()) {
          showToast(tr('unsavedChangesToast'));
        } else {
          closeTaskEditModal();
        }
      }
      backdropPointerDownOnOverlay = false;
    });
  }
  document.addEventListener('keydown', (e) => {
    const modalOpen = Boolean(taskEditModalBackdrop && !taskEditModalBackdrop.classList.contains('hidden'));
    if (e.key === 'Escape' && openCardMenuId) {
      e.preventDefault();
      openCardMenuId = null;
      renderTasksView();
      return;
    }

    if (e.key === 'Escape' && modalOpen) {
      if (editTaskCalendarWrap && !editTaskCalendarWrap.classList.contains('hidden')) {
        closeEditTaskCalendar();
        editTaskDateTrigger?.focus();
        return;
      }
      closeTaskEditModal();
      return;
    }
    // Lightweight focus trap inside Edit Task modal
    if (e.key === 'Tab' && modalOpen) {
      const focusables = [...taskEditModalBackdrop.querySelectorAll('button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
      if (focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
    // Keyboard shortcuts on /tasks: "/" focuses search, "n" focuses quick-add
    if (
      isTasksViewActive() &&
      (e.key === '/' || e.key === 'n' || e.key === 'N') &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
      !modalOpen
    ) {
      e.preventDefault();
      const targetInput = e.key === '/' && taskSearchInput ? taskSearchInput : taskTitleInput;
      requestAnimationFrame(() => targetInput?.focus());
    }
  });

  if (taskEditForm) {
    taskEditForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = editTaskIdInput.value;
      const task = tasksData.find((t) => t.id === id);
      if (!task) return;
      const title = (editTaskTitleInput.value || '').trim();
      if (!title) return;
      const pendingModalTag = (editTaskTagsInput?.value || '').trim();
      const tags = normalizeTaskTags([
        ...editModalTags,
        ...(pendingModalTag ? pendingModalTag.split(',') : []),
      ]);
      task.title = title;
      task.priority = editTaskPriorityInput.value || 'medium';
      task.dueDate = editTaskDueDateInput.value || '';
      task.tags = tags;
      saveTasksLocal();
      closeTaskEditModal();
      renderTasksView();
      showToast(tr('taskUpdatedToast'));
      syncToApi(() =>
        apiRequest(`/api/tasks/${encodeURIComponent(id)}`, 'PUT', {
          title: task.title,
          priority: task.priority,
          dueDate: task.dueDate,
          tags: task.tags,
        })
      );
    });
  }

  if (deleteTaskModalBtn) {
    let modalDelArmTimer = null;
    const disarmModalDelete = () => {
      clearTimeout(modalDelArmTimer);
      modalDelArmTimer = null;
      deleteTaskModalBtn.classList.remove('is-armed');
      deleteTaskModalBtn.textContent = tr('deleteTask');
    };
    deleteTaskModalBtn.addEventListener('blur', disarmModalDelete);
    deleteTaskModalBtn.addEventListener('click', () => {
      const id = editTaskIdInput.value;
      if (!id) return;
      if (!deleteTaskModalBtn.classList.contains('is-armed')) {
        deleteTaskModalBtn.classList.add('is-armed');
        deleteTaskModalBtn.textContent = tr('confirmDeleteShort');
        modalDelArmTimer = setTimeout(disarmModalDelete, 3200);
        return;
      }
      disarmModalDelete();
      const snapshot = tasksData.map((t) => ({ ...t }));
      tasksData = tasksData.filter((t) => t.id !== id);
      saveTasksLocal();
      closeTaskEditModal();
      renderTasksView();
      scheduleTaskDeleteWithUndo(tr('taskDeletedToast'), snapshot, () => {
        syncToApi(() => apiRequest(`/api/tasks/${encodeURIComponent(id)}`, 'DELETE'));
      });
    });
  }

  // Touch Swipe-Right-to-Complete on Task Cards (Mobile & APK Ergonomics)
  if (tasksListEl) {
    let swipeCard = null;
    let swipeStartX = 0;
    let swipeStartY = 0;
    let swipeDx = 0;
    let swipeLocked = false;

    const resetTaskSwipe = () => {
      if (swipeCard) {
        swipeCard.classList.remove('is-swiping', 'is-swipe-ready');
        swipeCard.style.transform = '';
      }
      swipeCard = null;
      swipeDx = 0;
      swipeLocked = false;
    };

    tasksListEl.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      if (e.target.closest('button, input, textarea, select, a, .task-card-menu')) return;
      const card = e.target.closest('.task-item');
      if (!card) return;
      swipeCard = card;
      swipeStartX = e.touches[0].clientX;
      swipeStartY = e.touches[0].clientY;
      swipeDx = 0;
      swipeLocked = false;
    }, { passive: true });

    tasksListEl.addEventListener('touchmove', (e) => {
      if (!swipeCard || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - swipeStartX;
      const dy = e.touches[0].clientY - swipeStartY;
      if (!swipeLocked) {
        if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) {
          resetTaskSwipe();
          return;
        }
        if (dx > 14 && dx > Math.abs(dy) * 1.4) {
          swipeLocked = true;
          swipeCard.classList.add('is-swiping');
        } else {
          return;
        }
      }
      swipeDx = Math.max(0, Math.min(dx, 92));
      swipeCard.style.transform = `translateX(${swipeDx}px)`;
      swipeCard.classList.toggle('is-swipe-ready', swipeDx >= 68);
    }, { passive: true });

    tasksListEl.addEventListener('touchend', () => {
      if (!swipeCard) return;
      const card = swipeCard;
      const shouldToggle = swipeLocked && swipeDx >= 68;
      resetTaskSwipe();
      if (shouldToggle) {
        const btn = card.querySelector('.task-check-btn');
        if (btn) btn.click();
      }
    }, { passive: true });

    tasksListEl.addEventListener('touchcancel', resetTaskSwipe, { passive: true });
  }

    return {
      loadFromApi: loadTasksFromApi,
      render: renderTasksView,
      setFilter: setTaskFilter,
    };
  }

  window.CadenceTasks = { init };
})();
