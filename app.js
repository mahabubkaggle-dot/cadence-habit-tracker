(() => {
  const STORAGE_KEY = 'cadence_habit_tracker_v1';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 35;

  function tr(key, vars) {
    return window.CadenceI18n ? window.CadenceI18n.t(key, vars) : key;
  }

  function trCat(cat) {
    return window.CadenceI18n ? window.CadenceI18n.tCategory(cat) : cat;
  }

  function trNum(val) {
    return window.CadenceI18n ? window.CadenceI18n.n(val) : String(val);
  }

  function getLangCode() {
    return window.CadenceI18n ? window.CadenceI18n.getLang() : 'en';
  }

  const ICONS = {
    activity: {
      label: 'Movement',
      paths: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    },
    book: {
      label: 'Reading',
      paths: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    },
    droplet: {
      label: 'Hydration',
      paths: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
    },
    wind: {
      label: 'Mindfulness',
      paths: '<path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/>',
    },
    pen: {
      label: 'Writing',
      paths: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    },
    code: {
      label: 'Focus',
      paths: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    },
    utensils: {
      label: 'Nutrition',
      paths: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    },
    moon: {
      label: 'Sleep',
      paths: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    },
    music: {
      label: 'Creative',
      paths: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    },
    sprout: {
      label: 'Growth',
      paths: '<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>',
    },
  };

  const LEGACY_EMOJI_TO_ICON = {
    '🏃': 'activity',
    '📚': 'book',
    '💧': 'droplet',
    '🧘': 'wind',
    '✍️': 'pen',
    '💻': 'code',
    '🥗': 'utensils',
    '😴': 'moon',
    '🎸': 'music',
    '🌱': 'sprout',
  };

  const FLAME_ICON_PATHS = '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>';

  function resolveIconKey(habit) {
    if (habit.icon && ICONS[habit.icon]) return habit.icon;
    if (habit.emoji && LEGACY_EMOJI_TO_ICON[habit.emoji]) return LEGACY_EMOJI_TO_ICON[habit.emoji];
    return 'activity';
  }

  function renderIconSvg(iconKey, size = 16) {
    const def = ICONS[iconKey] || ICONS.activity;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${def.paths}</svg>`;
  }

  function renderFlameSvg(size = 13) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FLAME_ICON_PATHS}</svg>`;
  }

  // Date helpers (local timezone YYYY-MM-DD)
  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function fromDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(key, delta) {
    const dt = fromDateKey(key);
    dt.setDate(dt.getDate() + delta);
    return toDateKey(dt);
  }

  function formatDateLabel(key) {
    const today = toDateKey(new Date());
    const yesterday = addDays(today, -1);
    const tomorrow = addDays(today, 1);
    const dt = fromDateKey(key);
    const locale = getLangCode() === 'bn' ? 'bn-BD' : undefined;
    const formatted = dt.toLocaleDateString(locale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    if (key === today) return `${tr('today')} · ${formatted}`;
    if (key === yesterday) return `${tr('yesterday')} · ${formatted}`;
    if (key === tomorrow) return `${tr('tomorrow')} · ${formatted}`;
    return formatted;
  }

  function createSeedState() {
    const today = toDateKey(new Date());
    const d1 = addDays(today, -1);
    const d2 = addDays(today, -2);
    const d3 = addDays(today, -3);

    return {
      theme: 'light',
      habits: [
        {
          id: 'h_walk',
          name: 'Morning Movement',
          category: 'Health',
          goal: '25 mins',
          icon: 'activity',
          color: '#0f766e',
          createdAt: d3,
        },
        {
          id: 'h_read',
          name: 'Deep Reading',
          category: 'Learning',
          goal: '20 pages',
          icon: 'book',
          color: '#2563eb',
          createdAt: d3,
        },
        {
          id: 'h_water',
          name: 'Hydrate Well',
          category: 'Health',
          goal: '2.5 liters',
          icon: 'droplet',
          color: '#0891b2',
          createdAt: d3,
        },
        {
          id: 'h_mindful',
          name: 'Evening Unwind',
          category: 'Mindfulness',
          goal: '10 mins screen-free',
          icon: 'wind',
          color: '#7c3aed',
          createdAt: d3,
        },
      ],
      // logs[dateKey] = { completed: { [habitId]: true }, notes: { [habitId]: string }, journal: string, mood: string }
      logs: {
        [d3]: {
          completed: { h_walk: true, h_read: true, h_water: true },
          notes: { h_walk: 'Brisk 25-minute neighborhood walk before coffee.' },
          journal: 'Good momentum getting back into a morning routine.',
          mood: 'good',
        },
        [d2]: {
          completed: { h_walk: true, h_read: true, h_water: true, h_mindful: true },
          notes: { h_read: 'Finished two chapters without checking my phone.' },
          journal: 'Hit all four habits today — felt noticeably calmer at night.',
          mood: 'great',
        },
        [d1]: {
          completed: { h_walk: true, h_water: true, h_mindful: true },
          notes: { h_walk: 'Quick stretch + 20 min walk in the afternoon.' },
          journal: 'Busy evening so skipped reading, will pick it back up today.',
          mood: 'steady',
        },
      },
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createSeedState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.habits)) return createSeedState();
      return {
        theme: parsed.theme || 'light',
        habits: parsed.habits,
        logs: parsed.logs || {},
      };
    } catch {
      return createSeedState();
    }
  }

  let state = loadState();
  let useApi = false;
  let currentUser = null;
  let authMode = 'login';
  let activeView = 'habits';
  let adminTab = 'users';
  let settingsTab = 'profile';
  let adminOverview = null;
  let adminAuditLogs = [];
  let selectedDate = toDateKey(new Date());
  let selectedCategory = 'All';
  let openNoteHabitId = null;
  let toastTimer = null;
  let journalSaveTimer = null;
  const noteSaveTimers = new Map();

  // Auth & Admin DOM refs
  const authView = document.getElementById('authView');
  const appView = document.getElementById('appView');
  const loginPromoCanvas = document.getElementById('loginPromoCanvas');
  let loginPromoPlayer = null;
  const authUserLogo = document.getElementById('authUserLogo');
  const authAdminLogo = document.getElementById('authAdminLogo');
  const authBrandTitle = document.getElementById('authBrandTitle');
  const authBrandSub = document.getElementById('authBrandSub');
  const authTabs = document.getElementById('authTabs');
  const authPortalSwitch = document.getElementById('authPortalSwitch');
  const portalSwitchLink = document.getElementById('portalSwitchLink');
  const authUsernameLabel = document.getElementById('authUsernameLabel');
  const authEmailGroup = document.getElementById('authEmailGroup');
  const authEmailInput = document.getElementById('authEmailInput');
  const authConfirmPasswordGroup = document.getElementById('authConfirmPasswordGroup');
  const authConfirmPasswordInput = document.getElementById('authConfirmPasswordInput');
  const forgotPasswordBtn = document.getElementById('forgotPasswordBtn');
  const forgotPasswordForm = document.getElementById('forgotPasswordForm');
  const forgotIdentifierInput = document.getElementById('forgotIdentifierInput');
  const forgotSuccessBox = document.getElementById('forgotSuccessBox');
  const forgotSuccessText = document.getElementById('forgotSuccessText');
  const forgotDevBox = document.getElementById('forgotDevBox');
  const forgotDevLink = document.getElementById('forgotDevLink');
  const forgotSubmitBtn = document.getElementById('forgotSubmitBtn');
  const backToLoginBtn = document.getElementById('backToLoginBtn');
  const resetPasswordView = document.getElementById('resetPasswordView');
  const resetPasswordSub = document.getElementById('resetPasswordSub');
  const resetPasswordUserBadge = document.getElementById('resetPasswordUserBadge');
  const resetPasswordError = document.getElementById('resetPasswordError');
  const resetPasswordForm = document.getElementById('resetPasswordForm');
  const resetNewPwInput = document.getElementById('resetNewPwInput');
  const resetConfirmPwInput = document.getElementById('resetConfirmPwInput');
  const resetSubmitBtn = document.getElementById('resetSubmitBtn');
  const resetBackToLoginBtn = document.getElementById('resetBackToLoginBtn');
  const verifyEmailNotice = document.getElementById('verifyEmailNotice');
  const verifyNoticeText = document.getElementById('verifyNoticeText');
  const verifyDevBox = document.getElementById('verifyDevBox');
  const verifyDevLink = document.getElementById('verifyDevLink');
  const resendVerifyBtn = document.getElementById('resendVerifyBtn');
  const verifyBackToLoginBtn = document.getElementById('verifyBackToLoginBtn');
  const verifyEmailView = document.getElementById('verifyEmailView');
  const verifyEmailSub = document.getElementById('verifyEmailSub');
  const verifyEmailError = document.getElementById('verifyEmailError');
  const verifyViewBackBtn = document.getElementById('verifyViewBackBtn');
  const profileEmailInput = document.getElementById('profileEmailInput');
  let activeResetToken = '';
  let pendingVerifyIdentifier = '';
  const appBrandSub = document.getElementById('appBrandSub');
  const loginTabBtn = document.getElementById('loginTabBtn');
  const registerTabBtn = document.getElementById('registerTabBtn');
  const authError = document.getElementById('authError');
  const authForm = document.getElementById('authForm');
  const authUsernameInput = document.getElementById('authUsernameInput');
  const authDisplayNameGroup = document.getElementById('authDisplayNameGroup');
  const authDisplayNameInput = document.getElementById('authDisplayNameInput');
  const authPasswordInput = document.getElementById('authPasswordInput');
  const authSubmitBtn = document.getElementById('authSubmitBtn');
  const authHintText = document.getElementById('authHintText');

  const forcePasswordView = document.getElementById('forcePasswordView');
  const forcePasswordError = document.getElementById('forcePasswordError');
  const forcePasswordForm = document.getElementById('forcePasswordForm');
  const currentPasswordInput = document.getElementById('currentPasswordInput');
  const newPasswordInput = document.getElementById('newPasswordInput');
  const confirmPasswordInput = document.getElementById('confirmPasswordInput');
  const forcePasswordSubmitBtn = document.getElementById('forcePasswordSubmitBtn');
  const forcePasswordLogoutBtn = document.getElementById('forcePasswordLogoutBtn');

  const dateNavGroup = document.getElementById('dateNavGroup');
  const adminViewToggleBtn = document.getElementById('adminViewToggleBtn');
  const adminViewToggleLabel = document.getElementById('adminViewToggleLabel');
  const userMenuGroup = document.getElementById('userMenuGroup');
  const profileMenuBtn = document.getElementById('profileMenuBtn');
  const profileDropdown = document.getElementById('profileDropdown');
  const userAvatarInitials = document.getElementById('userAvatarInitials');
  const userDisplayName = document.getElementById('userDisplayName');
  const userRoleBadge = document.getElementById('userRoleBadge');
  const dropdownDisplayName = document.getElementById('dropdownDisplayName');
  const dropdownUsername = document.getElementById('dropdownUsername');
  const openSettingsMenuBtn = document.getElementById('openSettingsMenuBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const habitWorkspace = document.getElementById('habitWorkspace');

  const settingsPage = document.getElementById('settingsPage');
  const settingsBackBtn = document.getElementById('settingsBackBtn');
  const settingsBackLabel = document.getElementById('settingsBackLabel');
  const settingsProfileTabBtn = document.getElementById('settingsProfileTabBtn');
  const settingsSecurityTabBtn = document.getElementById('settingsSecurityTabBtn');
  const settingsNotifTabBtn = document.getElementById('settingsNotifTabBtn');
  const settingsDataTabBtn = document.getElementById('settingsDataTabBtn');
  const settingsAboutTabBtn = document.getElementById('settingsAboutTabBtn');
  const settingsProfilePanel = document.getElementById('settingsProfilePanel');
  const settingsSecurityPanel = document.getElementById('settingsSecurityPanel');
  const settingsNotifPanel = document.getElementById('settingsNotifPanel');
  const settingsDataPanel = document.getElementById('settingsDataPanel');
  const settingsAboutPanel = document.getElementById('settingsAboutPanel');
  const settingsAvatarTrigger = document.getElementById('settingsAvatarTrigger');
  const settingsAvatarLarge = document.getElementById('settingsAvatarLarge');
  const uploadAvatarBtn = document.getElementById('uploadAvatarBtn');
  const uploadAvatarLabel = document.getElementById('uploadAvatarLabel');
  const adjustAvatarBtn = document.getElementById('adjustAvatarBtn');
  const removeAvatarBtn = document.getElementById('removeAvatarBtn');
  const avatarFileInput = document.getElementById('avatarFileInput');
  const avatarCropModalBackdrop = document.getElementById('avatarCropModalBackdrop');
  const closeAvatarCropBtn = document.getElementById('closeAvatarCropBtn');
  const cancelAvatarCropBtn = document.getElementById('cancelAvatarCropBtn');
  const resetAvatarCropBtn = document.getElementById('resetAvatarCropBtn');
  const applyAvatarCropBtn = document.getElementById('applyAvatarCropBtn');
  const avatarCropCanvas = document.getElementById('avatarCropCanvas');
  const cropZoomOutBtn = document.getElementById('cropZoomOutBtn');
  const cropZoomInBtn = document.getElementById('cropZoomInBtn');
  const cropZoomSlider = document.getElementById('cropZoomSlider');
  const cropZoomReadout = document.getElementById('cropZoomReadout');
  let pendingAvatarUrl = undefined;
  let cachedAvatarImg = null;
  let cachedAvatarSrc = '';
  let cropState = {
    img: null,
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
  };

  const profileModalError = document.getElementById('profileModalError');
  const profileForm = document.getElementById('profileForm');
  const profileUsernameReadonly = document.getElementById('profileUsernameReadonly');
  const profileDisplayNameInput = document.getElementById('profileDisplayNameInput');

  const changePwModalError = document.getElementById('changePwModalError');
  const changePwModalForm = document.getElementById('changePwModalForm');
  const modalCurrentPwInput = document.getElementById('modalCurrentPwInput');
  const modalNewPwInput = document.getElementById('modalNewPwInput');
  const modalConfirmPwInput = document.getElementById('modalConfirmPwInput');

  const adminDashboard = document.getElementById('adminDashboard');
  const adminUserSearch = document.getElementById('adminUserSearch');
  const adminAddUserBtn = document.getElementById('adminAddUserBtn');
  const adminTotalUsers = document.getElementById('adminTotalUsers');
  const adminAdminsCount = document.getElementById('adminAdminsCount');
  const adminActiveUsers = document.getElementById('adminActiveUsers');
  const adminTotalHabits = document.getElementById('adminTotalHabits');
  const adminTotalCheckIns = document.getElementById('adminTotalCheckIns');
  const adminTotalReflections = document.getElementById('adminTotalReflections');
  const adminUsersTabBtn = document.getElementById('adminUsersTabBtn');
  const adminAdminsTabBtn = document.getElementById('adminAdminsTabBtn');
  const adminAuditTabBtn = document.getElementById('adminAuditTabBtn');
  const refreshAuditBtn = document.getElementById('refreshAuditBtn');
  const adminUsersSection = document.getElementById('adminUsersSection');
  const adminAuditSection = document.getElementById('adminAuditSection');
  const adminUsersTableBody = document.getElementById('adminUsersTableBody');
  const adminAuditTableBody = document.getElementById('adminAuditTableBody');

  const adminUserModalBackdrop = document.getElementById('adminUserModalBackdrop');
  const closeAdminUserModalBtn = document.getElementById('closeAdminUserModalBtn');
  const cancelAdminUserBtn = document.getElementById('cancelAdminUserBtn');
  const adminUserError = document.getElementById('adminUserError');
  const adminUserForm = document.getElementById('adminUserForm');
  const adminNewUsername = document.getElementById('adminNewUsername');
  const adminNewDisplayName = document.getElementById('adminNewDisplayName');
  const adminNewPassword = document.getElementById('adminNewPassword');
  const adminNewRole = document.getElementById('adminNewRole');

  // DOM refs
  const prevDayBtn = document.getElementById('prevDayBtn');
  const nextDayBtn = document.getElementById('nextDayBtn');
  const dateDisplayBtn = document.getElementById('dateDisplayBtn');
  const dateDisplayText = document.getElementById('dateDisplayText');
  const datePickerInput = document.getElementById('datePickerInput');
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const sunIcon = document.getElementById('sunIcon');
  const moonIcon = document.getElementById('moonIcon');
  const addHabitBtn = document.getElementById('addHabitBtn');
  const mobileAddHabitFab = document.getElementById('mobileAddHabitFab');
  const shareProgressBtn = document.getElementById('shareProgressBtn');
  const emptyAddHabitBtn = document.getElementById('emptyAddHabitBtn');

  const shareModalBackdrop = document.getElementById('shareModalBackdrop');
  const closeShareModalBtn = document.getElementById('closeShareModalBtn');
  const shareCardCanvas = document.getElementById('shareCardCanvas');
  const sharePeriodPicker = document.getElementById('sharePeriodPicker');
  const shareFormatPicker = document.getElementById('shareFormatPicker');
  const shareThemePicker = document.getElementById('shareThemePicker');
  const shareIncludeHabits = document.getElementById('shareIncludeHabits');
  const shareIncludeName = document.getElementById('shareIncludeName');
  const shareUploadPhotoLink = document.getElementById('shareUploadPhotoLink');
  const copyShareTextBtn = document.getElementById('copyShareTextBtn');
  const copyShareImageBtn = document.getElementById('copyShareImageBtn');
  const downloadShareCardBtn = document.getElementById('downloadShareCardBtn');
  let shareCardTheme = 'editorial';
  let shareCardPeriod = 'month';
  let shareCardFormat = 'landscape';

  const progressRingFill = document.getElementById('progressRingFill');
  const progressPercent = document.getElementById('progressPercent');
  const mobileHabitsProgressBadge = document.getElementById('mobileHabitsProgressBadge');
  const habitsRemainingBadge = document.getElementById('habitsRemainingBadge');
  const mobileHabitsProgressTrack = document.getElementById('mobileHabitsProgressTrack');
  const mobileHabitsProgressBarFill = document.getElementById('mobileHabitsProgressBarFill');
  const selectedDayLabel = document.getElementById('selectedDayLabel');
  const completedCountText = document.getElementById('completedCountText');
  const progressMotivation = document.getElementById('progressMotivation');
  const bestStreakValue = document.getElementById('bestStreakValue');
  const bestStreakUnit = document.getElementById('bestStreakUnit');
  const bestStreakHabit = document.getElementById('bestStreakHabit');
  const weeklyRateValue = document.getElementById('weeklyRateValue');
  const weeklyLogsCount = document.getElementById('weeklyLogsCount');
  const notesCountValue = document.getElementById('notesCountValue');
  const notesCountUnit = document.getElementById('notesCountUnit');

  const categoryFilterBar = document.getElementById('categoryFilterBar');
  const habitList = document.getElementById('habitList');
  const emptyHabitsState = document.getElementById('emptyHabitsState');

  const journalDateSubtitle = document.getElementById('journalDateSubtitle');
  const journalSaveStatus = document.getElementById('journalSaveStatus');
  const moodButtons = document.getElementById('moodButtons');
  const dailyJournalInput = document.getElementById('dailyJournalInput');
  const historyMatrix = document.getElementById('historyMatrix');

  const exportBtn = document.getElementById('exportBtn');
  const importBtn = document.getElementById('importBtn');
  const importInput = document.getElementById('importInput');
  const clearDataBtn = document.getElementById('clearDataBtn');
  const storageStatusText = document.getElementById('storageStatusText');

  const clearModalBackdrop = document.getElementById('clearModalBackdrop');
  const clearModalBodyText = document.getElementById('clearModalBodyText');
  const closeClearModalBtn = document.getElementById('closeClearModalBtn');
  const cancelClearBtn = document.getElementById('cancelClearBtn');
  const confirmClearBtn = document.getElementById('confirmClearBtn');

  const habitModalBackdrop = document.getElementById('habitModalBackdrop');
  const habitModalTitle = document.getElementById('habitModalTitle');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const cancelModalBtn = document.getElementById('cancelModalBtn');
  const deleteHabitBtn = document.getElementById('deleteHabitBtn');
  const habitForm = document.getElementById('habitForm');
  const habitIdInput = document.getElementById('habitIdInput');
  const habitNameInput = document.getElementById('habitNameInput');
  const habitCategoryInput = document.getElementById('habitCategoryInput');
  const habitTargetCountInput = document.getElementById('habitTargetCountInput');
  const habitGoalInput = document.getElementById('habitGoalInput');
  const iconPicker = document.getElementById('iconPicker');
  const colorPicker = document.getElementById('colorPicker');
  const toastEl = document.getElementById('toast');

  function buildIconPicker() {
    iconPicker.innerHTML = '';
    for (const [key, def] of Object.entries(ICONS)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'icon-opt';
      btn.dataset.icon = key;
      btn.title = def.label;
      btn.setAttribute('aria-label', def.label);
      btn.innerHTML = renderIconSvg(key, 18);
      iconPicker.appendChild(btn);
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  const REALTIME_CLIENT_ID =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `c_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  let realtimeSource = null;
  let realtimeSyncTimer = null;

  const CACHED_USER_KEY = 'cadence_cached_user_v1';
  const OFFLINE_QUEUE_KEY = 'cadence_offline_queue_v1';
  const APK_MODE_KEY = 'cadence_apk_mode_v1';
  const APK_TOKEN_KEY = 'cadence_apk_token_v1';
  const offlineStatusBar = document.getElementById('offlineStatusBar');
  const offlineStatusText = document.getElementById('offlineStatusText');
  const offlinePendingBadge = document.getElementById('offlinePendingBadge');
  const offlineSyncNowBtn = document.getElementById('offlineSyncNowBtn');
  const installAppRow = document.getElementById('installAppRow');
  const installAppBtn = document.getElementById('installAppBtn');
  const apkGuestSection = document.getElementById('apkGuestSection');
  const continueAsGuestBtn = document.getElementById('continueAsGuestBtn');
  const guestSignInMenuBtn = document.getElementById('guestSignInMenuBtn');

  function isMobileApk() {
    return (
      window.CADENCE_OFFLINE_APK === true ||
      Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform())
    );
  }
  function getApkMode() {
    try { return localStorage.getItem(APK_MODE_KEY) || ''; } catch { return ''; }
  }
  function setApkMode(mode) {
    try {
      if (mode) localStorage.setItem(APK_MODE_KEY, mode);
      else localStorage.removeItem(APK_MODE_KEY);
    } catch { /* ignore */ }
  }
  function getApkToken() {
    try { return localStorage.getItem(APK_TOKEN_KEY) || ''; } catch { return ''; }
  }
  function setApkToken(tok) {
    try {
      if (tok) localStorage.setItem(APK_TOKEN_KEY, tok);
      else localStorage.removeItem(APK_TOKEN_KEY);
    } catch { /* ignore */ }
  }
  function resolveApiUrl(url) {
    if (isMobileApk() && typeof url === 'string' && url.startsWith('/api')) {
      const base = (window.ERADAY_API_BASE || 'https://cadence-habit-tracker.onrender.com').replace(/\/+$/, '');
      return `${base}${url}`;
    }
    return url;
  }
  function getAuthHeaders(extra = {}) {
    const headers = { 'X-Cadence-Client': REALTIME_CLIENT_ID, ...extra };
    const tok = getApkToken();
    if (tok) headers['Authorization'] = `Bearer ${tok}`;
    return headers;
  }
  function isStandaloneOfflineApp() {
    return window.location.protocol === 'file:' || (isMobileApk() && getApkMode() === 'guest');
  }
  let isOfflineMode = !isStandaloneOfflineApp() && typeof navigator !== 'undefined' && navigator.onLine === false;
  let offlineFlushInFlight = false;

  function saveCachedUser(user) {
    if (!user || user.role !== 'user' || user.mustChangePassword) return;
    try {
      localStorage.setItem(
        CACHED_USER_KEY,
        JSON.stringify({
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          email: user.email || '',
          avatarUrl: user.avatarUrl || '',
          role: user.role,
          mustChangePassword: false,
          emailVerified: Boolean(user.emailVerified),
        })
      );
    } catch { /* ignore */ }
  }

  function loadCachedUser() {
    try {
      const raw = localStorage.getItem(CACHED_USER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.id && parsed.role === 'user' ? parsed : null;
    } catch {
      return null;
    }
  }

  function clearCachedUser() {
    try {
      localStorage.removeItem(CACHED_USER_KEY);
    } catch { /* ignore */ }
  }

  function loadOfflineQueue() {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveOfflineQueue(queue) {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    } catch { /* ignore */ }
  }

  function isQueueableEndpoint(url, method) {
    if (!method || method === 'GET') return false;
    return (
      url.startsWith('/api/habits') ||
      url.startsWith('/api/logs/') ||
      url.startsWith('/api/tasks') ||
      url.startsWith('/api/checklists') ||
      url.startsWith('/api/routine') ||
      url.startsWith('/api/settings/') ||
      url === '/api/import' ||
      url === '/api/data'
    );
  }

  function enqueueOfflineOp(url, method, body) {
    const queue = loadOfflineQueue();
    queue.push({
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      url,
      method,
      body: body === undefined ? null : body,
      ts: Date.now(),
    });
    saveOfflineQueue(queue);
    updateOfflineStatusUi();
  }

  function updateOfflineStatusUi({ syncing = false } = {}) {
    if (isStandaloneOfflineApp()) {
      offlineStatusBar?.classList.add('hidden');
      return;
    }
    const pendingCount = loadOfflineQueue().length;
    const offlineNow = isOfflineMode || (typeof navigator !== 'undefined' && navigator.onLine === false);
    if (storageStatusText) {
      if (syncing) {
        storageStatusText.textContent = `Syncing ${pendingCount} offline change${pendingCount === 1 ? '' : 's'}...`;
      } else if (offlineNow) {
        storageStatusText.textContent = pendingCount > 0
          ? `Offline mode — ${pendingCount} change${pendingCount === 1 ? '' : 's'} queued on this device.`
          : 'Offline mode — saved on this device.';
      } else if (pendingCount > 0) {
        storageStatusText.textContent = `${pendingCount} offline change${pendingCount === 1 ? '' : 's'} waiting to sync.`;
      } else {
        storageStatusText.textContent = 'Synced in real time with PostgreSQL.';
      }
    }
    if (!offlineStatusBar || !offlineStatusText) return;
    if (syncing) {
      offlineStatusBar.classList.remove('hidden');
      offlineStatusBar.classList.add('is-syncing');
      offlineStatusText.textContent = `Syncing ${pendingCount} offline change${pendingCount === 1 ? '' : 's'}...`;
      offlinePendingBadge?.classList.add('hidden');
      offlineSyncNowBtn?.classList.add('hidden');
      return;
    }
    offlineStatusBar.classList.remove('is-syncing');
    if (offlineNow) {
      offlineStatusBar.classList.remove('hidden');
      offlineStatusText.textContent = 'Offline mode · Changes saved on this device';
      if (offlinePendingBadge) {
        offlinePendingBadge.textContent = `${pendingCount} pending`;
        offlinePendingBadge.classList.toggle('hidden', pendingCount === 0);
      }
      offlineSyncNowBtn?.classList.add('hidden');
    } else if (pendingCount > 0) {
      offlineStatusBar.classList.remove('hidden');
      offlineStatusText.textContent = 'Back online · Ready to sync local changes';
      if (offlinePendingBadge) {
        offlinePendingBadge.textContent = `${pendingCount} pending`;
        offlinePendingBadge.classList.remove('hidden');
      }
      offlineSyncNowBtn?.classList.remove('hidden');
    } else {
      offlineStatusBar.classList.add('hidden');
    }
  }

  async function flushOfflineQueue() {
    if (offlineFlushInFlight || !useApi) return { flushed: 0, remaining: loadOfflineQueue().length };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { flushed: 0, remaining: loadOfflineQueue().length };
    }
    const queue = loadOfflineQueue();
    if (queue.length === 0) {
      updateOfflineStatusUi();
      return { flushed: 0, remaining: 0 };
    }
    offlineFlushInFlight = true;
    updateOfflineStatusUi({ syncing: true });
    let flushed = 0;
    try {
      while (queue.length > 0) {
        const op = queue[0];
        const opts = { method: op.method, headers: getAuthHeaders() };
        if (op.body !== null && op.body !== undefined) {
          opts.headers['Content-Type'] = 'application/json';
          opts.body = JSON.stringify(op.body);
        }
        let res;
        try {
          res = await fetch(resolveApiUrl(op.url), opts);
        } catch {
          isOfflineMode = true;
          break;
        }
        if (res.status === 401) {
          clearCachedUser();
          currentUser = null;
          showAuthScreen('Session expired. Please sign in to sync your offline changes.');
          break;
        }
        if (res.ok || res.status === 404 || res.status === 400) {
          queue.shift();
          saveOfflineQueue(queue);
          if (res.ok) flushed += 1;
        } else {
          break;
        }
      }
    } finally {
      offlineFlushInFlight = false;
      if (queue.length === 0) isOfflineMode = false;
      updateOfflineStatusUi();
    }
    if (flushed > 0) {
      showToast(`Back online — ${flushed} offline change${flushed === 1 ? '' : 's'} synced`);
    }
    return { flushed, remaining: queue.length };
  }

  async function apiRequest(url, method = 'GET', body = null) {
    const opts = { method, headers: getAuthHeaders() };
    if (body !== null) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false && isQueueableEndpoint(url, method) && currentUser?.role === 'user') {
      isOfflineMode = true;
      enqueueOfflineOp(url, method, body);
      return { ok: true, queued: true };
    }
    let res;
    try {
      res = await fetch(resolveApiUrl(url), opts);
    } catch (networkErr) {
      if (isQueueableEndpoint(url, method) && currentUser?.role === 'user') {
        isOfflineMode = true;
        enqueueOfflineOp(url, method, body);
        return { ok: true, queued: true };
      }
      throw networkErr;
    }
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const errBody = await res.json();
        if (errBody?.error) msg = errBody.error;
      } catch { /* ignore */ }
      throw new Error(msg);
    }
    if (isOfflineMode) {
      isOfflineMode = false;
      updateOfflineStatusUi();
    }
    return res.json();
  }

  async function syncToApi(fn) {
    if (!useApi) return;
    try {
      await fn();
    } catch (err) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        isOfflineMode = true;
        updateOfflineStatusUi();
        return;
      }
      console.error('Database sync error:', err);
      showToast('Database sync failed — check server connection');
    }
  }

  function isAdminRole(role) {
    return role === 'super_admin' || role === 'admin' || role === 'moderator';
  }

  function formatRoleLabel(role) {
    if (role === 'super_admin') return 'Super Admin';
    if (role === 'admin') return 'Admin';
    if (role === 'moderator') return 'Moderator';
    return 'User';
  }

  function roleBadgeClass(role) {
    if (role === 'super_admin') return 'role-badge';
    if (role === 'admin') return 'role-badge role-admin';
    if (role === 'moderator') return 'role-badge role-moderator';
    return 'role-badge user-role';
  }

  function getUserPerms() {
    return currentUser?.permissions || {};
  }

  function isAdminPortalPath() {
    return window.location.pathname.startsWith('/admin');
  }

  function isResetPasswordPath() {
    return window.location.pathname === '/reset-password';
  }

  function isVerifyEmailPath() {
    return window.location.pathname === '/verify-email';
  }

  function ensureLoginPromoPlayer() {
    if (loginPromoPlayer || !loginPromoCanvas || !window.CadencePromoEngine) return loginPromoPlayer;
    loginPromoPlayer = window.CadencePromoEngine.createPlayer(loginPromoCanvas);
    return loginPromoPlayer;
  }

  function startAuthShowcase() {
    if (isAdminPortalPath()) {
      stopAuthShowcase();
      return;
    }
    const player = ensureLoginPromoPlayer();
    if (!player) return;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!authView.classList.contains('hidden') && !isAdminPortalPath()) {
          player.start(true);
        }
      });
    } else {
      player.start(true);
    }
  }

  function stopAuthShowcase() {
    if (loginPromoPlayer) {
      loginPromoPlayer.stop();
    }
  }

  function applyAuthPortalUi() {
    const adminPortal = isAdminPortalPath();
    authView.classList.toggle('admin-portal-mode', adminPortal);
    authUserLogo.classList.toggle('hidden', adminPortal);
    authAdminLogo.classList.toggle('hidden', !adminPortal);
    authBrandTitle.textContent = adminPortal ? 'Eraday Admin' : 'Eraday';
    authBrandSub.textContent = adminPortal
      ? 'Restricted administrator portal'
      : tr('brandSub');
    authTabs.classList.toggle('hidden', adminPortal);
    if (authPortalSwitch) {
      authPortalSwitch.classList.toggle('hidden', !adminPortal);
    }
    if (adminPortal) {
      authMode = 'login';
      authDisplayNameGroup.classList.add('hidden');
      if (authEmailGroup) authEmailGroup.classList.add('hidden');
      if (authEmailInput) authEmailInput.required = false;
      if (authConfirmPasswordGroup) authConfirmPasswordGroup.classList.add('hidden');
      if (authConfirmPasswordInput) authConfirmPasswordInput.required = false;
      if (forgotPasswordBtn) forgotPasswordBtn.classList.add('hidden');
      if (authUsernameLabel) authUsernameLabel.textContent = 'Username';
      authUsernameInput.placeholder = 'Enter your username';
      authSubmitBtn.textContent = 'Sign In to Admin Portal';
      authPasswordInput.autocomplete = 'current-password';
      authHintText.classList.add('hidden');
      portalSwitchLink.href = '/';
      portalSwitchLink.textContent = 'Back to User Sign In';
    } else {
      setAuthMode(authMode);
    }
  }

  function resetPasswordVisibility(inputId) {
    const input = document.getElementById(inputId);
    const btn = document.querySelector(`[data-password-toggle="${inputId}"]`);
    if (input) input.type = 'password';
    if (btn) {
      const eye = btn.querySelector('.icon-eye');
      const eyeOff = btn.querySelector('.icon-eye-off');
      if (eye) eye.classList.remove('hidden');
      if (eyeOff) eyeOff.classList.add('hidden');
      btn.setAttribute('aria-label', 'Show password');
      btn.setAttribute('title', 'Show password');
      btn.setAttribute('aria-pressed', 'false');
    }
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-password-toggle]');
    if (!btn) return;
    const input = document.getElementById(btn.dataset.passwordToggle);
    if (!input) return;
    const revealing = input.type === 'password';
    input.type = revealing ? 'text' : 'password';
    const eye = btn.querySelector('.icon-eye');
    const eyeOff = btn.querySelector('.icon-eye-off');
    if (eye) eye.classList.toggle('hidden', revealing);
    if (eyeOff) eyeOff.classList.toggle('hidden', !revealing);
    btn.setAttribute('aria-label', revealing ? 'Hide password' : 'Show password');
    btn.setAttribute('title', revealing ? 'Hide password' : 'Show password');
    btn.setAttribute('aria-pressed', String(revealing));
    input.focus();
  });

  function openForgotPasswordMode() {
    if (!forgotPasswordForm) return;
    authError.classList.add('hidden');
    authTabs.classList.add('hidden');
    authForm.classList.add('hidden');
    if (googleAuthSection) googleAuthSection.classList.add('hidden');
    authHintText.classList.add('hidden');
    if (verifyEmailNotice) verifyEmailNotice.classList.add('hidden');
    forgotPasswordForm.classList.remove('hidden');
    forgotSuccessBox.classList.add('hidden');
    forgotDevBox.classList.add('hidden');
    forgotIdentifierInput.value = authUsernameInput.value.trim();
    forgotIdentifierInput.focus();
  }

  function closeForgotPasswordMode() {
    if (!forgotPasswordForm) return;
    forgotPasswordForm.classList.add('hidden');
    if (verifyEmailNotice) verifyEmailNotice.classList.add('hidden');
    authForm.classList.remove('hidden');
    if (googleAuthSection) googleAuthSection.classList.toggle('hidden', isAdminPortalPath());
    applyAuthPortalUi();
    authUsernameInput.focus();
  }

  function showVerifyEmailNotice(identifier, message, devVerifyUrl = '') {
    if (!verifyEmailNotice) return;
    pendingVerifyIdentifier = identifier || '';
    authError.classList.add('hidden');
    authTabs.classList.add('hidden');
    if (googleAuthSection) googleAuthSection.classList.add('hidden');
    authForm.classList.add('hidden');
    authHintText.classList.add('hidden');
    if (forgotPasswordForm) forgotPasswordForm.classList.add('hidden');
    verifyNoticeText.textContent =
      message || 'Please check your email and click the verification link to activate your account.';
    if (devVerifyUrl && verifyDevBox && verifyDevLink) {
      verifyDevLink.href = devVerifyUrl;
      verifyDevBox.classList.remove('hidden');
    } else if (verifyDevBox) {
      verifyDevBox.classList.add('hidden');
    }
    verifyEmailNotice.classList.remove('hidden');
  }

  async function showVerifyEmailScreen() {
    stopAuthShowcase();
    authView.classList.add('hidden');
    forcePasswordView.classList.add('hidden');
    if (resetPasswordView) resetPasswordView.classList.add('hidden');
    appView.classList.add('hidden');
    if (!verifyEmailView) return;
    verifyEmailView.classList.remove('hidden');
    verifyEmailError.classList.add('hidden');
    verifyEmailSub.textContent = 'Verifying your email address...';

    const params = new URLSearchParams(window.location.search);
    const token = (params.get('token') || '').trim();
    if (!token) {
      verifyEmailSub.textContent = 'Verification link is missing';
      verifyEmailError.textContent = 'This verification link is invalid or incomplete.';
      verifyEmailError.classList.remove('hidden');
      return;
    }

    try {
      const res = await fetch(resolveApiUrl(`/api/auth/verify-email?token=${encodeURIComponent(token)}`));
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'This verification link is invalid or has expired.');
      }
      currentUser = data.user;
      useApi = true;
      window.history.replaceState({}, '', '/');
      verifyEmailView.classList.add('hidden');
      showAppScreen();
      if (!currentUser.mustChangePassword && currentUser.role === 'user') {
        await loadUserStateFromApi();
      }
      showToast(`Email verified! Welcome, ${currentUser.displayName}!`);
    } catch (err) {
      verifyEmailSub.textContent = 'Verification link expired or invalid';
      verifyEmailError.textContent = err.message || 'Could not verify email address.';
      verifyEmailError.classList.remove('hidden');
    }
  }

  async function showResetPasswordScreen() {
    stopAuthShowcase();
    authView.classList.add('hidden');
    forcePasswordView.classList.add('hidden');
    appView.classList.add('hidden');
    if (!resetPasswordView) return;
    resetPasswordView.classList.remove('hidden');
    resetPasswordError.classList.add('hidden');
    resetPasswordUserBadge.classList.add('hidden');
    resetPasswordForm.reset();
    resetPasswordForm.classList.add('hidden');
    resetPasswordSub.textContent = 'Verifying your reset link...';
    resetPasswordVisibility('resetNewPwInput');
    resetPasswordVisibility('resetConfirmPwInput');

    const params = new URLSearchParams(window.location.search);
    activeResetToken = (params.get('token') || '').trim();
    if (!activeResetToken) {
      resetPasswordSub.textContent = 'Reset link is missing';
      resetPasswordError.textContent = 'This password reset link is invalid or incomplete. Please request a new one.';
      resetPasswordError.classList.remove('hidden');
      return;
    }

    try {
      const res = await fetch(resolveApiUrl(`/api/auth/reset-password/verify?token=${encodeURIComponent(activeResetToken)}`));
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.valid) {
        throw new Error(data.error || 'This password reset link is invalid or has expired.');
      }
      resetPasswordSub.textContent = 'Choose a strong new password for your account';
      resetPasswordUserBadge.textContent = `Resetting password for @${data.username}`;
      resetPasswordUserBadge.classList.remove('hidden');
      resetPasswordForm.classList.remove('hidden');
      resetNewPwInput.focus();
    } catch (err) {
      resetPasswordSub.textContent = 'Link expired or invalid';
      resetPasswordError.textContent = err.message || 'This password reset link is invalid or has expired.';
      resetPasswordError.classList.remove('hidden');
    }
  }

  const googleAuthSection = document.getElementById('googleAuthSection');
  const googleLoginBtn = document.getElementById('googleLoginBtn');

  if (googleLoginBtn && isMobileApk()) {
    googleLoginBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      const oauthUrl = resolveApiUrl('/api/auth/google?mobile=1');
      try {
        const browserPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
        if (browserPlugin && typeof browserPlugin.open === 'function') {
          await browserPlugin.open({ url: oauthUrl, presentationStyle: 'popover' });
        } else {
          window.open(oauthUrl, '_system');
        }
      } catch {
        window.location.href = oauthUrl;
      }
    });
  }

  if (isMobileApk()) {
    try {
      const appPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
      if (appPlugin && typeof appPlugin.addListener === 'function') {
        const listenerHandle = appPlugin.addListener('appUrlOpen', async (event) => {
          const rawUrl = String(event?.url || '').trim();
          if (!rawUrl.startsWith('eraday://auth-callback')) return;
          try {
            const browserPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
            if (browserPlugin && typeof browserPlugin.close === 'function') {
              const closeRes = browserPlugin.close();
              if (closeRes && typeof closeRes.catch === 'function') closeRes.catch(() => {});
            }
          } catch { /* ignore */ }

          try {
            const parsed = new URL(rawUrl);
            const token = parsed.searchParams.get('token') || '';
            const authError = parsed.searchParams.get('auth_error') || '';
            if (token) {
              setApkToken(token);
              setApkMode('cloud');
              await hydrateFromApi();
              showToast(tr('signedInWithGoogle') || 'Signed in with Google!');
            } else if (authError) {
              showAuthScreen(getOAuthErrorMessage(authError) || 'Google Sign-In failed. Please try again.');
            }
          } catch {
            showAuthScreen('Could not complete Google Sign-In. Please try again.');
          }
        });
        if (listenerHandle && typeof listenerHandle.catch === 'function') {
          listenerHandle.catch(() => {});
        }
      }
    } catch { /* ignore native listener setup error */ }
  }

  function getOAuthErrorMessage(code) {
    const map = {
      google_not_configured: 'Google Sign-In is not configured on this server yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.',
      google_cancelled: 'Google Sign-In was cancelled.',
      google_state_mismatch: 'Sign-in session expired. Please try again.',
      google_token_failed: 'Could not complete Google Sign-In. Please try again.',
      google_profile_failed: 'Could not load your Google profile. Please try again.',
      google_email_unverified: 'Your Google account email must be verified to sign in.',
      google_admin_blocked: 'Admin accounts must sign in through the Admin Portal with username and password.',
      account_suspended: 'This account has been suspended. Please contact an administrator.',
      google_failed: 'Google Sign-In failed. Please try again.',
    };
    return map[code] || '';
  }

  function showAuthScreen(message = '') {
    disconnectRealtimeSync();
    if (forgotPasswordForm) {
      forgotPasswordForm.classList.add('hidden');
      authForm.classList.remove('hidden');
    }
    if (verifyEmailNotice) verifyEmailNotice.classList.add('hidden');
    if (resetPasswordView) resetPasswordView.classList.add('hidden');
    if (verifyEmailView) verifyEmailView.classList.add('hidden');
    applyAuthPortalUi();
    if (googleAuthSection) {
      googleAuthSection.classList.toggle('hidden', isAdminPortalPath());
    }
    resetPasswordVisibility('authPasswordInput');
    resetPasswordVisibility('authConfirmPasswordInput');
    authView.classList.remove('hidden');
    forcePasswordView.classList.add('hidden');
    appView.classList.add('hidden');

    let finalMessage = message;
    if (!finalMessage && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const oauthErr = params.get('auth_error');
      if (oauthErr) {
        finalMessage = getOAuthErrorMessage(oauthErr);
        params.delete('auth_error');
        const nextQuery = params.toString();
        const cleanUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}`;
        window.history.replaceState({}, '', cleanUrl);
      }
    }

    if (finalMessage) {
      authError.textContent = finalMessage;
      authError.classList.remove('hidden');
    } else {
      authError.classList.add('hidden');
    }
    authUsernameInput.focus();
    startAuthShowcase();
  }

  function showForcePasswordScreen() {
    stopAuthShowcase();
    authView.classList.add('hidden');
    appView.classList.add('hidden');
    forcePasswordView.classList.remove('hidden');
    forcePasswordError.classList.add('hidden');
    forcePasswordForm.reset();
    currentPasswordInput.focus();
  }

  function getInitials(name) {
    const parts = String(name || 'U').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (parts[0] || 'U').slice(0, 2).toUpperCase();
  }

  function closeProfileDropdown() {
    profileDropdown.classList.add('hidden');
    profileMenuBtn.setAttribute('aria-expanded', 'false');
  }

  function isSettingsPath() {
    return window.location.pathname === '/settings' || window.location.pathname === '/admin/settings';
  }

  function getAvatarTransform() {
    const t = currentUser?.avatarTransform;
    return {
      zoom: Math.max(1, Math.min(3, Number(t?.zoom) || 1)),
      nx: Number(t?.nx) || 0,
      ny: Number(t?.ny) || 0,
    };
  }

  function renderAvatarEl(el, displayName, avatarUrl, transform = null) {
    el.innerHTML = '';
    if (avatarUrl) {
      const img = document.createElement('img');
      const t = transform || { zoom: 1, nx: 0, ny: 0 };
      const applyFraming = () => {
        if (img.naturalWidth >= img.naturalHeight) {
          img.style.height = '100%';
          img.style.width = 'auto';
        } else {
          img.style.width = '100%';
          img.style.height = 'auto';
        }
        img.style.left = `calc(50% + ${(t.nx * 100).toFixed(3)}%)`;
        img.style.top = `calc(50% + ${(t.ny * 100).toFixed(3)}%)`;
        img.style.transform = `translate(-50%, -50%) scale(${t.zoom})`;
      };
      img.onload = applyFraming;
      img.referrerPolicy = 'no-referrer';
      img.alt = displayName;
      img.src = avatarUrl;
      if (img.complete && img.naturalWidth > 0) applyFraming();
      el.appendChild(img);
    } else {
      el.textContent = getInitials(displayName);
    }
  }

  function updateProfileUi() {
    const isAdmin = isAdminRole(currentUser?.role);
    if (currentUser) {
      const displayName = currentUser.displayName || currentUser.username;
      const avatarUrl = pendingAvatarUrl !== undefined ? pendingAvatarUrl : (currentUser.avatarUrl || '');
      const avatarTransform = getAvatarTransform();
      userMenuGroup.classList.remove('hidden');
      renderAvatarEl(userAvatarInitials, displayName, currentUser.avatarUrl || '', avatarTransform);
      renderAvatarEl(settingsAvatarLarge, displayName, avatarUrl, avatarTransform);
      uploadAvatarLabel.textContent = avatarUrl ? tr('changePhoto') : tr('uploadPhoto');
      adjustAvatarBtn.classList.toggle('hidden', !avatarUrl);
      removeAvatarBtn.classList.toggle('hidden', !avatarUrl);
      settingsAvatarTrigger.title = avatarUrl ? 'Click to reposition & zoom photo' : 'Click to upload a photo';
      userDisplayName.textContent = displayName;
      dropdownDisplayName.textContent = displayName;
      dropdownUsername.textContent = `@${currentUser.username}`;
      profileUsernameReadonly.value = `@${currentUser.username}`;
      profileDisplayNameInput.value = displayName;
      if (profileEmailInput) profileEmailInput.value = currentUser.email || '';
      userRoleBadge.className = roleBadgeClass(currentUser.role);
      userRoleBadge.textContent = formatRoleLabel(currentUser.role);
      userRoleBadge.classList.toggle('hidden', !isAdmin);
      const isGuestLocal = isStandaloneOfflineApp();
      settingsProfileTabBtn.classList.toggle('hidden', isGuestLocal);
      settingsSecurityTabBtn.classList.toggle('hidden', isGuestLocal);
      if (settingsNotifTabBtn) settingsNotifTabBtn.classList.toggle('hidden', isAdmin);
      settingsDataTabBtn.classList.toggle('hidden', isAdmin);
      logoutBtn.classList.toggle('hidden', isGuestLocal);
      const deactivateRow = document.getElementById('deactivateAccountRow');
      const deleteRow = document.getElementById('deleteAccountRow');
      if (deactivateRow) deactivateRow.classList.toggle('hidden', isGuestLocal);
      if (deleteRow) deleteRow.classList.toggle('hidden', isGuestLocal);
    } else {
      // Offline file:// mode: show Data & Backups tab only
      userMenuGroup.classList.remove('hidden');
      renderAvatarEl(userAvatarInitials, 'ME', '');
      renderAvatarEl(settingsAvatarLarge, 'ME', '');
      adjustAvatarBtn.classList.add('hidden');
      removeAvatarBtn.classList.add('hidden');
      userDisplayName.textContent = 'Local Profile';
      dropdownDisplayName.textContent = 'Local Profile';
      dropdownUsername.textContent = 'Browser storage';
      userRoleBadge.classList.add('hidden');
      settingsProfileTabBtn.classList.add('hidden');
      settingsSecurityTabBtn.classList.add('hidden');
      settingsDataTabBtn.classList.remove('hidden');
      logoutBtn.classList.add('hidden');
    }
  }

  function setSettingsTab(tab) {
    const isAdmin = isAdminRole(currentUser?.role);
    let nextTab = tab;
    if ((!currentUser || isStandaloneOfflineApp()) && nextTab !== 'about' && nextTab !== 'notifications' && nextTab !== 'data') {
      nextTab = 'notifications';
    }
    if (isAdmin && (nextTab === 'data' || nextTab === 'notifications')) nextTab = 'profile';
    settingsTab = nextTab;

    const isProfile = settingsTab === 'profile';
    const isSecurity = settingsTab === 'security';
    const isNotif = settingsTab === 'notifications';
    const isData = settingsTab === 'data';
    const isAbout = settingsTab === 'about';

    settingsProfileTabBtn.classList.toggle('active', isProfile);
    settingsProfileTabBtn.setAttribute('aria-selected', String(isProfile));
    settingsSecurityTabBtn.classList.toggle('active', isSecurity);
    settingsSecurityTabBtn.setAttribute('aria-selected', String(isSecurity));
    if (settingsNotifTabBtn) {
      settingsNotifTabBtn.classList.toggle('active', isNotif);
      settingsNotifTabBtn.setAttribute('aria-selected', String(isNotif));
    }
    settingsDataTabBtn.classList.toggle('active', isData);
    settingsDataTabBtn.setAttribute('aria-selected', String(isData));
    if (settingsAboutTabBtn) {
      settingsAboutTabBtn.classList.toggle('active', isAbout);
      settingsAboutTabBtn.setAttribute('aria-selected', String(isAbout));
    }

    const activeSettingsBtn = document.querySelector('.settings-nav-item.active');
    if (activeSettingsBtn && typeof activeSettingsBtn.scrollIntoView === 'function') {
      activeSettingsBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }

    settingsProfilePanel.classList.toggle('hidden', !isProfile);
    settingsSecurityPanel.classList.toggle('hidden', !isSecurity);
    if (settingsNotifPanel) settingsNotifPanel.classList.toggle('hidden', !isNotif);
    settingsDataPanel.classList.toggle('hidden', !isData);
    if (settingsAboutPanel) settingsAboutPanel.classList.toggle('hidden', !isAbout);

    profileModalError.classList.add('hidden');
    changePwModalError.classList.add('hidden');
  }

  function showAppScreen() {
    if (window.location.protocol !== 'file:' && !currentUser) {
      showAuthScreen();
      return;
    }
    if (currentUser?.mustChangePassword) {
      showForcePasswordScreen();
      return;
    }
    stopAuthShowcase();
    authView.classList.add('hidden');
    forcePasswordView.classList.add('hidden');
    if (resetPasswordView) resetPasswordView.classList.add('hidden');
    appView.classList.remove('hidden');
    closeProfileDropdown();

    const isAdmin = isAdminRole(currentUser?.role);
    const perms = getUserPerms();
    updateProfileUi();
    adminViewToggleBtn.classList.add('hidden');

    const wantsSettings = isSettingsPath();

    if (isAdmin) {
      appBrandSub.textContent = `${formatRoleLabel(currentUser.role)} Portal`;
      adminAddUserBtn.classList.toggle('hidden', !perms.canCreateUsers);
      adminAdminsTabBtn.classList.toggle('hidden', !perms.canViewStaff);
      adminAuditTabBtn.classList.toggle('hidden', !perms.canViewAuditLogs);
      if (adminTab === 'admins' && !perms.canViewStaff) adminTab = 'users';
      if (adminTab === 'audit' && !perms.canViewAuditLogs) adminTab = 'users';
      settingsBackLabel.textContent = 'Back to Admin Dashboard';

      if (wantsSettings) {
        if (window.location.protocol !== 'file:' && window.location.pathname !== '/admin/settings') {
          window.history.replaceState({}, '', '/admin/settings');
        }
        setActiveView('settings', false);
      } else {
        if (window.location.protocol !== 'file:' && window.location.pathname !== '/admin') {
          window.history.replaceState({}, '', '/admin');
        }
        setActiveView('admin', false);
      }
    } else {
      appBrandSub.textContent = tr('brandSub');
      settingsBackLabel.textContent = tr('backToMyHabits');
      const p = window.location.pathname;
      if (wantsSettings) {
        if (window.location.protocol !== 'file:' && p !== '/settings') {
          window.history.replaceState({}, '', '/settings');
        }
        setActiveView('settings', false);
      } else if (p === '/tasks') {
        setActiveView('tasks', false);
      } else if (p === '/checklists') {
        setActiveView('checklists', false);
      } else if (p === '/routine') {
        setActiveView('routine', false);
      } else {
        if (window.location.protocol !== 'file:' && p !== '/') {
          window.history.replaceState({}, '', '/');
        }
        setActiveView('habits', false);
      }
    }
  }

  const workspaceTabs = document.getElementById('workspaceTabs');
  const tasksWorkspace = document.getElementById('tasksWorkspace');
  const checklistsWorkspace = document.getElementById('checklistsWorkspace');
  const routineWorkspace = document.getElementById('routineWorkspace');

  function setActiveView(view, updateUrl = true) {
    const isAdmin = isAdminRole(currentUser?.role);
    if (view === 'settings') {
      activeView = 'settings';
    } else if (view === 'admin' && isAdmin) {
      activeView = 'admin';
    } else if (view === 'tasks' && !isAdmin) {
      activeView = 'tasks';
    } else if (view === 'checklists' && !isAdmin) {
      activeView = 'checklists';
    } else if (view === 'routine' && !isAdmin) {
      activeView = 'routine';
    } else {
      activeView = 'habits';
    }

    const isHabitsView = activeView === 'habits';
    const isTasksView = activeView === 'tasks';
    const isChecklistsView = activeView === 'checklists';
    const isRoutineView = activeView === 'routine';
    const isAdminView = activeView === 'admin';
    const isSettingsView = activeView === 'settings';
    const isUserWorkspace = isHabitsView || isTasksView || isChecklistsView || isRoutineView;

    if (workspaceTabs) {
      workspaceTabs.classList.toggle('hidden', !isUserWorkspace);
      workspaceTabs.querySelectorAll('.workspace-tab').forEach((btn) => {
        const active = btn.dataset.workspace === activeView;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
    }

    habitWorkspace.classList.toggle('hidden', !isHabitsView);
    if (tasksWorkspace) tasksWorkspace.classList.toggle('hidden', !isTasksView);
    if (checklistsWorkspace) checklistsWorkspace.classList.toggle('hidden', !isChecklistsView);
    if (routineWorkspace) routineWorkspace.classList.toggle('hidden', !isRoutineView);
    document.body.classList.toggle('view-tasks-active', isTasksView);
    adminDashboard.classList.toggle('hidden', !isAdminView);
    settingsPage.classList.toggle('hidden', !isSettingsView);
    dateNavGroup.classList.toggle('hidden', !isHabitsView);
    shareProgressBtn.classList.toggle('hidden', !isHabitsView);
    addHabitBtn.classList.toggle('hidden', !isHabitsView);
    if (mobileAddHabitFab) mobileAddHabitFab.classList.toggle('hidden', !isHabitsView);

    if (updateUrl && window.location.protocol !== 'file:') {
      const targetPath = isSettingsView
        ? isAdmin ? '/admin/settings' : '/settings'
        : isAdminView
          ? '/admin'
          : isTasksView
            ? '/tasks'
            : isChecklistsView
              ? '/checklists'
              : isRoutineView
                ? '/routine'
                : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }

    if (isAdminView) {
      loadAdminOverview();
      if (adminTab === 'audit') loadAdminAuditLogs();
    } else if (isSettingsView) {
      updateProfileUi();
      setSettingsTab(settingsTab);
    } else if (isTasksView && typeof renderTasksView === 'function') {
      renderTasksView();
    } else if (isChecklistsView && typeof renderChecklistsView === 'function') {
      renderChecklistsView();
    } else if (isRoutineView && typeof renderRoutineView === 'function') {
      renderRoutineView();
    }
  }

  function setAdminTab(tab) {
    adminTab = tab === 'audit' ? 'audit' : tab === 'admins' ? 'admins' : 'users';
    const isUsers = adminTab === 'users';
    const isAdmins = adminTab === 'admins';
    const isAudit = adminTab === 'audit';

    adminUsersTabBtn.classList.toggle('active', isUsers);
    adminUsersTabBtn.setAttribute('aria-selected', String(isUsers));
    adminAdminsTabBtn.classList.toggle('active', isAdmins);
    adminAdminsTabBtn.setAttribute('aria-selected', String(isAdmins));
    adminAuditTabBtn.classList.toggle('active', isAudit);
    adminAuditTabBtn.setAttribute('aria-selected', String(isAudit));

    adminUsersSection.classList.toggle('hidden', isAudit);
    adminAuditSection.classList.toggle('hidden', !isAudit);
    refreshAuditBtn.classList.toggle('hidden', !isAudit);
    adminUserSearch.classList.toggle('hidden', isAudit);

    if (isAudit) {
      loadAdminAuditLogs();
    } else {
      renderAdminDashboard();
    }
  }

  async function loadAdminAuditLogs() {
    try {
      const data = await apiRequest('/api/admin/audit-logs');
      adminAuditLogs = Array.isArray(data.logs) ? data.logs : [];
      renderAdminAuditLogs();
    } catch (err) {
      showToast(err.message || 'Could not load audit logs');
    }
  }

  function renderAdminAuditLogs() {
    adminAuditTableBody.innerHTML = '';
    if (adminAuditLogs.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.style.textAlign = 'center';
      td.style.color = 'var(--text-muted)';
      td.textContent = 'No audit events recorded yet.';
      tr.appendChild(td);
      adminAuditTableBody.appendChild(tr);
      return;
    }

    for (const entry of adminAuditLogs) {
      const tr = document.createElement('tr');

      const timeTd = document.createElement('td');
      timeTd.className = 'audit-time';
      timeTd.textContent = entry.createdAt
        ? new Date(entry.createdAt).toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : '—';

      const actorTd = document.createElement('td');
      actorTd.textContent = entry.actor;

      const actionTd = document.createElement('td');
      const badge = document.createElement('span');
      const isDanger = /failed|deleted|rate_limited/.test(entry.action);
      const isAccent = /success|created|changed|register/.test(entry.action);
      badge.className = `audit-action-badge${isDanger ? ' danger' : isAccent ? ' accent' : ''}`;
      badge.textContent = entry.action;
      actionTd.appendChild(badge);

      const targetTd = document.createElement('td');
      targetTd.textContent = entry.target || '—';

      const detailsTd = document.createElement('td');
      detailsTd.textContent = entry.details || '—';

      const ipTd = document.createElement('td');
      ipTd.className = 'audit-time';
      ipTd.textContent = entry.ip || '—';

      tr.append(timeTd, actorTd, actionTd, targetTd, detailsTd, ipTd);
      adminAuditTableBody.appendChild(tr);
    }
  }

  function disconnectRealtimeSync() {
    clearTimeout(realtimeSyncTimer);
    realtimeSyncTimer = null;
    if (realtimeSource) {
      realtimeSource.close();
      realtimeSource = null;
    }
  }

  async function refreshFromRealtimeUpdate(eventType = 'state') {
    if (!currentUser || currentUser.role !== 'user' || currentUser.mustChangePassword) return;
    try {
      if (eventType === 'profile') {
        const res = await fetch(resolveApiUrl('/api/auth/me'), { headers: getAuthHeaders() });
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            currentUser = data.user;
            cachedAvatarImg = null;
            cachedAvatarSrc = '';
            updateProfileUi();
          }
        }
        return;
      }

      if (eventType === 'tasks') {
        await loadTasksFromApi();
        return;
      }

      if (eventType === 'checklists') {
        await loadChecklistsFromApi();
        return;
      }

      if (eventType === 'routine') {
        await loadRoutineFromApi();
        return;
      }

      const activeEl = document.activeElement;
      const editingJournal = activeEl === dailyJournalInput;
      const journalDraft = editingJournal ? dailyJournalInput.value : null;
      const editingNoteHabitId = activeEl?.dataset?.noteInput || null;
      const noteDraft = editingNoteHabitId ? activeEl.value : null;

      const remote = await apiRequest('/api/state');
      state = {
        theme: remote.theme || 'light',
        habits: Array.isArray(remote.habits) ? remote.habits : [],
        logs: remote.logs || {},
      };

      // Preserve in-progress local typing if user is actively typing a note/reflection
      if (editingJournal && journalDraft !== null) {
        ensureDayLog(selectedDate).journal = journalDraft;
      }
      if (editingNoteHabitId && noteDraft !== null) {
        ensureDayLog(selectedDate).notes[editingNoteHabitId] = noteDraft;
      }

      saveState();
      renderAll();

      if (editingNoteHabitId) {
        const restored = habitList.querySelector(`[data-note-input="${editingNoteHabitId}"]`);
        if (restored) {
          restored.focus();
          restored.setSelectionRange(restored.value.length, restored.value.length);
        }
      }
      if (!shareModalBackdrop.classList.contains('hidden')) {
        renderShareCardCanvas();
      }
    } catch {
      /* Ignore transient sync failures; next event or visibility wake will retry */
    }
  }

  function connectRealtimeSync() {
    if (window.location.protocol === 'file:' || typeof EventSource === 'undefined') return;
    if (!currentUser || currentUser.role !== 'user' || currentUser.mustChangePassword) {
      disconnectRealtimeSync();
      return;
    }
    if (realtimeSource && realtimeSource.readyState !== EventSource.CLOSED) return;

    disconnectRealtimeSync();
    const apkTok = getApkToken();
    const sseQuery = apkTok
      ? `/api/events?clientId=${encodeURIComponent(REALTIME_CLIENT_ID)}&token=${encodeURIComponent(apkTok)}`
      : `/api/events?clientId=${encodeURIComponent(REALTIME_CLIENT_ID)}`;
    const url = resolveApiUrl(sseQuery);
    const es = new EventSource(url);
    realtimeSource = es;

    es.addEventListener('update', (event) => {
      let eventType = 'state';
      try {
        const parsed = JSON.parse(event.data || '{}');
        if (parsed.type) eventType = parsed.type;
      } catch { /* ignore */ }
      clearTimeout(realtimeSyncTimer);
      realtimeSyncTimer = setTimeout(() => {
        refreshFromRealtimeUpdate(eventType);
      }, 80);
    });

    es.onerror = () => {
      // EventSource auto-reconnects; if closed by proxy/network drop, schedule reconnect
      if (es.readyState === EventSource.CLOSED) {
        realtimeSource = null;
        if (currentUser && currentUser.role === 'user' && !currentUser.mustChangePassword && navigator.onLine !== false) {
          setTimeout(() => {
            if (!realtimeSource && document.visibilityState === 'visible') {
              connectRealtimeSync();
            }
          }, 4000);
        }
      }
    };
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && currentUser && currentUser.role === 'user' && !currentUser.mustChangePassword) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        isOfflineMode = true;
        updateOfflineStatusUi();
        return;
      }
      flushOfflineQueue().then(({ remaining }) => {
        if (remaining === 0) {
          connectRealtimeSync();
          refreshFromRealtimeUpdate('state');
          loadTasksFromApi().catch(() => {});
          loadChecklistsFromApi().catch(() => {});
          loadRoutineFromApi().catch(() => {});
        }
      });
    }
  });

  window.addEventListener('offline', () => {
    isOfflineMode = true;
    disconnectRealtimeSync();
    updateOfflineStatusUi();
  });

  window.addEventListener('online', () => {
    isOfflineMode = false;
    updateOfflineStatusUi();
    if (currentUser && currentUser.role === 'user' && !currentUser.mustChangePassword) {
      flushOfflineQueue()
        .then(({ remaining }) => {
          if (remaining === 0) {
            return loadUserStateFromApi();
          }
          return null;
        })
        .catch(() => {});
    }
  });

  if (offlineSyncNowBtn) {
    offlineSyncNowBtn.addEventListener('click', () => {
      flushOfflineQueue()
        .then(({ remaining }) => {
          if (remaining === 0 && currentUser?.role === 'user') {
            return loadUserStateFromApi();
          }
          return null;
        })
        .catch(() => {});
    });
  }

  async function loadUserStateFromApi() {
    const remote = await apiRequest('/api/state');
    useApi = true;
    state = {
      theme: remote.theme || 'light',
      habits: Array.isArray(remote.habits) ? remote.habits : [],
      logs: remote.logs || {},
    };
    saveState();
    storageStatusText.textContent = 'Synced in real time with PostgreSQL.';
    renderAll();
    loadTasksFromApi().catch(() => {});
    loadChecklistsFromApi().catch(() => {});
    loadRoutineFromApi().catch(() => {});
    connectRealtimeSync();
  }

  const bootSplash = document.getElementById('bootSplash');
  const bootStatusText = document.getElementById('bootStatusText');
  let bootColdStartTimer = null;

  function dismissBootSplash() {
    clearTimeout(bootColdStartTimer);
    bootColdStartTimer = null;
    if (!bootSplash) return;
    bootSplash.classList.add('is-done');
    setTimeout(() => {
      bootSplash.classList.add('hidden');
    }, 240);
  }

  function syncApkModeMenuUi(isGuest) {
    if (guestSignInMenuBtn) guestSignInMenuBtn.classList.toggle('hidden', !isGuest);
    if (logoutBtn) logoutBtn.classList.toggle('hidden', isGuest);
    if (settingsProfileTabBtn) settingsProfileTabBtn.classList.toggle('hidden', isGuest);
    if (settingsSecurityTabBtn) settingsSecurityTabBtn.classList.toggle('hidden', isGuest);
    const deactivateRow = document.getElementById('deactivateAccountRow');
    const deleteRow = document.getElementById('deleteAccountRow');
    if (deactivateRow) deactivateRow.classList.toggle('hidden', isGuest);
    if (deleteRow) deleteRow.classList.toggle('hidden', isGuest);
  }

  function enterGuestMode(showNotification = false) {
    setApkMode('guest');
    document.body.classList.add('standalone-offline-apk');
    useApi = false;
    isOfflineMode = false;
    state = loadState();
    currentUser = {
      id: 'local_offline_user',
      username: 'guest',
      displayName: 'Guest',
      email: '',
      avatarUrl: '',
      role: 'user',
      mustChangePassword: false,
      emailVerified: true,
    };
    if (storageStatusText) {
      storageStatusText.textContent = 'Guest Mode · Stored locally on this device.';
    }
    syncApkModeMenuUi(true);
    showAppScreen();
    renderAll();
    renderTasksView();
    renderChecklistsView();
    renderRoutineView();
    if (showNotification) showToast(tr('guestModeToast'));
  }

  if (continueAsGuestBtn) {
    continueAsGuestBtn.addEventListener('click', () => {
      enterGuestMode(true);
    });
  }

  if (guestSignInMenuBtn) {
    guestSignInMenuBtn.addEventListener('click', () => {
      closeProfileDropdown();
      setApkMode('');
      document.body.classList.remove('standalone-offline-apk');
      syncApkModeMenuUi(false);
      useApi = true;
      currentUser = null;
      setAuthMode('login');
      showAuthScreen();
    });
  }

  async function hydrateFromApi() {
    if (isMobileApk()) {
      document.body.classList.add('is-mobile-apk');
      if (apkGuestSection) apkGuestSection.classList.remove('hidden');
    }

    if (bootSplash && bootStatusText) {
      bootStatusText.textContent = tr('bootLoading');
      bootColdStartTimer = setTimeout(() => {
        if (bootStatusText && !bootSplash.classList.contains('is-done')) {
          bootStatusText.textContent = tr('bootWakingServer');
        }
      }, 3000);
    }

    try {
      if (window.location.protocol === 'file:' || (isMobileApk() && getApkMode() === 'guest')) {
        enterGuestMode(false);
        return;
      }
      if (isMobileApk() && !getApkToken()) {
        currentUser = null;
        useApi = true;
        syncApkModeMenuUi(false);
        showAuthScreen();
        return;
      }
      if (isResetPasswordPath()) {
        await showResetPasswordScreen();
        return;
      }
      if (isVerifyEmailPath()) {
        await showVerifyEmailScreen();
        return;
      }
      try {
        const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const fetchTimeout = abortCtrl ? setTimeout(() => abortCtrl.abort(), 12000) : null;
        let res;
        try {
          res = await fetch(resolveApiUrl('/api/auth/me'), {
            headers: getAuthHeaders(),
            signal: abortCtrl ? abortCtrl.signal : undefined,
          });
        } finally {
          if (fetchTimeout) clearTimeout(fetchTimeout);
        }
        if (res.status === 401) {
          clearCachedUser();
          setApkToken('');
          if (isMobileApk()) setApkMode('');
          currentUser = null;
          useApi = true;
          syncApkModeMenuUi(false);
          if (window.location.pathname === '/admin') {
            window.history.replaceState({}, '', '/admin/login');
          }
          showAuthScreen();
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        currentUser = data.user;
        useApi = true;
        isOfflineMode = false;
        document.body.classList.remove('standalone-offline-apk');
        syncApkModeMenuUi(false);
        saveCachedUser(currentUser);
        showAppScreen();
        if (!currentUser.mustChangePassword && currentUser.role === 'user') {
          await flushOfflineQueue();
          await loadUserStateFromApi();
        }
        updateOfflineStatusUi();
      } catch {
        const cachedUser = loadCachedUser();
        if (cachedUser && !isAdminPortalPath()) {
          currentUser = cachedUser;
          useApi = true;
          isOfflineMode = true;
          syncApkModeMenuUi(false);
          showAppScreen();
          renderAll();
          updateOfflineStatusUi();
          return;
        }
        // Fail closed when no prior authenticated user session is cached on this device
        currentUser = null;
        useApi = true;
        showAuthScreen('Could not verify your session. Please sign in to continue.');
      }
    } finally {
      dismissBootSplash();
    }
  }

  async function loadAdminOverview() {
    try {
      adminOverview = await apiRequest('/api/admin/overview');
      renderAdminDashboard();
    } catch (err) {
      showToast(err.message || 'Could not load admin dashboard');
    }
  }

  function renderAdminDashboard() {
    if (!adminOverview) return;
    const { stats, users } = adminOverview;
    adminTotalUsers.textContent = String(stats.totalUsers);
    adminAdminsCount.textContent = `${stats.totalAdmins} staff member${stats.totalAdmins === 1 ? '' : 's'}`;
    adminActiveUsers.textContent = String(stats.activeUsers);
    adminTotalHabits.textContent = String(stats.totalHabits);
    adminTotalCheckIns.textContent = String(stats.totalCheckIns);
    adminTotalReflections.textContent = `${stats.totalReflections} reflection${stats.totalReflections === 1 ? '' : 's'} logged`;

    const perms = getUserPerms();
    const query = (adminUserSearch.value || '').trim().toLowerCase();
    const roleFiltered = adminTab === 'admins'
      ? users.filter((u) => isAdminRole(u.role))
      : users.filter((u) => u.role === 'user');
    const filtered = query
      ? roleFiltered.filter(
          (u) =>
            u.username.toLowerCase().includes(query) ||
            u.displayName.toLowerCase().includes(query) ||
            formatRoleLabel(u.role).toLowerCase().includes(query)
        )
      : roleFiltered;

    adminUsersTableBody.innerHTML = '';
    if (filtered.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 7;
      td.style.textAlign = 'center';
      td.style.color = 'var(--text-muted)';
      td.textContent = adminTab === 'admins' ? 'No matching staff accounts.' : 'No matching users found.';
      tr.appendChild(td);
      adminUsersTableBody.appendChild(tr);
      return;
    }

    for (const u of filtered) {
      const isSelf = currentUser && u.id === currentUser.id;
      const targetIsStaff = isAdminRole(u.role);
      const targetIsSuper = u.role === 'super_admin';
      const tr = document.createElement('tr');

      // User cell
      const userTd = document.createElement('td');
      const userCell = document.createElement('div');
      userCell.className = 'admin-user-cell';
      const disp = document.createElement('span');
      disp.className = 'admin-user-display';
      disp.textContent = u.displayName;
      const handle = document.createElement('span');
      handle.className = 'admin-user-handle';
      handle.textContent = `@${u.username}`;
      userCell.append(disp, handle);
      userTd.appendChild(userCell);

      // Role cell
      const roleTd = document.createElement('td');
      const rolePill = document.createElement('span');
      rolePill.className = roleBadgeClass(u.role);
      rolePill.textContent = formatRoleLabel(u.role);
      roleTd.appendChild(rolePill);

      // Status cell
      const statusTd = document.createElement('td');
      const statusPill = document.createElement('span');
      statusPill.className = `status-pill ${u.isActive ? 'active' : 'disabled'}`;
      statusPill.textContent = u.isActive ? 'Active' : 'Disabled';
      statusTd.appendChild(statusPill);

      // Counts & Joined
      const habitsTd = document.createElement('td');
      habitsTd.textContent = targetIsStaff ? '—' : String(u.habitCount);

      const checkInsTd = document.createElement('td');
      checkInsTd.textContent = targetIsStaff ? '—' : String(u.checkInCount);

      const joinedTd = document.createElement('td');
      joinedTd.textContent = u.createdAt || '—';

      // Actions cell
      const actionsTd = document.createElement('td');
      actionsTd.className = 'align-right';
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'admin-row-actions';

      const canToggleRow = targetIsStaff ? perms.canManageStaff && !targetIsSuper : perms.canToggleUsers;
      const canDeleteRow = targetIsStaff ? perms.canManageStaff && !targetIsSuper : perms.canDeleteUsers;

      if (isSelf) {
        const youTag = document.createElement('span');
        youTag.className = 'you-tag';
        youTag.textContent = 'You';
        actionsWrap.appendChild(youTag);
      } else if (targetIsSuper) {
        const tag = document.createElement('span');
        tag.className = 'you-tag';
        tag.textContent = 'Protected';
        actionsWrap.appendChild(tag);
      } else if (!canToggleRow && !canDeleteRow) {
        const tag = document.createElement('span');
        tag.className = 'you-tag';
        tag.textContent = 'View only';
        actionsWrap.appendChild(tag);
      } else {
        if (canToggleRow) {
          const toggleActiveBtn = document.createElement('button');
          toggleActiveBtn.type = 'button';
          toggleActiveBtn.className = 'btn btn-ghost btn-sm';
          toggleActiveBtn.textContent = u.isActive ? 'Disable' : 'Enable';
          toggleActiveBtn.addEventListener('click', async () => {
            try {
              await apiRequest(`/api/admin/users/${encodeURIComponent(u.id)}`, 'PATCH', { isActive: !u.isActive });
              showToast(`${u.isActive ? 'Disabled' : 'Enabled'} ${u.username}`);
              await loadAdminOverview();
            } catch (err) {
              showToast(err.message);
            }
          });
          actionsWrap.appendChild(toggleActiveBtn);
        }

        if (canDeleteRow) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn-danger btn-sm';
          delBtn.textContent = 'Delete';
          delBtn.addEventListener('click', async () => {
            if (!window.confirm(`Delete account "${u.username}" and all associated data?`)) return;
            try {
              await apiRequest(`/api/admin/users/${encodeURIComponent(u.id)}`, 'DELETE');
              showToast(`Deleted account ${u.username}`);
              await loadAdminOverview();
            } catch (err) {
              showToast(err.message);
            }
          });
          actionsWrap.appendChild(delBtn);
        }
      }

      actionsTd.appendChild(actionsWrap);
      tr.append(userTd, roleTd, statusTd, habitsTd, checkInsTd, joinedTd, actionsTd);
      adminUsersTableBody.appendChild(tr);
    }
  }

  function ensureDayLog(dateKey) {
    if (!state.logs[dateKey]) {
      state.logs[dateKey] = { completed: {}, counts: {}, notes: {}, journal: '', mood: '' };
    }
    if (!state.logs[dateKey].completed) state.logs[dateKey].completed = {};
    if (!state.logs[dateKey].counts) state.logs[dateKey].counts = {};
    if (!state.logs[dateKey].notes) state.logs[dateKey].notes = {};
    return state.logs[dateKey];
  }

  function getHabitTarget(habit) {
    return Math.max(1, Number(habit?.targetCount) || 1);
  }

  function getHabitCount(habit, dateKey) {
    const dayLog = state.logs[dateKey];
    if (!dayLog) return 0;
    const raw = dayLog.counts?.[habit.id];
    if (raw !== undefined && raw !== null) return Math.max(0, Number(raw) || 0);
    return dayLog.completed?.[habit.id] ? getHabitTarget(habit) : 0;
  }

  function isHabitDone(habit, dateKey) {
    return getHabitCount(habit, dateKey) >= getHabitTarget(habit);
  }

  function getHabitDayFraction(habit, dateKey) {
    return Math.min(1, getHabitCount(habit, dateKey) / getHabitTarget(habit));
  }

  const ALL_SCHEDULE_DAYS = [0, 1, 2, 3, 4, 5, 6];
  const DAY_SHORT_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const scheduleDayPicker = document.getElementById('scheduleDayPicker');
  const schedulePresets = document.getElementById('schedulePresets');

  function normalizeScheduleDays(raw) {
    let arr = [];
    if (Array.isArray(raw)) {
      arr = raw.map((n) => parseInt(n, 10));
    } else if (typeof raw === 'string' && raw.trim()) {
      arr = raw.split(',').map((n) => parseInt(n.trim(), 10));
    }
    const clean = [...new Set(arr.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort((a, b) => a - b);
    return clean.length > 0 ? clean : [...ALL_SCHEDULE_DAYS];
  }

  function getHabitScheduleDays(habit) {
    return normalizeScheduleDays(habit?.scheduleDays);
  }

  function isHabitScheduledOnDate(habit, dateKey) {
    const dayOfWeek = fromDateKey(dateKey).getDay();
    return getHabitScheduleDays(habit).includes(dayOfWeek);
  }

  function formatScheduleSummary(days) {
    const norm = normalizeScheduleDays(days);
    if (norm.length === 7) return '';
    const key = norm.join(',');
    if (key === '1,2,3,4,5') return 'Weekdays';
    if (key === '0,6') return 'Weekends';
    return norm.map((d) => DAY_SHORT_NAMES[d]).join(', ');
  }

  function getHabitStartDate(habit) {
    return habit.createdAt || toDateKey(new Date());
  }

  function isHabitActiveOnDate(habit, dateKey, startDateCache = null) {
    const start = startDateCache ? startDateCache.get(habit.id) : getHabitStartDate(habit);
    if (start && dateKey < start) return false;
    return isHabitScheduledOnDate(habit, dateKey);
  }

  function showToast(message, options = null) {
    clearTimeout(toastTimer);
    toastEl.innerHTML = '';

    const hasAction = Boolean(options && options.actionLabel && typeof options.onAction === 'function');
    const iconSpan = document.createElement('span');
    iconSpan.className = `toast-icon${hasAction ? ' is-action' : ''}`;
    iconSpan.setAttribute('aria-hidden', 'true');
    iconSpan.innerHTML = hasAction
      ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`
      : `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;
    toastEl.appendChild(iconSpan);

    const msgSpan = document.createElement('span');
    msgSpan.className = 'toast-msg';
    msgSpan.textContent = message;
    toastEl.appendChild(msgSpan);

    if (hasAction) {
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'toast-undo-btn';
      actionBtn.textContent = options.actionLabel;
      actionBtn.addEventListener('click', () => {
        clearTimeout(toastTimer);
        toastEl.classList.add('hidden');
        options.onAction();
      });
      toastEl.appendChild(actionBtn);
    }

    toastEl.classList.remove('hidden');
    toastEl.classList.remove('is-entering');
    void toastEl.offsetWidth;
    toastEl.classList.add('is-entering');

    const duration = options?.duration || (hasAction ? 5000 : 2600);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
      toastEl.classList.remove('is-entering');
    }, duration);
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    const isDark = state.theme === 'dark';
    sunIcon.classList.toggle('hidden', isDark);
    moonIcon.classList.toggle('hidden', !isDark);
  }

  function getHabitStreak(habitId, referenceDateKey) {
    const habit = state.habits.find((h) => h.id === habitId);
    if (!habit) return 0;
    let streak = 0;
    let cursor = referenceDateKey;
    const minDate = habit.createdAt || addDays(referenceDateKey, -365);
    const hardLimit = addDays(referenceDateKey, -730);
    const stopBefore = minDate < hardLimit ? hardLimit : minDate;

    for (let step = 0; step < 735; step++) {
      if (cursor < stopBefore) break;
      const scheduled = isHabitScheduledOnDate(habit, cursor);
      const done = isHabitDone(habit, cursor);

      if (done) {
        streak += 1;
      } else if (scheduled) {
        // On referenceDateKey (today), allow an in-progress day without breaking prior streak
        if (cursor !== referenceDateKey) break;
      }
      // Unscheduled rest day with no check-in: skip without breaking streak
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  function getMotivationText(done, total) {
    if (total === 0) return tr('motiveEmpty');
    const remaining = total - done;
    if (done === 0) return tr('motiveStart');
    if (remaining === 0) return tr('motiveAllDone');
    if (remaining === 1) return tr('motiveOneLeft');
    if (done / total < 0.5) return tr('motiveKeepGoing');
    return tr('motiveRemaining', { n: remaining });
  }

  function countAllNotes() {
    let count = 0;
    for (const dayLog of Object.values(state.logs)) {
      if (dayLog.journal && dayLog.journal.trim()) count += 1;
      if (dayLog.notes) {
        for (const text of Object.values(dayLog.notes)) {
          if (text && text.trim()) count += 1;
        }
      }
    }
    return count;
  }

  function renderSummary() {
    const scheduledHabits = state.habits.filter((h) => isHabitScheduledOnDate(h, selectedDate));
    const total = scheduledHabits.length;
    const done = scheduledHabits.filter((h) => isHabitDone(h, selectedDate)).length;
    const isRestDayOnly = state.habits.length > 0 && total === 0;
    const pct = isRestDayOnly ? 100 : total === 0 ? 0 : Math.round((done / total) * 100);

    const offset = RING_CIRCUMFERENCE * (1 - pct / 100);
    progressRingFill.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    progressRingFill.style.strokeDashoffset = String(offset);
    progressPercent.textContent = isRestDayOnly ? tr('restShort') : `${trNum(pct)}%`;

    if (mobileHabitsProgressBadge && mobileHabitsProgressTrack && mobileHabitsProgressBarFill) {
      const hasAny = state.habits.length > 0;
      mobileHabitsProgressBadge.classList.toggle('hidden', !hasAny);
      mobileHabitsProgressTrack.classList.toggle('hidden', !hasAny);
      if (hasAny) {
        mobileHabitsProgressBadge.textContent = isRestDayOnly
          ? tr('restShort')
          : `${trNum(done)} / ${trNum(total)} · ${trNum(pct)}%`;
        mobileHabitsProgressBadge.classList.toggle('is-complete', !isRestDayOnly && total > 0 && done === total);
        mobileHabitsProgressBarFill.style.width = `${pct}%`;
      }
    }

    const todayKey = toDateKey(new Date());
    const todayScheduled = state.habits.filter((h) => isHabitScheduledOnDate(h, todayKey));
    const todayDone = todayScheduled.filter((h) => isHabitDone(h, todayKey)).length;
    const todayRemaining = Math.max(0, todayScheduled.length - todayDone);
    if (habitsRemainingBadge) {
      habitsRemainingBadge.textContent = todayRemaining > 99 ? `${trNum(99)}+` : trNum(todayRemaining);
      habitsRemainingBadge.classList.toggle('hidden', todayRemaining === 0);
    }
    if (tasksHabitsGlanceBtn && tasksHabitsGlanceText) {
      if (todayScheduled.length > 0) {
        tasksHabitsGlanceText.textContent = tr('habitsTodayGlance', { done: todayDone, total: todayScheduled.length });
        tasksHabitsGlanceBtn.classList.toggle('all-done', todayDone === todayScheduled.length);
        tasksHabitsGlanceBtn.classList.remove('hidden');
      } else {
        tasksHabitsGlanceBtn.classList.add('hidden');
      }
    }
    selectedDayLabel.textContent = selectedDate === todayKey ? tr('todaysProgress') : tr('selectedDay');
    completedCountText.textContent = isRestDayOnly
      ? tr('restDay')
      : tr('completedOf', { done, total });
    progressMotivation.textContent = isRestDayOnly
      ? tr('restDayMotivation')
      : getMotivationText(done, total);

    // Best streak across habits
    let best = 0;
    let bestHabitObj = null;
    for (const h of state.habits) {
      const s = getHabitStreak(h.id, todayKey);
      if (s > best) {
        best = s;
        bestHabitObj = h;
      }
    }
    bestStreakValue.textContent = trNum(best);
    bestStreakUnit.textContent = best === 1 ? tr('day') : tr('days');
    bestStreakHabit.innerHTML = '';
    if (best > 0 && bestHabitObj) {
      const iconWrap = document.createElement('span');
      iconWrap.style.display = 'inline-flex';
      iconWrap.style.color = bestHabitObj.color;
      iconWrap.innerHTML = renderIconSvg(resolveIconKey(bestHabitObj), 13);
      const textSpan = document.createElement('span');
      textSpan.textContent = bestHabitObj.name;
      bestStreakHabit.append(iconWrap, textSpan);
    } else {
      bestStreakHabit.textContent = tr('keepChainGoing');
    }

    // 7-day consistency (counts each habit only from its start date onward)
    const startDates = new Map(state.habits.map((h) => [h.id, getHabitStartDate(h)]));
    let weeklyDone = 0;
    let weeklyFractionSum = 0;
    let weeklyPossible = 0;
    for (let i = 0; i < 7; i++) {
      const key = addDays(todayKey, -i);
      for (const h of state.habits) {
        if (!isHabitActiveOnDate(h, key, startDates)) continue;
        weeklyPossible += 1;
        const frac = getHabitDayFraction(h, key);
        weeklyFractionSum += frac;
        if (frac >= 1) weeklyDone += 1;
      }
    }
    const weeklyPct = weeklyPossible === 0 ? 0 : Math.round((weeklyFractionSum / weeklyPossible) * 100);
    weeklyRateValue.textContent = `${trNum(weeklyPct)}%`;
    weeklyLogsCount.textContent = tr('checkinsIn7d', { count: weeklyDone, s: weeklyDone === 1 ? '' : 's' });

    const totalNotes = countAllNotes();
    notesCountValue.textContent = trNum(totalNotes);
    notesCountUnit.textContent = totalNotes === 1 ? tr('entry') : tr('entries');
  }

  function renderCategories() {
    const categories = ['All', ...new Set(state.habits.map((h) => h.category))];
    if (!categories.includes(selectedCategory)) selectedCategory = 'All';

    categoryFilterBar.innerHTML = '';
    for (const cat of categories) {
      const btn = document.createElement('button');
      const isSelected = cat === selectedCategory;
      btn.type = 'button';
      btn.role = 'tab';
      btn.setAttribute('aria-selected', String(isSelected));
      btn.className = `filter-pill${isSelected ? ' active' : ''}`;
      btn.textContent = trCat(cat);
      btn.addEventListener('click', () => {
        selectedCategory = cat;
        renderCategories();
        renderHabitList();
      });
      categoryFilterBar.appendChild(btn);
    }
  }

  function renderHabitList() {
    const filtered = selectedCategory === 'All'
      ? state.habits
      : state.habits.filter((h) => h.category === selectedCategory);

    if (state.habits.length === 0) {
      habitList.innerHTML = '';
      emptyHabitsState.classList.remove('hidden');
      return;
    }
    emptyHabitsState.classList.add('hidden');

    const dayLog = state.logs[selectedDate] || { completed: {}, notes: {} };
    const todayKey = toDateKey(new Date());

    habitList.innerHTML = '';

    const scheduledList = filtered.filter((h) => isHabitScheduledOnDate(h, selectedDate));
    const restDayList = filtered.filter((h) => !isHabitScheduledOnDate(h, selectedDate));
    const orderedHabits = [...scheduledList, ...restDayList];
    let restDividerAdded = false;

    for (const habit of orderedHabits) {
      const isScheduled = isHabitScheduledOnDate(habit, selectedDate);
      if (!isScheduled && !restDividerAdded) {
        const divider = document.createElement('div');
        divider.className = 'habit-rest-divider';
        divider.textContent = tr('restDayDivider');
        habitList.appendChild(divider);
        restDividerAdded = true;
      }

      const targetCount = getHabitTarget(habit);
      const currentCount = getHabitCount(habit, selectedDate);
      const isDone = currentCount >= targetCount;
      const isMulti = targetCount > 1;
      const noteText = dayLog.notes?.[habit.id] || '';
      const isNoteOpen = openNoteHabitId === habit.id;
      const streak = getHabitStreak(habit.id, todayKey);
      const scheduleSummary = formatScheduleSummary(getHabitScheduleDays(habit));

      const item = document.createElement('article');
      item.className = `habit-item${isDone ? ' completed' : ''}${!isScheduled ? ' rest-day' : ''}`;
      item.dataset.habitId = habit.id;
      item.dataset.habitGroup = isScheduled ? 'scheduled' : 'rest';
      item.style.setProperty('--habit-color', habit.color);

      const groupCount = isScheduled ? scheduledList.length : restDayList.length;
      const top = document.createElement('div');
      top.className = `habit-top${groupCount > 1 ? ' has-drag' : ''}`;

      // Drag handle (visible when 2+ habits can be reordered in this group)
      let dragHandle = null;
      if (groupCount > 1) {
        dragHandle = document.createElement('button');
        dragHandle.type = 'button';
        dragHandle.className = 'habit-drag-handle';
        dragHandle.title = 'Drag to reorder';
        dragHandle.setAttribute('aria-label', `Reorder ${habit.name}`);
        dragHandle.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>`;
      }

      // Check button
      const isBeforeStart = Boolean(habit.createdAt && selectedDate < habit.createdAt);
      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'check-btn';
      checkBtn.disabled = isBeforeStart;
      checkBtn.setAttribute('aria-pressed', String(isDone));
      if (isBeforeStart) {
        checkBtn.title = `Starts ${formatDateLabel(habit.createdAt)}`;
      }
      checkBtn.setAttribute('aria-label', `Mark ${habit.name} as ${isDone ? 'incomplete' : 'complete'}`);
      checkBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;
      checkBtn.addEventListener('click', () => toggleHabitCompletion(habit.id, selectedDate));

      // Icon badge
      const iconEl = document.createElement('span');
      iconEl.className = 'habit-icon-badge';
      iconEl.innerHTML = renderIconSvg(resolveIconKey(habit), 17);

      // Info
      const info = document.createElement('div');
      info.className = 'habit-info';

      const nameRow = document.createElement('div');
      nameRow.className = 'habit-name-row';

      const nameEl = document.createElement('span');
      nameEl.className = 'habit-name';
      nameEl.textContent = habit.name;

      const tagEl = document.createElement('span');
      tagEl.className = 'habit-tag';
      tagEl.textContent = trCat(habit.category);

      nameRow.append(nameEl, tagEl);

      const meta = document.createElement('div');
      meta.className = 'habit-meta';

      if (!isScheduled) {
        const restBadge = document.createElement('span');
        restBadge.className = `rest-day-pill${isDone ? ' bonus' : ''}`;
        restBadge.textContent = isDone ? tr('bonus') : tr('restDay');
        meta.appendChild(restBadge);
      }

      if (scheduleSummary) {
        const schedEl = document.createElement('span');
        schedEl.className = 'habit-schedule-tag';
        schedEl.textContent = scheduleSummary;
        meta.appendChild(schedEl);
      }

      if (isMulti) {
        const timesEl = document.createElement('span');
        timesEl.textContent = habit.goal
          ? `${tr('timesPerDayShort', { n: targetCount })} · ${habit.goal}`
          : tr('timesPerDayFull', { n: targetCount });
        meta.appendChild(timesEl);
      } else if (habit.goal) {
        const goalEl = document.createElement('span');
        goalEl.textContent = tr('targetPrefix', { goal: habit.goal });
        meta.appendChild(goalEl);
      }

      const streakEl = document.createElement('span');
      streakEl.className = `streak-badge${streak >= 3 ? ' hot' : ''}`;
      if (streak > 0) {
        streakEl.innerHTML = `${renderFlameSvg(13)}<span>${tr('streakDays', { n: streak })}</span>`;
      } else {
        streakEl.textContent = tr('noStreakYet');
      }
      meta.appendChild(streakEl);

      info.append(nameRow, meta);

      // Actions (secondary utilities stay cleanly separated from counter)
      const actions = document.createElement('div');
      actions.className = 'habit-actions';

      const noteBtn = document.createElement('button');
      noteBtn.type = 'button';
      noteBtn.className = `note-toggle-btn${isNoteOpen ? ' active' : ''}${noteText.trim() ? ' has-note' : ''}`;
      noteBtn.setAttribute('aria-expanded', String(isNoteOpen));
      const noteBtnLabel = isNoteOpen ? tr('hideNote') : (noteText.trim() ? tr('note') : tr('addNote'));
      noteBtn.setAttribute('aria-label', `${noteBtnLabel}: ${habit.name}`);
      noteBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg><span>${noteBtnLabel}</span>`;
      noteBtn.addEventListener('click', () => {
        openNoteHabitId = openNoteHabitId === habit.id ? null : habit.id;
        renderHabitList();
        if (openNoteHabitId === habit.id) {
          const input = habitList.querySelector(`[data-note-input="${habit.id}"]`);
          if (input) input.focus();
        }
      });

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-btn';
      editBtn.title = 'Edit habit';
      editBtn.setAttribute('aria-label', `Edit ${habit.name}`);
      editBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>`;
      editBtn.addEventListener('click', () => openHabitModal(habit));

      actions.append(noteBtn, editBtn);
      if (dragHandle) {
        top.append(dragHandle, checkBtn, iconEl, info, actions);
      } else {
        top.append(checkBtn, iconEl, info, actions);
      }
      item.appendChild(top);

      if (isMulti) {
        const counterRow = document.createElement('div');
        counterRow.className = 'habit-counter-row';

        const progressCol = document.createElement('div');
        progressCol.className = 'habit-progress-col';

        const progressHeader = document.createElement('div');
        progressHeader.className = 'habit-progress-header';

        const progressCaption = document.createElement('span');
        progressCaption.className = 'habit-progress-caption';
        progressCaption.textContent = isDone
          ? tr('goalReached', { done: currentCount, total: targetCount })
          : tr('completedOf', { done: currentCount, total: targetCount });

        const pctNum = Math.min(100, Math.round((currentCount / targetCount) * 100));
        const progressPct = document.createElement('span');
        progressPct.className = 'habit-progress-pct';
        progressPct.textContent = `${trNum(pctNum)}%`;

        progressHeader.append(progressCaption, progressPct);

        const track = document.createElement('div');
        track.className = 'habit-progress-track';
        const fill = document.createElement('div');
        fill.className = 'habit-progress-fill';
        fill.style.width = `${pctNum}%`;
        track.appendChild(fill);

        progressCol.append(progressHeader, track);

        const stepper = document.createElement('div');
        stepper.className = 'habit-stepper';
        stepper.setAttribute('aria-label', `${habit.name} daily count`);

        const decBtn = document.createElement('button');
        decBtn.type = 'button';
        decBtn.className = 'stepper-btn';
        decBtn.textContent = '−';
        decBtn.disabled = currentCount <= 0;
        decBtn.setAttribute('aria-label', `Decrease ${habit.name} count`);
        decBtn.addEventListener('click', () => updateHabitCount(habit.id, selectedDate, currentCount - 1));

        const countLabel = document.createElement('span');
        countLabel.className = 'stepper-count';
        countLabel.textContent = `${trNum(currentCount)} / ${trNum(targetCount)}`;

        const incBtn = document.createElement('button');
        incBtn.type = 'button';
        incBtn.className = `stepper-btn stepper-btn-plus${isDone ? '' : ' primary'}`;
        incBtn.textContent = '+';
        incBtn.setAttribute('aria-label', `Increase ${habit.name} count`);
        incBtn.addEventListener('click', () => updateHabitCount(habit.id, selectedDate, currentCount + 1));

        stepper.append(decBtn, countLabel, incBtn);
        counterRow.append(progressCol, stepper);
        item.appendChild(counterRow);
      }

      // Note editor or preview
      if (isNoteOpen) {
        const noteBox = document.createElement('div');
        noteBox.className = 'habit-note-box';

        const textarea = document.createElement('textarea');
        textarea.className = 'habit-note-input';
        textarea.rows = 2;
        textarea.dataset.noteInput = habit.id;
        textarea.placeholder = `Note your progress for "${habit.name}" on ${selectedDate}...`;
        textarea.value = noteText;
        textarea.addEventListener('input', (e) => {
          const log = ensureDayLog(selectedDate);
          const noteVal = e.target.value;
          log.notes[habit.id] = noteVal;
          saveState();
          const totalNotes = countAllNotes();
          notesCountValue.textContent = trNum(totalNotes);
          notesCountUnit.textContent = totalNotes === 1 ? tr('entry') : tr('entries');
          noteBtn.classList.toggle('has-note', Boolean(noteVal.trim()));

          const dateSnapshot = selectedDate;
          const countSnapshot = getHabitCount(habit, dateSnapshot);
          const completedSnapshot = countSnapshot >= getHabitTarget(habit);
          clearTimeout(noteSaveTimers.get(habit.id));
          noteSaveTimers.set(
            habit.id,
            setTimeout(() => {
              syncToApi(() =>
                apiRequest(`/api/logs/${dateSnapshot}/habit/${encodeURIComponent(habit.id)}`, 'PUT', {
                  completed: completedSnapshot,
                  count: countSnapshot,
                  note: noteVal,
                })
              );
            }, 350)
          );
        });

        noteBox.appendChild(textarea);
        item.appendChild(noteBox);
      } else if (noteText.trim()) {
        const preview = document.createElement('button');
        preview.type = 'button';
        preview.className = 'habit-note-preview';
        preview.textContent = noteText;
        preview.title = 'Click to edit note';
        preview.addEventListener('click', () => {
          openNoteHabitId = habit.id;
          renderHabitList();
          const input = habitList.querySelector(`[data-note-input="${habit.id}"]`);
          if (input) input.focus();
        });
        item.appendChild(preview);
      }

      habitList.appendChild(item);
    }

    // Subtle inline quick-add ghost row at the bottom of the habit list
    const inlineAddBtn = document.createElement('button');
    inlineAddBtn.type = 'button';
    inlineAddBtn.className = 'inline-add-habit-row';
    inlineAddBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg><span>${tr('addAnotherHabit')}</span>`;
    inlineAddBtn.addEventListener('click', () => openHabitModal(null));
    habitList.appendChild(inlineAddBtn);
  }

  function renderJournal() {
    const dayLog = state.logs[selectedDate] || { journal: '', mood: '' };
    journalDateSubtitle.textContent = formatDateLabel(selectedDate);
    dailyJournalInput.value = dayLog.journal || '';
    dailyJournalInput.dataset.mood = dayLog.mood || '';
    if (typeof syncJournalEditorUi === 'function') syncJournalEditorUi();

    const moodBtns = moodButtons.querySelectorAll('.mood-btn');
    moodBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mood === (dayLog.mood || ''));
    });
  }

  function renderHistoryMatrix() {
    historyMatrix.innerHTML = '';
    if (state.habits.length === 0) {
      historyMatrix.innerHTML = `<p class="panel-subtitle">${tr('rhythmEmpty')}</p>`;
      return;
    }

    const todayKey = toDateKey(new Date());
    const days = [];
    for (let i = 13; i >= 0; i--) {
      days.push(addDays(todayKey, -i));
    }

    // Header row with day numbers
    const headerRow = document.createElement('div');
    headerRow.className = 'matrix-row matrix-header-row';

    const emptyLabel = document.createElement('div');
    emptyLabel.className = 'matrix-label';
    emptyLabel.textContent = tr('habitCol');
    headerRow.appendChild(emptyLabel);

    for (const d of days) {
      const dt = fromDateKey(d);
      const cell = document.createElement('div');
      cell.className = `matrix-day-header${d === selectedDate ? ' selected-day-header' : ''}`;
      const wkLetters = getLangCode() === 'bn'
        ? ['র', 'সো', 'ম', 'বু', 'বৃ', 'শু', 'শ']
        : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
      const wkSpan = document.createElement('span');
      wkSpan.className = 'matrix-day-wk';
      wkSpan.textContent = wkLetters[dt.getDay()];
      const numSpan = document.createElement('span');
      numSpan.className = 'matrix-day-num';
      numSpan.textContent = trNum(dt.getDate());
      cell.append(wkSpan, numSpan);
      cell.title = formatDateLabel(d);
      headerRow.appendChild(cell);
    }
    historyMatrix.appendChild(headerRow);

    // One row per habit
    for (const habit of state.habits) {
      const row = document.createElement('div');
      row.className = 'matrix-row';

      let hitsIn14 = 0;
      let activeIn14 = 0;
      for (const d of days) {
        if (isHabitActiveOnDate(habit, d)) {
          activeIn14 += 1;
          if (isHabitDone(habit, d)) hitsIn14 += 1;
        }
      }

      const label = document.createElement('div');
      label.className = 'matrix-label';
      label.style.setProperty('--label-color', habit.color);
      label.title = habit.name;
      label.innerHTML = renderIconSvg(resolveIconKey(habit), 14);
      const labelText = document.createElement('span');
      labelText.textContent = habit.name;
      const mobileStat = document.createElement('span');
      mobileStat.className = 'matrix-mobile-stat';
      mobileStat.textContent = tr('mobileStatDays', { done: hitsIn14, total: activeIn14 });
      label.append(labelText, mobileStat);
      row.appendChild(label);

      for (const d of days) {
        const dt = fromDateKey(d);
        const isBeforeStart = Boolean(habit.createdAt && d < habit.createdAt);
        const isScheduled = isHabitScheduledOnDate(habit, d);
        const target = getHabitTarget(habit);
        const count = isBeforeStart ? 0 : getHabitCount(habit, d);
        const done = !isBeforeStart && count >= target;
        const partial = !isBeforeStart && !done && count > 0;
        const isRestCell = !isBeforeStart && !isScheduled && !done && !partial;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `matrix-cell${isBeforeStart ? ' before-start' : done ? ' done' : partial ? ' partial' : isRestCell ? ' rest-day' : ''}${d === selectedDate ? ' selected-day' : ''}`;
        btn.style.setProperty('--cell-color', habit.color);

        const dayNumSpan = document.createElement('span');
        dayNumSpan.className = 'matrix-cell-day';
        dayNumSpan.textContent = trNum(dt.getDate());
        btn.appendChild(dayNumSpan);

        if (isBeforeStart) {
          btn.disabled = true;
          btn.title = `${habit.name} · Not started yet (created ${formatDateLabel(habit.createdAt)})`;
          btn.setAttribute('aria-label', btn.title);
        } else {
          const statusSuffix = isRestCell
            ? ' (Rest day)'
            : target > 1
              ? ` (${count}/${target})`
              : done
                ? ' (Done)'
                : '';
          btn.title = `${habit.name} · ${formatDateLabel(d)}${statusSuffix}`;
          btn.setAttribute('aria-label', btn.title);
          btn.addEventListener('click', () => {
            if (target > 1) {
              const nextCount = count >= target ? 0 : count + 1;
              updateHabitCount(habit.id, d, nextCount);
            } else {
              toggleHabitCompletion(habit.id, d);
            }
          });
        }
        row.appendChild(btn);
      }

      historyMatrix.appendChild(row);
    }
  }

  function updateHabitsGreeting() {
    const el = document.getElementById('habitsGreetingText');
    if (!el) return;
    const hr = new Date().getHours();
    const isBn = getLangCode() === 'bn';
    const rawName = (currentUser?.displayName || '').trim();
    const firstName = rawName && rawName !== 'My Journal' ? rawName.split(/\s+/)[0] : '';
    const greet = isBn
      ? (hr < 12 ? 'শুভ সকাল' : hr < 17 ? 'শুভ দুপুর' : hr < 20 ? 'শুভ সন্ধ্যা' : 'শুভ রাত্রি')
      : (hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening');
    el.textContent = firstName ? `${greet}, ${firstName}` : greet;
  }

  function renderHabitsWeekStrip() {
    const strip = document.getElementById('habitsWeekStrip');
    if (!strip) return;
    const todayKey = toDateKey(new Date());
    const isBn = getLangCode() === 'bn';
    const wdShort = isBn ? ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'] : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    // Anchor the 7-day window so today is the right edge unless selectedDate is older than 6 days ago
    const sixDaysAgo = addDays(todayKey, -6);
    const windowEnd = selectedDate < sixDaysAgo ? selectedDate : todayKey;

    strip.innerHTML = '';
    for (let offset = -6; offset <= 0; offset++) {
      const key = addDays(windowEnd, offset);
      const dt = fromDateKey(key);
      const isSelected = key === selectedDate;
      const isToday = key === todayKey;
      const activity = getDayActivityState(key);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `week-strip-day${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`;
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.setAttribute('aria-label', formatDateLabel(key));
      btn.title = formatDateLabel(key);

      const wd = document.createElement('span');
      wd.className = 'week-strip-wd';
      wd.textContent = wdShort[dt.getDay()];

      const num = document.createElement('span');
      num.className = 'week-strip-num';
      num.textContent = trNum(dt.getDate());

      const dot = document.createElement('i');
      dot.className = `cal-dot${activity ? ` ${activity}` : ''}`;
      dot.setAttribute('aria-hidden', 'true');

      btn.append(wd, num, dot);
      btn.addEventListener('click', () => {
        if (selectedDate === key) return;
        selectedDate = key;
        openNoteHabitId = null;
        renderAll();
      });
      strip.appendChild(btn);
    }
  }

  const DAILY_QUOTES = [
    { en: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', bn: 'আমরা বারবার যা করি, তা-ই আমাদের পরিচয়। উৎকর্ষ কোনো একক কাজ নয়, এটি একটি অভ্যাস।', author: 'Aristotle', authorBn: 'অ্যারিস্টটল' },
    { en: 'You do not rise to the level of your goals. You fall to the level of your systems.', bn: 'আপনি আপনার লক্ষ্যের স্তরে ওঠেন না; আপনি আপনার সিস্টেমের স্তরে নেমে আসেন।', author: 'James Clear', authorBn: 'জেমস ক্লিয়ার' },
    { en: 'Small daily improvements over time lead to stunning results.', bn: 'প্রতিদিনের ছোট ছোট উন্নতি সময়ের সাথে অসাধারণ ফল এনে দেয়।', author: 'Robin Sharma', authorBn: 'রবিন শর্মা' },
    { en: 'How we spend our days is, of course, how we spend our lives.', bn: 'আমরা আমাদের প্রতিটি দিন যেভাবে কাটাই, সেভাবেই আমাদের জীবন কাটে।', author: 'Annie Dillard', authorBn: 'অ্যানি ডিলার্ড' },
    { en: 'A journey of a thousand miles begins with a single step.', bn: 'হাজার মাইলের যাত্রা শুরু হয় একটি মাত্র পদক্ষেপ দিয়ে।', author: 'Lao Tzu', authorBn: 'লাও জু' },
    { en: 'Success is the sum of small efforts, repeated day in and day out.', bn: 'সাফল্য হলো প্রতিদিন বারবার করা ছোট ছোট প্রচেষ্টার সমষ্টি।', author: 'Robert Collier', authorBn: 'রবার্ট কলিয়ার' },
    { en: 'You cannot cross the sea merely by standing and staring at the water.', bn: 'শুধু দাঁড়িয়ে জল দেখলেই সমুদ্র পাড়ি দেওয়া যায় না।', author: 'Rabindranath Tagore', authorBn: 'রবীন্দ্রনাথ ঠাকুর' },
    { en: 'Discipline is choosing between what you want now and what you want most.', bn: 'শৃঙ্খলা হলো এখন যা চাইছেন আর সবচেয়ে বেশি যা চান—এই দুটির মধ্যে সঠিকটি বেছে নেওয়া।', author: 'Abraham Lincoln', authorBn: 'আব্রাহাম লিংকন' },
    { en: 'The secret of your future is hidden in your daily routine.', bn: 'আপনার ভবিষ্যতের রহস্য লুকিয়ে আছে আপনার দৈনন্দিন রুটিনে।', author: 'Mike Murdock', authorBn: 'মাইক মার্ডক' },
    { en: 'Waste no more time arguing about what a good person should be. Be one.', bn: 'ভালো মানুষ কেমন হওয়া উচিত তা নিয়ে তর্ক করে সময় নষ্ট করবেন না। নিজেই তেমন হোন।', author: 'Marcus Aurelius', authorBn: 'মার্কাস অরেলিয়াস' },
    { en: 'Consistency is what transforms average into excellence.', bn: 'ধারাবাহিকতাই সাধারণকে অসাধারণে রূপান্তরিত করে।', author: 'Tony Robbins', authorBn: 'টনি রবিনস' },
    { en: 'Do something today that your future self will thank you for.', bn: 'আজ এমন কিছু করুন যার জন্য আপনার ভবিষ্যতের আমিকে ধন্যবাদ দিতে ইচ্ছে করবে।', author: 'Sean Patrick Flanery', authorBn: 'শন প্যাট্রিক ফ্ল্যানারি' },
    { en: 'It does not matter how slowly you go as long as you do not stop.', bn: 'আপনি কতটা ধীরে এগোচ্ছেন তা গুরুত্বপূর্ণ নয়, যতক্ষণ না আপনি থেমে যাচ্ছেন।', author: 'Confucius', authorBn: 'কনফুসিয়াস' },
    { en: 'Motivation gets you going, but habit keeps you growing.', bn: 'অনুপ্রেরণা আপনাকে শুরু করতে সাহায্য করে, কিন্তু অভ্যাস আপনাকে এগিয়ে নিয়ে যায়।', author: 'John C. Maxwell', authorBn: 'জন সি. ম্যাক্সওয়েল' },
    { en: 'First forget inspiration. Habit is more dependable.', bn: 'প্রথমে অনুপ্রেরণার অপেক্ষা ছাড়ুন। অভ্যাস অনেক বেশি নির্ভরযোগ্য।', author: 'Octavia E. Butler', authorBn: 'অক্টাভিয়া ই. বাটলার' },
    { en: 'Well begun is half done.', bn: 'সুন্দর শুরু মানেই অর্ধেক কাজ সম্পন্ন।', author: 'Aristotle', authorBn: 'অ্যারিস্টটল' },
    { en: 'Focus on being productive instead of busy.', bn: 'ব্যস্ত থাকার চেয়ে কার্যকর হওয়ার দিকে মনোযোগ দিন।', author: 'Tim Ferriss', authorBn: 'টিম ফেরিস' },
    { en: 'Luck is what happens when preparation meets opportunity.', bn: 'প্রস্তুতি আর সুযোগের মিলনকেই আমরা ভাগ্য বলি।', author: 'Seneca', authorBn: 'সেনেকা' },
    { en: 'Action is the foundational key to all success.', bn: 'কাজ শুরু করাই সকল সাফল্যের মূল চাবিকাঠি।', author: 'Pablo Picasso', authorBn: 'পাবলো পিকাসো' },
    { en: 'What you do every day matters more than what you do once in a while.', bn: 'মাঝে মাঝে যা করেন তার চেয়ে প্রতিদিন যা করেন, তা অনেক বেশি গুরুত্বপূর্ণ।', author: 'Gretchen Rubin', authorBn: 'গ্রেচেন রুবিন' },
  ];

  const DAILY_QUOTE_CACHE_KEY = 'cadence_daily_quote_v1';
  let quoteOffset = 0;
  let liveQuote = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DAILY_QUOTE_CACHE_KEY) || 'null');
      return saved && saved.date === toDateKey(new Date()) && saved.text ? saved : null;
    } catch {
      return null;
    }
  })();
  let liveQuoteRequested = false;

  function getQuoteForDate(dateKey, offset = 0) {
    let hash = 0;
    const str = String(dateKey || '2026-01-01');
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    const idx = (hash + offset) % DAILY_QUOTES.length;
    return DAILY_QUOTES[idx];
  }

  function getActiveQuoteDisplay() {
    const isBn = getLangCode() === 'bn';
    const todayKey = toDateKey(new Date());
    if (!isBn && liveQuote && liveQuote.text && (selectedDate === todayKey || liveQuote.isRandom)) {
      return { text: liveQuote.text, author: liveQuote.author || 'Unknown' };
    }
    const q = getQuoteForDate(selectedDate, quoteOffset);
    return {
      text: isBn ? q.bn : q.en,
      author: isBn ? q.authorBn : q.author,
    };
  }

  async function fetchLiveDailyQuote({ random = false } = {}) {
    if (isStandaloneOfflineApp() || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      if (random) {
        quoteOffset = (quoteOffset + 1) % DAILY_QUOTES.length;
        renderDailyQuote();
      }
      return;
    }
    try {
      const res = await fetch(resolveApiUrl(random ? '/api/quote?random=1' : '/api/quote'));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data?.quote?.text) {
        liveQuote = {
          text: data.quote.text,
          author: data.quote.author || 'Unknown',
          date: toDateKey(new Date()),
          isRandom: Boolean(random),
        };
        if (!random) {
          try {
            localStorage.setItem(DAILY_QUOTE_CACHE_KEY, JSON.stringify(liveQuote));
          } catch { /* ignore */ }
        }
        renderDailyQuote();
        return;
      }
    } catch { /* fallback to offline collection */ }
    if (random) {
      liveQuote = null;
      quoteOffset = (quoteOffset + 1) % DAILY_QUOTES.length;
      renderDailyQuote();
    }
  }

  function renderDailyQuote() {
    const textEl = document.getElementById('dailyQuoteText');
    const authorEl = document.getElementById('dailyQuoteAuthor');
    if (!textEl || !authorEl) return;
    if (!liveQuote && !liveQuoteRequested && getLangCode() !== 'bn') {
      liveQuoteRequested = true;
      fetchLiveDailyQuote({ random: false });
    }
    const active = getActiveQuoteDisplay();
    textEl.textContent = `“${active.text}”`;
    authorEl.textContent = `— ${active.author}`;
  }

  const nextQuoteBtn = document.getElementById('nextQuoteBtn');
  const copyQuoteBtn = document.getElementById('copyQuoteBtn');
  if (nextQuoteBtn) {
    nextQuoteBtn.addEventListener('click', () => {
      if (getLangCode() === 'bn') {
        quoteOffset = (quoteOffset + 1) % DAILY_QUOTES.length;
        renderDailyQuote();
      } else {
        fetchLiveDailyQuote({ random: true });
      }
    });
  }
  if (copyQuoteBtn) {
    copyQuoteBtn.addEventListener('click', async () => {
      const active = getActiveQuoteDisplay();
      const formatted = `"${active.text}" — ${active.author}`;
      try {
        await navigator.clipboard.writeText(formatted);
        showToast(tr('quoteCopiedToast'));
      } catch {
        showToast(tr('quoteCopiedToast'));
      }
    });
  }

  function renderAll() {
    updateHabitsGreeting();
    renderHabitsWeekStrip();
    renderDailyQuote();
    const todayKey = toDateKey(new Date());
    if (selectedDate > todayKey) selectedDate = todayKey;
    dateDisplayText.textContent = formatDateLabel(selectedDate);
    datePickerInput.value = selectedDate;
    datePickerInput.max = todayKey;
    nextDayBtn.disabled = selectedDate >= todayKey;
    const jumpTodayBtnEl = document.getElementById('jumpTodayBtn');
    if (jumpTodayBtnEl) jumpTodayBtnEl.classList.toggle('hidden', selectedDate === todayKey);
    if (typeof renderCalendarPopover === 'function' && !document.getElementById('calendarPopover')?.classList.contains('hidden')) {
      renderCalendarPopover();
    }
    applyTheme();
    renderSummary();
    renderCategories();
    renderHabitList();
    renderJournal();
    renderHistoryMatrix();
  }

  function updateHabitCount(habitId, dateKey, nextCount) {
    const habit = state.habits.find((h) => h.id === habitId);
    if (!habit) return;
    if (habit.createdAt && dateKey < habit.createdAt) return;
    const target = getHabitTarget(habit);
    const clamped = Math.min(999, Math.max(0, parseInt(nextCount, 10) || 0));
    const isDone = clamped >= target;

    const log = ensureDayLog(dateKey);
    if (clamped > 0) {
      log.counts[habitId] = clamped;
    } else {
      delete log.counts[habitId];
    }
    if (isDone) {
      log.completed[habitId] = true;
    } else {
      delete log.completed[habitId];
    }

    const noteVal = log.notes?.[habitId] || '';
    saveState();
    renderSummary();
    renderHabitList();
    renderHistoryMatrix();
    syncToApi(() =>
      apiRequest(`/api/logs/${dateKey}/habit/${encodeURIComponent(habitId)}`, 'PUT', {
        completed: isDone,
        count: clamped,
        note: noteVal,
      })
    );
  }

  function toggleHabitCompletion(habitId, dateKey) {
    const habit = state.habits.find((h) => h.id === habitId);
    if (!habit) return;
    const target = getHabitTarget(habit);
    const done = isHabitDone(habit, dateKey);
    updateHabitCount(habitId, dateKey, done ? 0 : target);
  }

  // Modal helpers
  function selectPickerValue(container, attr, value) {
    container.querySelectorAll('button').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset[attr] === value);
    });
  }

  function getSelectedPickerValue(container, attr, fallback) {
    const active = container.querySelector('button.selected');
    return active ? active.dataset[attr] : fallback;
  }

  function setSchedulePickerDays(days) {
    if (!scheduleDayPicker) return;
    const norm = normalizeScheduleDays(days);
    const set = new Set(norm);
    scheduleDayPicker.querySelectorAll('.schedule-day-btn').forEach((btn) => {
      const active = set.has(Number(btn.dataset.day));
      btn.classList.toggle('selected', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    syncSchedulePresetHighlight(norm);
  }

  function getSchedulePickerDays() {
    if (!scheduleDayPicker) return [...ALL_SCHEDULE_DAYS];
    const selected = [];
    scheduleDayPicker.querySelectorAll('.schedule-day-btn.selected').forEach((btn) => {
      selected.push(Number(btn.dataset.day));
    });
    return normalizeScheduleDays(selected);
  }

  function syncSchedulePresetHighlight(days) {
    if (!schedulePresets) return;
    const key = normalizeScheduleDays(days).join(',');
    schedulePresets.querySelectorAll('.schedule-preset-btn').forEach((btn) => {
      const preset = btn.dataset.preset;
      const isActive =
        (preset === 'everyday' && key === '0,1,2,3,4,5,6') ||
        (preset === 'weekdays' && key === '1,2,3,4,5') ||
        (preset === 'weekends' && key === '0,6');
      btn.classList.toggle('active', isActive);
    });
  }

  if (scheduleDayPicker) {
    scheduleDayPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('.schedule-day-btn');
      if (!btn) return;
      const isSelected = btn.classList.contains('selected');
      const selectedCount = scheduleDayPicker.querySelectorAll('.schedule-day-btn.selected').length;
      if (isSelected && selectedCount <= 1) {
        showToast('Select at least one day');
        return;
      }
      btn.classList.toggle('selected', !isSelected);
      btn.setAttribute('aria-pressed', String(!isSelected));
      syncSchedulePresetHighlight(getSchedulePickerDays());
    });
  }

  if (schedulePresets) {
    schedulePresets.addEventListener('click', (e) => {
      const btn = e.target.closest('.schedule-preset-btn');
      if (!btn) return;
      if (btn.dataset.preset === 'everyday') setSchedulePickerDays([0, 1, 2, 3, 4, 5, 6]);
      else if (btn.dataset.preset === 'weekdays') setSchedulePickerDays([1, 2, 3, 4, 5]);
      else if (btn.dataset.preset === 'weekends') setSchedulePickerDays([0, 6]);
    });
  }

  function openHabitModal(habit = null) {
    if (habit) {
      habitModalTitle.textContent = tr('editHabit');
      habitIdInput.value = habit.id;
      habitNameInput.value = habit.name;
      habitCategoryInput.value = habit.category;
      habitTargetCountInput.value = String(getHabitTarget(habit));
      habitGoalInput.value = habit.goal || '';
      setSchedulePickerDays(getHabitScheduleDays(habit));
      selectPickerValue(iconPicker, 'icon', resolveIconKey(habit));
      selectPickerValue(colorPicker, 'color', habit.color);
      deleteHabitBtn.classList.remove('hidden');
    } else {
      habitModalTitle.textContent = tr('newHabit');
      habitIdInput.value = '';
      habitNameInput.value = '';
      habitCategoryInput.value = 'Health';
      habitTargetCountInput.value = '1';
      habitGoalInput.value = '';
      setSchedulePickerDays(ALL_SCHEDULE_DAYS);
      selectPickerValue(iconPicker, 'icon', 'activity');
      selectPickerValue(colorPicker, 'color', '#0f766e');
      deleteHabitBtn.classList.add('hidden');
    }
    habitModalBackdrop.classList.remove('hidden');
    habitNameInput.focus();
  }

  function closeHabitModal() {
    habitModalBackdrop.classList.add('hidden');
  }

  function openClearModal() {
    clearModalBodyText.textContent = useApi
      ? 'This will permanently remove all your habits, daily check-ins, streaks, and notes from your database. Consider exporting a JSON backup first.'
      : 'This will permanently remove all your habits, daily check-ins, streaks, and notes stored in this browser. Consider exporting a JSON backup first.';
    clearModalBackdrop.classList.remove('hidden');
  }

  function closeClearModal() {
    clearModalBackdrop.classList.add('hidden');
  }

  // Event listeners
  prevDayBtn.addEventListener('click', () => {
    selectedDate = addDays(selectedDate, -1);
    openNoteHabitId = null;
    renderAll();
  });

  nextDayBtn.addEventListener('click', () => {
    const todayKey = toDateKey(new Date());
    if (selectedDate >= todayKey) return;
    selectedDate = addDays(selectedDate, 1);
    openNoteHabitId = null;
    renderAll();
  });

  // Custom Editorial Calendar Popover
  const calendarPopover = document.getElementById('calendarPopover');
  const calPrevMonthBtn = document.getElementById('calPrevMonthBtn');
  const calNextMonthBtn = document.getElementById('calNextMonthBtn');
  const calMonthLabel = document.getElementById('calMonthLabel');
  const calWeekdaysRow = document.getElementById('calWeekdaysRow');
  const calDaysGrid = document.getElementById('calDaysGrid');
  const calTodayBtn = document.getElementById('calTodayBtn');
  const jumpTodayBtn = document.getElementById('jumpTodayBtn');

  let calViewYear = fromDateKey(selectedDate).getFullYear();
  let calViewMonth = fromDateKey(selectedDate).getMonth();

  function getDayActivityState(dateKey) {
    const scheduled = state.habits.filter((h) => isHabitActiveOnDate(h, dateKey));
    const doneCount = scheduled.filter((h) => isHabitDone(h, dateKey)).length;
    if (scheduled.length > 0 && doneCount === scheduled.length) return 'full';
    if (doneCount > 0) return 'partial';
    const dayLog = state.logs[dateKey];
    if (dayLog && ((dayLog.journal && dayLog.journal.trim()) || Object.values(dayLog.counts || {}).some((c) => c > 0))) {
      return 'partial';
    }
    return '';
  }

  function renderCalendarPopover() {
    if (!calendarPopover || !calDaysGrid || !calMonthLabel || !calWeekdaysRow) return;
    const todayKey = toDateKey(new Date());
    const todayDt = fromDateKey(todayKey);
    const isBn = getLangCode() === 'bn';

    const monthTitle = new Date(calViewYear, calViewMonth, 1).toLocaleDateString(
      isBn ? 'bn-BD' : 'en-US',
      { month: 'long', year: 'numeric' }
    );
    calMonthLabel.textContent = isBn ? trNum(monthTitle) : monthTitle;

    const isCurrentOrFutureMonth =
      calViewYear > todayDt.getFullYear() ||
      (calViewYear === todayDt.getFullYear() && calViewMonth >= todayDt.getMonth());
    if (calNextMonthBtn) calNextMonthBtn.disabled = isCurrentOrFutureMonth;

    const weekdays = isBn
      ? ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি']
      : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    calWeekdaysRow.innerHTML = '';
    for (const wk of weekdays) {
      const span = document.createElement('span');
      span.className = 'cal-weekday';
      span.textContent = wk;
      calWeekdaysRow.appendChild(span);
    }

    calDaysGrid.innerHTML = '';
    const firstWeekday = new Date(calViewYear, calViewMonth, 1).getDay();
    const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();

    for (let i = 0; i < firstWeekday; i++) {
      const spacer = document.createElement('span');
      spacer.className = 'cal-day-spacer';
      calDaysGrid.appendChild(spacer);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${calViewYear}-${String(calViewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isFuture = dateKey > todayKey;
      const isSelected = dateKey === selectedDate;
      const isToday = dateKey === todayKey;
      const activity = isFuture ? '' : getDayActivityState(dateKey);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cal-day-btn${isSelected ? ' selected' : ''}${isToday ? ' is-today' : ''}`;
      btn.disabled = isFuture;
      btn.setAttribute('aria-label', formatDateLabel(dateKey));
      btn.setAttribute('aria-pressed', String(isSelected));

      const numSpan = document.createElement('span');
      numSpan.textContent = trNum(day);
      const dot = document.createElement('i');
      dot.className = `cal-dot${activity ? ` ${activity}` : ''}`;
      dot.setAttribute('aria-hidden', 'true');
      btn.append(numSpan, dot);

      if (!isFuture) {
        btn.addEventListener('click', () => {
          selectedDate = dateKey;
          openNoteHabitId = null;
          closeCalendarPopover();
          renderAll();
        });
      }
      calDaysGrid.appendChild(btn);
    }
  }

  function openCalendarPopover() {
    if (!calendarPopover) return;
    const dt = fromDateKey(selectedDate);
    calViewYear = dt.getFullYear();
    calViewMonth = dt.getMonth();
    renderCalendarPopover();
    calendarPopover.classList.remove('hidden');
    dateDisplayBtn.setAttribute('aria-expanded', 'true');
  }

  function closeCalendarPopover() {
    if (!calendarPopover) return;
    calendarPopover.classList.add('hidden');
    dateDisplayBtn.setAttribute('aria-expanded', 'false');
  }

  dateDisplayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!calendarPopover) return;
    if (calendarPopover.classList.contains('hidden')) openCalendarPopover();
    else closeCalendarPopover();
  });

  if (calPrevMonthBtn) {
    calPrevMonthBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      calViewMonth -= 1;
      if (calViewMonth < 0) {
        calViewMonth = 11;
        calViewYear -= 1;
      }
      renderCalendarPopover();
    });
  }

  if (calNextMonthBtn) {
    calNextMonthBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const todayDt = new Date();
      if (calViewYear > todayDt.getFullYear() || (calViewYear === todayDt.getFullYear() && calViewMonth >= todayDt.getMonth())) {
        return;
      }
      calViewMonth += 1;
      if (calViewMonth > 11) {
        calViewMonth = 0;
        calViewYear += 1;
      }
      renderCalendarPopover();
    });
  }

  const jumpToTodayHandler = () => {
    selectedDate = toDateKey(new Date());
    openNoteHabitId = null;
    closeCalendarPopover();
    renderAll();
  };
  if (calTodayBtn) calTodayBtn.addEventListener('click', jumpToTodayHandler);
  if (jumpTodayBtn) jumpTodayBtn.addEventListener('click', jumpToTodayHandler);

  document.addEventListener('click', (e) => {
    if (!calendarPopover || calendarPopover.classList.contains('hidden')) return;
    if (!calendarPopover.contains(e.target) && !dateDisplayBtn.contains(e.target)) {
      closeCalendarPopover();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && calendarPopover && !calendarPopover.classList.contains('hidden')) {
      closeCalendarPopover();
      dateDisplayBtn.focus();
    }
  });

  datePickerInput.addEventListener('change', (e) => {
    if (e.target.value) {
      selectedDate = e.target.value;
      openNoteHabitId = null;
      renderAll();
    }
  });

  themeToggleBtn.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveState();
    applyTheme();
    syncToApi(() => apiRequest('/api/settings/theme', 'PUT', { theme: state.theme }));
  });

  addHabitBtn.addEventListener('click', () => openHabitModal(null));
  if (mobileAddHabitFab) mobileAddHabitFab.addEventListener('click', () => openHabitModal(null));
  emptyAddHabitBtn.addEventListener('click', () => openHabitModal(null));
  closeModalBtn.addEventListener('click', closeHabitModal);
  cancelModalBtn.addEventListener('click', closeHabitModal);

  habitModalBackdrop.addEventListener('click', (e) => {
    if (e.target === habitModalBackdrop) closeHabitModal();
  });

  function openAdminUserModal() {
    adminUserForm.reset();
    const canManageStaff = Boolean(getUserPerms().canManageStaff);
    adminNewRole.innerHTML = canManageStaff
      ? '<option value="user">User</option><option value="moderator">Moderator</option><option value="admin">Admin</option>'
      : '<option value="user">User</option>';
    adminNewRole.value = canManageStaff && adminTab === 'admins' ? 'admin' : 'user';
    adminUserError.classList.add('hidden');
    adminUserModalBackdrop.classList.remove('hidden');
    adminNewUsername.focus();
  }

  function closeAdminUserModal() {
    adminUserModalBackdrop.classList.add('hidden');
  }

  function setAuthMode(mode) {
    authMode = mode;
    const isRegister = mode === 'register';
    loginTabBtn.classList.toggle('active', !isRegister);
    loginTabBtn.setAttribute('aria-selected', String(!isRegister));
    registerTabBtn.classList.toggle('active', isRegister);
    registerTabBtn.setAttribute('aria-selected', String(isRegister));
    authDisplayNameGroup.classList.toggle('hidden', !isRegister);
    if (authEmailGroup) authEmailGroup.classList.toggle('hidden', !isRegister);
    if (authEmailInput) authEmailInput.required = isRegister;
    if (authConfirmPasswordGroup) authConfirmPasswordGroup.classList.toggle('hidden', !isRegister);
    if (authConfirmPasswordInput) {
      authConfirmPasswordInput.required = isRegister;
      if (!isRegister) authConfirmPasswordInput.value = '';
    }
    resetPasswordVisibility('authConfirmPasswordInput');
    if (forgotPasswordBtn) forgotPasswordBtn.classList.toggle('hidden', isRegister || isAdminPortalPath());
    if (authUsernameLabel) authUsernameLabel.textContent = isRegister ? tr('username') : tr('usernameOrEmail');
    authUsernameInput.placeholder = isRegister ? tr('phUsername') : tr('phUsernameOrEmail');
    authSubmitBtn.textContent = isRegister ? tr('createAccount') : tr('signIn');
    authPasswordInput.autocomplete = isRegister ? 'new-password' : 'current-password';
    authHintText.classList.toggle('hidden', !isRegister);
    authError.classList.add('hidden');
  }

  loginTabBtn.addEventListener('click', () => setAuthMode('login'));
  registerTabBtn.addEventListener('click', () => setAuthMode('register'));

  if (forgotPasswordBtn) {
    forgotPasswordBtn.addEventListener('click', openForgotPasswordMode);
  }
  if (backToLoginBtn) {
    backToLoginBtn.addEventListener('click', closeForgotPasswordMode);
  }
  if (forgotPasswordForm) {
    forgotPasswordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      authError.classList.add('hidden');
      forgotSuccessBox.classList.add('hidden');
      forgotDevBox.classList.add('hidden');
      const identifier = forgotIdentifierInput.value.trim();
      if (!identifier) return;
      forgotSubmitBtn.disabled = true;
      try {
        const data = await apiRequest('/api/auth/forgot-password', 'POST', { identifier });
        forgotSuccessText.textContent =
          data.message || 'If an account matches that email or username, a password reset link has been sent.';
        forgotSuccessBox.classList.remove('hidden');
        if (data.devResetUrl) {
          forgotDevLink.href = data.devResetUrl;
          forgotDevBox.classList.remove('hidden');
        }
      } catch (err) {
        authError.textContent = err.message || 'Could not process reset request.';
        authError.classList.remove('hidden');
      } finally {
        forgotSubmitBtn.disabled = false;
      }
    });
  }

  if (forgotDevLink) {
    forgotDevLink.addEventListener('click', (e) => {
      e.preventDefault();
      const url = new URL(forgotDevLink.href, window.location.origin);
      window.history.pushState({}, '', `${url.pathname}${url.search}`);
      showResetPasswordScreen();
    });
  }

  if (resetPasswordForm) {
    resetPasswordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      resetPasswordError.classList.add('hidden');
      const newPassword = resetNewPwInput.value;
      const confirmPassword = resetConfirmPwInput.value;
      if (newPassword !== confirmPassword) {
        resetPasswordError.textContent = 'Passwords do not match.';
        resetPasswordError.classList.remove('hidden');
        return;
      }
      resetSubmitBtn.disabled = true;
      try {
        await apiRequest('/api/auth/reset-password', 'POST', {
          token: activeResetToken,
          newPassword,
        });
        activeResetToken = '';
        resetPasswordForm.reset();
        window.history.replaceState({}, '', '/');
        showAuthScreen();
        showToast('Password updated! Please sign in with your new password.');
      } catch (err) {
        resetPasswordError.textContent = err.message || 'Could not reset password.';
        resetPasswordError.classList.remove('hidden');
      } finally {
        resetSubmitBtn.disabled = false;
      }
    });
  }

  if (resetBackToLoginBtn) {
    resetBackToLoginBtn.addEventListener('click', () => {
      window.history.pushState({}, '', '/');
      showAuthScreen();
    });
  }

  if (verifyBackToLoginBtn) {
    verifyBackToLoginBtn.addEventListener('click', () => {
      setAuthMode('login');
      closeForgotPasswordMode();
    });
  }

  if (verifyViewBackBtn) {
    verifyViewBackBtn.addEventListener('click', () => {
      window.history.pushState({}, '', '/');
      showAuthScreen();
    });
  }

  if (verifyDevLink) {
    verifyDevLink.addEventListener('click', (e) => {
      e.preventDefault();
      const url = new URL(verifyDevLink.href, window.location.origin);
      window.history.pushState({}, '', `${url.pathname}${url.search}`);
      showVerifyEmailScreen();
    });
  }

  if (resendVerifyBtn) {
    resendVerifyBtn.addEventListener('click', async () => {
      if (!pendingVerifyIdentifier) return;
      resendVerifyBtn.disabled = true;
      try {
        const data = await apiRequest('/api/auth/resend-verification', 'POST', {
          identifier: pendingVerifyIdentifier,
        });
        verifyNoticeText.textContent = data.message || 'Verification email sent! Please check your inbox.';
        if (data.devVerifyUrl && verifyDevBox && verifyDevLink) {
          verifyDevLink.href = data.devVerifyUrl;
          verifyDevBox.classList.remove('hidden');
        }
        showToast('Verification email resent');
      } catch (err) {
        showToast(err.message || 'Could not resend verification email');
      } finally {
        resendVerifyBtn.disabled = false;
      }
    });
  }

  portalSwitchLink.addEventListener('click', (e) => {
    if (window.location.protocol === 'file:') return;
    e.preventDefault();
    const target = isAdminPortalPath() ? '/' : '/admin/login';
    window.history.pushState({}, '', target);
    authForm.reset();
    showAuthScreen();
  });

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    authError.classList.add('hidden');
    const username = authUsernameInput.value.trim();
    const displayName = authDisplayNameInput.value.trim();
    const password = authPasswordInput.value;
    const confirmPassword = authConfirmPasswordInput ? authConfirmPasswordInput.value : '';
    const adminPortal = isAdminPortalPath();

    if (!adminPortal && authMode === 'register' && password !== confirmPassword) {
      authError.textContent = 'Passwords do not match.';
      authError.classList.remove('hidden');
      if (authConfirmPasswordInput) authConfirmPasswordInput.focus();
      return;
    }

    const prevBtnLabel = authSubmitBtn.textContent;
    authSubmitBtn.disabled = true;
    authSubmitBtn.textContent = authMode === 'register' && !adminPortal ? 'Creating account...' : 'Signing in...';
    try {
      let endpoint = '/api/auth/login';
      let payload = { username, password };
      if (adminPortal) {
        endpoint = '/api/admin/login';
      } else if (authMode === 'register') {
        endpoint = '/api/auth/register';
        const email = authEmailInput ? authEmailInput.value.trim() : '';
        payload = { username, email, displayName, password };
      }
      const data = await apiRequest(endpoint, 'POST', payload);
      if (data.requiresVerification) {
        authForm.reset();
        showVerifyEmailNotice(data.email || username, data.message, data.devVerifyUrl || '');
        return;
      }
      currentUser = data.user;
      useApi = true;
      isOfflineMode = false;
      if (isMobileApk()) {
        if (data.token) setApkToken(data.token);
        setApkMode('cloud');
        document.body.classList.remove('standalone-offline-apk');
        syncApkModeMenuUi(false);
      }
      saveCachedUser(currentUser);
      authForm.reset();
      showAppScreen();
      if (!currentUser.mustChangePassword) {
        if (currentUser.role === 'user') {
          await loadUserStateFromApi();
        }
        showToast(data.reactivated ? tr('accountReactivatedToast') : `Welcome, ${currentUser.displayName}!`);
      }
    } catch (err) {
      const msg = err.message || 'Authentication failed';
      if (msg.toLowerCase().includes('verify your email')) {
        showVerifyEmailNotice(username, `${msg} Check your inbox or click Resend below.`);
        return;
      }
      authError.textContent = msg;
      authError.classList.remove('hidden');
    } finally {
      authSubmitBtn.disabled = false;
      authSubmitBtn.textContent = prevBtnLabel;
    }
  });

  forcePasswordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    forcePasswordError.classList.add('hidden');
    const currentPassword = currentPasswordInput.value;
    const newPassword = newPasswordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (newPassword !== confirmPassword) {
      forcePasswordError.textContent = 'New passwords do not match.';
      forcePasswordError.classList.remove('hidden');
      return;
    }

    forcePasswordSubmitBtn.disabled = true;
    try {
      const data = await apiRequest('/api/auth/change-password', 'POST', {
        currentPassword,
        newPassword,
      });
      currentUser = data.user;
      forcePasswordForm.reset();
      showAppScreen();
      if (currentUser.role === 'user') {
        await loadUserStateFromApi();
      }
      showToast('Password updated successfully');
    } catch (err) {
      forcePasswordError.textContent = err.message || 'Could not update password';
      forcePasswordError.classList.remove('hidden');
    } finally {
      forcePasswordSubmitBtn.disabled = false;
    }
  });

  async function performLogout() {
    disconnectRealtimeSync();
    const wasAdmin = isAdminRole(currentUser?.role);
    try {
      await apiRequest('/api/auth/logout', 'POST');
    } catch { /* ignore */ }
    currentUser = null;
    adminOverview = null;
    adminAuditLogs = [];
    isOfflineMode = false;
    state = { theme: state.theme || 'light', habits: [], logs: {} };
    try {
      clearCachedUser();
      setApkToken('');
      setApkMode('');
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(OFFLINE_QUEUE_KEY);
      localStorage.removeItem('cadence_tasks_v1');
      localStorage.removeItem('cadence_checklists_v1');
      localStorage.removeItem('cadence_routine_v1');
    } catch { /* ignore */ }
    document.body.classList.remove('standalone-offline-apk');
    syncApkModeMenuUi(false);
    updateOfflineStatusUi();
    if (window.location.protocol !== 'file:') {
      window.history.replaceState({}, '', wasAdmin ? '/admin/login' : '/');
    }
    setAuthMode('login');
    showAuthScreen();
    showToast('Signed out');
  }

  logoutBtn.addEventListener('click', performLogout);
  forcePasswordLogoutBtn.addEventListener('click', performLogout);

  window.addEventListener('popstate', () => {
    if (isResetPasswordPath()) {
      showResetPasswordScreen();
      return;
    }
    if (isVerifyEmailPath()) {
      showVerifyEmailScreen();
      return;
    }
    if (!currentUser) {
      showAuthScreen();
      return;
    }
    if (currentUser.mustChangePassword) return;
    showAppScreen();
  });

  adminUsersTabBtn.addEventListener('click', () => setAdminTab('users'));
  adminAdminsTabBtn.addEventListener('click', () => setAdminTab('admins'));
  adminAuditTabBtn.addEventListener('click', () => setAdminTab('audit'));
  refreshAuditBtn.addEventListener('click', loadAdminAuditLogs);

  adminUserSearch.addEventListener('input', renderAdminDashboard);
  adminAddUserBtn.addEventListener('click', openAdminUserModal);
  closeAdminUserModalBtn.addEventListener('click', closeAdminUserModal);
  cancelAdminUserBtn.addEventListener('click', closeAdminUserModal);
  adminUserModalBackdrop.addEventListener('click', (e) => {
    if (e.target === adminUserModalBackdrop) closeAdminUserModal();
  });

  adminUserForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    adminUserError.classList.add('hidden');
    try {
      await apiRequest('/api/admin/users', 'POST', {
        username: adminNewUsername.value.trim(),
        displayName: adminNewDisplayName.value.trim(),
        password: adminNewPassword.value,
        role: adminNewRole.value,
      });
      closeAdminUserModal();
      showToast('User created');
      await loadAdminOverview();
    } catch (err) {
      adminUserError.textContent = err.message || 'Could not create user';
      adminUserError.classList.remove('hidden');
    }
  });

  profileMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = profileDropdown.classList.contains('hidden');
    profileDropdown.classList.toggle('hidden', !isHidden);
    profileMenuBtn.setAttribute('aria-expanded', String(isHidden));
  });

  document.addEventListener('click', (e) => {
    if (!profileDropdown.classList.contains('hidden') && !userMenuGroup.contains(e.target)) {
      closeProfileDropdown();
    }
  });

  openSettingsMenuBtn.addEventListener('click', () => {
    closeProfileDropdown();
    setSettingsTab(currentUser ? 'profile' : 'data');
    setActiveView('settings', true);
  });

  settingsBackBtn.addEventListener('click', () => {
    setActiveView(isAdminRole(currentUser?.role) ? 'admin' : 'habits', true);
  });

  settingsProfileTabBtn.addEventListener('click', () => setSettingsTab('profile'));
  settingsSecurityTabBtn.addEventListener('click', () => setSettingsTab('security'));
  if (settingsNotifTabBtn) settingsNotifTabBtn.addEventListener('click', () => setSettingsTab('notifications'));
  settingsDataTabBtn.addEventListener('click', () => setSettingsTab('data'));
  if (settingsAboutTabBtn) settingsAboutTabBtn.addEventListener('click', () => setSettingsTab('about'));

  // About & In-App Update Checker
  const aboutVersionBadge = document.getElementById('aboutVersionBadge');
  const aboutPlatformPill = document.getElementById('aboutPlatformPill');
  const checkAppUpdateBtn = document.getElementById('checkAppUpdateBtn');
  const checkAppUpdateLabel = document.getElementById('checkAppUpdateLabel');
  const appUpdateResultBox = document.getElementById('appUpdateResultBox');
  const appUpdateStatusText = document.getElementById('appUpdateStatusText');
  const appUpdateReleaseNotes = document.getElementById('appUpdateReleaseNotes');
  const downloadAppUpdateBtn = document.getElementById('downloadAppUpdateBtn');
  const downloadAppUpdateLabel = document.getElementById('downloadAppUpdateLabel');

  // Confirm OTA bundle boot success so @capgo/capacitor-updater never rolls back a healthy update
  if (isMobileApk()) {
    try {
      const updaterPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorUpdater;
      if (updaterPlugin && typeof updaterPlugin.notifyAppReady === 'function') {
        const res = updaterPlugin.notifyAppReady();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch { /* ignore */ }
  }

  const INSTALLED_APP_VERSION = String(window.ERADAY_APP_VERSION || '1.5.1');
  const INSTALLED_APP_VERSION_CODE = Number(window.ERADAY_APP_VERSION_CODE) || 25;
  const INSTALLED_NATIVE_VERSION_CODE = Number(window.ERADAY_NATIVE_VERSION_CODE) || INSTALLED_APP_VERSION_CODE;
  let pendingUpdateInfo = null;

  if (aboutVersionBadge) {
    aboutVersionBadge.textContent = isMobileApk()
      ? `v${INSTALLED_APP_VERSION} (Build ${INSTALLED_APP_VERSION_CODE})`
      : `v${INSTALLED_APP_VERSION}`;
  }
  if (aboutPlatformPill) {
    aboutPlatformPill.textContent = isMobileApk() ? 'Android APK' : 'Web App';
  }

  if (downloadAppUpdateBtn) {
    downloadAppUpdateBtn.addEventListener('click', async () => {
      if (!pendingUpdateInfo) return;
      const updaterPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorUpdater;

      // Instant Over-The-Air (OTA) in-app update — no browser, no APK reinstall!
      if (pendingUpdateInfo.canOta && updaterPlugin && typeof updaterPlugin.download === 'function' && typeof updaterPlugin.set === 'function') {
        downloadAppUpdateBtn.disabled = true;
        if (checkAppUpdateBtn) checkAppUpdateBtn.disabled = true;
        if (downloadAppUpdateLabel) downloadAppUpdateLabel.textContent = tr('updateInstallingOta') || 'Downloading update...';
        if (appUpdateStatusText) {
          appUpdateStatusText.className = 'about-update-status';
          appUpdateStatusText.textContent = tr('updateDownloadingOta', { version: pendingUpdateInfo.version }) || `Downloading v${pendingUpdateInfo.version} inside Eraday...`;
        }
        try {
          const bundle = await updaterPlugin.download({
            url: pendingUpdateInfo.bundleUrl,
            version: `${pendingUpdateInfo.version}-${pendingUpdateInfo.versionCode}`,
            checksum: pendingUpdateInfo.bundleChecksum || '',
          });
          if (appUpdateStatusText) {
            appUpdateStatusText.className = 'about-update-status is-ok';
            appUpdateStatusText.textContent = tr('updateApplyingOta') || 'Applying update and restarting...';
          }
          await updaterPlugin.set(bundle);
          return;
        } catch (err) {
          console.warn('OTA update failed:', err);
          if (appUpdateStatusText) {
            appUpdateStatusText.className = 'about-update-status is-error';
            const detail = err && err.message ? ` (${err.message})` : '';
            appUpdateStatusText.textContent = `${tr('updateOtaFailed') || 'In-app update failed. Try downloading the APK instead.'}${detail}`;
          }
          pendingUpdateInfo.canOta = false;
          if (downloadAppUpdateLabel) {
            downloadAppUpdateLabel.textContent = `${tr('downloadUpdate') || 'Download APK Update'} (v${pendingUpdateInfo.version})`;
          }
          downloadAppUpdateBtn.disabled = false;
          if (checkAppUpdateBtn) checkAppUpdateBtn.disabled = false;
          return;
        }
      }

      // Fallback to APK download (for native Android plugin/permission upgrades)
      if (!pendingUpdateInfo.apkUrl) return;
      showToast(tr('updateDownloadingToast') || 'Opening update download...');
      try {
        const browserPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
        if (isMobileApk() && browserPlugin && typeof browserPlugin.open === 'function') {
          await browserPlugin.open({ url: pendingUpdateInfo.apkUrl });
        } else {
          window.open(pendingUpdateInfo.apkUrl, '_blank', 'noopener');
        }
      } catch {
        window.location.href = pendingUpdateInfo.apkUrl;
      }
    });
  }

  if (checkAppUpdateBtn) {
    checkAppUpdateBtn.addEventListener('click', async () => {
      checkAppUpdateBtn.disabled = true;
      if (checkAppUpdateLabel) checkAppUpdateLabel.textContent = tr('checkingUpdates') || 'Checking...';
      if (appUpdateResultBox) appUpdateResultBox.classList.add('hidden');
      if (downloadAppUpdateBtn) downloadAppUpdateBtn.classList.add('hidden');
      if (appUpdateReleaseNotes) appUpdateReleaseNotes.classList.add('hidden');

      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
        let res;
        try {
          res = await fetch(resolveApiUrl('/api/app/version'), {
            cache: 'no-store',
            signal: ctrl ? ctrl.signal : undefined,
          });
        } finally {
          if (timer) clearTimeout(timer);
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const info = await res.json();
        const remoteVersion = String(info.version || INSTALLED_APP_VERSION);
        const remoteCode = Number(info.versionCode) || 1;
        const remoteNativeCode = Number(info.nativeVersionCode) || 1;
        const hasNewer = remoteCode > INSTALLED_APP_VERSION_CODE || (remoteCode === INSTALLED_APP_VERSION_CODE && remoteVersion !== INSTALLED_APP_VERSION);

        const updaterPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorUpdater;
        const canOta = Boolean(
          isMobileApk() &&
          updaterPlugin &&
          typeof updaterPlugin.download === 'function' &&
          info.hasBundle &&
          info.bundleUrl &&
          info.bundleChecksum &&
          remoteNativeCode <= INSTALLED_NATIVE_VERSION_CODE
        );

        if (appUpdateResultBox) appUpdateResultBox.classList.remove('hidden');

        // On Web App, always check Service Worker refresh instead of offering Android APK downloads
        if (!isMobileApk()) {
          pendingUpdateInfo = null;
          if (aboutVersionBadge) aboutVersionBadge.textContent = `v${remoteVersion}`;
          if (appUpdateStatusText) {
            appUpdateStatusText.className = 'about-update-status is-ok';
            appUpdateStatusText.textContent =
              tr('webUpToDate', { version: remoteVersion }) || `You are on the latest Web App (v${remoteVersion}).`;
          }
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistration().then((reg) => {
              if (reg) reg.update().catch(() => {});
            }).catch(() => {});
          }
          return;
        }

        if (hasNewer && (canOta || info.apkUrl)) {
          pendingUpdateInfo = {
            version: remoteVersion,
            versionCode: remoteCode,
            bundleUrl: info.bundleUrl || '',
            bundleChecksum: info.bundleChecksum || '',
            apkUrl: info.apkUrl || '',
            canOta,
          };
          if (appUpdateStatusText) {
            appUpdateStatusText.className = 'about-update-status is-ok';
            appUpdateStatusText.textContent = tr('updateAvailable', { version: remoteVersion });
          }
          if (info.releaseNotes && appUpdateReleaseNotes) {
            appUpdateReleaseNotes.textContent = info.releaseNotes;
            appUpdateReleaseNotes.classList.remove('hidden');
          }
          if (downloadAppUpdateBtn) {
            downloadAppUpdateBtn.disabled = false;
            downloadAppUpdateBtn.classList.remove('hidden');
            if (downloadAppUpdateLabel) {
              const btnText = canOta
                ? (tr('installUpdateNow') || 'Install Update Now')
                : (tr('downloadUpdate') || 'Download & Install Update');
              downloadAppUpdateLabel.textContent = `${btnText} (v${remoteVersion})`;
            }
          }
        } else {
          pendingUpdateInfo = null;
          if (appUpdateStatusText) {
            appUpdateStatusText.className = 'about-update-status is-ok';
            appUpdateStatusText.textContent = tr('updateUpToDate', { version: INSTALLED_APP_VERSION });
          }
          if (!isMobileApk() && 'serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistration().then((reg) => {
              if (reg) reg.update().catch(() => {});
            }).catch(() => {});
          }
        }
      } catch {
        if (appUpdateResultBox) appUpdateResultBox.classList.remove('hidden');
        if (appUpdateStatusText) {
          appUpdateStatusText.className = 'about-update-status is-error';
          appUpdateStatusText.textContent = tr('updateCheckFailed') || 'Could not reach the update server.';
        }
      } finally {
        checkAppUpdateBtn.disabled = false;
        if (checkAppUpdateLabel) checkAppUpdateLabel.textContent = tr('checkForUpdates') || 'Check for Updates';
      }
    });
  }

  const CROP_STAGE = 280;
  const CROP_RADIUS = 118;

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Unsupported image format.'));
        img.onload = () => resolve(img);
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  function clampCropOffsets() {
    if (!cropState.img) return;
    const { img, zoom } = cropState;
    const baseScale = (CROP_RADIUS * 2) / Math.min(img.width, img.height);
    const scale = baseScale * zoom;
    const drawnW = img.width * scale;
    const drawnH = img.height * scale;
    const maxOffsetX = Math.max(0, (drawnW - CROP_RADIUS * 2) / 2);
    const maxOffsetY = Math.max(0, (drawnH - CROP_RADIUS * 2) / 2);
    cropState.offsetX = Math.max(-maxOffsetX, Math.min(maxOffsetX, cropState.offsetX));
    cropState.offsetY = Math.max(-maxOffsetY, Math.min(maxOffsetY, cropState.offsetY));
  }

  function renderAvatarCropCanvas() {
    const ctx = avatarCropCanvas.getContext('2d');
    const cx = CROP_STAGE / 2;
    const cy = CROP_STAGE / 2;
    ctx.clearRect(0, 0, CROP_STAGE, CROP_STAGE);

    if (!cropState.img) return;
    clampCropOffsets();

    const { img, zoom, offsetX, offsetY } = cropState;
    const baseScale = (CROP_RADIUS * 2) / Math.min(img.width, img.height);
    const scale = baseScale * zoom;
    const drawnW = img.width * scale;
    const drawnH = img.height * scale;
    const dx = cx - drawnW / 2 + offsetX;
    const dy = cy - drawnH / 2 + offsetY;

    // Draw full photo
    ctx.drawImage(img, dx, dy, drawnW, drawnH);

    // Dim area outside circular crop frame using even-odd fill
    ctx.save();
    ctx.fillStyle = 'rgba(15, 15, 14, 0.56)';
    ctx.beginPath();
    ctx.rect(0, 0, CROP_STAGE, CROP_STAGE);
    ctx.arc(cx, cy, CROP_RADIUS, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.restore();

    // Crisp circular crop border
    ctx.beginPath();
    ctx.arc(cx, cy, CROP_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();

    cropZoomSlider.value = String(zoom);
    cropZoomReadout.textContent = `${zoom.toFixed(1)}×`;
  }

  function resizeFullPhotoUncropped(img, maxDim = 640) {
    const longest = Math.max(img.width, img.height);
    const scale = longest > maxDim ? maxDim / longest : 1;
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.86);
  }

  function openAvatarCropModal(img, sourceDataUrl, initialTransform = null) {
    const diameter = CROP_RADIUS * 2;
    const zoom = Math.max(1, Math.min(3, Number(initialTransform?.zoom) || 1));
    const offsetX = (Number(initialTransform?.nx) || 0) * diameter;
    const offsetY = (Number(initialTransform?.ny) || 0) * diameter;
    cropState = {
      img,
      sourceDataUrl,
      zoom,
      offsetX,
      offsetY,
      dragging: false,
      lastX: 0,
      lastY: 0,
    };
    avatarCropModalBackdrop.classList.remove('hidden');
    renderAvatarCropCanvas();
  }

  function closeAvatarCropModal() {
    avatarCropModalBackdrop.classList.add('hidden');
    cropState.dragging = false;
    avatarCropCanvas.classList.remove('dragging');
  }

  function setCropZoom(nextZoom) {
    cropState.zoom = Math.max(1, Math.min(3, Number(nextZoom) || 1));
    renderAvatarCropCanvas();
  }

  avatarCropCanvas.addEventListener('pointerdown', (e) => {
    cropState.dragging = true;
    cropState.lastX = e.clientX;
    cropState.lastY = e.clientY;
    avatarCropCanvas.classList.add('dragging');
    avatarCropCanvas.setPointerCapture(e.pointerId);
  });

  avatarCropCanvas.addEventListener('pointermove', (e) => {
    if (!cropState.dragging) return;
    const rect = avatarCropCanvas.getBoundingClientRect();
    const scaleX = rect.width ? CROP_STAGE / rect.width : 1;
    const scaleY = rect.height ? CROP_STAGE / rect.height : 1;
    const dx = (e.clientX - cropState.lastX) * scaleX;
    const dy = (e.clientY - cropState.lastY) * scaleY;
    cropState.lastX = e.clientX;
    cropState.lastY = e.clientY;
    cropState.offsetX += dx;
    cropState.offsetY += dy;
    renderAvatarCropCanvas();
  });

  function stopCropDrag() {
    cropState.dragging = false;
    avatarCropCanvas.classList.remove('dragging');
  }

  avatarCropCanvas.addEventListener('pointerup', stopCropDrag);
  avatarCropCanvas.addEventListener('pointercancel', stopCropDrag);

  avatarCropCanvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      setCropZoom(cropState.zoom + delta);
    },
    { passive: false }
  );

  cropZoomSlider.addEventListener('input', (e) => setCropZoom(parseFloat(e.target.value)));
  cropZoomInBtn.addEventListener('click', () => setCropZoom(cropState.zoom + 0.15));
  cropZoomOutBtn.addEventListener('click', () => setCropZoom(cropState.zoom - 0.15));
  resetAvatarCropBtn.addEventListener('click', () => {
    cropState.zoom = 1;
    cropState.offsetX = 0;
    cropState.offsetY = 0;
    renderAvatarCropCanvas();
  });

  closeAvatarCropBtn.addEventListener('click', closeAvatarCropModal);
  cancelAvatarCropBtn.addEventListener('click', closeAvatarCropModal);
  avatarCropModalBackdrop.addEventListener('click', (e) => {
    if (e.target === avatarCropModalBackdrop) closeAvatarCropModal();
  });

  applyAvatarCropBtn.addEventListener('click', async () => {
    if (!cropState.img) return;
    clampCropOffsets();
    const diameter = CROP_RADIUS * 2;
    const avatarTransform = {
      zoom: Number(cropState.zoom.toFixed(3)),
      nx: Number((cropState.offsetX / diameter).toFixed(4)),
      ny: Number((cropState.offsetY / diameter).toFixed(4)),
    };
    applyAvatarCropBtn.disabled = true;
    try {
      const displayName = profileDisplayNameInput.value.trim() || currentUser?.displayName || currentUser?.username || 'User';
      const payload = {
        displayName,
        avatarTransform,
      };
      if (cropState.sourceDataUrl) {
        payload.avatarUrl = cropState.sourceDataUrl;
      }
      const data = await apiRequest('/api/auth/profile', 'PATCH', payload);
      currentUser = data.user;
      pendingAvatarUrl = undefined;
      cachedAvatarImg = null;
      cachedAvatarSrc = '';
      updateProfileUi();
      closeAvatarCropModal();
      showToast('Profile picture saved');
    } catch (err) {
      profileModalError.textContent = err.message || 'Could not save profile picture';
      profileModalError.classList.remove('hidden');
      closeAvatarCropModal();
    } finally {
      applyAvatarCropBtn.disabled = false;
    }
  });

  function openExistingAvatarCropper() {
    const src = currentUser?.avatarUrl;
    if (!src) return;
    const img = new Image();
    img.onload = () => openAvatarCropModal(img, undefined, getAvatarTransform());
    img.onerror = () => showToast('Could not load current profile picture');
    img.src = src;
  }

  adjustAvatarBtn.addEventListener('click', openExistingAvatarCropper);
  settingsAvatarTrigger.addEventListener('click', () => {
    if (currentUser?.avatarUrl) {
      openExistingAvatarCropper();
    } else {
      avatarFileInput.click();
    }
  });

  uploadAvatarBtn.addEventListener('click', () => {
    avatarFileInput.click();
  });

  avatarFileInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    profileModalError.classList.add('hidden');
    try {
      const img = await loadImageFromFile(file);
      const fullDataUrl = resizeFullPhotoUncropped(img, 640);
      openAvatarCropModal(img, fullDataUrl, { zoom: 1, nx: 0, ny: 0 });
    } catch (err) {
      profileModalError.textContent = err.message || 'Could not process image.';
      profileModalError.classList.remove('hidden');
    }
    avatarFileInput.value = '';
  });

  removeAvatarBtn.addEventListener('click', async () => {
    if (!currentUser) return;
    try {
      const displayName = profileDisplayNameInput.value.trim() || currentUser.displayName || currentUser.username;
      const data = await apiRequest('/api/auth/profile', 'PATCH', {
        displayName,
        avatarUrl: '',
      });
      currentUser = data.user;
      pendingAvatarUrl = undefined;
      cachedAvatarImg = null;
      cachedAvatarSrc = '';
      updateProfileUi();
      showToast('Profile picture removed');
    } catch (err) {
      profileModalError.textContent = err.message || 'Could not remove photo';
      profileModalError.classList.remove('hidden');
    }
  });

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    profileModalError.classList.add('hidden');
    const displayName = profileDisplayNameInput.value.trim();
    const email = profileEmailInput ? profileEmailInput.value.trim() : undefined;
    if (!displayName) return;
    try {
      const payload = { displayName };
      if (email !== undefined) {
        payload.email = email;
      }
      if (pendingAvatarUrl !== undefined) {
        payload.avatarUrl = pendingAvatarUrl;
      }
      const data = await apiRequest('/api/auth/profile', 'PATCH', payload);
      currentUser = data.user;
      pendingAvatarUrl = undefined;
      cachedAvatarImg = null;
      cachedAvatarSrc = '';
      updateProfileUi();
      showToast('Profile updated');
    } catch (err) {
      profileModalError.textContent = err.message || 'Could not update profile';
      profileModalError.classList.remove('hidden');
    }
  });

  changePwModalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    changePwModalError.classList.add('hidden');
    const currentPassword = modalCurrentPwInput.value;
    const newPassword = modalNewPwInput.value;
    const confirmPassword = modalConfirmPwInput.value;
    if (newPassword !== confirmPassword) {
      changePwModalError.textContent = 'New passwords do not match.';
      changePwModalError.classList.remove('hidden');
      return;
    }
    try {
      const data = await apiRequest('/api/auth/change-password', 'POST', { currentPassword, newPassword });
      currentUser = data.user;
      changePwModalForm.reset();
      showToast('Password updated');
    } catch (err) {
      changePwModalError.textContent = err.message || 'Could not update password';
      changePwModalError.classList.remove('hidden');
    }
  });

  // ============================================================
  // Shareable Progress Card (Canvas Generator)
  // ============================================================

  const SHARE_THEMES = {
    editorial: {
      bg1: '#faf8f3',
      bg2: '#ede8dc',
      bg3: '#e4ece8',
      card: 'rgba(255, 255, 255, 0.88)',
      border: 'rgba(28, 27, 24, 0.09)',
      highlight: 'rgba(255, 255, 255, 0.9)',
      shadow: 'rgba(28, 27, 24, 0.07)',
      text: '#1c1b18',
      muted: '#5f5b52',
      faint: '#8a8579',
      accent: '#0f766e',
      accentSoft: 'rgba(15, 118, 110, 0.14)',
      ringTrack: '#e7e3d8',
      pillBg: 'rgba(241, 238, 230, 0.82)',
      orbs: [
        { x: 0.88, y: 0.12, r: 0.45, color: 'rgba(15, 118, 110, 0.16)' },
        { x: 0.12, y: 0.88, r: 0.48, color: 'rgba(217, 119, 6, 0.14)' },
        { x: 0.52, y: 0.42, r: 0.36, color: 'rgba(20, 184, 166, 0.08)' },
      ],
      lineColor: 'rgba(15, 118, 110, 0.11)',
      dotColor: 'rgba(28, 27, 24, 0.10)',
      waveColor: 'rgba(15, 118, 110, 0.07)',
      grainAlpha: 0.035,
      darkCardText: false,
    },
    midnight: {
      bg1: '#0b0d11',
      bg2: '#131720',
      bg3: '#0e1718',
      card: 'rgba(24, 27, 34, 0.82)',
      border: 'rgba(255, 255, 255, 0.10)',
      highlight: 'rgba(255, 255, 255, 0.14)',
      shadow: 'rgba(0, 0, 0, 0.45)',
      text: '#f5f4f0',
      muted: '#a6acb8',
      faint: '#727987',
      accent: '#2dd4bf',
      accentSoft: 'rgba(45, 212, 191, 0.18)',
      ringTrack: 'rgba(255, 255, 255, 0.10)',
      pillBg: 'rgba(255, 255, 255, 0.06)',
      orbs: [
        { x: 0.86, y: 0.14, r: 0.46, color: 'rgba(45, 212, 191, 0.22)' },
        { x: 0.14, y: 0.86, r: 0.50, color: 'rgba(99, 102, 241, 0.22)' },
        { x: 0.55, y: 0.10, r: 0.34, color: 'rgba(139, 92, 246, 0.14)' },
      ],
      lineColor: 'rgba(45, 212, 191, 0.14)',
      dotColor: 'rgba(255, 255, 255, 0.12)',
      waveColor: 'rgba(45, 212, 191, 0.09)',
      grainAlpha: 0.04,
      darkCardText: true,
    },
    ocean: {
      bg1: '#062c30',
      bg2: '#0c4f52',
      bg3: '#093445',
      card: 'rgba(255, 255, 255, 0.10)',
      border: 'rgba(255, 255, 255, 0.18)',
      highlight: 'rgba(255, 255, 255, 0.28)',
      shadow: 'rgba(3, 22, 26, 0.35)',
      text: '#ffffff',
      muted: 'rgba(255, 255, 255, 0.82)',
      faint: 'rgba(255, 255, 255, 0.60)',
      accent: '#5eead4',
      accentSoft: 'rgba(94, 234, 212, 0.22)',
      ringTrack: 'rgba(255, 255, 255, 0.16)',
      pillBg: 'rgba(255, 255, 255, 0.11)',
      orbs: [
        { x: 0.85, y: 0.15, r: 0.48, color: 'rgba(94, 234, 212, 0.28)' },
        { x: 0.12, y: 0.84, r: 0.50, color: 'rgba(56, 189, 248, 0.24)' },
        { x: 0.48, y: 0.96, r: 0.38, color: 'rgba(251, 191, 36, 0.12)' },
      ],
      lineColor: 'rgba(255, 255, 255, 0.14)',
      dotColor: 'rgba(255, 255, 255, 0.16)',
      waveColor: 'rgba(94, 234, 212, 0.11)',
      grainAlpha: 0.035,
      darkCardText: true,
    },
    sunset: {
      bg1: '#231325',
      bg2: '#4a1d32',
      bg3: '#2c172e',
      card: 'rgba(255, 255, 255, 0.10)',
      border: 'rgba(255, 255, 255, 0.17)',
      highlight: 'rgba(255, 230, 210, 0.26)',
      shadow: 'rgba(18, 6, 18, 0.42)',
      text: '#fffaf5',
      muted: 'rgba(255, 240, 228, 0.82)',
      faint: 'rgba(255, 225, 205, 0.60)',
      accent: '#fbbf24',
      accentSoft: 'rgba(251, 191, 36, 0.22)',
      ringTrack: 'rgba(255, 255, 255, 0.16)',
      pillBg: 'rgba(255, 255, 255, 0.10)',
      orbs: [
        { x: 0.88, y: 0.14, r: 0.50, color: 'rgba(251, 146, 60, 0.32)' },
        { x: 0.15, y: 0.85, r: 0.50, color: 'rgba(244, 63, 94, 0.26)' },
        { x: 0.50, y: 0.05, r: 0.36, color: 'rgba(251, 191, 36, 0.18)' },
      ],
      lineColor: 'rgba(255, 220, 185, 0.14)',
      dotColor: 'rgba(255, 235, 215, 0.15)',
      waveColor: 'rgba(251, 146, 60, 0.12)',
      grainAlpha: 0.038,
      darkCardText: true,
    },
  };

  let cachedGrainPatternCanvas = null;

  function getGrainCanvas() {
    if (cachedGrainPatternCanvas) return cachedGrainPatternCanvas;
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const imgData = gctx.createImageData(size, size);
    const d = imgData.data;
    // Deterministic PRNG for consistent organic film grain
    let seed = 1337;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const v = (seed & 255);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    gctx.putImageData(imgData, 0, 0);
    cachedGrainPatternCanvas = c;
    return c;
  }

  function drawCardBackdrop(ctx, W, H, theme) {
    // 1. Multi-stop diagonal base gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, theme.bg1);
    bgGrad.addColorStop(0.55, theme.bg2);
    bgGrad.addColorStop(1, theme.bg3 || theme.bg2);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Layered atmospheric mesh orbs
    const maxDim = Math.max(W, H);
    for (const orb of theme.orbs || []) {
      const ox = orb.x * W;
      const oy = orb.y * H;
      const or = orb.r * maxDim;
      const grad = ctx.createRadialGradient(ox, oy, 10, ox, oy, or);
      grad.addColorStop(0, orb.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // 3. Flowing translucent cadence wave ribbons across lower background
    ctx.save();
    for (let wIdx = 0; wIdx < 2; wIdx++) {
      const yBase = H * (0.70 + wIdx * 0.11);
      const amp = 34 + wIdx * 18;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 24) {
        const y = yBase + Math.sin((x / W) * Math.PI * 2.2 + wIdx * 1.4) * amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = theme.waveColor;
      ctx.fill();
    }
    ctx.restore();

    // 4. Concentric orbital "Cadence" rhythm arcs (top-right & bottom-left)
    ctx.save();
    ctx.strokeStyle = theme.lineColor;
    const trX = W * 0.92;
    const trY = H * 0.08;
    [120, 210, 310, 420].forEach((r, idx) => {
      ctx.beginPath();
      ctx.lineWidth = idx === 1 ? 1.8 : 1.1;
      ctx.setLineDash(idx === 2 ? [8, 10] : []);
      ctx.arc(trX, trY, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    const blX = W * 0.06;
    const blY = H * 0.94;
    [110, 200, 300].forEach((r, idx) => {
      ctx.beginPath();
      ctx.lineWidth = 1.1;
      ctx.setLineDash(idx === 1 ? [6, 8] : []);
      ctx.arc(blX, blY, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();

    // 5. Architectural dot matrix subtly fading from top-left and bottom-right
    ctx.save();
    ctx.fillStyle = theme.dotColor;
    const step = 28;
    for (let gx = 28; gx < W; gx += step) {
      for (let gy = 28; gy < H; gy += step) {
        const dTopLeft = Math.hypot(gx / W, gy / H);
        const dBotRight = Math.hypot((W - gx) / W, (H - gy) / H);
        const proximity = Math.min(dTopLeft, dBotRight);
        if (proximity > 0.42) continue;
        const alpha = (1 - proximity / 0.42) * 0.75;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 6. Tactile subtle film/paper grain texture
    ctx.save();
    const pattern = ctx.createPattern(getGrainCanvas(), 'repeat');
    if (pattern) {
      ctx.globalAlpha = theme.grainAlpha || 0.035;
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  function drawElevatedCard(ctx, x, y, w, h, r, theme) {
    ctx.save();
    ctx.shadowColor = theme.shadow || 'rgba(0,0,0,0.12)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 10;
    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Crisp top-edge glass specular highlight
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + r, y + 1);
    ctx.lineTo(x + w - r, y + 1);
    ctx.strokeStyle = theme.highlight || 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function truncateCanvasText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) {
      t = t.slice(0, -1);
    }
    return `${t}…`;
  }

  function computeHabitLevel(overallPct, activeDays, totalDays) {
    const minActiveForHigh = totalDays >= 30 ? 5 : 3;
    if (overallPct >= 90 && activeDays >= minActiveForHigh) {
      return { level: 6, name: 'Master', tagline: 'Unstoppable consistency' };
    }
    if (overallPct >= 75 && activeDays >= Math.min(3, totalDays)) {
      return { level: 5, name: 'Committed', tagline: 'Strong daily discipline' };
    }
    if (overallPct >= 60 && activeDays >= 2) {
      return { level: 4, name: 'Steady', tagline: 'Consistent & reliable' };
    }
    if (overallPct >= 40 && activeDays >= 2) {
      return { level: 3, name: 'Rhythm', tagline: 'Finding your groove' };
    }
    if (overallPct >= 20 || activeDays >= 2) {
      return { level: 2, name: 'Spark', tagline: 'Building momentum' };
    }
    return { level: 1, name: 'Seed', tagline: 'Starting the journey' };
  }

  function computeShareSnapshot() {
    const endKey = toDateKey(new Date());
    const periodConfig = {
      week: { days: 7, title: 'Weekly Habit Progress', badge: 'LAST 7 DAYS' },
      month: { days: 30, title: 'Monthly Habit Progress', badge: 'LAST 30 DAYS' },
      year: { days: 365, title: 'Yearly Habit Progress', badge: 'LAST 365 DAYS' },
    }[shareCardPeriod] || { days: 30, title: 'Monthly Habit Progress', badge: 'LAST 30 DAYS' };

    const totalDays = periodConfig.days;
    const startKey = addDays(endKey, -(totalDays - 1));
    const startDates = new Map(state.habits.map((h) => [h.id, getHabitStartDate(h)]));

    let totalCheckIns = 0;
    let totalFractionSum = 0;
    let totalPossible = 0;
    let trackedDays = 0;
    let activeDays = 0;
    let perfectDays = 0;
    const dayRatios = [];
    const habitHits = new Map(state.habits.map((h) => [h.id, 0]));
    const habitFractionSums = new Map(state.habits.map((h) => [h.id, 0]));
    const habitCountSums = new Map(state.habits.map((h) => [h.id, 0]));
    const habitActiveDays = new Map(state.habits.map((h) => [h.id, 0]));

    for (let i = totalDays - 1; i >= 0; i--) {
      const key = addDays(endKey, -i);
      let dayDone = 0;
      let dayFractionSum = 0;
      let dayPossible = 0;
      let dayHadActivity = false;
      for (const h of state.habits) {
        if (!isHabitActiveOnDate(h, key, startDates)) continue;
        dayPossible += 1;
        totalPossible += 1;
        habitActiveDays.set(h.id, (habitActiveDays.get(h.id) || 0) + 1);

        const count = getHabitCount(h, key);
        const frac = getHabitDayFraction(h, key);
        dayFractionSum += frac;
        totalFractionSum += frac;
        habitFractionSums.set(h.id, (habitFractionSums.get(h.id) || 0) + frac);
        habitCountSums.set(h.id, (habitCountSums.get(h.id) || 0) + count);
        if (count > 0) dayHadActivity = true;
        if (frac >= 1) {
          dayDone += 1;
          habitHits.set(h.id, (habitHits.get(h.id) || 0) + 1);
        }
      }
      totalCheckIns += dayDone;
      if (dayPossible > 0) trackedDays += 1;
      if (dayHadActivity) activeDays += 1;
      if (dayPossible > 0 && dayDone === dayPossible) perfectDays += 1;
      dayRatios.push({
        key,
        ratio: dayPossible === 0 ? 0 : dayFractionSum / dayPossible,
      });
    }

    const overallPct = totalPossible === 0 ? 0 : Math.round((totalFractionSum / totalPossible) * 100);

    // Best streak within this period across all habits (skipping unscheduled rest days)
    let bestStreak = 0;
    for (const h of state.habits) {
      const start = startDates.get(h.id);
      let cur = 0;
      for (let i = totalDays - 1; i >= 0; i--) {
        const key = addDays(endKey, -i);
        if (start && key < start) {
          cur = 0;
          continue;
        }
        const scheduled = isHabitScheduledOnDate(h, key);
        const done = isHabitDone(h, key);
        if (done) {
          cur += 1;
          if (cur > bestStreak) bestStreak = cur;
        } else if (scheduled) {
          cur = 0;
        }
      }
    }

    // Per-habit consistency breakdown using each habit's active days (never penalizing before start date)
    const habitBreakdown = state.habits
      .map((h) => {
        const target = getHabitTarget(h);
        const activeSpan = habitActiveDays.get(h.id) || 0;
        const hits = habitHits.get(h.id) || 0;
        const fracSum = habitFractionSums.get(h.id) || 0;
        const countSum = habitCountSums.get(h.id) || 0;
        const denom = Math.max(1, activeSpan);
        const avgPerDay = activeSpan === 0 ? 0 : countSum / denom;
        const avgStr = Number.isInteger(avgPerDay) ? String(avgPerDay) : avgPerDay.toFixed(1);
        const pct = activeSpan === 0 ? 0 : Math.round((fracSum / denom) * 100);
        const metricLabel =
          target > 1 ? `avg ${avgStr}/${target} · ${pct}%` : `${hits}/${activeSpan}d · ${pct}%`;
        return {
          name: h.name,
          color: h.color,
          target,
          hits,
          activeSpan,
          avgStr,
          pct,
          metricLabel,
        };
      })
      .sort((a, b) => b.pct - a.pct || b.hits - a.hits);

    // Build footer series: 7 weekday tiles, 30 daily squares, or 12 monthly averages
    let rhythmSeries = [];
    if (shareCardPeriod === 'week') {
      rhythmSeries = dayRatios.map((d) => ({
        label: fromDateKey(d.key).toLocaleDateString(undefined, { weekday: 'short' }),
        ratio: d.ratio,
      }));
    } else if (shareCardPeriod === 'month') {
      rhythmSeries = dayRatios.map((d) => ({
        label: String(fromDateKey(d.key).getDate()),
        ratio: d.ratio,
      }));
    } else {
      // Group last 12 months
      const monthBuckets = [];
      const endDt = fromDateKey(endKey);
      for (let m = 11; m >= 0; m--) {
        const dt = new Date(endDt.getFullYear(), endDt.getMonth() - m, 1);
        const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        const label = dt.toLocaleDateString(undefined, { month: 'short' });
        monthBuckets.push({ ym, label, sum: 0, count: 0 });
      }
      const bucketMap = new Map(monthBuckets.map((b) => [b.ym, b]));
      for (const d of dayRatios) {
        const b = bucketMap.get(d.key.slice(0, 7));
        if (b) {
          b.sum += d.ratio;
          b.count += 1;
        }
      }
      rhythmSeries = monthBuckets.map((b) => ({
        label: b.label,
        ratio: b.count === 0 ? 0 : b.sum / b.count,
      }));
    }

    const startDt = fromDateKey(startKey);
    const endDt = fromDateKey(endKey);
    const fmtOpts = shareCardPeriod === 'year'
      ? { month: 'short', year: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' };
    const dateRange = `${startDt.toLocaleDateString(undefined, fmtOpts)} – ${endDt.toLocaleDateString(undefined, fmtOpts)}`;

    const displayName = currentUser?.displayName || currentUser?.username || 'My Progress';
    const effectiveTrackedDays = Math.max(trackedDays, activeDays);
    const habitLevel = computeHabitLevel(overallPct, activeDays, effectiveTrackedDays || totalDays);

    return {
      period: shareCardPeriod,
      title: periodConfig.title,
      badge: periodConfig.badge,
      totalDays,
      trackedDays: effectiveTrackedDays,
      totalCheckIns,
      totalPossible,
      overallPct,
      bestStreak,
      activeDays,
      perfectDays,
      habitBreakdown,
      rhythmSeries,
      dateRange,
      displayName,
      habitLevel,
      endKey,
    };
  }

  function getAvatarImageForCanvas(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      if (cachedAvatarImg && cachedAvatarSrc === src) return resolve(cachedAvatarImg);
      const img = new Image();
      img.onload = () => {
        cachedAvatarImg = img;
        cachedAvatarSrc = src;
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawCardAvatar(ctx, cx, cy, r, theme, filledPillText, showName, avatarImg, displayName) {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    if (showName && avatarImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      const t = getAvatarTransform();
      const diameter = r * 2;
      const baseScale = diameter / Math.min(avatarImg.width, avatarImg.height);
      const scale = baseScale * t.zoom;
      const drawnW = avatarImg.width * scale;
      const drawnH = avatarImg.height * scale;
      const dx = cx - drawnW / 2 + t.nx * diameter;
      const dy = cy - drawnH / 2 + t.ny * diameter;
      ctx.drawImage(avatarImg, dx, dy, drawnW, drawnH);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = theme.accent;
      ctx.fill();

      if (showName) {
        ctx.fillStyle = filledPillText;
        ctx.font = `700 ${Math.round(r * 0.68)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(getInitials(displayName), cx, cy + Math.round(r * 0.24));
        ctx.textAlign = 'left';
      } else {
        ctx.strokeStyle = filledPillText;
        ctx.lineWidth = Math.max(4, r * 0.11);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.32, cy);
        ctx.lineTo(cx - r * 0.08, cy + r * 0.24);
        ctx.lineTo(cx + r * 0.36, cy - r * 0.26);
        ctx.stroke();
      }
    }
  }

  function renderShareCardVertical(ctx, W, H, theme, snap, showHabits, showName, avatarImg, filledPillText) {
    const padX = 64;
    const innerW = W - padX * 2;

    // Header: Large Avatar + Big Bold Name + Level Pill + Date Pill
    const avatarR = 48;
    const avatarCx = padX + avatarR + 4;
    const avatarCy = 104;
    drawCardAvatar(ctx, avatarCx, avatarCy, avatarR, theme, filledPillText, showName, avatarImg, snap.displayName);

    const textX = avatarCx + avatarR + 28;
    ctx.fillStyle = theme.text;
    ctx.font = '700 46px Newsreader, Georgia, serif';
    const heroName = showName ? snap.displayName : 'Eraday';
    const renderedName = truncateCanvasText(ctx, heroName, W - textX - padX);
    ctx.fillText(renderedName, textX, 98);

    // Level pill + period subtitle
    const levelLabel = `LVL ${snap.habitLevel.level} · ${snap.habitLevel.name.toUpperCase()}`;
    ctx.font = '700 14px Inter, sans-serif';
    const levelW = ctx.measureText(levelLabel).width + 26;
    drawRoundedRect(ctx, textX, 114, levelW, 30, 15);
    ctx.fillStyle = theme.accentSoft;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'center';
    ctx.fillText(levelLabel, textX + levelW / 2, 134);
    ctx.textAlign = 'left';

    ctx.fillStyle = theme.muted;
    ctx.font = '500 18px Inter, sans-serif';
    ctx.fillText(`${snap.title} · ${snap.dateRange}`, padX, 198);

    // Hero Consistency Card
    const heroY = 224;
    const heroH = showHabits ? 364 : 520;
    drawElevatedCard(ctx, padX, heroY, innerW, heroH, 26, theme);

    const ringCx = padX + 185;
    const ringCy = showHabits ? heroY + 114 : heroY + 170;
    const ringR = showHabits ? 82 : 106;

    ctx.beginPath();
    ctx.arc(ringCx, ringCy, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = theme.ringTrack;
    ctx.lineWidth = showHabits ? 16 : 20;
    ctx.stroke();

    if (snap.overallPct > 0) {
      ctx.beginPath();
      ctx.arc(ringCx, ringCy, ringR, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * snap.overallPct) / 100);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = showHabits ? 16 : 20;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.fillStyle = theme.text;
    ctx.font = showHabits ? '700 42px Inter, sans-serif' : '700 52px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${snap.overallPct}%`, ringCx, ringCy + (showHabits ? 14 : 18));
    ctx.textAlign = 'left';

    const sumX = ringCx + ringR + 46;
    ctx.fillStyle = theme.faint;
    ctx.font = '700 14px Inter, sans-serif';
    ctx.fillText(snap.badge, sumX, ringCy - 38);

    ctx.fillStyle = theme.text;
    ctx.font = '700 46px Inter, sans-serif';
    ctx.fillText(String(snap.totalCheckIns), sumX, ringCy + 12);

    ctx.fillStyle = theme.muted;
    ctx.font = '500 18px Inter, sans-serif';
    const trackedLabel = snap.trackedDays === 1 ? '1 tracked day' : `${snap.trackedDays} tracked days`;
    ctx.fillText(`check-ins · ${trackedLabel}`, sumX, ringCy + 42);

    // 3 Stat Tiles inside Hero Card
    const activeDenom = snap.trackedDays || snap.totalDays;
    const statItems = [
      { label: 'BEST STREAK', main: String(snap.bestStreak), suffix: 'd' },
      { label: 'ACTIVE DAYS', main: String(snap.activeDays), suffix: `/${activeDenom}` },
      { label: 'PERFECT DAYS', main: String(snap.perfectDays), suffix: '' },
    ];
    const statsY = heroY + heroH - 140;
    const statGap = 18;
    const statW = (innerW - 64 - statGap * 2) / 3;

    statItems.forEach((st, idx) => {
      const sx = padX + 32 + idx * (statW + statGap);
      drawRoundedRect(ctx, sx, statsY, statW, 110, 18);
      ctx.fillStyle = theme.pillBg;
      ctx.fill();

      ctx.fillStyle = theme.faint;
      ctx.font = '700 13px Inter, sans-serif';
      ctx.fillText(st.label, sx + 22, statsY + 34);

      ctx.fillStyle = theme.text;
      ctx.font = '700 36px Inter, sans-serif';
      ctx.fillText(st.main, sx + 22, statsY + 84);
      if (st.suffix) {
        const mw = ctx.measureText(st.main).width;
        ctx.fillStyle = theme.muted;
        ctx.font = '600 18px Inter, sans-serif';
        ctx.fillText(st.suffix, sx + 25 + mw, statsY + 84);
      }
    });

    // Habit Consistency Breakdown Card (when showHabits is checked)
    let nextY = heroY + heroH + 26;
    if (showHabits) {
      const habitsH = 446;
      drawElevatedCard(ctx, padX, nextY, innerW, habitsH, 26, theme);

      ctx.fillStyle = theme.faint;
      ctx.font = '700 14px Inter, sans-serif';
      ctx.fillText(`HABIT CONSISTENCY (${snap.badge})`, padX + 32, nextY + 44);

      const displayHabits = snap.habitBreakdown.slice(0, 5);
      if (displayHabits.length === 0) {
        ctx.fillStyle = theme.muted;
        ctx.font = '500 20px Inter, sans-serif';
        ctx.fillText('No habits tracked yet.', padX + 32, nextY + 106);
      } else {
        displayHabits.forEach((h, idx) => {
          const rowY = nextY + 68 + idx * 70;
          drawRoundedRect(ctx, padX + 28, rowY, innerW - 56, 58, 15);
          ctx.fillStyle = theme.pillBg;
          ctx.fill();

          ctx.fillStyle = theme.text;
          ctx.font = '600 19px Inter, sans-serif';
          ctx.fillText(truncateCanvasText(ctx, h.name, innerW - 310), padX + 48, rowY + 26);

          ctx.fillStyle = theme.muted;
          ctx.font = '600 16px Inter, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(h.metricLabel, padX + innerW - 48, rowY + 26);
          ctx.textAlign = 'left';

          const barX = padX + 48;
          const barY = rowY + 39;
          const barW = innerW - 96;
          drawRoundedRect(ctx, barX, barY, barW, 8, 4);
          ctx.fillStyle = theme.ringTrack;
          ctx.fill();

          if (h.pct > 0) {
            drawRoundedRect(ctx, barX, barY, Math.max(10, (barW * h.pct) / 100), 8, 4);
            ctx.fillStyle = h.color || theme.accent;
            ctx.fill();
          }
        });

        if (snap.habitBreakdown.length > 5) {
          ctx.fillStyle = theme.faint;
          ctx.font = '500 14px Inter, sans-serif';
          ctx.fillText(`+ ${snap.habitBreakdown.length - 5} more habit(s)`, padX + 32, nextY + habitsH - 16);
        }
      }
      nextY += habitsH + 26;
    }

    // Bottom Rhythm Card
    const rhythmH = 172;
    drawElevatedCard(ctx, padX, nextY, innerW, rhythmH, 26, theme);

    ctx.fillStyle = theme.faint;
    ctx.font = '700 14px Inter, sans-serif';
    const rhythmTitle =
      snap.period === 'week'
        ? '7-DAY RHYTHM'
        : snap.period === 'month'
          ? '30-DAY CONSISTENCY'
          : '12-MONTH TRAJECTORY';
    ctx.fillText(rhythmTitle, padX + 32, nextY + 42);

    const innerPad = 32;
    const availW = innerW - innerPad * 2;

    if (snap.period === 'week') {
      const gap = 14;
      const pillW = (availW - gap * 6) / 7;
      snap.rhythmSeries.forEach((item, idx) => {
        const bx = padX + innerPad + idx * (pillW + gap);
        const by = nextY + 64;
        drawRoundedRect(ctx, bx, by, pillW, 74, 14);
        ctx.fillStyle =
          item.ratio >= 1 ? theme.accent : item.ratio > 0 ? theme.accentSoft : theme.ringTrack;
        ctx.fill();

        ctx.fillStyle = item.ratio >= 1 ? filledPillText : theme.text;
        ctx.font = '700 17px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(item.label, bx + pillW / 2, by + 44);
        ctx.textAlign = 'left';
      });
    } else if (snap.period === 'month') {
      const gap = 6;
      const cellW = (availW - gap * 29) / 30;
      snap.rhythmSeries.forEach((item, idx) => {
        const bx = padX + innerPad + idx * (cellW + gap);
        const by = nextY + 66;
        drawRoundedRect(ctx, bx, by, cellW, 56, 6);
        ctx.fillStyle =
          item.ratio >= 1 ? theme.accent : item.ratio > 0 ? theme.accentSoft : theme.ringTrack;
        ctx.fill();
      });
      ctx.fillStyle = theme.faint;
      ctx.font = '500 13px Inter, sans-serif';
      ctx.fillText('30 days ago', padX + innerPad, nextY + 146);
      ctx.textAlign = 'right';
      ctx.fillText('Today', padX + innerW - innerPad, nextY + 146);
      ctx.textAlign = 'left';
    } else {
      const gap = 12;
      const barW = (availW - gap * 11) / 12;
      const baseY = nextY + 128;
      const maxBarH = 66;
      snap.rhythmSeries.forEach((item, idx) => {
        const bx = padX + innerPad + idx * (barW + gap);
        const barH = Math.max(6, Math.round(maxBarH * item.ratio));
        drawRoundedRect(ctx, bx, baseY - barH, barW, barH, 7);
        ctx.fillStyle = item.ratio > 0 ? theme.accent : theme.ringTrack;
        ctx.fill();

        ctx.fillStyle = theme.faint;
        ctx.font = '600 13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(item.label, bx + barW / 2, baseY + 22);
        ctx.textAlign = 'left';
      });
    }

    // Centered Footer Watermark
    ctx.fillStyle = theme.muted;
    ctx.font = '600 17px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Eraday · Consistency Builds Habits', W / 2, H - 44);
    ctx.textAlign = 'left';
  }

  async function renderShareCardCanvas() {
    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch { /* ignore */ }
    }
    const isVertical = shareCardFormat === 'vertical';
    const targetW = isVertical ? 1080 : 1200;
    const targetH = isVertical ? 1350 : 720;
    if (shareCardCanvas.width !== targetW || shareCardCanvas.height !== targetH) {
      shareCardCanvas.width = targetW;
      shareCardCanvas.height = targetH;
    }

    const ctx = shareCardCanvas.getContext('2d');
    const W = shareCardCanvas.width;
    const H = shareCardCanvas.height;
    const theme = SHARE_THEMES[shareCardTheme] || SHARE_THEMES.editorial;
    const snap = computeShareSnapshot();
    const showHabits = shareIncludeHabits.checked;
    const showName = shareIncludeName.checked;
    const avatarSrc = showName ? (currentUser?.avatarUrl || '') : '';
    const avatarImg = await getAvatarImageForCanvas(avatarSrc);
    const filledPillText = shareCardTheme === 'editorial' ? '#ffffff' : '#0b1917';

    // Layered atmospheric backdrop graphics (mesh glows, waves, orbital arcs, dot grid, grain)
    drawCardBackdrop(ctx, W, H, theme);

    if (isVertical) {
      renderShareCardVertical(ctx, W, H, theme, snap, showHabits, showName, avatarImg, filledPillText);
      return;
    }

    // Header Left: Prominent Profile Picture + Big User Name + Habit Level Pill
    const avatarCx = 94;
    const avatarCy = 78;
    const avatarR = 38;
    drawCardAvatar(ctx, avatarCx, avatarCy, avatarR, theme, filledPillText, showName, avatarImg, snap.displayName);

    // Big bold user name (or Cadence title if name hidden)
    const headlineX = 152;
    ctx.fillStyle = theme.text;
    ctx.font = '700 38px Newsreader, Georgia, serif';
    const heroName = showName ? snap.displayName : 'Eraday';
    const renderedName = truncateCanvasText(ctx, heroName, 440);
    ctx.fillText(renderedName, headlineX, 76);

    // Habit Level Pill right beside the big name
    const nameWidth = ctx.measureText(renderedName).width;
    const levelLabel = `LVL ${snap.habitLevel.level} · ${snap.habitLevel.name.toUpperCase()}`;
    ctx.font = '700 12px Inter, sans-serif';
    const levelPillW = ctx.measureText(levelLabel).width + 24;
    const levelPillX = headlineX + nameWidth + 14;
    drawRoundedRect(ctx, levelPillX, 51, levelPillW, 28, 14);
    ctx.fillStyle = theme.accentSoft;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'center';
    ctx.fillText(levelLabel, levelPillX + levelPillW / 2, 69);
    ctx.textAlign = 'left';

    // Subtitle underneath big name
    ctx.fillStyle = theme.muted;
    ctx.font = '500 16px Inter, sans-serif';
    ctx.fillText(`${snap.title} · ${snap.habitLevel.tagline}`, headlineX, 105);

    // Header Right: Date range pill
    ctx.font = '600 15px Inter, sans-serif';
    const dateW = ctx.measureText(snap.dateRange).width + 36;
    drawRoundedRect(ctx, W - 56 - dateW, 56, dateW, 42, 21);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'center';
    ctx.fillText(snap.dateRange, W - 56 - dateW / 2, 82);
    ctx.textAlign = 'left';

    // Left Hero Card: Consistency Ring + 3 Multi-Day Stats
    const leftX = 56;
    const leftY = 140;
    const leftW = showHabits ? 500 : W - 112;
    const leftH = 428;

    drawElevatedCard(ctx, leftX, leftY, leftW, leftH, 22, theme);

    // Consistency ring (centered nicely when full-width)
    const ringCx = showHabits ? leftX + 144 : leftX + 190;
    const ringCy = showHabits ? leftY + 142 : leftY + leftH / 2;
    const ringR = showHabits ? 80 : 102;

    ctx.beginPath();
    ctx.arc(ringCx, ringCy, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = theme.ringTrack;
    ctx.lineWidth = showHabits ? 15 : 18;
    ctx.stroke();

    if (snap.overallPct > 0) {
      ctx.beginPath();
      ctx.arc(ringCx, ringCy, ringR, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * snap.overallPct) / 100);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = showHabits ? 15 : 18;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.fillStyle = theme.text;
    ctx.font = showHabits ? '700 38px Inter, sans-serif' : '700 48px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${snap.overallPct}%`, ringCx, ringCy + (showHabits ? 13 : 16));
    ctx.textAlign = 'left';

    // Ring text summary (clean stacked count + label so large numbers never overflow)
    const summaryX = ringCx + (showHabits ? 112 : 140);
    ctx.fillStyle = theme.faint;
    ctx.font = '700 12px Inter, sans-serif';
    ctx.fillText(snap.badge, summaryX, ringCy - 38);

    ctx.fillStyle = theme.text;
    ctx.font = showHabits ? '700 36px Inter, sans-serif' : '700 44px Inter, sans-serif';
    ctx.fillText(String(snap.totalCheckIns), summaryX, ringCy + 8);

    ctx.fillStyle = theme.muted;
    ctx.font = '500 15px Inter, sans-serif';
    const trackedLabel = snap.trackedDays === 1 ? '1 tracked day' : `${snap.trackedDays} tracked days`;
    ctx.fillText(`check-ins · ${trackedLabel}`, summaryX, ringCy + 34);

    // 3 Stat Tiles (bottom row when showHabits, right column stack when full-width)
    const activeDenom = snap.trackedDays || snap.totalDays;
    const statItems = [
      { label: 'BEST STREAK', main: String(snap.bestStreak), suffix: 'd' },
      { label: 'ACTIVE DAYS', main: String(snap.activeDays), suffix: `/${activeDenom}` },
      { label: 'PERFECT DAYS', main: String(snap.perfectDays), suffix: '' },
    ];

    if (showHabits) {
      const statsY = leftY + 276;
      const statGap = 14;
      const statW = (leftW - 56 - statGap * 2) / 3;

      statItems.forEach((st, idx) => {
        const sx = leftX + 28 + idx * (statW + statGap);
        drawRoundedRect(ctx, sx, statsY, statW, 124, 16);
        ctx.fillStyle = theme.pillBg;
        ctx.fill();

        ctx.fillStyle = theme.faint;
        ctx.font = '700 11px Inter, sans-serif';
        ctx.fillText(st.label, sx + 16, statsY + 34);

        ctx.fillStyle = theme.text;
        ctx.font = '700 30px Inter, sans-serif';
        ctx.fillText(st.main, sx + 16, statsY + 88);
        if (st.suffix) {
          const mainW = ctx.measureText(st.main).width;
          ctx.fillStyle = theme.muted;
          ctx.font = '600 15px Inter, sans-serif';
          ctx.fillText(st.suffix, sx + 18 + mainW, statsY + 88);
        }
      });
    } else {
      // Balanced right-side vertical stat stack inside full-width hero card
      const stackX = leftX + leftW - 340;
      const stackW = 304;
      const tileH = 112;
      const tileGap = 16;
      const startY = leftY + (leftH - (tileH * 3 + tileGap * 2)) / 2;

      statItems.forEach((st, idx) => {
        const sy = startY + idx * (tileH + tileGap);
        drawRoundedRect(ctx, stackX, sy, stackW, tileH, 16);
        ctx.fillStyle = theme.pillBg;
        ctx.fill();

        ctx.fillStyle = theme.faint;
        ctx.font = '700 12px Inter, sans-serif';
        ctx.fillText(st.label, stackX + 22, sy + 36);

        ctx.fillStyle = theme.text;
        ctx.font = '700 34px Inter, sans-serif';
        ctx.fillText(st.main, stackX + 22, sy + 84);
        if (st.suffix) {
          const mainW = ctx.measureText(st.main).width;
          ctx.fillStyle = theme.muted;
          ctx.font = '600 17px Inter, sans-serif';
          ctx.fillText(st.suffix, stackX + 25 + mainW, sy + 84);
        }
      });
    }

    // Right Card: Habit Consistency Breakdown (if enabled)
    if (showHabits) {
      const rightX = leftX + leftW + 24;
      const rightY = leftY;
      const rightW = W - rightX - 56;
      const rightH = leftH;

      drawElevatedCard(ctx, rightX, rightY, rightW, rightH, 22, theme);

      ctx.fillStyle = theme.faint;
      ctx.font = '700 12px Inter, sans-serif';
      ctx.fillText(`HABIT CONSISTENCY (${snap.badge})`, rightX + 28, rightY + 42);

      const displayHabits = snap.habitBreakdown.slice(0, 5);
      if (displayHabits.length === 0) {
        ctx.fillStyle = theme.muted;
        ctx.font = '500 18px Inter, sans-serif';
        ctx.fillText('No habits tracked yet.', rightX + 28, rightY + 100);
      } else {
        displayHabits.forEach((h, idx) => {
          const rowY = rightY + 62 + idx * 66;
          drawRoundedRect(ctx, rightX + 24, rowY, rightW - 48, 54, 14);
          ctx.fillStyle = theme.pillBg;
          ctx.fill();

          ctx.fillStyle = theme.text;
          ctx.font = '600 16px Inter, sans-serif';
          const maxLabelW = rightW - 210;
          ctx.fillText(truncateCanvasText(ctx, h.name, maxLabelW), rightX + 42, rowY + 24);

          ctx.fillStyle = theme.muted;
          ctx.font = '600 14px Inter, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(h.metricLabel, rightX + rightW - 40, rowY + 24);
          ctx.textAlign = 'left';

          const barX = rightX + 42;
          const barY = rowY + 36;
          const barW = rightW - 82;
          drawRoundedRect(ctx, barX, barY, barW, 7, 4);
          ctx.fillStyle = theme.ringTrack;
          ctx.fill();

          if (h.pct > 0) {
            drawRoundedRect(ctx, barX, barY, Math.max(8, (barW * h.pct) / 100), 7, 4);
            ctx.fillStyle = h.color || theme.accent;
            ctx.fill();
          }
        });

        if (snap.habitBreakdown.length > 5) {
          ctx.fillStyle = theme.faint;
          ctx.font = '500 13px Inter, sans-serif';
          ctx.fillText(`+ ${snap.habitBreakdown.length - 5} more habit(s)`, rightX + 28, rightY + rightH - 16);
        }
      }
    }

    // Footer: Period Rhythm Visual + Watermark
    const footY = 594;
    ctx.fillStyle = theme.faint;
    ctx.font = '700 12px Inter, sans-serif';
    const rhythmTitle =
      snap.period === 'week'
        ? '7-DAY RHYTHM'
        : snap.period === 'month'
          ? '30-DAY CONSISTENCY'
          : '12-MONTH TRAJECTORY';
    ctx.fillText(rhythmTitle, 56, footY + 14);

    if (snap.period === 'week') {
      snap.rhythmSeries.forEach((item, idx) => {
        const bx = 56 + idx * 72;
        const by = footY + 26;
        drawRoundedRect(ctx, bx, by, 60, 44, 10);
        ctx.fillStyle =
          item.ratio >= 1 ? theme.accent : item.ratio > 0 ? theme.accentSoft : theme.ringTrack;
        ctx.fill();

        ctx.fillStyle = item.ratio >= 1 ? filledPillText : theme.text;
        ctx.font = '600 13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(item.label, bx + 30, by + 27);
        ctx.textAlign = 'left';
      });
    } else if (snap.period === 'month') {
      snap.rhythmSeries.forEach((item, idx) => {
        const bx = 56 + idx * 24;
        const by = footY + 28;
        drawRoundedRect(ctx, bx, by, 18, 28, 5);
        ctx.fillStyle =
          item.ratio >= 1 ? theme.accent : item.ratio > 0 ? theme.accentSoft : theme.ringTrack;
        ctx.fill();
      });
      ctx.fillStyle = theme.faint;
      ctx.font = '500 11px Inter, sans-serif';
      ctx.fillText('30d ago', 56, footY + 72);
      ctx.textAlign = 'right';
      ctx.fillText('Today', 56 + 29 * 24 + 18, footY + 72);
      ctx.textAlign = 'left';
    } else {
      snap.rhythmSeries.forEach((item, idx) => {
        const bx = 56 + idx * 54;
        const baseY = footY + 62;
        const maxBarH = 34;
        const barH = Math.max(4, Math.round(maxBarH * item.ratio));
        drawRoundedRect(ctx, bx, baseY - barH, 36, barH, 5);
        ctx.fillStyle = item.ratio > 0 ? theme.accent : theme.ringTrack;
        ctx.fill();

        ctx.fillStyle = theme.faint;
        ctx.font = '600 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(item.label, bx + 18, baseY + 16);
        ctx.textAlign = 'left';
      });
    }

    ctx.fillStyle = theme.muted;
    ctx.font = '600 15px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Eraday · Consistency Builds Habits', W - 56, footY + 56);
    ctx.textAlign = 'left';
  }

  function openShareModal() {
    shareCardTheme = state.theme === 'dark' ? 'midnight' : 'editorial';
    shareThemePicker.querySelectorAll('button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cardTheme === shareCardTheme);
    });
    sharePeriodPicker.querySelectorAll('button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cardPeriod === shareCardPeriod);
    });
    shareFormatPicker.querySelectorAll('button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cardFormat === shareCardFormat);
    });
    const showPhotoShortcut = Boolean(currentUser && !currentUser.avatarUrl);
    shareUploadPhotoLink.classList.toggle('hidden', !showPhotoShortcut);
    shareModalBackdrop.classList.remove('hidden');
    renderShareCardCanvas();
  }

  shareUploadPhotoLink.addEventListener('click', () => {
    closeShareModal();
    setSettingsTab('profile');
    setActiveView('settings', true);
  });

  function closeShareModal() {
    shareModalBackdrop.classList.add('hidden');
  }

  shareProgressBtn.addEventListener('click', openShareModal);
  closeShareModalBtn.addEventListener('click', closeShareModal);
  shareModalBackdrop.addEventListener('click', (e) => {
    if (e.target === shareModalBackdrop) closeShareModal();
  });

  sharePeriodPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-card-period]');
    if (!btn) return;
    shareCardPeriod = btn.dataset.cardPeriod;
    sharePeriodPicker.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    renderShareCardCanvas();
  });

  shareFormatPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-card-format]');
    if (!btn) return;
    shareCardFormat = btn.dataset.cardFormat;
    shareFormatPicker.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    renderShareCardCanvas();
  });

  shareThemePicker.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-card-theme]');
    if (!btn) return;
    shareCardTheme = btn.dataset.cardTheme;
    shareThemePicker.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    renderShareCardCanvas();
  });

  shareIncludeHabits.addEventListener('change', renderShareCardCanvas);
  shareIncludeName.addEventListener('change', renderShareCardCanvas);

  downloadShareCardBtn.addEventListener('click', () => {
    const snap = computeShareSnapshot();
    const formatSuffix = shareCardFormat === 'vertical' ? '-vertical' : '';
    const link = document.createElement('a');
    link.download = `eraday-${snap.period}${formatSuffix}-progress-${snap.endKey}.png`;
    link.href = shareCardCanvas.toDataURL('image/png');
    link.click();
    showToast('Progress card downloaded');
  });

  copyShareImageBtn.addEventListener('click', async () => {
    if (!navigator.clipboard || typeof window.ClipboardItem === 'undefined') {
      showToast('Clipboard image copy not supported in this browser — use Download PNG');
      return;
    }
    try {
      const blob = await new Promise((resolve) => shareCardCanvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Could not generate image');
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
      showToast('Progress card copied to clipboard');
    } catch {
      showToast('Could not copy image — try Download PNG instead');
    }
  });

  copyShareTextBtn.addEventListener('click', async () => {
    const snap = computeShareSnapshot();
    const activeDenom = snap.trackedDays || snap.totalDays;
    const lines = [
      `Eraday ${snap.title} (${snap.dateRange})`,
      `Level ${snap.habitLevel.level} · ${snap.habitLevel.name} (${snap.habitLevel.tagline})`,
      `Consistency: ${snap.overallPct}% (${snap.totalCheckIns} check-ins across ${activeDenom} tracked ${activeDenom === 1 ? 'day' : 'days'})`,
      `Best Streak: ${snap.bestStreak}d | Active Days: ${snap.activeDays}/${activeDenom} | Perfect Days: ${snap.perfectDays}`,
    ];
    if (shareIncludeHabits.checked && snap.habitBreakdown.length > 0) {
      lines.push('');
      for (const h of snap.habitBreakdown) {
        lines.push(`- ${h.name}: ${h.metricLabel}`);
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('Progress summary copied');
    } catch {
      showToast('Could not copy text');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!profileDropdown.classList.contains('hidden')) closeProfileDropdown();
      if (!avatarCropModalBackdrop.classList.contains('hidden')) closeAvatarCropModal();
      if (!shareModalBackdrop.classList.contains('hidden')) closeShareModal();
      if (!habitModalBackdrop.classList.contains('hidden')) closeHabitModal();
      if (!clearModalBackdrop.classList.contains('hidden')) closeClearModal();
      if (!adminUserModalBackdrop.classList.contains('hidden')) closeAdminUserModal();
    }
  });

  clearDataBtn.addEventListener('click', openClearModal);
  closeClearModalBtn.addEventListener('click', closeClearModal);
  cancelClearBtn.addEventListener('click', closeClearModal);

  clearModalBackdrop.addEventListener('click', (e) => {
    if (e.target === clearModalBackdrop) closeClearModal();
  });

  confirmClearBtn.addEventListener('click', () => {
    state = {
      theme: state.theme,
      habits: [],
      logs: {},
    };
    selectedCategory = 'All';
    openNoteHabitId = null;
    saveState();
    closeClearModal();
    renderAll();
    showToast('All progress and data cleared');
    syncToApi(() => apiRequest('/api/data', 'DELETE'));
  });

  iconPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.icon-opt');
    if (!btn) return;
    selectPickerValue(iconPicker, 'icon', btn.dataset.icon);
  });

  colorPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.color-swatch');
    if (!btn) return;
    selectPickerValue(colorPicker, 'color', btn.dataset.color);
  });

  habitForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = habitNameInput.value.trim();
    if (!name) return;

    const id = habitIdInput.value;
    const category = habitCategoryInput.value;
    const targetCount = Math.min(99, Math.max(1, parseInt(habitTargetCountInput.value, 10) || 1));
    const goal = habitGoalInput.value.trim();
    const scheduleDays = getSchedulePickerDays();
    const icon = getSelectedPickerValue(iconPicker, 'icon', 'activity');
    const color = getSelectedPickerValue(colorPicker, 'color', '#0f766e');

    if (id) {
      const idx = state.habits.findIndex((h) => h.id === id);
      if (idx !== -1) {
        const updated = { ...state.habits[idx], name, category, targetCount, goal, scheduleDays, icon, color };
        delete updated.emoji;
        state.habits[idx] = updated;
        showToast('Habit updated');
        syncToApi(() => apiRequest(`/api/habits/${encodeURIComponent(id)}`, 'PUT', updated));
      }
    } else {
      const created = {
        id: `h_${Date.now()}`,
        name,
        category,
        targetCount,
        goal,
        scheduleDays,
        icon,
        color,
        createdAt: selectedDate,
      };
      state.habits.push(created);
      showToast('Habit added');
      syncToApi(() => apiRequest('/api/habits', 'POST', created));
    }

    saveState();
    closeHabitModal();
    renderAll();
  });

  deleteHabitBtn.addEventListener('click', () => {
    const id = habitIdInput.value;
    if (!id) return;
    state.habits = state.habits.filter((h) => h.id !== id);
    saveState();
    closeHabitModal();
    renderAll();
    showToast('Habit deleted');
    syncToApi(() => apiRequest(`/api/habits/${encodeURIComponent(id)}`, 'DELETE'));
  });

  moodButtons.addEventListener('click', (e) => {
    const btn = e.target.closest('.mood-btn');
    if (!btn) return;
    const log = ensureDayLog(selectedDate);
    log.mood = log.mood === btn.dataset.mood ? '' : btn.dataset.mood;
    saveState();
    renderJournal();
    const dateSnapshot = selectedDate;
    syncToApi(() =>
      apiRequest(`/api/logs/${dateSnapshot}/journal`, 'PUT', {
        journal: log.journal || '',
        mood: log.mood || '',
      })
    );
  });

  function syncJournalEditorUi() {
    if (!dailyJournalInput) return;
    const hasContent = Boolean((dailyJournalInput.value || '').trim());
    const box = dailyJournalInput.closest('.journal-editor-box');
    if (box) box.classList.toggle('has-content', hasContent);
    // Auto-grow height smoothly to fit all lines without any scrollbar
    dailyJournalInput.style.height = 'auto';
    const minH = hasContent ? 30 : 54;
    dailyJournalInput.style.height = `${Math.max(dailyJournalInput.scrollHeight, minH)}px`;
  }

  dailyJournalInput.addEventListener('focus', () => requestAnimationFrame(syncJournalEditorUi));
  dailyJournalInput.addEventListener('blur', () => requestAnimationFrame(syncJournalEditorUi));

  dailyJournalInput.addEventListener('input', (e) => {
    const log = ensureDayLog(selectedDate);
    log.journal = e.target.value;
    syncJournalEditorUi();
    journalSaveStatus.textContent = tr('saving');
    const dateSnapshot = selectedDate;
    clearTimeout(journalSaveTimer);
    journalSaveTimer = setTimeout(() => {
      saveState();
      journalSaveStatus.textContent = tr('saved');
      const totalNotes = countAllNotes();
      notesCountValue.textContent = trNum(totalNotes);
      notesCountUnit.textContent = totalNotes === 1 ? tr('entry') : tr('entries');
      syncToApi(() =>
        apiRequest(`/api/logs/${dateSnapshot}/journal`, 'PUT', {
          journal: log.journal || '',
          mood: log.mood || '',
        })
      );
    }, 350);
  });

  exportBtn.addEventListener('click', async () => {
    closeProfileDropdown();
    const readLocalArr = (key) => {
      try {
        const raw = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(raw) ? raw : [];
      } catch {
        return [];
      }
    };
    const fullBackup = {
      type: 'eraday-backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      theme: state.theme,
      habits: state.habits,
      logs: state.logs,
      tasks: readLocalArr('cadence_tasks_v1'),
      checklists: readLocalArr('cadence_checklists_v1'),
      routine: readLocalArr('cadence_routine_v1'),
    };
    const jsonText = JSON.stringify(fullBackup, null, 2);
    const filename = `eraday-backup-${toDateKey(new Date())}.json`;

    // On Android APK, use native Share Sheet or clipboard (WebView ignores blob: <a download>)
    if (isMobileApk()) {
      const capShare = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
      if (capShare && typeof capShare.share === 'function') {
        try {
          await capShare.share({
            title: filename,
            text: jsonText,
            dialogTitle: 'Export Eraday Backup',
          });
          showToast('Backup ready to share');
          return;
        } catch (err) {
          const msg = String(err?.message || '').toLowerCase();
          if (msg.includes('cancel') || err?.name === 'AbortError') return;
        }
      }
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(jsonText);
          showToast(tr('backupCopiedToast') || 'Full backup JSON copied to clipboard');
          return;
        }
      } catch { /* fallback below */ }
    }

    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup exported');
  });

  importBtn.addEventListener('click', () => {
    closeProfileDropdown();
    importInput.click();
  });

  importInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.habits)) {
          showToast('Invalid backup file');
          return;
        }
        state = {
          theme: parsed.theme || state.theme,
          habits: parsed.habits,
          logs: parsed.logs || {},
        };
        saveState();
        renderAll();
        syncToApi(() => apiRequest('/api/import', 'POST', state));

        // Restore optional v2 workspace collections (tasks, checklists, routine)
        if (Array.isArray(parsed.tasks)) {
          try { localStorage.setItem('cadence_tasks_v1', JSON.stringify(parsed.tasks)); } catch { /* ignore */ }
          if (tasksModule && tasksModule.render) tasksModule.render();
        }
        if (Array.isArray(parsed.checklists)) {
          try { localStorage.setItem('cadence_checklists_v1', JSON.stringify(parsed.checklists)); } catch { /* ignore */ }
          if (checklistsModule && checklistsModule.render) checklistsModule.render();
        }
        if (Array.isArray(parsed.routine)) {
          try { localStorage.setItem('cadence_routine_v1', JSON.stringify(parsed.routine)); } catch { /* ignore */ }
          if (routineModule && routineModule.render) routineModule.render();
        }
        showToast('Backup imported');
      } catch {
        showToast('Could not read JSON file');
      }
      importInput.value = '';
    };
    reader.readAsText(file);
  });

  // PWA Service Worker registration & 1-tap Install App prompt
  const installAppMenuBtn = document.getElementById('installAppMenuBtn');
  let deferredInstallPrompt = null;

  if ('serviceWorker' in navigator && !isStandaloneOfflineApp()) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* ignore */ });
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installAppMenuBtn) installAppMenuBtn.classList.remove('hidden');
    if (installAppRow) installAppRow.classList.remove('hidden');
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (installAppMenuBtn) installAppMenuBtn.classList.add('hidden');
    if (installAppRow) installAppRow.classList.add('hidden');
    showToast('Eraday installed on your device!');
  });

  const triggerPwaInstall = async () => {
    closeProfileDropdown();
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice.catch(() => null);
    deferredInstallPrompt = null;
    if (installAppMenuBtn) installAppMenuBtn.classList.add('hidden');
    if (installAppRow) installAppRow.classList.add('hidden');
  };

  if (installAppMenuBtn) installAppMenuBtn.addEventListener('click', triggerPwaInstall);
  if (installAppBtn) installAppBtn.addEventListener('click', triggerPwaInstall);

  // Pointer-based Drag & Drop Habit Reordering (works on Desktop mouse + Mobile touch)
  (function initHabitDragAndDrop() {
    let activeDrag = null;

    function getGroupItems(group) {
      return Array.from(habitList.querySelectorAll(`.habit-item[data-habit-group="${group}"]`));
    }

    function finishDrag() {
      if (!activeDrag) return;
      const { draggedEl, group, initialIds, pointerId, handle } = activeDrag;
      activeDrag = null;

      try {
        handle.releasePointerCapture(pointerId);
      } catch { /* ignore */ }

      draggedEl.style.transform = '';
      draggedEl.classList.remove('dragging');
      habitList.classList.remove('is-reordering');

      const nextIds = getGroupItems(group).map((el) => el.dataset.habitId);
      const changed = nextIds.length === initialIds.length && nextIds.some((id, idx) => id !== initialIds[idx]);
      if (!changed) return;

      // Map reordered subset back into the exact indices they occupied in state.habits
      const idSet = new Set(nextIds);
      const habitById = new Map(state.habits.map((h) => [h.id, h]));
      let ptr = 0;
      state.habits = state.habits.map((h) => {
        if (!idSet.has(h.id)) return h;
        const replacement = habitById.get(nextIds[ptr++]);
        return replacement || h;
      });

      saveState();
      renderHabitList();
      renderHistoryMatrix();
      syncToApi(() =>
        apiRequest('/api/habits/reorder', 'PUT', {
          habitIds: state.habits.map((h) => h.id),
        })
      );
    }

    habitList.addEventListener('pointerdown', (e) => {
      const handle = e.target.closest('.habit-drag-handle');
      if (!handle) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const draggedEl = handle.closest('.habit-item');
      if (!draggedEl) return;
      const group = draggedEl.dataset.habitGroup || 'scheduled';
      const siblings = getGroupItems(group);
      if (siblings.length < 2) return;

      e.preventDefault();
      try {
        handle.setPointerCapture(e.pointerId);
      } catch { /* ignore */ }

      const computedGap = parseFloat(window.getComputedStyle(habitList).rowGap || window.getComputedStyle(habitList).gap) || 10;
      draggedEl.classList.add('dragging');
      habitList.classList.add('is-reordering');

      activeDrag = {
        draggedEl,
        handle,
        group,
        pointerId: e.pointerId,
        anchorY: e.clientY,
        gap: computedGap,
        initialIds: siblings.map((el) => el.dataset.habitId),
      };
    });

    habitList.addEventListener('pointermove', (e) => {
      if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
      e.preventDefault();

      const { draggedEl, group, gap } = activeDrag;
      let deltaY = e.clientY - activeDrag.anchorY;
      draggedEl.style.transform = `translate3d(0, ${deltaY}px, 0) scale(1.012)`;

      const siblings = getGroupItems(group);
      const idx = siblings.indexOf(draggedEl);
      if (idx === -1) return;

      const dragRect = draggedEl.getBoundingClientRect();
      const dragMidY = dragRect.top + dragRect.height / 2;

      if (idx > 0) {
        const prev = siblings[idx - 1];
        const prevRect = prev.getBoundingClientRect();
        if (dragMidY < prevRect.top + prevRect.height / 2) {
          habitList.insertBefore(draggedEl, prev);
          activeDrag.anchorY -= prevRect.height + gap;
          deltaY = e.clientY - activeDrag.anchorY;
          draggedEl.style.transform = `translate3d(0, ${deltaY}px, 0) scale(1.012)`;
          return;
        }
      }

      if (idx < siblings.length - 1) {
        const next = siblings[idx + 1];
        const nextRect = next.getBoundingClientRect();
        if (dragMidY > nextRect.top + nextRect.height / 2) {
          habitList.insertBefore(draggedEl, next.nextSibling);
          activeDrag.anchorY += nextRect.height + gap;
          deltaY = e.clientY - activeDrag.anchorY;
          draggedEl.style.transform = `translate3d(0, ${deltaY}px, 0) scale(1.012)`;
        }
      }
    });

    habitList.addEventListener('pointerup', (e) => {
      if (activeDrag && e.pointerId === activeDrag.pointerId) finishDrag();
    });

    habitList.addEventListener('pointercancel', (e) => {
      if (activeDrag && e.pointerId === activeDrag.pointerId) finishDrag();
    });
  })();

  // Deactivate Account (pause until next login)
  const deactivateAccountRow = document.getElementById('deactivateAccountRow');
  const deactivateAccountBtn = document.getElementById('deactivateAccountBtn');
  const deactivateModalBackdrop = document.getElementById('deactivateModalBackdrop');
  const closeDeactivateModalBtn = document.getElementById('closeDeactivateModalBtn');
  const cancelDeactivateBtn = document.getElementById('cancelDeactivateBtn');
  const deactivateForm = document.getElementById('deactivateForm');
  const deactivatePasswordInput = document.getElementById('deactivatePasswordInput');
  const deactivateError = document.getElementById('deactivateError');
  const confirmDeactivateBtn = document.getElementById('confirmDeactivateBtn');

  function openDeactivateModal() {
    if (!deactivateModalBackdrop) return;
    deactivateForm?.reset();
    deactivateError?.classList.add('hidden');
    resetPasswordVisibility('deactivatePasswordInput');
    deactivateModalBackdrop.classList.remove('hidden');
    deactivatePasswordInput?.focus();
  }

  function closeDeactivateModal() {
    if (!deactivateModalBackdrop) return;
    deactivateModalBackdrop.classList.add('hidden');
    deactivateForm?.reset();
    deactivateError?.classList.add('hidden');
    resetPasswordVisibility('deactivatePasswordInput');
  }

  if (deactivateAccountRow && window.location.protocol === 'file:') {
    deactivateAccountRow.classList.add('hidden');
  }
  if (deactivateAccountBtn) deactivateAccountBtn.addEventListener('click', openDeactivateModal);
  if (closeDeactivateModalBtn) closeDeactivateModalBtn.addEventListener('click', closeDeactivateModal);
  if (cancelDeactivateBtn) cancelDeactivateBtn.addEventListener('click', closeDeactivateModal);
  if (deactivateModalBackdrop) {
    deactivateModalBackdrop.addEventListener('click', (e) => {
      if (e.target === deactivateModalBackdrop) closeDeactivateModal();
    });
  }
  if (deactivateForm) {
    deactivateForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      deactivateError.classList.add('hidden');
      const password = deactivatePasswordInput.value;
      if (!password) return;
      confirmDeactivateBtn.disabled = true;
      try {
        await apiRequest('/api/auth/deactivate', 'POST', { password });
        closeDeactivateModal();
        disconnectRealtimeSync();
        currentUser = null;
        if (window.location.protocol !== 'file:' && window.location.pathname !== '/') {
          window.history.pushState({}, '', '/');
        }
        showAuthScreen();
        showToast(tr('accountDeactivatedToast'));
      } catch (err) {
        deactivateError.textContent = err.message || 'Could not deactivate account.';
        deactivateError.classList.remove('hidden');
      } finally {
        confirmDeactivateBtn.disabled = false;
      }
    });
  }

  // ============================================================
  // Workspace Navigation (Habits · Tasks) & Tasks Manager
  // ============================================================
  if (workspaceTabs) {
    workspaceTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.workspace-tab');
      if (!btn || !btn.dataset.workspace) return;
      setActiveView(btn.dataset.workspace, true);
    });
  }

  window.addEventListener('popstate', () => {
    if (!currentUser || isAdminRole(currentUser.role)) return;
    const p = window.location.pathname;
    if (p === '/tasks') setActiveView('tasks', false);
    else if (p === '/checklists') setActiveView('checklists', false);
    else if (p === '/routine') setActiveView('routine', false);
    else if (p === '/settings') setActiveView('settings', false);
    else setActiveView('habits', false);
  });

  const habitsTasksBridgeCard = document.getElementById('habitsTasksBridgeCard');
  const habitsTasksBridgeTitle = document.getElementById('habitsTasksBridgeTitle');
  const habitsTasksBridgeOverdue = document.getElementById('habitsTasksBridgeOverdue');
  const tasksHabitsGlanceBtn = document.getElementById('tasksHabitsGlanceBtn');
  const tasksHabitsGlanceText = document.getElementById('tasksHabitsGlanceText');
  let lastTasksSummary = { openCount: 0, dueTodayCount: 0, overdueCount: 0 };

  function updateHabitsTasksBridge(summary) {
    if (summary) lastTasksSummary = summary;
    if (!habitsTasksBridgeCard || !habitsTasksBridgeTitle) return;
    const { openCount = 0, dueTodayCount = 0, overdueCount = 0 } = lastTasksSummary;
    if (openCount === 0 && dueTodayCount === 0) {
      habitsTasksBridgeCard.classList.add('hidden');
      return;
    }
    habitsTasksBridgeCard.classList.remove('hidden');
    if (dueTodayCount > 0) {
      habitsTasksBridgeTitle.textContent = tr('bridgeTasksDueToday', { count: dueTodayCount });
    } else {
      habitsTasksBridgeTitle.textContent = tr('bridgeOpenTasks', { count: openCount });
    }
    if (habitsTasksBridgeOverdue) {
      if (overdueCount > 0) {
        habitsTasksBridgeOverdue.textContent = tr('overdueCountPill', { count: overdueCount });
        habitsTasksBridgeOverdue.classList.remove('hidden');
      } else {
        habitsTasksBridgeOverdue.classList.add('hidden');
      }
    }
  }

  if (habitsTasksBridgeCard) {
    habitsTasksBridgeCard.addEventListener('click', () => {
      setActiveView('tasks', true);
      if (lastTasksSummary.dueTodayCount > 0 && tasksModule.setFilter) {
        tasksModule.setFilter('today');
      }
    });
  }

  if (tasksHabitsGlanceBtn) {
    tasksHabitsGlanceBtn.addEventListener('click', () => {
      setActiveView('habits', true);
    });
  }

  const tasksModule = window.CadenceTasks
    ? window.CadenceTasks.init({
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
        isApiMode: () => useApi,
        isTasksViewActive: () => activeView === 'tasks',
        onSummaryChange: updateHabitsTasksBridge,
      })
    : { loadFromApi: async () => {}, render: () => {}, setFilter: () => {} };

  function loadTasksFromApi() {
    return tasksModule.loadFromApi();
  }

  function renderTasksView() {
    return tasksModule.render();
  }

  const checklistsModule = window.CadenceChecklists
    ? window.CadenceChecklists.init({
        tr,
        trNum,
        apiRequest,
        syncToApi,
        showToast,
        isApiMode: () => useApi,
        isChecklistsViewActive: () => activeView === 'checklists',
      })
    : { loadFromApi: async () => {}, render: () => {} };

  function loadChecklistsFromApi() {
    return checklistsModule.loadFromApi();
  }

  function renderChecklistsView() {
    return checklistsModule.render();
  }

  let remindersModule = null;

  const routineModule = window.CadenceRoutine
    ? window.CadenceRoutine.init({
        tr,
        trNum,
        getLangCode,
        toDateKey,
        apiRequest,
        syncToApi,
        showToast,
        isApiMode: () => useApi,
        isRoutineViewActive: () => activeView === 'routine',
        onBlocksChange: () => {
          if (remindersModule) remindersModule.syncAllSchedules();
        },
        getHabits: () =>
          (state.habits || [])
            .filter((h) => !h.archived)
            .map((h) => ({
              id: h.id,
              name: h.name,
              goal: h.goal || '',
              targetCount: getHabitTarget(h),
              scheduleDays: getHabitScheduleDays(h),
              color: h.color || '#0f766e',
            })),
      })
    : { loadFromApi: async () => {}, render: () => {}, getBlocks: () => [] };

  try {
    remindersModule = window.EradayReminders
      ? window.EradayReminders.init({
          tr,
          showToast,
          getRoutineBlocks: () => (routineModule.getBlocks ? routineModule.getBlocks() : []),
          onNavigate: (target) => {
            if (target === 'routine' || target === 'habits') {
              setActiveView(target);
            }
          },
        })
      : { syncAllSchedules: () => {}, updateUi: () => {} };
  } catch {
    remindersModule = { syncAllSchedules: () => {}, updateUi: () => {} };
  }

  function loadRoutineFromApi() {
    return routineModule.loadFromApi();
  }

  function renderRoutineView() {
    return routineModule.render();
  }

  // Bangla-English language toggle wiring (modern segmented switch)
  document.querySelectorAll('.lang-switch').forEach((wrap) => {
    wrap.addEventListener('click', (e) => {
      if (!window.CadenceI18n) return;
      const opt = e.target.closest('.lang-opt');
      if (opt && opt.dataset.lang) {
        if (window.CadenceI18n.getLang() !== opt.dataset.lang) {
          window.CadenceI18n.setLang(opt.dataset.lang);
        }
      } else {
        window.CadenceI18n.toggleLang();
      }
    });
  });

  window.addEventListener('cadence:langchange', () => {
    applyAuthPortalUi();
    if (remindersModule && remindersModule.updateUi) remindersModule.updateUi();
    if (currentUser) {
      updateProfileUi();
      if (!isAdminRole(currentUser.role)) {
        appBrandSub.textContent = tr('brandSub');
        settingsBackLabel.textContent = tr('backToMyHabits');
      }
      renderAll();
      renderTasksView();
      renderChecklistsView();
      renderRoutineView();
      updateHabitsTasksBridge();
    } else if (window.location.protocol === 'file:') {
      renderAll();
      renderTasksView();
      renderChecklistsView();
      renderRoutineView();
      updateHabitsTasksBridge();
    }
  });

  const deleteAccountBtn = document.getElementById('deleteAccountBtn');
  if (deleteAccountBtn) {
    deleteAccountBtn.addEventListener('click', async () => {
      if (!currentUser || isAdminRole(currentUser.role) || isStandaloneOfflineApp()) return;
      const typed = window.prompt(
        'This will permanently delete your Eraday account and all habits, tasks, checklists, and reflections.\n\nType DELETE to confirm:'
      );
      if (!typed) return;
      if (typed.trim().toUpperCase() !== 'DELETE') {
        showToast('Account deletion cancelled — confirmation did not match DELETE');
        return;
      }
      deleteAccountBtn.disabled = true;
      try {
        await apiRequest('/api/auth/account', 'DELETE', { confirmation: 'DELETE' });
        disconnectRealtimeSync();
        currentUser = null;
        isOfflineMode = false;
        state = { theme: state.theme || 'light', habits: [], logs: {} };
        try {
          clearCachedUser();
          localStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem(OFFLINE_QUEUE_KEY);
          localStorage.removeItem('cadence_tasks_v1');
          localStorage.removeItem('cadence_checklists_v1');
        localStorage.removeItem('cadence_routine_v1');
        } catch { /* ignore */ }
        if (window.location.protocol !== 'file:') {
          window.history.replaceState({}, '', '/');
        }
        setAuthMode('login');
        showAuthScreen('Your account and all data have been permanently deleted.');
      } catch (err) {
        showToast(err.message || 'Could not delete account');
      } finally {
        deleteAccountBtn.disabled = false;
      }
    });
  }

  // Universal WCAG 2.1 AA Modal Focus Trap & Reliable Focus Restoration
  (function initAccessibleModals() {
    const FOCUSABLE_SEL =
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    let activeDialog = null;
    let previousFocusEl = null;
    let lastExternalTriggerEl = null;

    function captureExternalTrigger(target) {
      if (activeDialog) return;
      const el = target instanceof HTMLElement ? target.closest('button, a, [tabindex]') : null;
      if (el && !el.closest('[role="dialog"][aria-modal="true"]')) {
        lastExternalTriggerEl = el;
      }
    }

    document.addEventListener('pointerdown', (e) => captureExternalTrigger(e.target), true);
    document.addEventListener('focusin', (e) => captureExternalTrigger(e.target), true);

    function getVisibleFocusable(container) {
      return [...container.querySelectorAll(FOCUSABLE_SEL)].filter((el) => {
        if (el.closest('.hidden')) return false;
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden';
      });
    }

    function syncActiveDialog() {
      const openDialogs = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].filter(
        (d) => !d.classList.contains('hidden')
      );
      const topDialog = openDialogs.length ? openDialogs[openDialogs.length - 1] : null;

      if (topDialog && topDialog !== activeDialog) {
        if (!activeDialog) {
          const cur = document.activeElement;
          previousFocusEl =
            cur instanceof HTMLElement && !cur.closest('[role="dialog"][aria-modal="true"]') && cur !== document.body
              ? cur
              : lastExternalTriggerEl;
        }
        activeDialog = topDialog;
        requestAnimationFrame(() => {
          if (!activeDialog || activeDialog.classList.contains('hidden')) return;
          if (!activeDialog.contains(document.activeElement)) {
            const items = getVisibleFocusable(activeDialog);
            if (items.length) {
              items[0].focus();
            } else {
              activeDialog.setAttribute('tabindex', '-1');
              activeDialog.focus();
            }
          }
        });
      } else if (!topDialog && activeDialog) {
        activeDialog = null;
        const restoreTarget = previousFocusEl;
        previousFocusEl = null;
        if (restoreTarget && restoreTarget.isConnected && !restoreTarget.closest('.hidden')) {
          requestAnimationFrame(() => {
            try { restoreTarget.focus(); } catch { /* ignore */ }
          });
        }
      }
    }

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !activeDialog || activeDialog.classList.contains('hidden')) return;
      const items = getVisibleFocusable(activeDialog);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !activeDialog.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !activeDialog.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    });

    if (typeof MutationObserver !== 'undefined') {
      const obs = new MutationObserver(() => syncActiveDialog());
      document.querySelectorAll('[role="dialog"][aria-modal="true"]').forEach((dialog) => {
        obs.observe(dialog, { attributes: true, attributeFilter: ['class'] });
      });
    }
  })();

  // Touch Swipe-Right-to-Complete on Habit Cards (Mobile & APK Ergonomics)
  if (habitList) {
    let swipeCard = null;
    let swipeStartX = 0;
    let swipeStartY = 0;
    let swipeDx = 0;
    let swipeLocked = false;

    const resetHabitSwipe = () => {
      if (swipeCard) {
        swipeCard.classList.remove('is-swiping', 'is-swipe-ready');
        swipeCard.style.transform = '';
      }
      swipeCard = null;
      swipeDx = 0;
      swipeLocked = false;
    };

    habitList.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      if (e.target.closest('button, input, textarea, select, a, .drag-handle')) return;
      const card = e.target.closest('.habit-item');
      if (!card) return;
      swipeCard = card;
      swipeStartX = e.touches[0].clientX;
      swipeStartY = e.touches[0].clientY;
      swipeDx = 0;
      swipeLocked = false;
    }, { passive: true });

    habitList.addEventListener('touchmove', (e) => {
      if (!swipeCard || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - swipeStartX;
      const dy = e.touches[0].clientY - swipeStartY;
      if (!swipeLocked) {
        if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) {
          resetHabitSwipe();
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

    habitList.addEventListener('touchend', () => {
      if (!swipeCard) return;
      const card = swipeCard;
      const shouldToggle = swipeLocked && swipeDx >= 68;
      resetHabitSwipe();
      if (shouldToggle) {
        const btn = card.querySelector('.check-btn');
        if (btn) btn.click();
      }
    }, { passive: true });

    habitList.addEventListener('touchcancel', resetHabitSwipe, { passive: true });
  }

  // Initial setup: keep #appView hidden until hydrateFromApi verifies authentication
  if (window.CadenceI18n) window.CadenceI18n.applyStaticTranslations();
  buildIconPicker();
  applyTheme();
  hydrateFromApi();
})();
