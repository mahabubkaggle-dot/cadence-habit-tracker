(() => {
  'use strict';

  const STORAGE_KEY = 'eraday_reminders_v1';
  const CHANNEL_ID = 'eraday_reminders';
  const HABIT_NOTIF_ID = 10001;
  const TEST_NOTIF_ID = 99999;
  const ROUTINE_ID_BASE = 20000;
  const MAX_ROUTINE_ALARMS = 50;

  const DEFAULT_SETTINGS = {
    enabled: false,
    routineEnabled: true,
    routineLeadMins: 0,
    habitEnabled: true,
    habitTime: '21:00',
  };

  function getNativePlugin() {
    try {
      const cap = window.Capacitor;
      if (!cap) return null;
      const isNative = typeof cap.isNativePlatform === 'function' ? cap.isNativePlatform() : Boolean(window.CADENCE_OFFLINE_APK);
      if (!isNative) return null;
      return cap.Plugins && cap.Plugins.LocalNotifications ? cap.Plugins.LocalNotifications : null;
    } catch {
      return null;
    }
  }

  function sanitizeTime(raw, fallback = '21:00') {
    const s = String(raw || '').trim();
    if (!/^\d{2}:\d{2}$/.test(s)) return fallback;
    const [h, m] = s.split(':').map(Number);
    if (h < 0 || h > 23 || m < 0 || m > 59) return fallback;
    return s;
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      const lead = Number(parsed?.routineLeadMins);
      return {
        enabled: Boolean(parsed?.enabled),
        routineEnabled: parsed?.routineEnabled !== false,
        routineLeadMins: [0, 5, 10].includes(lead) ? lead : 0,
        habitEnabled: parsed?.habitEnabled !== false,
        habitTime: sanitizeTime(parsed?.habitTime, '21:00'),
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }

  function parseHHMM(hhmm) {
    const clean = sanitizeTime(hhmm, '08:00');
    const [hour, minute] = clean.split(':').map(Number);
    return { hour, minute };
  }

  function format12h(hhmm) {
    const { hour, minute } = parseHHMM(hhmm);
    const period = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 || 12;
    return `${h12}:${String(minute).padStart(2, '0')} ${period}`;
  }

  function init(deps = {}) {
    const {
      tr = (k) => k,
      showToast = () => {},
      getRoutineBlocks = () => [],
      onNavigate = () => {},
    } = deps;

    let settings = loadSettings();
    let syncTimer = null;
    let webTicker = null;
    let lastWebFiredKeys = new Set();
    let channelReady = false;

    // DOM references (Settings panel + Routine header bell)
    const enabledToggle = document.getElementById('notifEnabledToggle');
    const detailsWrap = document.getElementById('notifDetailsWrap');
    const routineToggle = document.getElementById('notifRoutineToggle');
    const leadSelect = document.getElementById('notifLeadSelect');
    const habitToggle = document.getElementById('notifHabitToggle');
    const habitTimeInput = document.getElementById('notifHabitTimeInput');
    const sendTestBtn = document.getElementById('sendTestNotifBtn');
    const statusBadge = document.getElementById('notifStatusBadge');
    const routineBellBtn = document.getElementById('routineBellBtn');

    function isNative() {
      return Boolean(getNativePlugin());
    }

    async function ensureChannel() {
      const plugin = getNativePlugin();
      if (!plugin || channelReady) return;
      try {
        if (typeof plugin.createChannel === 'function') {
          await plugin.createChannel({
            id: CHANNEL_ID,
            name: 'Eraday Reminders',
            description: 'Daily routine blocks and habit check-in reminders',
            importance: 4,
            visibility: 1,
            vibration: true,
          });
        }
        channelReady = true;
      } catch {
        // Channel creation may be unsupported on older/non-Android platforms
      }
    }

    async function requestPermission() {
      const plugin = getNativePlugin();
      if (plugin) {
        try {
          const current = await plugin.checkPermissions();
          if (current?.display === 'granted') return true;
          const res = await plugin.requestPermissions();
          return res?.display === 'granted';
        } catch {
          return false;
        }
      }

      if (typeof window.Notification === 'undefined') return false;
      if (Notification.permission === 'granted') return true;
      if (Notification.permission === 'denied') return false;
      try {
        const result = await Notification.requestPermission();
        return result === 'granted';
      } catch {
        return false;
      }
    }

    function buildRoutineNotifications() {
      const blocks = Array.isArray(getRoutineBlocks()) ? getRoutineBlocks() : [];
      const leadMins = Number(settings.routineLeadMins) || 0;
      const list = [];
      let counter = 0;

      for (const block of blocks) {
        if (!block || !block.title || !block.startTime) continue;
        const days = Array.isArray(block.days) && block.days.length ? block.days : [0, 1, 2, 3, 4, 5, 6];
        const { hour: startH, minute: startM } = parseHHMM(block.startTime);
        const rawTotal = startH * 60 + startM - leadMins;

        let adjustedMins = rawTotal;
        let dayShift = 0;
        if (adjustedMins < 0) {
          adjustedMins += 1440;
          dayShift = -1;
        }
        const fireHour = Math.floor(adjustedMins / 60) % 24;
        const fireMinute = adjustedMins % 60;

        const timeLabel = block.endTime
          ? `${format12h(block.startTime)} – ${format12h(block.endTime)}`
          : format12h(block.startTime);

        const body = leadMins > 0
          ? tr('notifRoutineLeadBody', { mins: leadMins, time: timeLabel })
          : (block.note || tr('notifRoutineStartBody', { time: timeLabel }));

        for (const d of days) {
          if (counter >= MAX_ROUTINE_ALARMS) break;
          const jsDay = (Number(d) + dayShift + 7) % 7;
          // Capacitor Android LocalNotifications uses 1 = Sunday .. 7 = Saturday
          const capacitorWeekday = jsDay + 1;
          const id = ROUTINE_ID_BASE + counter;
          counter += 1;

          list.push({
            id,
            title: block.title,
            body,
            channelId: CHANNEL_ID,
            schedule: {
              on: {
                weekday: capacitorWeekday,
                hour: fireHour,
                minute: fireMinute,
              },
              repeats: true,
              allowWhileIdle: true,
            },
            extra: {
              targetView: 'routine',
              blockId: block.id || '',
            },
          });
        }
        if (counter >= MAX_ROUTINE_ALARMS) break;
      }

      return list;
    }

    async function syncAllSchedules() {
      const plugin = getNativePlugin();
      if (!plugin) {
        updateUi();
        return;
      }

      try {
        await ensureChannel();

        // Cancel all previously scheduled Eraday reminders to prevent stale/ghost alarms
        const pending = await plugin.getPending();
        const pendingList = Array.isArray(pending?.notifications) ? pending.notifications : [];
        const toCancel = pendingList
          .filter((n) => n && n.id !== TEST_NOTIF_ID)
          .map((n) => ({ id: n.id }));

        if (toCancel.length) {
          await plugin.cancel({ notifications: toCancel });
        }

        if (!settings.enabled) {
          updateUi();
          return;
        }

        const perms = await plugin.checkPermissions();
        if (perms?.display !== 'granted') {
          updateUi();
          return;
        }

        const notifications = [];

        if (settings.habitEnabled) {
          const { hour, minute } = parseHHMM(settings.habitTime);
          notifications.push({
            id: HABIT_NOTIF_ID,
            title: tr('notifHabitTitle') || 'Daily Habit Check-in',
            body: tr('notifHabitBody') || 'Take a minute to log your habits and keep your streak alive.',
            channelId: CHANNEL_ID,
            schedule: {
              on: { hour, minute },
              repeats: true,
              allowWhileIdle: true,
            },
            extra: {
              targetView: 'habits',
            },
          });
        }

        if (settings.routineEnabled) {
          notifications.push(...buildRoutineNotifications());
        }

        if (notifications.length) {
          await plugin.schedule({ notifications });
        }
      } catch (err) {
        console.warn('Reminder sync warning:', err?.message || err);
      }
      updateUi();
    }

    function scheduleDebouncedSync() {
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        syncAllSchedules();
      }, 350);
    }

    async function sendTestNotification() {
      const granted = await requestPermission();
      if (!granted) {
        showToast(tr('notifPermissionDenied') || 'Notification permission was denied.');
        return;
      }

      const plugin = getNativePlugin();
      if (plugin) {
        try {
          await ensureChannel();
          await plugin.schedule({
            notifications: [
              {
                id: TEST_NOTIF_ID,
                title: tr('notifTestTitle') || 'Eraday Reminders Active',
                body: tr('notifTestBody') || 'You will receive alerts for your daily routine and habit check-ins.',
                channelId: CHANNEL_ID,
                schedule: {
                  at: new Date(Date.now() + 2000),
                  allowWhileIdle: true,
                },
                extra: { targetView: 'routine' },
              },
            ],
          });
          showToast(tr('notifTestScheduled') || 'Test notification arriving in 2 seconds...');
          return;
        } catch {
          showToast(tr('notifTestFailed') || 'Could not schedule test notification.');
          return;
        }
      }

      if (typeof window.Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification(tr('notifTestTitle') || 'Eraday Reminders Active', {
            body: tr('notifTestBody') || 'You will receive alerts for your daily routine and habit check-ins.',
            icon: '/assets/icon-192.png?v=2',
          });
          showToast(tr('notifTestSent') || 'Test notification sent.');
        } catch {
          showToast(tr('notifTestFailed') || 'Could not display browser notification.');
        }
      } else {
        showToast(tr('notifUnsupported') || 'Notifications are not supported in this browser.');
      }
    }

    function runWebFallbackTick() {
      if (isNative() || !settings.enabled) return;
      if (typeof window.Notification === 'undefined' || Notification.permission !== 'granted') return;

      const now = new Date();
      const day = now.getDay();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const nowKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${hh}:${mm}`;

      // Keep set small
      if (lastWebFiredKeys.size > 40) lastWebFiredKeys.clear();

      if (settings.habitEnabled && settings.habitTime === `${hh}:${mm}`) {
        const key = `habit:${nowKey}`;
        if (!lastWebFiredKeys.has(key)) {
          lastWebFiredKeys.add(key);
          try {
            new Notification(tr('notifHabitTitle') || 'Daily Habit Check-in', {
              body: tr('notifHabitBody') || 'Take a minute to log your habits and keep your streak alive.',
              icon: '/assets/icon-192.png?v=2',
            });
          } catch { /* ignore */ }
        }
      }

      if (settings.routineEnabled) {
        const nowMins = now.getHours() * 60 + now.getMinutes();
        const leadMins = Number(settings.routineLeadMins) || 0;
        const blocks = Array.isArray(getRoutineBlocks()) ? getRoutineBlocks() : [];
        for (const block of blocks) {
          if (!block || !block.title || !block.startTime) continue;
          const days = Array.isArray(block.days) && block.days.length ? block.days : [0, 1, 2, 3, 4, 5, 6];
          const { hour, minute } = parseHHMM(block.startTime);
          let targetMins = hour * 60 + minute - leadMins;
          let targetDay = day;
          if (targetMins < 0) {
            targetMins += 1440;
            targetDay = (day + 1) % 7;
          }
          if (!days.includes(targetDay)) continue;
          if (targetMins !== nowMins) continue;
          const key = `rt:${block.id}:${nowKey}`;
          if (lastWebFiredKeys.has(key)) continue;
          lastWebFiredKeys.add(key);
          try {
            new Notification(block.title, {
              body: block.note || `${format12h(block.startTime)}`,
              icon: '/assets/icon-192.png?v=2',
            });
          } catch { /* ignore */ }
        }
      }
    }

    function updateUi() {
      if (enabledToggle) enabledToggle.checked = settings.enabled;
      if (detailsWrap) detailsWrap.classList.toggle('hidden', !settings.enabled);
      if (routineToggle) routineToggle.checked = settings.routineEnabled;
      if (leadSelect) leadSelect.value = String(settings.routineLeadMins);
      if (habitToggle) habitToggle.checked = settings.habitEnabled;
      if (habitTimeInput) habitTimeInput.value = settings.habitTime;

      if (statusBadge) {
        statusBadge.textContent = settings.enabled
          ? (tr('notifStatusOn') || 'Active')
          : (tr('notifStatusOff') || 'Off');
        statusBadge.classList.toggle('active', settings.enabled);
      }

      if (routineBellBtn) {
        const bellActive = settings.enabled && settings.routineEnabled;
        routineBellBtn.classList.toggle('active', bellActive);
        routineBellBtn.setAttribute('aria-pressed', String(bellActive));
        routineBellBtn.title = bellActive
          ? (tr('notifBellActiveTitle') || 'Routine reminders ON (tap to disable)')
          : (tr('notifBellOffTitle') || 'Enable routine reminders');
      }
    }

    async function setEnabled(nextEnabled) {
      if (nextEnabled) {
        const granted = await requestPermission();
        if (!granted) {
          settings.enabled = false;
          saveSettings(settings);
          updateUi();
          showToast(tr('notifPermissionDenied') || 'Notification permission was denied.');
          return false;
        }
      }
      settings.enabled = Boolean(nextEnabled);
      saveSettings(settings);
      updateUi();
      await syncAllSchedules();
      showToast(
        settings.enabled
          ? (tr('notifEnabledToast') || 'Reminders enabled!')
          : (tr('notifDisabledToast') || 'Reminders turned off.')
      );
      return settings.enabled;
    }

    async function toggleRoutineBell() {
      if (!settings.enabled) {
        settings.routineEnabled = true;
        await setEnabled(true);
        return;
      }
      if (settings.routineEnabled) {
        settings.routineEnabled = false;
        if (!settings.habitEnabled) settings.enabled = false;
        saveSettings(settings);
        updateUi();
        await syncAllSchedules();
        showToast(tr('notifRoutineOffToast') || 'Routine alerts paused.');
      } else {
        settings.routineEnabled = true;
        saveSettings(settings);
        updateUi();
        await syncAllSchedules();
        showToast(tr('notifRoutineOnToast') || 'Routine alerts enabled!');
      }
    }

    // Bind Settings controls
    if (enabledToggle) {
      enabledToggle.addEventListener('change', () => {
        setEnabled(enabledToggle.checked);
      });
    }

    if (routineToggle) {
      routineToggle.addEventListener('change', () => {
        settings.routineEnabled = routineToggle.checked;
        saveSettings(settings);
        updateUi();
        scheduleDebouncedSync();
      });
    }

    if (leadSelect) {
      leadSelect.addEventListener('change', () => {
        const v = Number(leadSelect.value);
        settings.routineLeadMins = [0, 5, 10].includes(v) ? v : 0;
        saveSettings(settings);
        scheduleDebouncedSync();
      });
    }

    if (habitToggle) {
      habitToggle.addEventListener('change', () => {
        settings.habitEnabled = habitToggle.checked;
        saveSettings(settings);
        updateUi();
        scheduleDebouncedSync();
      });
    }

    if (habitTimeInput) {
      habitTimeInput.addEventListener('change', () => {
        settings.habitTime = sanitizeTime(habitTimeInput.value, '21:00');
        saveSettings(settings);
        scheduleDebouncedSync();
      });
    }

    if (sendTestBtn) {
      sendTestBtn.addEventListener('click', () => {
        sendTestNotification();
      });
    }

    if (routineBellBtn) {
      routineBellBtn.addEventListener('click', () => {
        toggleRoutineBell();
      });
    }

    // Native notification tap routing
    const plugin = getNativePlugin();
    if (plugin && typeof plugin.addListener === 'function') {
      try {
        const listenerHandle = plugin.addListener('localNotificationActionPerformed', (event) => {
          const target = event?.notification?.extra?.targetView;
          if (target === 'routine' || target === 'habits') {
            onNavigate(target);
          }
        });
        if (listenerHandle && typeof listenerHandle.catch === 'function') {
          listenerHandle.catch(() => {});
        }
      } catch { /* ignore native listener setup error */ }
    }

    // Web fallback minute ticker
    webTicker = setInterval(runWebFallbackTick, 30000);

    updateUi();
    if (settings.enabled) {
      scheduleDebouncedSync();
    }

    return {
      syncAllSchedules: scheduleDebouncedSync,
      sendTestNotification,
      setEnabled,
      updateUi,
      getSettings: () => ({ ...settings }),
      destroy: () => {
        clearTimeout(syncTimer);
        clearInterval(webTicker);
      },
    };
  }

  window.EradayReminders = { init };
})();
