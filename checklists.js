(() => {
  'use strict';

  function init(deps) {
    const {
      tr,
      trNum,
      apiRequest,
      syncToApi,
      showToast,
      isApiMode,
      isChecklistsViewActive,
    } = deps;

    const STORAGE_KEY = 'cadence_checklists_v1';
    const COLORS = ['#0f766e', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];

    const checklistsCountBadge = document.getElementById('checklistsCountBadge');
    const clTotalListsEl = document.getElementById('clTotalListsCount');
    const clListsLabelEl = document.getElementById('clListsLabelEl');
    const clItemsProgressEl = document.getElementById('clItemsProgressText');
    const clCompletionPctEl = document.getElementById('clCompletionPct');
    const clCompletionBarFill = document.getElementById('clCompletionBarFill');
    const clFilterBar = document.getElementById('clFilterBar');
    const clSearchInput = document.getElementById('clSearchInput');
    const clSearchClearBtn = document.getElementById('clSearchClearBtn');
    const clCreateForm = document.getElementById('clCreateForm');
    const clNewTitleInput = document.getElementById('clNewTitleInput');
    const clColorPicker = document.getElementById('clColorPicker');
    const clCreateBtn = document.getElementById('clCreateBtn');
    const clGridEl = document.getElementById('checklistsGrid');
    const clEmptyState = document.getElementById('emptyChecklistsState');
    const clEmptyTitle = document.getElementById('emptyChecklistsTitle');
    const clEmptySub = document.getElementById('emptyChecklistsSub');
    const clTemplatesWrap = document.getElementById('clStarterTemplates');
    const clImportBtn = document.getElementById('clImportBtn');
    const clImportInput = document.getElementById('clImportInput');
    const settingsExportClBtn = document.getElementById('settingsExportClBtn');
    const settingsImportClBtn = document.getElementById('settingsImportClBtn');
    const clExportModal = document.getElementById('clExportModal');
    const clExportModalTitle = document.getElementById('clExportModalTitle');
    const closeClExportModalBtn = document.getElementById('closeClExportModalBtn');
    const clCopyJsonBtn = document.getElementById('clCopyJsonBtn');
    const clShareJsonBtn = document.getElementById('clShareJsonBtn');
    const clDownloadJsonBtn = document.getElementById('clDownloadJsonBtn');
    const clImportModal = document.getElementById('clImportModal');
    const closeClImportModalBtn = document.getElementById('closeClImportModalBtn');
    const clImportTextarea = document.getElementById('clImportTextarea');
    const clPickImportFileBtn = document.getElementById('clPickImportFileBtn');
    const clConfirmImportBtn = document.getElementById('clConfirmImportBtn');

    function normalizeItems(raw) {
      const arr = Array.isArray(raw) ? raw : [];
      const out = [];
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        if (!it || typeof it !== 'object') continue;
        const text = String(it.text || '').trim().slice(0, 180);
        if (!text) continue;
        const id = String(it.id || `ci_${Date.now()}_${i}`).slice(0, 48);
        out.push({ id, text, done: Boolean(it.done) });
        if (out.length >= 60) break;
      }
      return out;
    }

    let checklistsData = (() => {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        return Array.isArray(saved)
          ? saved.map((c) => ({
              id: c.id,
              title: String(c.title || '').trim(),
              color: COLORS.includes(c.color) ? c.color : COLORS[0],
              pinned: Boolean(c.pinned),
              items: normalizeItems(c.items),
              createdAt: c.createdAt || null,
            })).filter((c) => c.id && c.title)
          : [];
      } catch {
        return [];
      }
    })();

    let activeFilter = 'all';
    let searchQuery = '';
    let selectedColor = COLORS[0];
    let editingTitleId = null;
    let pendingDelete = null;

    let openMenuChecklistId = null;

    function closeAllCardMenus() {
      openMenuChecklistId = null;
      document.querySelectorAll('.cl-card-menu-wrap.is-open').forEach((w) => {
        w.classList.remove('is-open');
        const btn = w.querySelector('.cl-mobile-more-btn');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      });
    }

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.cl-card-menu-wrap')) {
        closeAllCardMenus();
      }
    });

    function saveLocal() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(checklistsData));
      } catch { /* ignore */ }
    }

    function flushPendingDelete() {
      if (!pendingDelete) return;
      const job = pendingDelete;
      pendingDelete = null;
      clearTimeout(job.timer);
      job.commit();
    }

    function scheduleDeleteWithUndo(toastMsg, snapshot, commitFn) {
      flushPendingDelete();
      const timer = setTimeout(() => {
        if (pendingDelete && pendingDelete.timer === timer) {
          pendingDelete = null;
          commitFn();
        }
      }, 5000);
      pendingDelete = { timer, commit: commitFn };
      showToast(toastMsg, {
        actionLabel: tr('undo'),
        duration: 5000,
        onAction: () => {
          if (pendingDelete && pendingDelete.timer === timer) {
            clearTimeout(timer);
            pendingDelete = null;
          }
          checklistsData = snapshot;
          saveLocal();
          render();
          showToast(tr('checklistRestoredToast'));
        },
      });
    }

    window.addEventListener('beforeunload', flushPendingDelete);

    async function loadFromApi() {
      if (!isApiMode()) {
        render();
        return;
      }
      try {
        const data = await apiRequest('/api/checklists');
        checklistsData = Array.isArray(data.checklists)
          ? data.checklists.map((c) => ({
              id: c.id,
              title: c.title,
              color: COLORS.includes(c.color) ? c.color : COLORS[0],
              pinned: Boolean(c.pinned),
              items: normalizeItems(c.items),
              createdAt: c.createdAt || null,
            }))
          : [];
        saveLocal();
        render();
      } catch { /* ignore when offline */ }
    }

    function createChecklist(title, color = selectedColor, initialItems = []) {
      const cleanTitle = String(title || '').trim().slice(0, 140);
      if (!cleanTitle) return null;
      const items = normalizeItems(
        initialItems.map((text, idx) =>
          typeof text === 'string'
            ? { id: `ci_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`, text, done: false }
            : text
        )
      );
      const entry = {
        id: `cl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle,
        color: COLORS.includes(color) ? color : COLORS[0],
        pinned: false,
        items,
        createdAt: new Date().toISOString(),
      };
      checklistsData.unshift(entry);
      saveLocal();
      if (activeFilter === 'completed') activeFilter = 'all';
      render();
      showToast(tr('checklistCreatedToast'));
      syncToApi(() => apiRequest('/api/checklists', 'POST', entry));
      return entry;
    }

    function updateSummary() {
      const totalLists = checklistsData.length;
      let totalItems = 0;
      let doneItems = 0;
      let openItems = 0;
      for (const c of checklistsData) {
        const items = normalizeItems(c.items);
        totalItems += items.length;
        const done = items.filter((i) => i.done).length;
        doneItems += done;
        openItems += items.length - done;
      }
      const pct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

      if (checklistsCountBadge) {
        checklistsCountBadge.textContent = openItems > 99 ? `${trNum(99)}+` : trNum(openItems);
        checklistsCountBadge.classList.toggle('hidden', openItems === 0);
      }
      if (clTotalListsEl) clTotalListsEl.textContent = trNum(totalLists);
      if (clListsLabelEl) {
        clListsLabelEl.textContent = totalLists === 1 ? (tr('clListSingular') || 'list') : (tr('clListsLabel') || 'lists');
      }
      if (clItemsProgressEl) clItemsProgressEl.textContent = `${trNum(doneItems)}/${trNum(totalItems)}`;
      if (clCompletionPctEl) clCompletionPctEl.textContent = `${trNum(pct)}%`;
      if (clCompletionBarFill) clCompletionBarFill.style.width = `${pct}%`;

      if (clFilterBar) {
        const allCount = checklistsData.length;
        const activeCount = checklistsData.filter((c) => c.items.length === 0 || c.items.some((i) => !i.done)).length;
        const doneCount = checklistsData.filter((c) => c.items.length > 0 && c.items.every((i) => i.done)).length;
        const pinnedCount = checklistsData.filter((c) => c.pinned).length;
        const counts = { all: allCount, active: activeCount, completed: doneCount, pinned: pinnedCount };
        clFilterBar.querySelectorAll('[data-cl-filter]').forEach((btn) => {
          const key = btn.dataset.clFilter;
          const isAct = key === activeFilter;
          btn.classList.toggle('active', isAct);
          btn.setAttribute('aria-pressed', String(isAct));
          const badge = btn.querySelector('.filter-count');
          if (badge) badge.textContent = trNum(counts[key] ?? 0);
        });
      }
    }

    function buildChecklistCard(cl) {
      const items = normalizeItems(cl.items);
      const doneCount = items.filter((i) => i.done).length;
      const totalCount = items.length;
      const allDone = totalCount > 0 && doneCount === totalCount;
      const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

      const card = document.createElement('article');
      card.className = `card checklist-card${allDone ? ' is-all-done' : ''}${cl.pinned ? ' is-pinned' : ''}`;
      card.dataset.checklistId = cl.id;
      card.style.setProperty('--cl-accent', cl.color || COLORS[0]);

      // Header
      const head = document.createElement('div');
      head.className = 'checklist-card-head';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'checklist-title-wrap';

      if (editingTitleId === cl.id) {
        const titleInput = document.createElement('input');
        titleInput.type = 'text';
        titleInput.maxLength = 140;
        titleInput.className = 'checklist-title-edit-input';
        titleInput.value = cl.title;
        const commitTitle = () => {
          const next = (titleInput.value || '').trim().slice(0, 140);
          editingTitleId = null;
          if (next && next !== cl.title) {
            cl.title = next;
            saveLocal();
            syncToApi(() => apiRequest(`/api/checklists/${encodeURIComponent(cl.id)}`, 'PUT', { title: cl.title }));
          }
          render();
        };
        titleInput.addEventListener('blur', commitTitle);
        titleInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            titleInput.blur();
          } else if (e.key === 'Escape') {
            editingTitleId = null;
            render();
          }
        });
        titleWrap.appendChild(titleInput);
        requestAnimationFrame(() => {
          titleInput.focus();
          titleInput.select();
        });
      } else {
        const titleBtn = document.createElement('button');
        titleBtn.type = 'button';
        titleBtn.className = 'checklist-card-title';
        titleBtn.textContent = cl.title;
        titleBtn.title = tr('renameChecklistHint');
        titleBtn.addEventListener('click', () => {
          editingTitleId = cl.id;
          render();
        });
        titleWrap.appendChild(titleBtn);
      }

      const actions = document.createElement('div');
      actions.className = 'checklist-card-actions';

      const countPill = document.createElement('span');
      countPill.className = `checklist-count-pill${allDone ? ' all-done' : ''}`;
      countPill.textContent = `${trNum(doneCount)}/${trNum(totalCount)}`;
      actions.appendChild(countPill);

      // Pin button (always visible on checklist header — 1-tap pin/unpin on desktop, mobile & APK)
      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = `icon-btn checklist-action-btn${cl.pinned ? ' is-active' : ''}`;
      pinBtn.title = cl.pinned ? tr('unpinChecklist') : tr('pinChecklist');
      pinBtn.setAttribute('aria-label', pinBtn.title);
      pinBtn.setAttribute('aria-pressed', String(Boolean(cl.pinned)));
      pinBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="${cl.pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
      const togglePinChecklist = () => {
        cl.pinned = !cl.pinned;
        saveLocal();
        render();
        syncToApi(() => apiRequest(`/api/checklists/${encodeURIComponent(cl.id)}`, 'PUT', { pinned: cl.pinned }));
      };
      pinBtn.addEventListener('click', togglePinChecklist);
      actions.appendChild(pinBtn);

      // Share / Export this single checklist
      const exportBtn = document.createElement('button');
      exportBtn.type = 'button';
      exportBtn.className = 'icon-btn checklist-action-btn';
      exportBtn.title = `${tr('clShareBtn') || 'Share'}: ${cl.title}`;
      exportBtn.setAttribute('aria-label', exportBtn.title);
      exportBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></svg>`;
      exportBtn.addEventListener('click', () => {
        closeAllCardMenus();
        openExportModal(cl);
      });
      actions.appendChild(exportBtn);

      const resetChecklistItems = () => {
        const prevItems = cl.items.map((x) => ({ ...x }));
        cl.items = items.map((x) => ({ ...x, done: false }));
        saveLocal();
        render();
        syncToApi(() => apiRequest(`/api/checklists/${encodeURIComponent(cl.id)}`, 'PUT', { items: cl.items }));
        showToast(tr('checklistResetToast'), {
          actionLabel: tr('undo'),
          duration: 4500,
          onAction: () => {
            cl.items = prevItems;
            saveLocal();
            render();
            syncToApi(() => apiRequest(`/api/checklists/${encodeURIComponent(cl.id)}`, 'PUT', { items: cl.items }));
          },
        });
      };

      // Reset (uncheck all) button — desktop inline when at least 1 item is checked
      if (doneCount > 0) {
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'icon-btn checklist-action-btn cl-desktop-only-action';
        resetBtn.title = tr('resetChecklist');
        resetBtn.setAttribute('aria-label', `${tr('resetChecklist')}: ${cl.title}`);
        resetBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`;
        resetBtn.addEventListener('click', resetChecklistItems);
        actions.appendChild(resetBtn);
      }

      const performDeleteChecklist = () => {
        const snapshot = checklistsData.map((x) => ({ ...x, items: x.items.map((i) => ({ ...i })) }));
        const deletedId = cl.id;
        checklistsData = checklistsData.filter((x) => x.id !== deletedId);
        saveLocal();
        render();
        scheduleDeleteWithUndo(tr('checklistDeletedToast'), snapshot, () => {
          syncToApi(() => apiRequest(`/api/checklists/${encodeURIComponent(deletedId)}`, 'DELETE'));
        });
      };

      // Delete checklist (desktop inline, 2-tap armed with Undo)
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn checklist-action-btn task-delete-btn cl-desktop-only-action';
      delBtn.title = tr('deleteTask');
      delBtn.setAttribute('aria-label', `Delete ${cl.title}`);
      const trashSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;
      delBtn.innerHTML = trashSvg;
      let armTimer = null;
      const disarm = () => {
        clearTimeout(armTimer);
        armTimer = null;
        delBtn.classList.remove('is-armed');
        delBtn.innerHTML = trashSvg;
      };
      delBtn.addEventListener('blur', disarm);
      delBtn.addEventListener('click', () => {
        if (!delBtn.classList.contains('is-armed')) {
          delBtn.classList.add('is-armed');
          delBtn.textContent = tr('confirmDeleteShort');
          armTimer = setTimeout(disarm, 3200);
          return;
        }
        disarm();
        performDeleteChecklist();
      });
      actions.appendChild(delBtn);

      // Mobile / APK Overflow Menu (keeps Pin, Rename, Reset, and Delete safely out of header)
      const menuWrap = document.createElement('div');
      menuWrap.className = `cl-card-menu-wrap${openMenuChecklistId === cl.id ? ' is-open' : ''}`;

      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'icon-btn checklist-action-btn cl-mobile-more-btn';
      moreBtn.title = tr('clMoreActions') || 'More actions';
      moreBtn.setAttribute('aria-label', `${tr('clMoreActions') || 'More actions'}: ${cl.title}`);
      moreBtn.setAttribute('aria-haspopup', 'menu');
      moreBtn.setAttribute('aria-expanded', String(openMenuChecklistId === cl.id));
      moreBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>`;
      moreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = !menuWrap.classList.contains('is-open');
        closeAllCardMenus();
        if (willOpen) {
          openMenuChecklistId = cl.id;
          menuWrap.classList.add('is-open');
          moreBtn.setAttribute('aria-expanded', 'true');
        }
      });

      const menuEl = document.createElement('div');
      menuEl.className = 'cl-card-menu';
      menuEl.setAttribute('role', 'menu');

      const makeMenuItem = (iconSvg, label, onClick, isDanger = false) => {
        const itemBtn = document.createElement('button');
        itemBtn.type = 'button';
        itemBtn.className = `cl-card-menu-item${isDanger ? ' is-danger' : ''}`;
        itemBtn.setAttribute('role', 'menuitem');
        itemBtn.innerHTML = iconSvg;
        const labelSpan = document.createElement('span');
        labelSpan.textContent = label;
        itemBtn.appendChild(labelSpan);
        itemBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          onClick(itemBtn);
        });
        return itemBtn;
      };

      const renameIcon = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>`;
      menuEl.appendChild(
        makeMenuItem(renameIcon, tr('clRenameAction') || 'Rename', () => {
          closeAllCardMenus();
          editingTitleId = cl.id;
          render();
        })
      );

      if (doneCount > 0) {
        const resetIcon = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`;
        menuEl.appendChild(
          makeMenuItem(resetIcon, tr('resetChecklist') || 'Reset checked', () => {
            closeAllCardMenus();
            resetChecklistItems();
          })
        );
      }

      const divider = document.createElement('div');
      divider.className = 'cl-card-menu-divider';
      menuEl.appendChild(divider);

      let menuDelArmed = false;
      let menuDelTimer = null;
      menuEl.appendChild(
        makeMenuItem(
          trashSvg,
          tr('clDeleteAction') || 'Delete checklist',
          (btn) => {
            if (!menuDelArmed) {
              menuDelArmed = true;
              btn.classList.add('is-armed');
              const span = btn.querySelector('span');
              if (span) span.textContent = tr('clConfirmDeleteMenu') || 'Tap again to delete';
              menuDelTimer = setTimeout(() => {
                menuDelArmed = false;
                btn.classList.remove('is-armed');
                if (span) span.textContent = tr('clDeleteAction') || 'Delete checklist';
              }, 3500);
              return;
            }
            clearTimeout(menuDelTimer);
            closeAllCardMenus();
            performDeleteChecklist();
          },
          true
        )
      );

      menuWrap.append(moreBtn, menuEl);
      actions.appendChild(menuWrap);

      head.append(titleWrap, actions);
      card.appendChild(head);

      // Micro progress bar
      const progTrack = document.createElement('div');
      progTrack.className = 'checklist-progress-track';
      progTrack.setAttribute('aria-hidden', 'true');
      const progFill = document.createElement('span');
      progFill.className = 'checklist-progress-fill';
      progFill.style.width = `${pct}%`;
      progTrack.appendChild(progFill);
      card.appendChild(progTrack);

      // Checklist items list
      const listEl = document.createElement('div');
      listEl.className = 'checklist-items-list';

      if (items.length === 0) {
        const emptyHint = document.createElement('p');
        emptyHint.className = 'checklist-empty-items';
        emptyHint.textContent = tr('checklistNoItemsHint');
        listEl.appendChild(emptyHint);
      } else {
        for (let itemIdx = 0; itemIdx < items.length; itemIdx++) {
          const it = items[itemIdx];
          const row = document.createElement('div');
          row.className = `checklist-item-row${it.done ? ' done' : ''}`;
          row.dataset.itemIdx = String(itemIdx);

          if (items.length > 1) {
            const grip = document.createElement('button');
            grip.type = 'button';
            grip.className = 'cl-item-drag-handle';
            grip.setAttribute('aria-label', `Reorder ${it.text}`);
            grip.title = 'Drag to reorder';
            grip.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>`;
            grip.addEventListener('pointerdown', (e) => {
              e.preventDefault();
              const fromIdx = itemIdx;
              let targetIdx = fromIdx;
              row.classList.add('is-dragging');
              const rows = [...listEl.querySelectorAll('.checklist-item-row')];

              const onMove = (moveEvt) => {
                const y = moveEvt.clientY;
                rows.forEach((r) => r.classList.remove('is-drag-over'));
                let nextIdx = fromIdx;
                for (let k = 0; k < rows.length; k++) {
                  const rect = rows[k].getBoundingClientRect();
                  if (y < rect.top + rect.height / 2) {
                    nextIdx = k;
                    rows[k].classList.add('is-drag-over');
                    break;
                  }
                  nextIdx = rows.length - 1;
                }
                targetIdx = nextIdx;
              };

              const onUp = () => {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
                row.classList.remove('is-dragging');
                rows.forEach((r) => r.classList.remove('is-drag-over'));
                if (targetIdx !== fromIdx && targetIdx >= 0 && targetIdx < items.length) {
                  const [moved] = items.splice(fromIdx, 1);
                  items.splice(targetIdx, 0, moved);
                  cl.items = items;
                  saveLocal();
                  render();
                  syncToApi(() => apiRequest(`/api/checklists/${encodeURIComponent(cl.id)}`, 'PUT', { items: cl.items }));
                }
              };

              window.addEventListener('pointermove', onMove);
              window.addEventListener('pointerup', onUp);
              window.addEventListener('pointercancel', onUp);
            });
            row.appendChild(grip);
          }

          const label = document.createElement('label');
          label.className = 'checklist-item-label';

          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.className = 'task-subtask-native-cb';
          cb.checked = Boolean(it.done);
          cb.addEventListener('change', () => {
            it.done = cb.checked;
            cl.items = items;
            saveLocal();
            render();
            syncToApi(() => apiRequest(`/api/checklists/${encodeURIComponent(cl.id)}`, 'PUT', { items: cl.items }));
          });

          const box = document.createElement('span');
          box.className = 'checklist-item-box';
          box.setAttribute('aria-hidden', 'true');
          box.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;

          const textEl = document.createElement('span');
          textEl.className = 'checklist-item-text';
          textEl.textContent = it.text;

          label.append(cb, box, textEl);

          const rmBtn = document.createElement('button');
          rmBtn.type = 'button';
          rmBtn.className = 'task-subtask-remove-btn';
          rmBtn.title = tr('deleteTask');
          rmBtn.setAttribute('aria-label', `Remove ${it.text}`);
          rmBtn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
          rmBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            cl.items = items.filter((x) => x.id !== it.id);
            saveLocal();
            render();
            syncToApi(() => apiRequest(`/api/checklists/${encodeURIComponent(cl.id)}`, 'PUT', { items: cl.items }));
          });

          row.append(label, rmBtn);
          listEl.appendChild(row);
        }
      }
      card.appendChild(listEl);

      // Inline rapid-entry add item composer
      if (items.length < 60) {
        const addWrap = document.createElement('div');
        addWrap.className = 'task-subtask-add-inline checklist-add-item-row';

        const plusIcon = document.createElement('span');
        plusIcon.className = 'task-subtask-add-icon';
        plusIcon.setAttribute('aria-hidden', 'true');
        plusIcon.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`;

        const inp = document.createElement('input');
        inp.type = 'text';
        inp.maxLength = 180;
        inp.className = 'task-subtask-inline-input checklist-item-input';
        inp.placeholder = tr('phAddChecklistItem');
        inp.setAttribute('aria-label', `${tr('phAddChecklistItem')} (${cl.title})`);

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'task-subtask-add-btn';
        addBtn.textContent = tr('addTask');
        addBtn.disabled = true;

        inp.addEventListener('input', () => {
          addBtn.disabled = !(inp.value || '').trim();
        });

        const commitItem = () => {
          const val = (inp.value || '').trim().slice(0, 180);
          if (!val) return;
          cl.items = normalizeItems([
            ...items,
            { id: `ci_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, text: val, done: false },
          ]);
          saveLocal();
          render();
          syncToApi(() => apiRequest(`/api/checklists/${encodeURIComponent(cl.id)}`, 'PUT', { items: cl.items }));
          requestAnimationFrame(() => {
            const nextInp = clGridEl?.querySelector(`[data-checklist-id="${CSS.escape(cl.id)}"] .checklist-item-input`);
            nextInp?.focus();
          });
        };

        addBtn.addEventListener('click', commitItem);
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commitItem();
          } else if (e.key === 'Escape') {
            inp.value = '';
            addBtn.disabled = true;
            inp.blur();
          }
        });

        addWrap.append(plusIcon, inp, addBtn);
        card.appendChild(addWrap);
      }

      return card;
    }

    function render() {
      updateSummary();
      if (!clGridEl) return;

      const q = searchQuery.trim().toLowerCase();
      let visible = [...checklistsData];
      visible.sort((a, b) => Number(b.pinned) - Number(a.pinned));

      if (activeFilter === 'active') {
        visible = visible.filter((c) => c.items.length === 0 || c.items.some((i) => !i.done));
      } else if (activeFilter === 'completed') {
        visible = visible.filter((c) => c.items.length > 0 && c.items.every((i) => i.done));
      } else if (activeFilter === 'pinned') {
        visible = visible.filter((c) => c.pinned);
      }

      if (q) {
        visible = visible.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.items.some((i) => i.text.toLowerCase().includes(q))
        );
      }

      clGridEl.innerHTML = '';

      if (visible.length === 0) {
        clEmptyState?.classList.remove('hidden');
        if (clEmptyTitle && clEmptySub) {
          if (checklistsData.length === 0) {
            clEmptyTitle.textContent = tr('checklistsEmptyTitle');
            clEmptySub.textContent = tr('checklistsEmptySub');
          } else {
            clEmptyTitle.textContent = tr('checklistsNoMatchesTitle');
            clEmptySub.textContent = tr('checklistsNoMatchesSub');
          }
        }
        clTemplatesWrap?.classList.toggle('hidden', checklistsData.length > 0);
        return;
      }

      clEmptyState?.classList.add('hidden');
      for (const cl of visible) {
        clGridEl.appendChild(buildChecklistCard(cl));
      }
    }

    // Filter bar
    if (clFilterBar) {
      clFilterBar.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cl-filter]');
        if (!btn) return;
        activeFilter = btn.dataset.clFilter || 'all';
        render();
      });
    }

    // Search
    if (clSearchInput) {
      const syncSearch = () => {
        searchQuery = clSearchInput.value || '';
        clSearchClearBtn?.classList.toggle('hidden', !searchQuery.trim());
        render();
      };
      clSearchInput.addEventListener('input', syncSearch);
      clSearchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && clSearchInput.value) {
          clSearchInput.value = '';
          syncSearch();
        }
      });
    }
    if (clSearchClearBtn) {
      clSearchClearBtn.addEventListener('click', () => {
        if (clSearchInput) clSearchInput.value = '';
        searchQuery = '';
        clSearchClearBtn.classList.add('hidden');
        render();
        clSearchInput?.focus();
      });
    }

    // Color picker
    if (clColorPicker) {
      clColorPicker.addEventListener('click', (e) => {
        const dot = e.target.closest('[data-cl-color]');
        if (!dot) return;
        selectedColor = dot.dataset.clColor || COLORS[0];
        clColorPicker.querySelectorAll('[data-cl-color]').forEach((b) => {
          const act = b.dataset.clColor === selectedColor;
          b.classList.toggle('active', act);
          b.setAttribute('aria-pressed', String(act));
        });
      });
    }

    // Create checklist form
    if (clNewTitleInput && clCreateBtn) {
      clNewTitleInput.addEventListener('input', () => {
        clCreateBtn.disabled = !(clNewTitleInput.value || '').trim();
      });
    }
    if (clCreateForm) {
      clCreateForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = (clNewTitleInput?.value || '').trim();
        if (!title) {
          clNewTitleInput?.focus();
          return;
        }
        const created = createChecklist(title, selectedColor, []);
        if (clNewTitleInput) clNewTitleInput.value = '';
        if (clCreateBtn) clCreateBtn.disabled = true;
        if (created) {
          requestAnimationFrame(() => {
            const inp = clGridEl?.querySelector(`[data-checklist-id="${CSS.escape(created.id)}"] .checklist-item-input`);
            inp?.focus();
          });
        }
      });
    }

    // Starter templates
    if (clTemplatesWrap) {
      const TEMPLATES = {
        groceries: {
          title: 'Groceries',
          color: '#0f766e',
          items: ['Fresh vegetables', 'Eggs & milk', 'Bread & oats', 'Coffee or tea', 'Fruits'],
        },
        travel: {
          title: 'Travel Packing',
          color: '#2563eb',
          items: ['ID / Passport & wallet', 'Phone charger & power bank', 'Clothes & toiletries', 'Headphones', 'Medications'],
        },
        morning: {
          title: 'Morning Launch',
          color: '#d97706',
          items: ['Drink a glass of water', 'Review top 3 priorities', 'Check calendar', 'Clear inbox'],
        },
        launch: {
          title: 'Release Checklist',
          color: '#7c3aed',
          items: ['Run syntax & unit tests', 'Verify mobile layout', 'Check console for errors', 'Push & verify production'],
        },
      };
      clTemplatesWrap.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cl-template]');
        if (!btn) return;
        const tpl = TEMPLATES[btn.dataset.clTemplate];
        if (!tpl) return;
        createChecklist(tpl.title, tpl.color, tpl.items);
      });
    }

    // Keyboard shortcut "/" focuses search when Checklists view is active
    document.addEventListener('keydown', (e) => {
      if (
        isChecklistsViewActive() &&
        (e.key === '/' || e.key === 'n' || e.key === 'N') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        const target = e.key === '/' ? clSearchInput : clNewTitleInput;
        requestAnimationFrame(() => target?.focus());
      }
    });

    let lastExportJson = '';
    let lastExportFilename = 'eraday-checklists.json';

    function buildExportPayload(singleChecklist = null) {
      const dateStr = new Date().toISOString().slice(0, 10);
      const listToExport = singleChecklist ? [singleChecklist] : checklistsData;
      if (singleChecklist) {
        const slug = String(singleChecklist.title || 'checklist')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 40) || 'checklist';
        lastExportFilename = `eraday-${slug}-${dateStr}.json`;
      } else {
        lastExportFilename = `eraday-checklists-${dateStr}.json`;
      }
      const payload = {
        type: 'eraday-checklists',
        version: 1,
        exportedAt: new Date().toISOString(),
        checklists: listToExport.map((c) => ({
          title: c.title,
          color: c.color,
          pinned: Boolean(c.pinned),
          items: normalizeItems(c.items).map((it) => ({ text: it.text, done: Boolean(it.done) })),
        })),
      };
      lastExportJson = JSON.stringify(payload, null, 2);
      return lastExportJson;
    }

    let lastExportTitle = 'Eraday Checklists';

    function openExportModal(singleChecklist = null) {
      if (!singleChecklist && !checklistsData.length) {
        showToast(tr('clExportEmptyToast') || 'No checklists to export');
        return;
      }
      buildExportPayload(singleChecklist);
      lastExportTitle = singleChecklist ? singleChecklist.title : 'Eraday Checklists';
      if (clExportModalTitle) {
        clExportModalTitle.textContent = singleChecklist
          ? `${tr('clShareBtn') || 'Share'}: ${singleChecklist.title}`
          : (tr('clShareModalTitle') || 'Share Checklists');
      }
      if (clShareJsonBtn) {
        const capShare = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
        const canShareText =
          Boolean(capShare && typeof capShare.share === 'function') ||
          Boolean(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
        clShareJsonBtn.classList.toggle('hidden', !canShareText);
      }
      if (clDownloadJsonBtn) {
        clDownloadJsonBtn.classList.toggle('hidden', document.body.classList.contains('is-mobile-apk'));
      }
      if (clExportModal) clExportModal.classList.remove('hidden');
    }

    function closeExportModal() {
      if (clExportModal) clExportModal.classList.add('hidden');
    }

    function openImportModal() {
      if (clImportTextarea) clImportTextarea.value = '';
      if (clImportModal) {
        clImportModal.classList.remove('hidden');
        requestAnimationFrame(() => clImportTextarea?.focus());
      }
    }

    function closeImportModal() {
      if (clImportModal) clImportModal.classList.add('hidden');
    }

    async function copyExportedJson() {
      if (!lastExportJson) return;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(lastExportJson);
          showToast(tr('clCopiedToast') || 'Checklists JSON copied to clipboard');
          closeExportModal();
          return;
        }
      } catch { /* fallback below */ }
      try {
        const tmp = document.createElement('textarea');
        tmp.value = lastExportJson;
        tmp.setAttribute('readonly', '');
        tmp.style.position = 'fixed';
        tmp.style.top = '-9999px';
        tmp.style.opacity = '0';
        document.body.appendChild(tmp);
        tmp.focus();
        tmp.select();
        document.execCommand('copy');
        tmp.remove();
        showToast(tr('clCopiedToast') || 'Checklists JSON copied to clipboard');
        closeExportModal();
      } catch {
        showToast(tr('clExportFailedToast') || 'Could not copy checklists');
      }
    }

    async function shareExportedJson() {
      if (!lastExportJson) return;
      const capShare = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
      if (capShare && typeof capShare.share === 'function') {
        try {
          await capShare.share({
            title: lastExportTitle,
            text: lastExportJson,
            dialogTitle: lastExportTitle,
          });
          closeExportModal();
          return;
        } catch (err) {
          const msg = String(err?.message || '').toLowerCase();
          if (msg.includes('cancel') || err?.name === 'AbortError') return;
          showToast(tr('clExportFailedToast') || 'Could not share checklists');
          return;
        }
      }
      if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return;
      try {
        await navigator.share({
          title: lastExportTitle,
          text: lastExportJson,
        });
        closeExportModal();
      } catch (err) {
        if (err && err.name !== 'AbortError') {
          showToast(tr('clExportFailedToast') || 'Could not share checklists');
        }
      }
    }

    function downloadExportedJson() {
      if (!lastExportJson) return;
      try {
        const blob = new Blob([lastExportJson], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = lastExportFilename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(tr('clExportedToast') || 'Checklists exported');
      } catch {
        showToast(tr('clExportFailedToast') || 'Could not export checklists');
      }
    }

    function importChecklistsFromText(rawText) {
      let parsed;
      try {
        parsed = JSON.parse(String(rawText || '').trim());
      } catch {
        showToast(tr('clImportInvalidToast') || 'Invalid checklist JSON file');
        return false;
      }

      let incoming = [];
      if (Array.isArray(parsed)) {
        incoming = parsed;
      } else if (parsed && Array.isArray(parsed.checklists)) {
        incoming = parsed.checklists;
      } else if (parsed && typeof parsed === 'object' && parsed.title) {
        incoming = [parsed];
      }

      const importedEntries = [];
      const baseTs = Date.now();
      for (let i = 0; i < incoming.length; i++) {
        const raw = incoming[i];
        if (!raw || typeof raw !== 'object') continue;
        const title = String(raw.title || '').trim().slice(0, 140);
        if (!title) continue;
        const rawItems = Array.isArray(raw.items) ? raw.items : [];
        const items = normalizeItems(
          rawItems.map((it, idx) =>
            typeof it === 'string'
              ? { id: `ci_${baseTs}_${i}_${idx}`, text: it, done: false }
              : { id: `ci_${baseTs}_${i}_${idx}`, text: it?.text || '', done: Boolean(it?.done) }
          )
        );
        const entry = {
          id: `cl_${baseTs}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          color: COLORS.includes(raw.color) ? raw.color : COLORS[0],
          pinned: Boolean(raw.pinned),
          items,
          createdAt: new Date().toISOString(),
        };
        importedEntries.push(entry);
      }

      if (!importedEntries.length) {
        showToast(tr('clImportInvalidToast') || 'No valid checklists found in JSON');
        return false;
      }

      checklistsData = [...importedEntries, ...checklistsData];
      saveLocal();
      if (activeFilter === 'completed') activeFilter = 'all';
      render();
      for (const entry of importedEntries) {
        syncToApi(() => apiRequest('/api/checklists', 'POST', entry));
      }
      showToast(tr('clImportedToast', { count: trNum(importedEntries.length) }) || `Imported ${importedEntries.length} checklist(s)`);
      return true;
    }

    if (settingsExportClBtn) settingsExportClBtn.addEventListener('click', () => openExportModal(null));
    if (closeClExportModalBtn) closeClExportModalBtn.addEventListener('click', closeExportModal);
    if (clExportModal) {
      clExportModal.addEventListener('click', (e) => {
        if (e.target === clExportModal) closeExportModal();
      });
    }
    if (clCopyJsonBtn) clCopyJsonBtn.addEventListener('click', copyExportedJson);
    if (clShareJsonBtn) clShareJsonBtn.addEventListener('click', shareExportedJson);
    if (clDownloadJsonBtn) clDownloadJsonBtn.addEventListener('click', downloadExportedJson);

    if (clImportBtn) clImportBtn.addEventListener('click', openImportModal);
    if (settingsImportClBtn) settingsImportClBtn.addEventListener('click', openImportModal);
    if (closeClImportModalBtn) closeClImportModalBtn.addEventListener('click', closeImportModal);
    if (clImportModal) {
      clImportModal.addEventListener('click', (e) => {
        if (e.target === clImportModal) closeImportModal();
      });
    }
    if (clPickImportFileBtn && clImportInput) {
      clPickImportFileBtn.addEventListener('click', () => clImportInput.click());
    }
    if (clConfirmImportBtn && clImportTextarea) {
      clConfirmImportBtn.addEventListener('click', () => {
        if (importChecklistsFromText(clImportTextarea.value)) {
          closeImportModal();
        }
      });
    }
    if (clImportInput) {
      clImportInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          if (importChecklistsFromText(reader.result)) {
            closeImportModal();
          }
          clImportInput.value = '';
        };
        reader.onerror = () => {
          showToast(tr('clImportInvalidToast') || 'Could not read file');
          clImportInput.value = '';
        };
        reader.readAsText(file);
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllCardMenus();
        closeExportModal();
        closeImportModal();
      }
    });

    return { loadFromApi, render, exportChecklists: openExportModal };
  }

  window.CadenceChecklists = { init };
})();
