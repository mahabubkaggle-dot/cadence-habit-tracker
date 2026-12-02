(() => {
  'use strict';

  const STORAGE_KEY = 'cadence_lang_v1';

  const DICT = {
    en: {
      brandSub: 'Daily habit & progress log',
      signIn: 'Sign In',
      createAccount: 'Create Account',
      usernameOrEmail: 'Username or Email',
      username: 'Username',
      email: 'Email',
      displayName: 'Display Name',
      password: 'Password',
      confirmPassword: 'Confirm Password',
      forgotPassword: 'Forgot password?',
      sendResetLink: 'Send Reset Link',
      backToSignIn: 'Back to Sign In',
      resendVerification: 'Resend Verification Email',
      passwordHint: 'Password must be at least 8 characters and include a letter and a number.',
      phUsernameOrEmail: 'Enter your username or email',
      phUsername: 'Choose a username',
      phDisplayName: 'e.g., Alex Rivera',
      phPassword: 'Enter your password',
      phConfirmPassword: 'Re-enter your password',
      phForgotIdentifier: 'you@example.com or username',
      forgotIntro: 'Enter the email address or username for your account and we’ll generate a 30-minute reset link.',
      share: 'Share',
      newHabit: 'New Habit',
      addAnotherHabit: 'Add another habit',
      addFirstHabit: 'Add Your First Habit',
      accountSettings: 'Account Settings',
      installApp: 'Install App',
      signOut: 'Sign Out',
      todaysProgress: "Today's Progress",
      selectedDay: 'Selected Day',
      bestActiveStreak: 'Best Active Streak',
      sevenDayConsistency: '7-Day Consistency',
      notesLogged: 'Notes Logged',
      notesFoot: 'Reflections & progress notes',
      keepChainGoing: 'Keep your chain going',
      dailyHabits: 'Daily Habits',
      dailyHabitsSub: 'Check off habits and jot down quick progress notes.',
      noHabitsYet: 'No habits yet',
      noHabitsSub: 'Create your first daily habit to start logging your progress and streaks.',
      dailyReflection: 'Daily Reflection',
      energy: 'Energy:',
      moodLow: 'Low',
      moodSteady: 'Steady',
      moodGood: 'Good',
      moodGreat: 'Great',
      saved: 'Saved',
      saving: 'Saving...',
      phReflection: 'How did today go? Note any wins, obstacles, or adjustments for tomorrow...',
      rhythmTitle: '14-Day Rhythm',
      rhythmSub: 'Click any square to toggle progress across the last two weeks',
      rhythmEmpty: 'Add habits to see your 14-day rhythm.',
      habitCol: 'Habit',
      restDay: 'Rest day',
      restDayMotivation: 'No habits scheduled for this day — enjoy your rest.',
      restDayDivider: 'Rest day · Not scheduled for this date',
      bonus: 'Bonus',
      all: 'All',
      catHealth: 'Health',
      catFocus: 'Focus',
      catMindfulness: 'Mindfulness',
      catLearning: 'Learning',
      catPersonal: 'Personal',
      addNote: 'Add note',
      note: 'Note',
      hideNote: 'Hide note',
      noStreakYet: 'No streak yet',
      editHabit: 'Edit Habit',
      habitName: 'Habit Name',
      category: 'Category',
      timesPerDay: 'Times per Day',
      dailyTargetNote: 'Daily Target Note (optional)',
      schedule: 'Schedule',
      everyday: 'Every day',
      weekdays: 'Weekdays',
      weekends: 'Weekends',
      icon: 'Icon',
      accentColor: 'Accent Color',
      deleteHabit: 'Delete Habit',
      cancel: 'Cancel',
      saveHabit: 'Save Habit',
      backToMyHabits: 'Back to My Habits',
      settingsSub: 'Manage your profile, password security, and personal habit backups.',
      tabProfile: 'Profile',
      tabPassword: 'Password',
      tabBackups: 'Backups',
      editProfile: 'Edit Profile',
      editProfileSub: 'Your photo and display name appear in Cadence and on your Progress Card.',
      profilePicture: 'Profile Picture',
      profilePictureHint: 'JPG, PNG or WebP · Drag & zoom to frame',
      uploadPhoto: 'Upload Photo',
      changePhoto: 'Change Photo',
      adjustPhoto: 'Adjust Photo',
      remove: 'Remove',
      recoveryEmail: 'Recovery Email',
      recoveryEmailHelper: 'Used for sign-in and password reset links.',
      saveChanges: 'Save Changes',
      changePassword: 'Change Password',
      changePasswordSub: 'Use at least 8 characters with a mix of letters and numbers. Changing your password rotates all active sessions.',
      currentPassword: 'Current Password',
      newPassword: 'New Password',
      confirmNewPassword: 'Confirm New Password',
      updatePassword: 'Update Password',
      dataAndBackups: 'Data & Backups',
      exportJsonBackup: 'Export JSON Backup',
      exportJsonDesc: 'Download all your habits, daily counts, notes, and reflections as a portable JSON file.',
      exportJsonBtn: 'Export JSON',
      importJsonBackup: 'Import JSON Backup',
      importJsonDesc: 'Restore your habits and history from a previously exported Cadence JSON file.',
      importJsonBtn: 'Import JSON',
      dangerZone: 'Danger Zone',
      deactivateTitle: 'Deactivate Account',
      deactivateDesc: 'Temporarily pause your account and sign out of all devices. Your habits and progress stay safe — sign in again anytime to reactivate.',
      deactivateBtn: 'Deactivate',
      deactivateModalTitle: 'Deactivate Your Account?',
      deactivateModalBody: 'Your account will be paused until your next login and you will be signed out of all devices. Your habits, streaks, and reflections remain safely stored.',
      deactivateConfirmBtn: 'Deactivate Account',
      accountDeactivatedToast: 'Account deactivated. Sign in again anytime to reactivate.',
      accountReactivatedToast: 'Welcome back! Your account has been reactivated.',
      clearAllTitle: 'Clear All Progress & Data',
      clearAllDesc: 'Permanently delete all habits, streaks, check-ins, and reflections for your account.',
      clearAllBtn: 'Clear All Data',
      today: 'Today',
      yesterday: 'Yesterday',
      day: 'day',
      days: 'days',
      entry: 'entry',
      entries: 'entries',
      completedOf: '{done} of {total} completed',
      checkinsIn7d: '{count} check-in{s} in last 7 days',
      motiveEmpty: 'Add your first habit to begin tracking.',
      motiveStart: 'Start with one small win today.',
      motiveAllDone: 'All habits complete. Great consistency!',
      motiveOneLeft: 'Almost there — just 1 more to close the day.',
      motiveKeepGoing: 'Nice start — keep the momentum going.',
      motiveRemaining: 'Almost there — {n} more to close the day.',
      restShort: 'Rest',
      streakDays: '{n}d streak',
      timesPerDayShort: '{n}×/day',
      timesPerDayFull: '{n}× per day',
      targetPrefix: 'Target: {goal}',
      goalReached: 'Goal reached ({done} of {total})',
      mobileStatDays: '{done}/{total}d',
      langToggleLabel: 'বাংলা',
      langToggleTitle: 'বাংলায় পরিবর্তন করুন',
      bootLoading: 'Loading your journal...',
      bootWakingServer: 'Waking up server — just a few seconds...',
      calComplete: 'All done',
      calPartial: 'Partial',
    },
    bn: {
      brandSub: 'দৈনিক অভ্যাস ও অগ্রগতির লগ',
      signIn: 'সাইন ইন',
      createAccount: 'অ্যাকাউন্ট তৈরি',
      usernameOrEmail: 'ইউজারনেম বা ইমেইল',
      username: 'ইউজারনেম',
      email: 'ইমেইল',
      displayName: 'আপনার নাম',
      password: 'পাসওয়ার্ড',
      confirmPassword: 'পাসওয়ার্ড নিশ্চিত করুন',
      forgotPassword: 'পাসওয়ার্ড ভুলে গেছেন?',
      sendResetLink: 'রিসেট লিংক পাঠান',
      backToSignIn: 'সাইন ইন-এ ফিরে যান',
      resendVerification: 'ভেরিফিকেশন ইমেইল আবার পাঠান',
      passwordHint: 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে এবং অক্ষর ও সংখ্যা থাকতে হবে।',
      phUsernameOrEmail: 'ইউজারনেম বা ইমেইল লিখুন',
      phUsername: 'একটি ইউজারনেম বেছে নিন',
      phDisplayName: 'যেমন: রাহাত আহমেদ',
      phPassword: 'আপনার পাসওয়ার্ড লিখুন',
      phConfirmPassword: 'পাসওয়ার্ডটি আবার লিখুন',
      phForgotIdentifier: 'you@example.com বা ইউজারনেম',
      forgotIntro: 'আপনার অ্যাকাউন্টের ইমেইল বা ইউজারনেম দিন, আমরা ৩০ মিনিটের একটি পাসওয়ার্ড রিসেট লিংক পাঠাব।',
      share: 'শেয়ার',
      newHabit: 'নতুন অভ্যাস',
      addAnotherHabit: 'আরেকটি অভ্যাস যোগ করুন',
      addFirstHabit: 'প্রথম অভ্যাস যোগ করুন',
      accountSettings: 'অ্যাকাউন্ট সেটিংস',
      installApp: 'অ্যাপ ইনস্টল করুন',
      signOut: 'সাইন আউট',
      todaysProgress: 'আজকের অগ্রগতি',
      selectedDay: 'নির্বাচিত দিন',
      bestActiveStreak: 'সর্বোচ্চ ধারাবাহিকতা',
      sevenDayConsistency: '৭ দিনের ধারাবাহিকতা',
      notesLogged: 'মোট নোট',
      notesFoot: 'প্রতিফলন ও অগ্রগতির নোট',
      keepChainGoing: 'আপনার ধারা বজায় রাখুন',
      dailyHabits: 'দৈনিক অভ্যাস',
      dailyHabitsSub: 'অভ্যাস সম্পন্ন করুন এবং সংক্ষিপ্ত নোট লিখে রাখুন।',
      noHabitsYet: 'এখনো কোনো অভ্যাস নেই',
      noHabitsSub: 'আপনার অগ্রগতি ও ধারাবাহিকতা ট্র্যাক করতে প্রথম অভ্যাস যোগ করুন।',
      dailyReflection: 'দৈনিক প্রতিফলন',
      energy: 'এনার্জি:',
      moodLow: 'কম',
      moodSteady: 'স্বাভাবিক',
      moodGood: 'ভালো',
      moodGreat: 'দারুণ',
      saved: 'সংরক্ষিত',
      saving: 'সংরক্ষণ হচ্ছে...',
      phReflection: 'আজকের দিনটি কেমন কাটল? সাফল্য, বাধা বা আগামীকালের পরিকল্পনা লিখে রাখুন...',
      rhythmTitle: '১৪ দিনের ছন্দ',
      rhythmSub: 'গত দুই সপ্তাহের অগ্রগতি পরিবর্তন করতে যেকোনো ঘরে ট্যাপ করুন',
      rhythmEmpty: '১৪ দিনের ছন্দ দেখতে অভ্যাস যোগ করুন।',
      habitCol: 'অভ্যাস',
      restDay: 'বিশ্রামের দিন',
      restDayMotivation: 'আজ কোনো নির্ধারিত অভ্যাস নেই — বিশ্রাম উপভোগ করুন।',
      restDayDivider: 'বিশ্রামের দিন · আজকের জন্য নির্ধারিত নয়',
      bonus: 'বোনাস',
      all: 'সব',
      catHealth: 'স্বাস্থ্য',
      catFocus: 'মনোযোগ',
      catMindfulness: 'মানসিক প্রশান্তি',
      catLearning: 'শেখা',
      catPersonal: 'ব্যক্তিগত',
      addNote: 'নোট যোগ',
      note: 'নোট',
      hideNote: 'লুকান',
      noStreakYet: 'এখনো ধারা শুরু হয়নি',
      editHabit: 'অভ্যাস সম্পাদনা',
      habitName: 'অভ্যাসের নাম',
      category: 'বিভাগ',
      timesPerDay: 'দিনে কতবার',
      dailyTargetNote: 'দৈনিক লক্ষ্য নোট (ঐচ্ছিক)',
      schedule: 'সময়সূচি',
      everyday: 'প্রতিদিন',
      weekdays: 'কর্মদিবস',
      weekends: 'সাপ্তাহিক ছুটি',
      icon: 'আইকন',
      accentColor: 'রঙ',
      deleteHabit: 'মুছে ফেলুন',
      cancel: 'বাতিল',
      saveHabit: 'সংরক্ষণ করুন',
      backToMyHabits: 'আমার অভ্যাসে ফিরে যান',
      settingsSub: 'আপনার প্রোফাইল, পাসওয়ার্ড নিরাপত্তা এবং ব্যক্তিগত ব্যাকআপ পরিচালনা করুন।',
      tabProfile: 'প্রোফাইল',
      tabPassword: 'পাসওয়ার্ড',
      tabBackups: 'ব্যাকআপ',
      editProfile: 'প্রোফাইল সম্পাদনা',
      editProfileSub: 'আপনার ছবি ও নাম Cadence এবং আপনার প্রগ্রেস কার্ডে দেখাবে।',
      profilePicture: 'প্রোফাইল ছবি',
      profilePictureHint: 'JPG, PNG বা WebP · ড্র্যাগ ও জুম করে ফ্রেম করুন',
      uploadPhoto: 'ছবি আপলোড',
      changePhoto: 'ছবি পরিবর্তন',
      adjustPhoto: 'ছবি অ্যাডজাস্ট',
      remove: 'মুছুন',
      recoveryEmail: 'রিকভারি ইমেইল',
      recoveryEmailHelper: 'সাইন ইন এবং পাসওয়ার্ড রিসেট লিংকের জন্য ব্যবহৃত হয়।',
      saveChanges: 'পরিবর্তন সংরক্ষণ',
      changePassword: 'পাসওয়ার্ড পরিবর্তন',
      changePasswordSub: 'কমপক্ষে ৮ অক্ষর এবং অক্ষর ও সংখ্যার মিশ্রণ ব্যবহার করুন। পাসওয়ার্ড বদলালে সব সেশন রিফ্রেশ হবে।',
      currentPassword: 'বর্তমান পাসওয়ার্ড',
      newPassword: 'নতুন পাসওয়ার্ড',
      confirmNewPassword: 'নতুন পাসওয়ার্ড নিশ্চিত করুন',
      updatePassword: 'পাসওয়ার্ড আপডেট করুন',
      dataAndBackups: 'ডেটা ও ব্যাকআপ',
      exportJsonBackup: 'JSON ব্যাকআপ এক্সপোর্ট',
      exportJsonDesc: 'আপনার সব অভ্যাস, নোট এবং প্রতিফলন একটি JSON ফাইলে ডাউনলোড করুন।',
      exportJsonBtn: 'JSON এক্সপোর্ট',
      importJsonBackup: 'JSON ব্যাকআপ ইমপোর্ট',
      importJsonDesc: 'আগে এক্সপোর্ট করা Cadence JSON ফাইল থেকে সব ডেটা পুনরুদ্ধার করুন।',
      importJsonBtn: 'JSON ইমপোর্ট',
      dangerZone: 'সতর্কতা জোন',
      deactivateTitle: 'অ্যাকাউন্ট নিষ্ক্রিয় করুন',
      deactivateDesc: 'পরবর্তী লগইন পর্যন্ত আপনার অ্যাকাউন্ট সাময়িকভাবে বন্ধ রাখুন এবং সব ডিভাইস থেকে সাইন আউট হন। আপনার সব অভ্যাস ও ডেটা নিরাপদ থাকবে।',
      deactivateBtn: 'নিষ্ক্রিয় করুন',
      deactivateModalTitle: 'অ্যাকাউন্ট নিষ্ক্রিয় করবেন?',
      deactivateModalBody: 'পরবর্তী লগইন পর্যন্ত আপনার অ্যাকাউন্ট সাময়িকভাবে নিষ্ক্রিয় থাকবে এবং সব ডিভাইস থেকে সাইন আউট হবেন। পুনরায় সাইন ইন করলেই অ্যাকাউন্ট সক্রিয় হয়ে যাবে।',
      deactivateConfirmBtn: 'অ্যাকাউন্ট নিষ্ক্রিয় করুন',
      accountDeactivatedToast: 'অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে। যেকোনো সময় সাইন ইন করে পুনরায় সক্রিয় করতে পারবেন।',
      accountReactivatedToast: 'স্বাগতম! আপনার অ্যাকাউন্ট পুনরায় সক্রিয় করা হয়েছে।',
      clearAllTitle: 'সব অগ্রগতি ও ডেটা মুছে ফেলুন',
      clearAllDesc: 'আপনার অ্যাকাউন্টের সব অভ্যাস, ধারা, চেক-ইন এবং প্রতিফলন স্থায়ীভাবে মুছে ফেলুন।',
      clearAllBtn: 'সব ডেটা মুছুন',
      today: 'আজ',
      yesterday: 'গতকাল',
      day: 'দিন',
      days: 'দিন',
      entry: 'টি',
      entries: 'টি',
      completedOf: '{total}টির মধ্যে {done}টি সম্পন্ন',
      checkinsIn7d: 'গত ৭ দিনে {count}টি চেক-ইন',
      motiveEmpty: 'ট্র্যাকিং শুরু করতে প্রথম অভ্যাস যোগ করুন।',
      motiveStart: 'আজ একটি ছোট লক্ষ্য দিয়ে শুরু করুন।',
      motiveAllDone: 'সব অভ্যাস সম্পন্ন! অসাধারণ ধারাবাহিকতা!',
      motiveOneLeft: 'প্রায় শেষ — আর মাত্র ১টি বাকি আছে।',
      motiveKeepGoing: 'দারুণ শুরু — এই গতি ধরে রাখুন।',
      motiveRemaining: 'প্রায় শেষ — আর মাত্র {n}টি বাকি।',
      restShort: 'বিশ্রাম',
      streakDays: '{n} দিনের ধারা',
      timesPerDayShort: '{n}×/দিন',
      timesPerDayFull: 'দিনে {n} বার',
      targetPrefix: 'লক্ষ্য: {goal}',
      goalReached: 'লক্ষ্য পূরণ ({total}-এর মধ্যে {done})',
      mobileStatDays: '{done}/{total} দিন',
      langToggleLabel: 'EN',
      langToggleTitle: 'Switch to English',
      bootLoading: 'আপনার জার্নাল লোড হচ্ছে...',
      bootWakingServer: 'সার্ভার চালু হচ্ছে — কয়েক সেকেন্ড সময় লাগতে পারে...',
      calComplete: 'সম্পন্ন',
      calPartial: 'আংশিক',
    },
  };

  const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

  function toBanglaDigits(value) {
    return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
  }

  function n(value) {
    return currentLang === 'bn' ? toBanglaDigits(value) : String(value);
  }

  const CATEGORY_KEYS = {
    All: 'all',
    Health: 'catHealth',
    Focus: 'catFocus',
    Mindfulness: 'catMindfulness',
    Learning: 'catLearning',
    Personal: 'catPersonal',
  };

  let currentLang = (() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'bn' || saved === 'en') return saved;
    } catch { /* ignore */ }
    return 'en';
  })();

  function getLang() {
    return currentLang;
  }

  function t(key, vars = null) {
    const table = DICT[currentLang] || DICT.en;
    let text = table[key] !== undefined ? table[key] : DICT.en[key] !== undefined ? DICT.en[key] : key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        const formatted = currentLang === 'bn' && typeof v === 'number' ? toBanglaDigits(v) : String(v);
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), formatted);
      }
    }
    return text;
  }

  function tCategory(cat) {
    const key = CATEGORY_KEYS[cat];
    return key ? t(key) : cat;
  }

  function applyStaticTranslations() {
    document.documentElement.lang = currentLang;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });

    document.querySelectorAll('.lang-switch').forEach((wrap) => {
      wrap.querySelectorAll('.lang-opt').forEach((opt) => {
        const active = opt.dataset.lang === currentLang;
        opt.classList.toggle('active', active);
        opt.setAttribute('aria-pressed', String(active));
      });
    });
  }

  function setLang(lang) {
    currentLang = lang === 'bn' ? 'bn' : 'en';
    try {
      localStorage.setItem(STORAGE_KEY, currentLang);
    } catch { /* ignore */ }
    applyStaticTranslations();
    window.dispatchEvent(new CustomEvent('cadence:langchange', { detail: { lang: currentLang } }));
  }

  function toggleLang() {
    setLang(currentLang === 'en' ? 'bn' : 'en');
    return currentLang;
  }

  window.CadenceI18n = {
    getLang,
    setLang,
    toggleLang,
    t,
    tCategory,
    n,
    toBanglaDigits,
    applyStaticTranslations,
  };
})();
