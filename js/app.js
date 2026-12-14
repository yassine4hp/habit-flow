"use strict";

const SUPABASE_URL = "https://lclsjhqdprftbnfvvlac.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_mVuwXWL431eWOWxPZQhXsQ_4c9G8jS-";

const supabaseClient = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);

const authScreen = document.getElementById("auth-screen");
const appShell = document.getElementById("app-shell");
const connectionStatus = document.getElementById("connection-status");

const showLoginButton = document.getElementById("show-login");
const showSignupButton = document.getElementById("show-signup");

const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");
const verificationView = document.getElementById("verification-view");

const authHeading = document.getElementById("auth-heading");
const authSubtitle = document.getElementById("auth-subtitle");

const forgotPasswordButton = document.getElementById("forgot-password-button");
const forgotPasswordView = document.getElementById("forgot-password-view");
const forgotBackButton = document.getElementById("forgot-back-button");

const forgotPasswordForm = document.getElementById("forgot-password-form");
const forgotPasswordEmail = document.getElementById("forgot-password-email");
const forgotPasswordSubmit = document.getElementById("forgot-password-submit");

const forgotPasswordError = document.getElementById("forgot-password-error");
const forgotPasswordSuccess = document.getElementById(
  "forgot-password-success",
);

const newPasswordView = document.getElementById("new-password-view");
const newPasswordForm = document.getElementById("new-password-form");
const newPasswordInput = document.getElementById("new-password");
const confirmNewPasswordInput = document.getElementById("confirm-new-password");
const newPasswordSubmit = document.getElementById("new-password-submit");
const newPasswordError = document.getElementById("new-password-error");
const newPasswordSuccess = document.getElementById("new-password-success");

async function initializeAuthenticatedAppData() {
  await initializeHabitCloudData();

  try {
    if (!window.FinanceTracker?.initializeCloudData) {
      await new Promise((resolve, reject) => {
        let timeoutId;
        const handleReady = () => {
          window.clearTimeout(timeoutId);
          resolve();
        };
        timeoutId = window.setTimeout(() => {
          window.removeEventListener(
            "ener:finance-tracker-ready",
            handleReady,
          );
          reject(new Error("Timed out waiting for Finance Tracker to load."));
        }, 10000);
        window.addEventListener("ener:finance-tracker-ready", handleReady, {
          once: true,
        });
      });
    }

    await window.FinanceTracker.initializeCloudData();
  } catch (error) {
    console.error("Finance initialization failed:", error);
    if (typeof showToast === "function") {
      showToast(`Could not initialize Finance data: ${error.message || error}`, "error");
    }
  }
}

async function checkExistingSession() {
  const rememberMe = localStorage.getItem("habitflow-remember-me") === "true";

  const sessionOnly =
    sessionStorage.getItem("habitflow-session-only") === "true";

  try {
    const {
      data: { session },
      error,
    } = await supabaseClient.auth.getSession();

    if (error) console.error("Session check error:", error);

    if (session && !rememberMe && !sessionOnly) {
      if (navigator.onLine) {
        const { error: signOutError } = await supabaseClient.auth.signOut();
        if (signOutError) throw signOutError;
      }

      authScreen.hidden = false;
      appShell.hidden = true;
      showLoginView();
      if (!navigator.onLine) {
        showAuthError(
          loginError,
          translations[currentLanguage].offlineAccessUnavailable,
        );
      }
      return;
    }

    if (session) {
      authScreen.hidden = true;
      appShell.hidden = false;
      await initializeAuthenticatedAppData();
    } else {
      authScreen.hidden = false;
      appShell.hidden = true;
      showLoginView();
      if (!navigator.onLine) {
        showAuthError(
          loginError,
          translations[currentLanguage].offlineAccessUnavailable,
        );
      } else if (error) {
        showAuthError(
          loginError,
          error.message || "Unable to check your saved session.",
        );
      }
    }
  } catch (error) {
    console.error("Session check failed:", error);
    authScreen.hidden = false;
    appShell.hidden = true;
    showLoginView();
    showAuthError(
      loginError,
      !navigator.onLine
        ? translations[currentLanguage].offlineAccessUnavailable
        : error.message || "Unable to check your saved session.",
    );
  }
}

supabaseClient.auth.onAuthStateChange((event, session) => {
  console.log("Auth event:", event);
  window.FinanceTracker?.handleAuthStateChange(session?.user?.id ?? null);

  if (event === "PASSWORD_RECOVERY") {
    authScreen.hidden = false;
    appShell.hidden = true;

    showNewPasswordView();
  }
});

checkExistingSession();

function showLoginView() {
  loginForm.hidden = false;
  signupForm.hidden = true;
  verificationView.hidden = true;
  forgotPasswordView.hidden = true;
  newPasswordView.hidden = true;

  showLoginButton.classList.add("active");
  showSignupButton.classList.remove("active");

  authHeading.textContent = "Welcome back 👋";
  authSubtitle.textContent = "Sign in to continue your journey";
}

function showSignupView() {
  loginForm.hidden = true;
  signupForm.hidden = false;
  verificationView.hidden = true;
  forgotPasswordView.hidden = true;
  newPasswordView.hidden = true;

  showLoginButton.classList.remove("active");
  showSignupButton.classList.add("active");

  authHeading.textContent = "Create your account";
  authSubtitle.textContent = "Start building better habits today";
}

function showNewPasswordView() {
  loginForm.hidden = true;
  signupForm.hidden = true;
  verificationView.hidden = true;
  forgotPasswordView.hidden = true;
  newPasswordView.hidden = false;

  showLoginButton.classList.remove("active");
  showSignupButton.classList.remove("active");

  authHeading.textContent = "Create new password";
  authSubtitle.textContent = "Choose a new secure password for your account";

  newPasswordError.hidden = true;
  newPasswordSuccess.hidden = true;
}

showLoginButton.addEventListener("click", showLoginView);
showSignupButton.addEventListener("click", showSignupView);

forgotPasswordButton.addEventListener("click", showForgotPasswordView);
forgotBackButton.addEventListener("click", hideForgotPasswordView);

document.querySelectorAll(".auth-password-toggle").forEach((button) => {
  button.addEventListener("click", () => {
    const targetId = button.dataset.passwordTarget;
    const input = document.getElementById(targetId);

    if (!input) return;

    const isPassword = input.type === "password";

    input.type = isPassword ? "text" : "password";
    button.setAttribute(
      "aria-label",
      isPassword ? "Hide password" : "Show password",
    );
  });
});

forgotPasswordForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  forgotPasswordError.hidden = true;
  forgotPasswordSuccess.hidden = true;

  const email = forgotPasswordEmail.value.trim().toLowerCase();

  if (!email) {
    forgotPasswordError.textContent = "Please enter your email address.";
    forgotPasswordError.hidden = false;
    return;
  }

  if (!requireOnlineForAuth(forgotPasswordError)) return;

  forgotPasswordSubmit.disabled = true;
  forgotPasswordSubmit.querySelector("span").textContent = "Sending...";

  try {
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });

    if (error) {
      throw error;
    }

    forgotPasswordSuccess.textContent =
      "Password reset email sent. Check your inbox.";
    forgotPasswordSuccess.hidden = false;
  } catch (error) {
    console.error("Forgot password error:", error);

    forgotPasswordError.textContent =
      error.message || "Unable to send password reset email.";
    forgotPasswordError.hidden = false;
  } finally {
    forgotPasswordSubmit.disabled = false;
    forgotPasswordSubmit.querySelector("span").textContent = "Send reset email";
  }
});

// =========================================================
// TRACKI RASK AUTH — SIGN UP + OTP
// =========================================================

const signupNameInput = document.getElementById("signup-name");
const signupEmailInput = document.getElementById("signup-email");
const signupPasswordInput = document.getElementById("signup-password");
const signupConfirmPasswordInput = document.getElementById(
  "signup-confirm-password",
);

const signupError = document.getElementById("signup-error");
const signupButton = document.getElementById("signup-button");

const verificationEmail = document.getElementById("verification-email");
const verificationForm = document.getElementById("verification-form");
const verificationCodeInput = document.getElementById("verification-code");
const verificationError = document.getElementById("verification-error");
const verifyCodeButton = document.getElementById("verify-code-button");
const resendCodeButton = document.getElementById("resend-code-button");
const verificationBackButton = document.getElementById(
  "verification-back-button",
);

let pendingVerificationEmail = "";

function showAuthError(element, message) {
  element.textContent = message;
  element.hidden = false;
}

function requireOnlineForAuth(errorElement) {
  if (navigator.onLine) return true;
  showAuthError(
    errorElement,
    translations[currentLanguage].authConnectionRequired,
  );
  return false;
}

function clearAuthError(element) {
  element.textContent = "";
  element.hidden = true;
}

function showVerificationView(email) {
  loginForm.hidden = true;
  signupForm.hidden = true;
  verificationView.hidden = false;

  showLoginButton.classList.remove("active");
  showSignupButton.classList.remove("active");

  authHeading.textContent = "Check your email";
  authSubtitle.textContent = "Enter the verification code we sent you";

  verificationEmail.textContent = email;
}

newPasswordForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  newPasswordError.hidden = true;
  newPasswordSuccess.hidden = true;

  const password = newPasswordInput.value;
  const confirmPassword = confirmNewPasswordInput.value;

  if (!password || !confirmPassword) {
    newPasswordError.textContent = "Please complete both password fields.";
    newPasswordError.hidden = false;
    return;
  }

  if (password.length < 8) {
    newPasswordError.textContent =
      "Your password must contain at least 8 characters.";
    newPasswordError.hidden = false;
    return;
  }

  if (password !== confirmPassword) {
    newPasswordError.textContent = "Passwords do not match.";
    newPasswordError.hidden = false;
    return;
  }

  if (!requireOnlineForAuth(newPasswordError)) return;

  newPasswordSubmit.disabled = true;
  newPasswordSubmit.querySelector("span").textContent = "Updating...";

  try {
    const { error } = await supabaseClient.auth.updateUser({
      password: password,
    });

    if (error) {
      throw error;
    }

    newPasswordSuccess.textContent =
      "Password updated successfully. You can now sign in.";
    newPasswordSuccess.hidden = false;

    newPasswordInput.value = "";
    confirmNewPasswordInput.value = "";

    setTimeout(async () => {
      await supabaseClient.auth.signOut();

      newPasswordView.hidden = true;
      authScreen.hidden = false;
      appShell.hidden = true;

      showLoginView();

      window.history.replaceState({}, document.title, window.location.pathname);
    }, 1800);
  } catch (error) {
    console.error("Update password error:", error);

    newPasswordError.textContent =
      error.message || "Unable to update your password.";
    newPasswordError.hidden = false;
  } finally {
    newPasswordSubmit.disabled = false;
    newPasswordSubmit.querySelector("span").textContent = "Update Password";
  }
});

// =========================================================
// TRACKI RASK AUTH — LOGIN
// =========================================================

const loginEmailInput = document.getElementById("login-email");
const loginPasswordInput = document.getElementById("login-password");
const loginError = document.getElementById("login-error");
const loginButton = document.getElementById("login-button");

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  clearAuthError(loginError);

  const email = loginEmailInput.value.trim().toLowerCase();
  const password = loginPasswordInput.value;

  if (!email || !password) {
    showAuthError(loginError, "Please enter your email and password.");
    return;
  }

  if (!requireOnlineForAuth(loginError)) return;

  loginButton.disabled = true;
  loginButton.querySelector("span").textContent = "Signing in...";

  try {
    const rememberMe = document.getElementById("remember-me").checked;
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    if (rememberMe) {
      localStorage.setItem("habitflow-remember-me", "true");
      sessionStorage.removeItem("habitflow-session-only");
    } else {
      localStorage.setItem("habitflow-remember-me", "false");
      sessionStorage.setItem("habitflow-session-only", "true");
    }

    console.log("Logged in ✅", data.user?.email);

    authScreen.hidden = true;
    appShell.hidden = false;

    await initializeAuthenticatedAppData();

    window.scrollTo(0, 0);
  } catch (error) {
    console.error("Login error:", error);

    showAuthError(loginError, error.message || "Invalid email or password.");
  } finally {
    loginButton.disabled = false;
    loginButton.querySelector("span").textContent = "Sign In";
  }
});

async function logoutUser() {
  const wasOnline = navigator.onLine;

  try {
    const { error } = await supabaseClient.auth.signOut(
      wasOnline ? undefined : { scope: "local" },
    );

    if (error) {
      throw error;
    }

    // Clear Remember Me state
    localStorage.removeItem("habitflow-remember-me");
    sessionStorage.removeItem("habitflow-session-only");
    window.FinanceTracker?.handleAuthStateChange(null);

    // Show login screen
    appShell.hidden = true;
    authScreen.hidden = false;

    showLoginView();
    window.scrollTo(0, 0);

    if (!wasOnline) {
      showToast(translations[currentLanguage].offlineLocalSignOut);
    }

    console.log("Logged out ✅");
  } catch (error) {
    console.error("Logout error:", error);
  }
}

// =========================================================
// CREATE ACCOUNT
// =========================================================

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  clearAuthError(signupError);

  const name = signupNameInput.value.trim();
  const email = signupEmailInput.value.trim().toLowerCase();
  const password = signupPasswordInput.value;
  const confirmPassword = signupConfirmPasswordInput.value;

  if (!name || !email || !password || !confirmPassword) {
    showAuthError(signupError, "Please complete all fields.");
    return;
  }

  if (password.length < 8) {
    showAuthError(
      signupError,
      "Your password must contain at least 8 characters.",
    );
    return;
  }

  if (password !== confirmPassword) {
    showAuthError(signupError, "Passwords do not match.");
    return;
  }

  if (!requireOnlineForAuth(signupError)) return;

  signupButton.disabled = true;
  signupButton.querySelector("span").textContent = "Creating account...";

  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,

      options: {
        data: {
          name,
        },
      },
    });

    if (error) {
      throw error;
    }

    pendingVerificationEmail = email;

    showVerificationView(email);

    verificationCodeInput.value = "";
    verificationCodeInput.focus();

    console.log("Signup created:", data.user?.id);
  } catch (error) {
    console.error("Signup error:", error);

    showAuthError(
      signupError,
      error.message || "Unable to create your account.",
    );
  } finally {
    signupButton.disabled = false;
    signupButton.querySelector("span").textContent = "Create Account";
  }
});

// =========================================================
// VERIFY OTP
// =========================================================

verificationForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  clearAuthError(verificationError);

  const token = verificationCodeInput.value.trim();

  if (!/^\d{8}$/.test(token)) {
    showAuthError(
      verificationError,
      "Enter the complete 8-digit verification code.",
    );
    return;
  }

  if (!pendingVerificationEmail) {
    showAuthError(
      verificationError,
      "Verification session expired. Create your account again.",
    );
    return;
  }

  if (!requireOnlineForAuth(verificationError)) return;

  verifyCodeButton.disabled = true;
  verifyCodeButton.querySelector("span").textContent = "Verifying...";

  try {
    const { data, error } = await supabaseClient.auth.verifyOtp({
      email: pendingVerificationEmail,
      token,
      type: "signup",
    });

    if (error) {
      throw error;
    }

    console.log("Email verified ✅", data.user?.email);

    authScreen.hidden = true;
    appShell.hidden = false;

    await initializeAuthenticatedAppData();
    window.scrollTo({
      top: 0,
      behavior: "instant",
    });
  } catch (error) {
    console.error("OTP verification error:", error);

    showAuthError(
      verificationError,
      error.message || "The verification code is invalid or expired.",
    );
  } finally {
    verifyCodeButton.disabled = false;
    verifyCodeButton.querySelector("span").textContent = "Verify Email";
  }
});

// =========================================================
// RESEND OTP
// =========================================================

resendCodeButton.addEventListener("click", async () => {
  clearAuthError(verificationError);

  if (!pendingVerificationEmail) {
    showAuthError(
      verificationError,
      "No email address found. Please create your account again.",
    );
    return;
  }

  if (!requireOnlineForAuth(verificationError)) return;

  resendCodeButton.disabled = true;
  resendCodeButton.textContent = "Sending...";

  try {
    const { error } = await supabaseClient.auth.resend({
      type: "signup",
      email: pendingVerificationEmail,
    });

    if (error) {
      throw error;
    }

    resendCodeButton.textContent = "Code sent ✓";

    setTimeout(() => {
      resendCodeButton.textContent = "Resend code";
      resendCodeButton.disabled = false;
    }, 3000);
  } catch (error) {
    console.error("Resend OTP error:", error);

    showAuthError(
      verificationError,
      error.message || "Unable to resend the verification code.",
    );

    resendCodeButton.textContent = "Resend code";
    resendCodeButton.disabled = false;
  }
});

// =========================================================
// BACK FROM OTP
// =========================================================

verificationBackButton.addEventListener("click", () => {
  pendingVerificationEmail = "";

  verificationCodeInput.value = "";

  showSignupView();
});

const translations = {
  en: {
    menu: "Menu",
    dashboard: "Dashboard",
    habits: "Habits",
    analytics: "Analytics",
    monthlyTracker: "Monthly Tracker",
    habitAnalytics: "Habit Analytics",
    finance: "Finance",
    transactions: "Transactions",
    spendingAnalytics: "Spending Analytics",
    installApp: "Install App",
    offlineMode: "Offline Mode — your data remains on this device.",
    connectionRestored: "Connection restored. Local data has not been synced.",
    authConnectionRequired:
      "An internet connection is required for this account action.",
    offlineAccessUnavailable:
      "Connect to the internet to sign in for the first time or refresh an expired session.",
    offlineLocalSignOut:
      "Signed out on this device. Reconnect to revoke the session on other devices.",
    primaryNavigation: "Primary navigation",
    financeSections: "Finance sections",
    closeNavigation: "Close navigation",
    openNavigation: "Open navigation",
    openSettings: "Open settings",
    weeklyFocus: "Weekly focus",
    keepMomentum: "Keep the momentum",
    weeklyProgress: "72% completed",
    freePlan: "Free plan",
    overview: "Daily overview",
    greeting: "Good Morning 👋",
    motivation: "Build consistency, one day at a time.",
    manageHabits: "Manage Habits",
    todayProgress: "Today's Progress",
    currentStreak: "Current Streak",
    bestStreak: "Best Streak",
    monthlyScore: "Monthly Score",
    active: "Active",
    days: "Days",
    personalBestGap: "13 days to your best",
    record: "Record",
    setInJune: "Set in June 2026",
    vsLastMonth: "vs. last month",
    todaysHabits: "Today's Habits",
    habitsSubtitle: "Small actions, meaningful progress.",
    allHabits: "All",
    morning: "Morning",
    habitFilters: "Habit filters",
    addHabit: "Add Habit",
    newHabit: "New habit",
    editingHabit: "Editing habit",
    categoryHealth: "Health",
    categoryLearning: "Learning",
    categoryProductivity: "Productivity",
    categoryMindfulness: "Mindfulness",
    categoryOther: "Other",
    habitSettings: "Habit settings",
    habitName: "Habit name",
    habitNamePlaceholder: "Example: Morning walk",
    targetPlaceholder: "Example: 30 minutes",
    time: "Time",
    icon: "Icon",
    color: "Color",
    schedule: "Schedule",
    categoryLabel: "Category",
    iconFocus: "✦ Focus",
    iconActivity: "↗ Activity",
    iconReading: "▤ Reading",
    iconWellness: "◒ Wellness",
    iconGeneral: "✓ General",
    colorGreen: "Green",
    colorViolet: "Violet",
    colorAmber: "Amber",
    colorBlue: "Blue",
    colorPink: "Pink",
    everyDay: "Every day",
    weekdays: "Weekdays",
    customDays: "Custom days",
    chooseDays: "Choose days",
    dayMon: "Mon",
    dayTue: "Tue",
    dayWed: "Wed",
    dayThu: "Thu",
    dayFri: "Fri",
    daySat: "Sat",
    daySun: "Sun",
    saveHabit: "Save Habit",
    close: "Close",
    habitCompletionLast30Days: "Habit Completion (Last 30 Days)",
    completionChartDescription:
      "Daily completion rates for {count} dates with scheduled habits, from {startDate} through {endDate}; rates range from {min}% to {max}%.",
    habitsByCategory: "Habits by Category",
    habitsCount: "Habits",
    noChartData: "No scheduled habit data in the last 30 days.",
    noHabitsYet: "No habits yet.",
    manageHabitsEmpty: "Add a habit to start tracking your progress.",
    createFirstHabit: "Create your first habit to start building consistency.",
    noMatchingHabits: "No matching habits",
    tryAnotherFilter: "Try another filter or search term.",
    editHabit: "Edit Habit",
    editAction: "Edit",
    deleteHabit: "Delete",
    deleteHabitConfirmTitle: "Delete habit?",
    deleteHabitConfirmMessage:
      'Delete "{habitName}"? All completion history for this habit will also be permanently deleted.',
    confirmDeleteHabit: "Delete habit",
    searchHabits: "Search habits",
    manageHabitActions: "Actions for",
    fiveTasks: "5 tasks",
    target: "Target",
    habitWorkout: "Workout",
    habitDeepWork: "Deep Work",
    habitReadBook: "Read Book",
    habitDrinkWater: "Drink Water",
    habitMeditation: "Meditation",
    targetWorkout: "45 minutes",
    targetDeepWork: "2 hours",
    targetReadBook: "20 pages",
    targetDrinkWater: "2 liters",
    targetMeditation: "10 minutes",
    allDay: "All day",
    consistencyOverview: "Consistency overview",
    habitTracker: "Habit Tracker",
    monthAugust: "August 2026",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    completed: "Completed",
    missed: "Missed",
    empty: "Empty",
    scrollHint: "Scroll horizontally to explore the month",
    habit: "Habit",
    footerNote: "Designed for steady progress.",

    settings: "Settings",
    profile: "Profile",
    profileDescription: "Personalize your Tracki Rask experience.",
    habitenerUser: "Tracki Rask user",
    yourName: "Your name",
    preferences: "Preferences",
    preferencesDescription: "Customize how Tracki Rask works for you.",
    defaultLanguage: "Default language",
    weekStartsOn: "Week starts on",
    monday: "Monday",
    sunday: "Sunday",
    cancel: "Cancel",
    saveChanges: "Save changes",
    closeSettings: "Close settings",
    dataManagement: "Data Management",
    dataManagementDescription: "Backup or restore your Tracki Rask data.",
    exportBackup: "Export Backup",
    importBackup: "Import Backup",
    resetData: "Reset Data",

    invalidBackup: "Invalid Tracki Rask backup file.",
    importConfirm:
      "Importing this backup will replace your current Tracki Rask data. Continue?",
    importSuccess: "Backup imported successfully.",
    importError: "Unable to import this backup file.",

    resetConfirm:
      "This will permanently reset all Tracki Rask data. This action cannot be undone. Continue?",
    resetSuccess: "Tracki Rask data has been reset.",
  },
  fr: {
    menu: "Menu",
    dashboard: "Tableau de bord",
    habits: "Habitudes",
    analytics: "Analyses",
    monthlyTracker: "Suivi mensuel",
    habitAnalytics: "Analyses des habitudes",
    finance: "Finances",
    transactions: "Transactions",
    spendingAnalytics: "Analyses des dépenses",
    installApp: "Installer l’application",
    offlineMode: "Mode hors ligne — vos données restent sur cet appareil.",
    connectionRestored:
      "Connexion rétablie. Les données locales n’ont pas été synchronisées.",
    authConnectionRequired:
      "Une connexion Internet est nécessaire pour cette action du compte.",
    offlineAccessUnavailable:
      "Connectez-vous à Internet pour une première connexion ou pour actualiser une session expirée.",
    offlineLocalSignOut:
      "Déconnexion de cet appareil effectuée. Reconnectez-vous pour révoquer la session sur les autres appareils.",
    primaryNavigation: "Navigation principale",
    financeSections: "Sections financières",
    closeNavigation: "Fermer la navigation",
    openNavigation: "Ouvrir la navigation",
    openSettings: "Ouvrir les paramètres",
    weeklyFocus: "Objectif de la semaine",
    keepMomentum: "Gardez le rythme",
    weeklyProgress: "72 % terminés",
    freePlan: "Plan gratuit",
    overview: "Aperçu quotidien",
    greeting: "Bonjour 👋",
    motivation: "Construisez votre régularité, un jour à la fois.",
    manageHabits: "Gérer les habitudes",
    todayProgress: "Progression du jour",
    currentStreak: "Série actuelle",
    bestStreak: "Meilleure série",
    monthlyScore: "Score mensuel",
    active: "Active",
    days: "Jours",
    personalBestGap: "13 jours avant votre record",
    record: "Record",
    setInJune: "Établi en juin 2026",
    vsLastMonth: "par rapport au mois dernier",
    todaysHabits: "Habitudes du jour",
    habitsSubtitle: "De petites actions, de vrais progrès.",
    allHabits: "Toutes",
    morning: "Matin",
    habitFilters: "Filtres des habitudes",
    addHabit: "Ajouter une habitude",
    newHabit: "Nouvelle habitude",
    editingHabit: "Modification de l’habitude",
    categoryHealth: "Santé",
    categoryLearning: "Apprentissage",
    categoryProductivity: "Productivité",
    categoryMindfulness: "Pleine conscience",
    categoryOther: "Autre",
    habitSettings: "Paramètres des habitudes",
    habitName: "Nom de l’habitude",
    habitNamePlaceholder: "Ex. : promenade matinale",
    targetPlaceholder: "Ex. : 30 minutes",
    time: "Heure",
    icon: "Icône",
    color: "Couleur",
    schedule: "Fréquence",
    categoryLabel: "Catégorie",
    iconFocus: "✦ Concentration",
    iconActivity: "↗ Activité",
    iconReading: "▤ Lecture",
    iconWellness: "◒ Bien-être",
    iconGeneral: "✓ Général",
    colorGreen: "Vert",
    colorViolet: "Violet",
    colorAmber: "Ambre",
    colorBlue: "Bleu",
    colorPink: "Rose",
    everyDay: "Tous les jours",
    weekdays: "Jours de semaine",
    customDays: "Jours personnalisés",
    chooseDays: "Choisir les jours",
    dayMon: "Lun",
    dayTue: "Mar",
    dayWed: "Mer",
    dayThu: "Jeu",
    dayFri: "Ven",
    daySat: "Sam",
    daySun: "Dim",
    saveHabit: "Enregistrer l’habitude",
    close: "Fermer",
    habitCompletionLast30Days: "Achèvement des habitudes (30 derniers jours)",
    completionChartDescription:
      "Taux quotidiens d’achèvement pour {count} jours avec des habitudes prévues, du {startDate} au {endDate} ; les taux vont de {min} % à {max} %.",
    habitsByCategory: "Habitudes par catégorie",
    habitsCount: "Habitudes",
    noChartData:
      "Aucune donnée d’habitude planifiée sur les 30 derniers jours.",
    noHabitsYet: "Aucune habitude.",
    manageHabitsEmpty:
      "Ajoutez une habitude pour commencer à suivre vos progrès.",
    createFirstHabit: "Créez une habitude pour commencer à progresser.",
    noMatchingHabits: "Aucune habitude correspondante",
    tryAnotherFilter: "Essayez un autre filtre ou terme de recherche.",
    editHabit: "Modifier l’habitude",
    editAction: "Modifier",
    deleteHabit: "Supprimer",
    deleteHabitConfirmTitle: "Supprimer l’habitude ?",
    deleteHabitConfirmMessage:
      "Supprimer « {habitName} » ? Tout l’historique de réalisation de cette habitude sera également supprimé définitivement.",
    confirmDeleteHabit: "Supprimer l’habitude",
    searchHabits: "Rechercher des habitudes",
    manageHabitActions: "Actions pour",
    fiveTasks: "5 tâches",
    target: "Objectif",
    habitWorkout: "Entraînement",
    habitDeepWork: "Travail profond",
    habitReadBook: "Lire un livre",
    habitDrinkWater: "Boire de l’eau",
    habitMeditation: "Méditation",
    targetWorkout: "45 minutes",
    targetDeepWork: "2 heures",
    targetReadBook: "20 pages",
    targetDrinkWater: "2 litres",
    targetMeditation: "10 minutes",
    allDay: "Toute la journée",
    consistencyOverview: "Aperçu de la régularité",
    habitTracker: "Suivi des habitudes",
    monthAugust: "Août 2026",
    previousMonth: "Mois précédent",
    nextMonth: "Mois suivant",
    completed: "Terminée",
    missed: "Manquée",
    empty: "Vide",
    scrollHint: "Faites défiler pour explorer le mois",
    habit: "Habitude",
    footerNote: "Conçu pour progresser durablement.",

    settings: "Paramètres",
    profile: "Profil",
    profileDescription: "Personnalisez votre expérience Tracki Rask.",
    habitenerUser: "Utilisateur Tracki Rask",
    yourName: "Votre nom",
    preferences: "Préférences",
    preferencesDescription: "Personnalisez le fonctionnement de Tracki Rask.",
    defaultLanguage: "Langue par défaut",
    weekStartsOn: "La semaine commence le",
    monday: "Lundi",
    sunday: "Dimanche",
    cancel: "Annuler",
    saveChanges: "Enregistrer",
    closeSettings: "Fermer les paramètres",
    dataManagement: "Gestion des données",
    dataManagementDescription:
      "Sauvegardez ou restaurez vos données Tracki Rask.",
    exportBackup: "Exporter la sauvegarde",
    importBackup: "Importer une sauvegarde",
    resetData: "Réinitialiser les données",

    invalidBackup: "Fichier de sauvegarde Tracki Rask invalide.",
    importConfirm:
      "L’importation de cette sauvegarde remplacera vos données Tracki Rask actuelles. Continuer ?",
    importSuccess: "Sauvegarde importée avec succès.",
    importError: "Impossible d’importer ce fichier de sauvegarde.",

    resetConfirm:
      "Toutes les données Tracki Rask seront définitivement réinitialisées. Cette action est irréversible. Continuer ?",
    resetSuccess: "Les données Tracki Rask ont été réinitialisées.",
  },
  ar: {
    menu: "القائمة",
    dashboard: "لوحة التحكم",
    habits: "العادات",
    analytics: "التحليلات",
    monthlyTracker: "المتتبع الشهري",
    habitAnalytics: "تحليلات العادات",
    finance: "المالية",
    transactions: "المعاملات",
    spendingAnalytics: "تحليلات الإنفاق",
    installApp: "تثبيت التطبيق",
    offlineMode: "وضع عدم الاتصال — تبقى بياناتك على هذا الجهاز.",
    connectionRestored: "عاد الاتصال. لم تتم مزامنة البيانات المحلية.",
    authConnectionRequired:
      "يلزم الاتصال بالإنترنت لتنفيذ هذا الإجراء على الحساب.",
    offlineAccessUnavailable:
      "اتصل بالإنترنت لتسجيل الدخول لأول مرة أو لتحديث جلسة منتهية الصلاحية.",
    offlineLocalSignOut:
      "تم تسجيل الخروج من هذا الجهاز. اتصل بالإنترنت لإلغاء الجلسة على الأجهزة الأخرى.",
    primaryNavigation: "التنقل الرئيسي",
    financeSections: "أقسام المالية",
    closeNavigation: "إغلاق التنقل",
    openNavigation: "فتح التنقل",
    openSettings: "فتح الإعدادات",
    weeklyFocus: "تركيز الأسبوع",
    keepMomentum: "حافظ على استمراريتك",
    weeklyProgress: "اكتمل 72٪",
    freePlan: "الخطة المجانية",
    overview: "نظرة يومية",
    greeting: "صباح الخير 👋",
    motivation: "ابنِ استمراريتك، يوماً بعد يوم.",
    manageHabits: "إدارة العادات",
    todayProgress: "تقدّم اليوم",
    currentStreak: "السلسلة الحالية",
    bestStreak: "أفضل سلسلة",
    monthlyScore: "النتيجة الشهرية",
    active: "نشطة",
    days: "أيام",
    personalBestGap: "13 يوماً للوصول إلى رقمك",
    record: "الرقم الأفضل",
    setInJune: "تحقق في يونيو 2026",
    vsLastMonth: "مقارنة بالشهر الماضي",
    todaysHabits: "عادات اليوم",
    habitsSubtitle: "خطوات صغيرة، وتقدّم حقيقي.",
    allHabits: "الكل",
    morning: "الصباح",
    habitFilters: "تصفية العادات",
    addHabit: "إضافة عادة",
    newHabit: "عادة جديدة",
    editingHabit: "تعديل العادة",
    categoryHealth: "الصحة",
    categoryLearning: "التعلّم",
    categoryProductivity: "الإنتاجية",
    categoryMindfulness: "اليقظة الذهنية",
    categoryOther: "أخرى",
    habitSettings: "إعدادات العادات",
    habitName: "اسم العادة",
    habitNamePlaceholder: "مثال: نزهة صباحية",
    targetPlaceholder: "مثال: 30 دقيقة",
    time: "الوقت",
    icon: "الأيقونة",
    color: "اللون",
    schedule: "الجدول",
    categoryLabel: "الفئة",
    iconFocus: "✦ التركيز",
    iconActivity: "↗ النشاط",
    iconReading: "▤ القراءة",
    iconWellness: "◒ العافية",
    iconGeneral: "✓ عام",
    colorGreen: "أخضر",
    colorViolet: "بنفسجي",
    colorAmber: "كهرماني",
    colorBlue: "أزرق",
    colorPink: "وردي",
    everyDay: "كل يوم",
    weekdays: "أيام الأسبوع",
    customDays: "أيام مخصصة",
    chooseDays: "اختر الأيام",
    dayMon: "الإثنين",
    dayTue: "الثلاثاء",
    dayWed: "الأربعاء",
    dayThu: "الخميس",
    dayFri: "الجمعة",
    daySat: "السبت",
    daySun: "الأحد",
    saveHabit: "حفظ العادة",
    close: "إغلاق",
    habitCompletionLast30Days: "إنجاز العادات (آخر 30 يوماً)",
    completionChartDescription:
      "معدلات الإنجاز اليومية لـ {count} يومًا فيه عادات مجدولة، من {startDate} إلى {endDate}؛ وتتراوح المعدلات بين {min}٪ و{max}٪.",
    habitsByCategory: "العادات حسب الفئة",
    habitsCount: "عادات",
    noChartData: "لا توجد بيانات لعادات مجدولة خلال آخر 30 يوماً.",
    noHabitsYet: "لا توجد عادات بعد.",
    manageHabitsEmpty: "أضف عادة لبدء تتبع تقدمك.",
    createFirstHabit: "أنشئ عادتك الأولى لتبدأ في بناء الاستمرارية.",
    noMatchingHabits: "لا توجد عادات مطابقة",
    tryAnotherFilter: "جرّب تصفية أخرى أو عبارة بحث مختلفة.",
    editHabit: "تعديل العادة",
    editAction: "تعديل",
    deleteHabit: "حذف",
    deleteHabitConfirmTitle: "تأكيد حذف العادة",
    deleteHabitConfirmMessage:
      "هل تريد حذف «{habitName}»؟ سيُحذف أيضًا سجل الإنجاز الكامل لهذه العادة نهائيًا.",
    confirmDeleteHabit: "حذف العادة",
    searchHabits: "ابحث عن العادات",
    manageHabitActions: "إجراءات",
    fiveTasks: "5 مهام",
    target: "الهدف",
    habitWorkout: "التمارين الرياضية",
    habitDeepWork: "العمل العميق",
    habitReadBook: "قراءة كتاب",
    habitDrinkWater: "شرب الماء",
    habitMeditation: "التأمل",
    targetWorkout: "45 دقيقة",
    targetDeepWork: "ساعتان",
    targetReadBook: "20 صفحة",
    targetDrinkWater: "لتران",
    targetMeditation: "10 دقائق",
    allDay: "طوال اليوم",
    consistencyOverview: "نظرة على الاستمرارية",
    habitTracker: "متتبع العادات",
    monthAugust: "أغسطس 2026",
    previousMonth: "الشهر السابق",
    nextMonth: "الشهر التالي",
    completed: "مكتملة",
    missed: "فائتة",
    empty: "فارغة",
    scrollHint: "مرّر أفقياً لاستعراض الشهر",
    habit: "العادة",
    footerNote: "صُمّم لتحقيق تقدّم مستمر.",

    settings: "الإعدادات",
    profile: "الملف الشخصي",
    profileDescription: "خصّص تجربة Tracki Rask بالطريقة التي تناسبك.",
    habitenerUser: "مستخدم Tracki Rask",
    yourName: "اسمك",
    preferences: "التفضيلات",
    preferencesDescription: "خصّص طريقة عمل Tracki Rask حسب تفضيلاتك.",
    defaultLanguage: "اللغة الافتراضية",
    weekStartsOn: "بداية الأسبوع",
    monday: "الاثنين",
    sunday: "الأحد",
    cancel: "إلغاء",
    saveChanges: "حفظ التغييرات",
    closeSettings: "إغلاق الإعدادات",
    dataManagement: "إدارة البيانات",
    dataManagementDescription:
      "أنشئ نسخة احتياطية من بيانات Tracki Rask أو استعدها.",
    exportBackup: "تصدير نسخة احتياطية",
    importBackup: "استيراد نسخة احتياطية",
    resetData: "إعادة تعيين البيانات",

    invalidBackup: "ملف النسخة الاحتياطية لـ Tracki Rask غير صالح.",
    importConfirm:
      "سيؤدي استيراد هذه النسخة الاحتياطية إلى استبدال بيانات Tracki Rask الحالية. هل تريد المتابعة؟",
    importSuccess: "تم استيراد النسخة الاحتياطية بنجاح.",
    importError: "تعذر استيراد ملف النسخة الاحتياطية.",

    resetConfirm:
      "سيتم حذف وإعادة تعيين جميع بيانات Tracki Rask نهائياً. لا يمكن التراجع عن هذا الإجراء. هل تريد المتابعة؟",
    resetSuccess: "تمت إعادة تعيين بيانات Tracki Rask.",
  },
};

const defaultHabits = [
  {
    id: "workout",
    nameKey: "habitWorkout",
    targetKey: "targetWorkout",
    icon: "↗",
    color: "green",
    time: "07:00",
    category: "Health",
  },
  {
    id: "deep-work",
    nameKey: "habitDeepWork",
    targetKey: "targetDeepWork",
    icon: "⌁",
    color: "violet",
    time: "09:00",
    category: "Productivity",
  },
  {
    id: "read-book",
    nameKey: "habitReadBook",
    targetKey: "targetReadBook",
    icon: "▤",
    color: "amber",
    time: "18:30",
    category: "Learning",
  },
  {
    id: "drink-water",
    nameKey: "habitDrinkWater",
    targetKey: "targetDrinkWater",
    icon: "◒",
    color: "blue",
    time: "all-day",
    category: "Health",
  },
  {
    id: "meditation",
    nameKey: "habitMeditation",
    targetKey: "targetMeditation",
    icon: "✦",
    color: "pink",
    time: "21:00",
    category: "Mindfulness",
  },
];

const defaultTrackerData = {
  workout: {},
  "deep-work": {},
  "read-book": {},
  "drink-water": {},
  meditation: {},
};

let habits = [];
let trackerData = {};
let activeHabitFilter = "all";
let habitSearchQuery = "";
const habitCategories = [
  "Health",
  "Learning",
  "Productivity",
  "Mindfulness",
  "Other",
];
const habitCategoryTranslationKeys = {
  Health: "categoryHealth",
  Learning: "categoryLearning",
  Productivity: "categoryProductivity",
  Mindfulness: "categoryMindfulness",
  Other: "categoryOther",
};
const categoryColors = {
  Health: "#367cf4",
  Learning: "#9147f5",
  Productivity: "#cf4be5",
  Mindfulness: "#ff8a4c",
  Other: "#2dd4d9",
};

function getTodayDateKey() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isHabitCompletedToday(habitId) {
  const todayKey = getTodayDateKey();

  return trackerData[habitId]?.[todayKey] === "completed";
}

function loadAppData() {
  try {
    const savedHabits = localStorage.getItem("habitflow-habits");
    const loadedHabits =
      savedHabits === null
        ? defaultHabits.map((habit) => ({ ...habit }))
        : JSON.parse(savedHabits);

    if (!Array.isArray(loadedHabits)) {
      throw new TypeError("Saved habits must be an array.");
    }

    const shouldPersistCategories =
      savedHabits !== null &&
      loadedHabits.some((habit) => !habitCategories.includes(habit.category));

    habits = loadedHabits.map((habit) => ({
      ...habit,

      createdAt: habit.createdAt || getTodayDateKey(),
      category: habitCategories.includes(habit.category)
        ? habit.category
        : getDefaultHabitCategory(habit),

      schedule: habit.schedule || {
        type: "everyday",
        days: [],
      },
    }));

    if (shouldPersistCategories) {
      try {
        localStorage.setItem("habitflow-habits", JSON.stringify(habits));
      } catch (error) {
        console.error("Failed to migrate Tracki Rask habit categories:", error);
      }
    }
  } catch (error) {
    console.error("Failed to load Tracki Rask habits:", error);

    habits = defaultHabits.map((habit) => ({
      ...habit,

      createdAt: getTodayDateKey(),

      schedule: {
        type: "everyday",
        days: [],
      },
    }));
  }

  try {
    const savedTrackerData = localStorage.getItem("habitflow-tracker");
    const loadedTrackerData =
      savedTrackerData === null
        ? { ...defaultTrackerData }
        : JSON.parse(savedTrackerData);

    if (
      typeof loadedTrackerData !== "object" ||
      loadedTrackerData === null ||
      Array.isArray(loadedTrackerData)
    ) {
      throw new TypeError("Saved tracker data must be an object.");
    }

    trackerData = loadedTrackerData;
  } catch (error) {
    console.error("Failed to load Tracki Rask tracker data:", error);
    trackerData = { ...defaultTrackerData };
  }
}

function saveAppData() {
  try {
    localStorage.setItem("habitflow-habits", JSON.stringify(habits));

    localStorage.setItem("habitflow-tracker", JSON.stringify(trackerData));
  } catch (error) {
    console.error("Failed to save Tracki Rask data:", error);
  }
}

/* =========================================================
   TRACKI RASK — SUPABASE HABITS DATA LAYER
   ========================================================= */

const HABIT_TABLE = "habits";
const HABIT_COMPLETION_TABLE = "habit_completions";

let habitCloudUserId = null;

/**
 * Get the currently authenticated Supabase user.
 */
async function getHabitCloudUserId() {
  const {
    data: { user },
    error,
  } = await supabaseClient.auth.getUser();

  if (error) {
    throw error;
  }

  if (!user) {
    throw new Error("No authenticated user found.");
  }

  habitCloudUserId = user.id;

  return user.id;
}

/**
 * Convert application habit data into a Supabase row.
 */
function mapHabitToSupabaseRow(habit, userId) {
  const name = typeof habit.name === "string" ? habit.name.trim() : "";

  const nameKey = typeof habit.nameKey === "string" ? habit.nameKey.trim() : "";

  const target = typeof habit.target === "string" ? habit.target.trim() : "";

  const targetKey =
    typeof habit.targetKey === "string" ? habit.targetKey.trim() : "";

  let scheduleType = ["everyday", "weekdays", "custom"].includes(
    habit.schedule?.type,
  )
    ? habit.schedule.type
    : "everyday";

  let scheduleDays = Array.isArray(habit.schedule?.days)
    ? [...new Set(habit.schedule.days.map(Number))].filter(
        (day) => Number.isInteger(day) && day >= 0 && day <= 6,
      )
    : [];

  if (scheduleType === "custom" && scheduleDays.length === 0) {
    scheduleType = "everyday";
  }

  if (scheduleType !== "custom") {
    scheduleDays = [];
  }
  const validDate =
    typeof habit.createdAt === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(habit.createdAt);

  return {
    id: String(habit.id),
    user_id: userId,

    name: name || null,
    name_key: nameKey || null,

    target: target || null,
    target_key: targetKey || null,

    icon: habit.icon || "✦",
    color: habit.color || "violet",

    time: /^(all-day|([01]\d|2[0-3]):[0-5]\d)$/.test(habit.time || "all-day")
      ? habit.time || "all-day"
      : "all-day",

    category: habitCategories.includes(habit.category)
      ? habit.category
      : "Other",

    schedule_type: scheduleType,
    schedule_days: scheduleDays,

    start_date: validDate ? habit.createdAt : getTodayDateKey(),
  };
}

/**
 * Convert a Supabase habit row into application format.
 */
function mapSupabaseRowToHabit(row) {
  return {
    id: row.id,

    name: row.name || undefined,
    nameKey: row.name_key || undefined,

    target: row.target || undefined,
    targetKey: row.target_key || undefined,

    icon: row.icon || "✦",
    color: row.color || "violet",
    time: row.time || "all-day",

    category: row.category || "Other",

    createdAt: row.start_date,

    schedule: {
      type: row.schedule_type || "everyday",
      days: Array.isArray(row.schedule_days)
        ? row.schedule_days.map(Number)
        : [],
    },
  };
}

/**
 * Convert Supabase completion records into trackerData.
 */
function mapSupabaseCompletionsToTracker(rows) {
  const result = {};

  for (const row of rows || []) {
    if (!result[row.habit_id]) {
      result[row.habit_id] = {};
    }

    result[row.habit_id][row.completed_on] = "completed";
  }

  return result;
}

/**
 * Fetch the authenticated user's habits and completions.
 */
async function loadHabitsFromSupabase() {
  const userId = await getHabitCloudUserId();

  const [habitsResult, completionsResult] = await Promise.all([
    supabaseClient
      .from(HABIT_TABLE)
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),

    supabaseClient
      .from(HABIT_COMPLETION_TABLE)
      .select("habit_id, completed_on")
      .eq("user_id", userId),
  ]);

  if (habitsResult.error) {
    throw habitsResult.error;
  }

  if (completionsResult.error) {
    throw completionsResult.error;
  }

  return {
    habits: (habitsResult.data || []).map(mapSupabaseRowToHabit),

    trackerData: mapSupabaseCompletionsToTracker(completionsResult.data),
  };
}

/**
 * Insert or update one habit.
 */
async function saveHabitToSupabase(habit) {
  const userId = habitCloudUserId || (await getHabitCloudUserId());

  const row = mapHabitToSupabaseRow(habit, userId);

  if (!row.name && !row.name_key) {
    throw new Error("Habit name is required.");
  }

  if (!row.target && !row.target_key) {
    throw new Error("Habit target is required.");
  }

  const { error } = await supabaseClient.from(HABIT_TABLE).upsert(row, {
    onConflict: "user_id,id",
  });

  if (error) {
    throw error;
  }
}

/**
 * Delete one habit.
 * Its completions are removed by the database foreign key.
 */
async function deleteHabitFromSupabase(habitId) {
  const userId = habitCloudUserId || (await getHabitCloudUserId());

  const { data, error } = await supabaseClient
    .from(HABIT_TABLE)
    .delete()
    .eq("user_id", userId)
    .eq("id", habitId)
    .select("id");

  if (error) throw error;

  if (!data || data.length === 0) {
    throw new Error("Habit was not deleted from Supabase.");
  }
}

/**
 * Add or remove a daily completion.
 */
async function setHabitCompletionInSupabase(habitId, dateKey, completed) {
  const userId = habitCloudUserId || (await getHabitCloudUserId());

  if (completed) {
    const { error } = await supabaseClient.from(HABIT_COMPLETION_TABLE).upsert(
      {
        user_id: userId,
        habit_id: habitId,
        completed_on: dateKey,
      },
      {
        onConflict: "user_id,habit_id,completed_on",
        ignoreDuplicates: true,
      },
    );

    if (error) {
      throw error;
    }

    return;
  }

  const { error } = await supabaseClient
    .from(HABIT_COMPLETION_TABLE)
    .delete()
    .eq("user_id", userId)
    .eq("habit_id", habitId)
    .eq("completed_on", dateKey);

  if (error) {
    throw error;
  }
}

/* =========================================================
   TRACKI RASK — CLOUD COMPLETION HANDLER
   ========================================================= */

const pendingHabitCompletionKeys = new Set();

async function toggleHabitCompletionOnCloud(habitId, dateKey) {
  const requestKey = `${habitId}:${dateKey}`;

  if (pendingHabitCompletionKeys.has(requestKey)) return;

  if (!navigator.onLine) {
    showToast("Internet connection required to sync this completion.", "error");
    return;
  }

  pendingHabitCompletionKeys.add(requestKey);

  const wasCompleted = trackerData[habitId]?.[dateKey] === "completed";

  const nextCompleted = !wasCompleted;

  try {
    // Persist to Supabase before updating the interface.
    await setHabitCompletionInSupabase(habitId, dateKey, nextCompleted);

    if (!trackerData[habitId] || typeof trackerData[habitId] !== "object") {
      trackerData[habitId] = {};
    }

    if (nextCompleted) {
      trackerData[habitId][dateKey] = "completed";
    } else {
      delete trackerData[habitId][dateKey];

      if (Object.keys(trackerData[habitId]).length === 0) {
        delete trackerData[habitId];
      }
    }

    // LocalStorage backup.
    saveAppData();

    renderTodayHabits(currentLanguage);
    renderTracker(currentLanguage);
    renderStats(currentLanguage);
    renderAnalytics();
    renderAnalyticsCharts();
  } catch (error) {
    console.error("Completion sync failed:", error);

    showToast(`Could not sync completion: ${error.message}`, "error");
  } finally {
    pendingHabitCompletionKeys.delete(requestKey);
  }
}

/* =========================================================
   TRACKI RASK — INITIAL HABIT CLOUD SYNC
   ========================================================= */

async function initializeHabitCloudData() {
  if (!navigator.onLine) {
    console.warn("Offline: keeping local habit data.");
    return false;
  }

  try {
    const userId = await getHabitCloudUserId();

    const migrationKey = `tracki-rask-habits-migrated:${userId}`;
    const localOwnerKey = "tracki-rask-local-owner";

    const previousLocalOwner = localStorage.getItem(localOwnerKey);
    const migrationDone = localStorage.getItem(migrationKey) === "true";

    const cloudData = await loadHabitsFromSupabase();

    // First-time migration: only claim unowned local data,
    // or data already associated with this same user.
    const canMigrateLocalData =
      !migrationDone && (!previousLocalOwner || previousLocalOwner === userId);

    if (cloudData.habits.length === 0 && canMigrateLocalData) {
      const localHabits = [...habits];
      const localTrackerData = JSON.parse(JSON.stringify(trackerData));

      if (localHabits.length > 0) {
        const habitRows = localHabits.map((habit) =>
          mapHabitToSupabaseRow(habit, userId),
        );

        const { error: habitsError } = await supabaseClient
          .from(HABIT_TABLE)
          .upsert(habitRows, {
            onConflict: "user_id,id",
          });

        if (habitsError) throw habitsError;
      }

      const localHabitIds = new Set(
        localHabits.map((habit) => String(habit.id)),
      );

      const completionRows = [];

      for (const [habitId, dates] of Object.entries(localTrackerData)) {
        if (!localHabitIds.has(String(habitId))) continue;

        if (!dates || typeof dates !== "object") continue;

        for (const [dateKey, status] of Object.entries(dates)) {
          if (status !== "completed") continue;

          const parsedDate = new Date(`${dateKey}T00:00:00.000Z`);

          if (
            !/^\d{4}-\d{2}-\d{2}$/.test(dateKey) ||
            !Number.isFinite(parsedDate.getTime()) ||
            parsedDate.toISOString().slice(0, 10) !== dateKey
          ) {
            continue;
          }

          completionRows.push({
            user_id: userId,
            habit_id: String(habitId),
            completed_on: dateKey,
          });
        }
      }

      if (completionRows.length > 0) {
        const { error: completionsError } = await supabaseClient
          .from(HABIT_COMPLETION_TABLE)
          .upsert(completionRows, {
            onConflict: "user_id,habit_id,completed_on",
            ignoreDuplicates: true,
          });

        if (completionsError) throw completionsError;
      }
    }

    // Reload the authoritative cloud data after migration.
    const finalCloudData = await loadHabitsFromSupabase();

    habits = finalCloudData.habits;
    trackerData = finalCloudData.trackerData;

    localStorage.setItem(localOwnerKey, userId);
    localStorage.setItem(migrationKey, "true");

    // Keep LocalStorage as a local cache and backup.
    saveAppData();

    renderTodayHabits(currentLanguage);
    renderManageHabits(currentLanguage);
    renderTracker(currentLanguage);
    renderStats(currentLanguage);
    renderAnalytics();
    renderAnalyticsCharts();

    console.log("Habit cloud initialization completed.");

    return true;
  } catch (error) {
    console.error("Habit cloud initialization failed:", error);

    showToast(
      "Could not load cloud habits. Your local data has been preserved.",
      "error",
    );

    return false;
  }
}

const languageRoot = document.getElementById("language");
const languageTrigger = document.getElementById("language-trigger");
const languageMenu = document.getElementById("language-menu");
const languageCode = document.getElementById("language-code");
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebar-overlay");
const mobileMenuButton = document.getElementById("mobile-menu-button");
const habitList = document.getElementById("habit-list");
const habitFilters = document.getElementById("habit-filters");
const habitSearchInput = document.getElementById("habit-search");
const habitAddButton = document.getElementById("habit-add-button");
const manageHabitsButton = document.getElementById("manage-habits-button");
const manageHabitsModal = document.getElementById("manage-habits-modal");
const closeManageHabitsButton = document.getElementById("close-manage-habits");
const manageHabitsList = document.getElementById("manage-habits-list");
let manageHabitsPreviousFocus = null;
const addHabitButton = document.getElementById("add-habit-button");
const habitForm = document.getElementById("habit-form");
const cancelHabitForm = document.getElementById("cancel-habit-form");
const cancelHabitButton = document.getElementById("cancel-habit-button");

const habitNameInput = document.getElementById("habit-name");
const habitTargetInput = document.getElementById("habit-target");
const habitTimeInput = document.getElementById("habit-time");
const habitIconInput = document.getElementById("habit-icon");
const habitColorInput = document.getElementById("habit-color");
const habitScheduleInput = document.getElementById("habit-schedule");
const habitCategoryInput = document.getElementById("habit-category");
const habitFormTitle = document.getElementById("habit-form-title");
const habitFormEyebrow = document.getElementById("habit-form-eyebrow");
const headerAvatar = document.getElementById("header-avatar");
const openSettingsNav = document.getElementById("open-settings-nav");
const completionChart = document.getElementById("completion-chart");
const categoryDonut = document.getElementById("category-donut");
const categoryTotal = document.getElementById("category-total");
const categoryLegend = document.getElementById("category-legend");

const customDaysContainer = document.getElementById("custom-days");

const customDayInputs = document.querySelectorAll(
  "#custom-days input[type='checkbox']",
);
const currentMonthLabel = document.getElementById("current-month-label");
const todayProgressValue = document.getElementById("today-progress-value");

const todayProgressPercent = document.getElementById("today-progress-percent");

const todayProgressRing = document.getElementById("today-progress-ring");

const monthlyScoreValue = document.getElementById("monthly-score-value");

const todayTasksCount = document.getElementById("today-tasks-count");

const weeklyProgressText = document.getElementById("weekly-progress-text");

const weeklyProgressBar = document.getElementById("weekly-progress-bar");

const currentStreakValue = document.getElementById("current-streak-value");

const bestStreakValue = document.getElementById("best-streak-value");

const openSettingsButton = document.getElementById("open-settings-button");

const settingsModal = document.getElementById("settings-modal");

const closeSettingsButton = document.getElementById("close-settings-button");

const cancelSettingsButton = document.getElementById("cancel-settings-button");

const saveSettingsButton = document.getElementById("save-settings-button");

const settingsNameInput = document.getElementById("settings-name");

const settingsNamePreview = document.getElementById("settings-name-preview");

const settingsAvatarPreview = document.getElementById(
  "settings-avatar-preview",
);

const settingsLanguage = document.getElementById("settings-language");

const settingsWeekStart = document.getElementById("settings-week-start");

const exportDataButton = document.getElementById("export-data-button");

const importDataButton = document.getElementById("import-data-button");

const importDataInput = document.getElementById("import-data-input");

const resetDataButton = document.getElementById("reset-data-button");

const logoutButton = document.getElementById("logout-button");

const profileName = document.getElementById("profile-name");

const profileAvatar = document.getElementById("profile-avatar");

const appToast = document.getElementById("app-toast");

const toastIcon = document.getElementById("toast-icon");

const toastTitle = document.getElementById("toast-title");

const toastMessage = document.getElementById("toast-message");

const confirmModal = document.getElementById("confirm-modal");

const confirmTitle = document.getElementById("confirm-title");

const confirmMessage = document.getElementById("confirm-message");

const confirmOkButton = document.getElementById("confirm-ok-button");

const confirmCancelButton = document.getElementById("confirm-cancel-button");

const closeConfirmButton = document.getElementById("close-confirm-button");

/*=========================================================================================================== */
let userProfile = {
  name: "Yassine",
};

let confirmResolver = null;
let confirmPreviousFocus = null;
let confirmPreviousOkLabel = null;
let confirmPreviousCancelLabel = null;
let habitDeletionPending = false;

let userPreferences = {
  language: "en",
  weekStart: "monday",
};

let toastTimeout = null;

function showForgotPasswordView() {
  loginForm.hidden = true;
  signupForm.hidden = true;
  verificationView.hidden = true;
  forgotPasswordView.hidden = false;

  showLoginButton.classList.remove("active");
  showSignupButton.classList.remove("active");

  authHeading.textContent = "Reset your password";
  authSubtitle.textContent = "We'll help you get back into your account";

  forgotPasswordError.hidden = true;
  forgotPasswordSuccess.hidden = true;
}

function hideForgotPasswordView() {
  forgotPasswordView.hidden = true;

  showLoginView();
}

function openConfirmModal(
  message,
  title = "Confirm action",
  confirmLabel = null,
  cancelLabel = null,
) {
  if (!confirmModal || !confirmTitle || !confirmMessage || confirmResolver) {
    return Promise.resolve(false);
  }

  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  confirmPreviousOkLabel = null;
  confirmPreviousCancelLabel = null;
  if (confirmLabel && confirmOkButton) {
    confirmPreviousOkLabel = confirmOkButton.textContent;
    confirmOkButton.textContent = confirmLabel;
  }
  if (cancelLabel && confirmCancelButton) {
    confirmPreviousCancelLabel = confirmCancelButton.textContent;
    confirmCancelButton.textContent = cancelLabel;
  }

  confirmPreviousFocus = document.activeElement;

  confirmModal.classList.add("is-open");
  confirmModal.setAttribute("aria-hidden", "false");

  document.body.classList.add("modal-open");

  return new Promise((resolve) => {
    confirmResolver = resolve;

    setTimeout(() => {
      confirmOkButton?.focus();
    }, 0);
  });
}

function closeConfirmModal(result = false) {
  if (!confirmModal) {
    return;
  }

  if (confirmPreviousOkLabel !== null && confirmOkButton) {
    confirmOkButton.textContent = confirmPreviousOkLabel;
  }
  if (confirmPreviousCancelLabel !== null && confirmCancelButton) {
    confirmCancelButton.textContent = confirmPreviousCancelLabel;
  }
  confirmPreviousOkLabel = null;
  confirmPreviousCancelLabel = null;

  confirmModal.classList.remove("is-open");
  confirmModal.setAttribute("aria-hidden", "true");

  document.body.classList.remove("modal-open");

  if (confirmResolver) {
    confirmResolver(result);
    confirmResolver = null;
  }
  if (
    confirmPreviousFocus &&
    typeof confirmPreviousFocus.focus === "function"
  ) {
    confirmPreviousFocus.focus();
  }

  confirmPreviousFocus = null;
}

function showToast(message, type = "success") {
  if (!appToast || !toastIcon || !toastTitle || !toastMessage) {
    return;
  }

  clearTimeout(toastTimeout);

  const isError = type === "error";

  appToast.setAttribute("role", isError ? "alert" : "status");

  appToast.classList.toggle("is-error", isError);

  toastIcon.textContent = isError ? "!" : "✓";

  toastTitle.textContent = isError ? "Error" : "Success";

  toastMessage.textContent = message;

  appToast.classList.add("is-visible");

  appToast.setAttribute("aria-hidden", "false");

  toastTimeout = setTimeout(() => {
    appToast.classList.remove("is-visible");

    appToast.setAttribute("aria-hidden", "true");
  }, 3200);
}

function isValidHabitFlowBackup(backup) {
  if (!backup || typeof backup !== "object") {
    return false;
  }

  if (backup.app !== "HabitFlow") {
    return false;
  }

  if (!backup.data || typeof backup.data !== "object") {
    return false;
  }

  const {
    habits: backupHabits,
    trackerData: backupTrackerData,
    userProfile: backupUserProfile,
    userPreferences: backupUserPreferences,
  } = backup.data;

  if (!Array.isArray(backupHabits)) {
    return false;
  }

  if (
    !backupTrackerData ||
    typeof backupTrackerData !== "object" ||
    Array.isArray(backupTrackerData)
  ) {
    return false;
  }

  if (!backupUserProfile || typeof backupUserProfile !== "object") {
    return false;
  }

  if (typeof backupUserProfile.name !== "string") {
    return false;
  }

  if (!backupUserPreferences || typeof backupUserPreferences !== "object") {
    return false;
  }

  if (!["en", "fr", "ar"].includes(backupUserPreferences.language)) {
    return false;
  }

  if (!["monday", "sunday"].includes(backupUserPreferences.weekStart)) {
    return false;
  }

  if (backup.version && typeof backup.version !== "string") {
    return false;
  }

  if (backup.exportedAt && Number.isNaN(Date.parse(backup.exportedAt))) {
    return false;
  }

  const habitsAreValid = backupHabits.every((habit) => {
    if (!habit || typeof habit !== "object") {
      return false;
    }

    if (typeof habit.id !== "string" || !habit.id.trim()) {
      return false;
    }

    if (habit.name !== undefined && typeof habit.name !== "string") {
      return false;
    }

    if (habit.target !== undefined && typeof habit.target !== "string") {
      return false;
    }

    return true;
  });

  if (!habitsAreValid) {
    return false;
  }

  const trackerIsValid = Object.values(backupTrackerData).every((habitData) => {
    return (
      habitData && typeof habitData === "object" && !Array.isArray(habitData)
    );
  });

  if (!trackerIsValid) {
    return false;
  }

  return true;
}

function applyImportedBackup(backup) {
  habits = backup.data.habits.map((habit) => ({
    ...habit,
    category: habitCategories.includes(habit.category)
      ? habit.category
      : getDefaultHabitCategory(habit),
  }));
  trackerData = backup.data.trackerData;

  userProfile = {
    ...backup.data.userProfile,
  };

  userPreferences = {
    ...backup.data.userPreferences,
  };

  saveAppData();
  saveUserProfile();
  saveUserPreferences();

  renderProfile();

  setLanguage(userPreferences.language);

  renderManageHabits(currentLanguage);
}

async function resetHabitFlowData() {
  const confirmed = await openConfirmModal(
    translations[currentLanguage].resetConfirm,
    "Confirm reset",
  );

  if (!confirmed) {
    return;
  }

  habits = defaultHabits.map((habit) => ({
    ...habit,
    createdAt: getTodayDateKey(),
    schedule: {
      type: "everyday",
      days: [],
    },
  }));

  trackerData = {};

  habits.forEach((habit) => {
    trackerData[habit.id] = {};
  });

  userProfile = {
    name: "Yassine",
  };

  userPreferences = {
    language: "en",
    weekStart: "monday",
  };

  saveAppData();
  saveUserProfile();
  saveUserPreferences();

  localStorage.setItem("habitflow-language", "en");

  renderProfile();

  setLanguage("en");

  renderManageHabits(currentLanguage);

  closeSettingsModal();

  showToast(translations[currentLanguage].resetSuccess);
}

function getInitials(name) {
  const cleanName = name.trim();

  if (!cleanName) {
    return "HF";
  }

  const parts = cleanName.split(/\s+/).filter(Boolean);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function renderProfile() {
  const name = userProfile.name || "Tracki Rask User";
  const initials = getInitials(name);

  if (profileName) {
    profileName.textContent = name;
  }

  if (profileAvatar) {
    profileAvatar.textContent = initials;
  }

  if (headerAvatar) {
    headerAvatar.textContent = initials;
  }

  if (settingsNamePreview) {
    settingsNamePreview.textContent = name;
  }

  if (settingsAvatarPreview) {
    settingsAvatarPreview.textContent = initials;
  }
}

function exportHabitFlowData() {
  const backup = {
    app: "HabitFlow",
    version: "1.0.0",
    exportedAt: new Date().toISOString(),

    data: {
      habits,
      trackerData,
      userProfile,
      userPreferences,
    },
  };

  const json = JSON.stringify(backup, null, 2);

  const blob = new Blob([json], {
    type: "application/json",
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  const date = new Date().toISOString().slice(0, 10);

  link.href = url;

  link.download = `tracki-rask-backup-${date}.json`;

  document.body.appendChild(link);

  link.click();

  link.remove();

  URL.revokeObjectURL(url);
}

function loadUserPreferences() {
  try {
    const savedPreferences = localStorage.getItem("habitflow-preferences");

    if (savedPreferences) {
      const parsedPreferences = JSON.parse(savedPreferences);

      userPreferences = {
        language: ["en", "fr", "ar"].includes(parsedPreferences.language)
          ? parsedPreferences.language
          : currentLanguage,

        weekStart:
          parsedPreferences.weekStart === "sunday" ? "sunday" : "monday",
      };
    } else {
      userPreferences = {
        language: currentLanguage,
        weekStart: "monday",
      };
    }
  } catch (error) {
    console.error("Failed to load Tracki Rask preferences:", error);

    userPreferences = {
      language: currentLanguage,
      weekStart: "monday",
    };
  }
}
function saveUserPreferences() {
  try {
    localStorage.setItem(
      "habitflow-preferences",
      JSON.stringify(userPreferences),
    );
  } catch (error) {
    console.error("Failed to save Tracki Rask preferences:", error);
  }
}
function loadUserProfile() {
  try {
    const savedProfile = localStorage.getItem("habitflow-profile");

    if (savedProfile) {
      const parsedProfile = JSON.parse(savedProfile);

      if (parsedProfile && typeof parsedProfile.name === "string") {
        userProfile = {
          name: parsedProfile.name.trim() || "Yassine",
        };
      }
    }
  } catch (error) {
    console.error("Failed to load Tracki Rask profile:", error);

    userProfile = {
      name: "Yassine",
    };
  }
}
function saveUserProfile() {
  try {
    localStorage.setItem("habitflow-profile", JSON.stringify(userProfile));
  } catch (error) {
    console.error("Failed to save Tracki Rask profile:", error);
  }
}
/*=========================================================================================================== */

let currentLanguage = localStorage.getItem("habitflow-language") || "en";

const today = new Date();

const analyticsCompletionRate = document.getElementById(
  "analytics-completion-rate",
);

const analyticsStrongestHabit = document.getElementById(
  "analytics-strongest-habit",
);

const analyticsStrongestRate = document.getElementById(
  "analytics-strongest-rate",
);

const analyticsWeakestHabit = document.getElementById(
  "analytics-weakest-habit",
);

const analyticsWeakestRate = document.getElementById("analytics-weakest-rate");

const analyticsCompletedTotal = document.getElementById(
  "analytics-completed-total",
);

const weeklyChart = document.getElementById("weekly-chart");

const habitPerformanceChart = document.getElementById(
  "habit-performance-chart",
);

let displayedYear = today.getFullYear();
let displayedMonth = today.getMonth();
let editingHabitId = null;

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function createDateKey(year, month, day) {
  const monthNumber = String(month + 1).padStart(2, "0");
  const dayNumber = String(day).padStart(2, "0");

  return `${year}-${monthNumber}-${dayNumber}`;
}

function isPastDate(year, month, day) {
  const date = new Date(year, month, day);
  const today = new Date();

  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);

  return date < today;
}

function isBeforeHabitStart(habit, dateKey) {
  if (!habit.createdAt) {
    return false;
  }

  return dateKey < habit.createdAt;
}

function getSelectedCustomDays() {
  return [...customDayInputs]
    .filter((input) => input.checked)
    .map((input) => Number(input.value));
}

function isHabitScheduledOnDate(habit, year, month, day) {
  const date = new Date(year, month, day);
  const dayOfWeek = date.getDay();

  const schedule = habit.schedule || {
    type: "everyday",
    days: [],
  };

  if (schedule.type === "everyday") {
    return true;
  }

  if (schedule.type === "weekdays") {
    return dayOfWeek >= 1 && dayOfWeek <= 5;
  }

  if (schedule.type === "custom") {
    return schedule.days.includes(dayOfWeek);
  }

  return true;
}

function shouldCountHabitOnDate(habit, year, month, day) {
  const dateKey = createDateKey(year, month, day);

  if (isBeforeHabitStart(habit, dateKey)) {
    return false;
  }

  return isHabitScheduledOnDate(habit, year, month, day);
}

function getDayCompletionStatus(year, month, day) {
  const scheduledHabits = habits.filter((habit) =>
    shouldCountHabitOnDate(habit, year, month, day),
  );

  if (scheduledHabits.length === 0) {
    return {
      hasHabits: false,
      completed: false,
    };
  }

  const dateKey = createDateKey(year, month, day);

  const allCompleted = scheduledHabits.every(
    (habit) => trackerData[habit.id]?.[dateKey] === "completed",
  );

  return {
    hasHabits: true,
    completed: allCompleted,
  };
}

function getCurrentStreak() {
  if (habits.length === 0) {
    return 0;
  }

  const createdDates = habits
    .map((habit) => habit.createdAt)
    .filter(Boolean)
    .sort();

  if (createdDates.length === 0) {
    return 0;
  }

  const [startYear, startMonth, startDay] = createdDates[0]
    .split("-")
    .map(Number);

  const earliestDate = new Date(startYear, startMonth - 1, startDay);

  earliestDate.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let streak = 0;
  const cursor = new Date(today);

  const todayStatus = getDayCompletionStatus(
    cursor.getFullYear(),
    cursor.getMonth(),
    cursor.getDate(),
  );

  if (!todayStatus.completed) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (cursor >= earliestDate) {
    const status = getDayCompletionStatus(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate(),
    );

    if (!status.hasHabits) {
      cursor.setDate(cursor.getDate() - 1);
      continue;
    }

    if (!status.completed) {
      break;
    }

    streak += 1;

    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

function getBestStreak() {
  if (habits.length === 0) {
    return 0;
  }

  const createdDates = habits
    .map((habit) => habit.createdAt)
    .filter(Boolean)
    .sort();

  if (createdDates.length === 0) {
    return 0;
  }

  const [year, month, day] = createdDates[0].split("-").map(Number);

  const cursor = new Date(year, month - 1, day);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let current = 0;
  let best = 0;

  while (cursor <= today) {
    const status = getDayCompletionStatus(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate(),
    );

    if (!status.hasHabits) {
      cursor.setDate(cursor.getDate() + 1);
      continue;
    }

    if (status.completed) {
      current += 1;
      best = Math.max(best, current);
    } else {
      current = 0;
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  return best;
}

function getTodayStats() {
  const today = new Date();

  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();

  const scheduledHabits = habits.filter((habit) =>
    shouldCountHabitOnDate(habit, year, month, day),
  );

  const completedHabits = scheduledHabits.filter((habit) =>
    isHabitCompletedToday(habit.id),
  );

  const total = scheduledHabits.length;
  const completed = completedHabits.length;

  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

  return {
    total,
    completed,
    percentage,
  };
}

function getMonthlyScore(year, month) {
  const today = new Date();

  const daysInMonth = getDaysInMonth(year, month);

  let scheduledCount = 0;
  let completedCount = 0;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const currentDate = new Date(year, month, day);

    currentDate.setHours(0, 0, 0, 0);

    const todayDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );

    if (currentDate > todayDate) {
      continue;
    }

    habits.forEach((habit) => {
      if (!shouldCountHabitOnDate(habit, year, month, day)) {
        return;
      }

      scheduledCount += 1;

      const dateKey = createDateKey(year, month, day);

      if (trackerData[habit.id]?.[dateKey] === "completed") {
        completedCount += 1;
      }
    });
  }

  const percentage =
    scheduledCount === 0
      ? 0
      : Math.round((completedCount / scheduledCount) * 100);

  return {
    scheduled: scheduledCount,
    completed: completedCount,
    percentage,
  };
}

function getWeeklyStats() {
  const today = new Date();

  const currentDay = today.getDay();

  const daysSinceWeekStart =
    userPreferences.weekStart === "sunday"
      ? currentDay
      : currentDay === 0
        ? 6
        : currentDay - 1;

  const weekStartDate = new Date(today);

  weekStartDate.setDate(today.getDate() - daysSinceWeekStart);

  weekStartDate.setHours(0, 0, 0, 0);

  let scheduledCount = 0;
  let completedCount = 0;

  for (let offset = 0; offset <= daysSinceWeekStart; offset += 1) {
    const date = new Date(weekStartDate);

    date.setDate(weekStartDate.getDate() + offset);

    const year = date.getFullYear();
    const month = date.getMonth();
    const day = date.getDate();

    habits.forEach((habit) => {
      if (!shouldCountHabitOnDate(habit, year, month, day)) {
        return;
      }

      scheduledCount += 1;

      const dateKey = createDateKey(year, month, day);

      if (trackerData[habit.id]?.[dateKey] === "completed") {
        completedCount += 1;
      }
    });
  }

  const percentage =
    scheduledCount === 0
      ? 0
      : Math.round((completedCount / scheduledCount) * 100);

  return {
    scheduled: scheduledCount,
    completed: completedCount,
    percentage,
  };
}

function getWeeklyChartData() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const currentDay = today.getDay();

  const daysSinceWeekStart =
    userPreferences.weekStart === "sunday"
      ? currentDay
      : currentDay === 0
        ? 6
        : currentDay - 1;

  const weekStartDate = new Date(today);

  weekStartDate.setDate(today.getDate() - daysSinceWeekStart);

  weekStartDate.setHours(0, 0, 0, 0);

  const days = [];

  for (let offset = 0; offset < 7; offset += 1) {
    const date = new Date(weekStartDate);

    date.setDate(weekStartDate.getDate() + offset);

    const year = date.getFullYear();
    const month = date.getMonth();
    const day = date.getDate();

    let scheduled = 0;
    let completed = 0;

    habits.forEach((habit) => {
      if (!shouldCountHabitOnDate(habit, year, month, day)) {
        return;
      }

      scheduled += 1;

      const dateKey = createDateKey(year, month, day);

      if (trackerData[habit.id]?.[dateKey] === "completed") {
        completed += 1;
      }
    });

    const percentage =
      scheduled === 0 ? 0 : Math.round((completed / scheduled) * 100);

    days.push({
      date,
      scheduled,
      completed,
      percentage,
    });
  }

  return days;
}

function renderWeeklyChart() {
  const data = getWeeklyChartData();

  weeklyChart.innerHTML = "";

  const localeMap = {
    en: "en-US",
    fr: "fr-FR",
    ar: "ar-MA",
  };

  data.forEach((item) => {
    const dayName = new Intl.DateTimeFormat(
      localeMap[currentLanguage] || "en-US",
      {
        weekday: "short",
      },
    ).format(item.date);

    const column = document.createElement("div");

    column.className = "weekly-chart__item";

    column.innerHTML = `
      <span class="weekly-chart__value">
        ${item.percentage}%
      </span>

      <div class="weekly-chart__track">
        <span
          class="weekly-chart__bar"
          style="height: ${item.percentage}%"
        ></span>
      </div>

      <span class="weekly-chart__day">
        ${dayName}
      </span>
    `;

    weeklyChart.appendChild(column);
  });
}

function renderHabitPerformanceChart() {
  habitPerformanceChart.innerHTML = "";

  const today = new Date();

  const year = today.getFullYear();
  const month = today.getMonth();

  const dictionary = translations[currentLanguage];

  habits.forEach((habit) => {
    const stats = getHabitMonthlyStats(habit, year, month);

    if (stats.scheduled === 0) {
      return;
    }

    const habitName = habit.name || dictionary[habit.nameKey] || "Habit";

    const row = document.createElement("div");

    row.className = "habit-performance-chart__row";

    row.innerHTML = `
      <div class="habit-performance-chart__top">
        <span>${habitName}</span>
        <strong>${stats.percentage}%</strong>
      </div>

      <div class="habit-performance-chart__track">
        <span
          style="width: ${stats.percentage}%"
        ></span>
      </div>
    `;

    habitPerformanceChart.appendChild(row);
  });

  if (!habitPerformanceChart.children.length) {
    habitPerformanceChart.innerHTML = `<p class="analytics-empty">No data yet.</p>`;
  }
}

function renderAnalyticsCharts() {
  renderWeeklyChart();
  renderHabitPerformanceChart();
  renderReferenceCharts();
}

function getLast30DaysCompletion() {
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);
  return Array.from({ length: 30 }, (_, index) => {
    const date = new Date(todayDate);
    date.setDate(todayDate.getDate() - (29 - index));
    let scheduled = 0;
    let completed = 0;
    habits.forEach((habit) => {
      if (
        !shouldCountHabitOnDate(
          habit,
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
        )
      )
        return;
      scheduled += 1;
      const key = createDateKey(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
      );
      if (trackerData[habit.id]?.[key] === "completed") completed += 1;
    });
    return {
      date,
      scheduled,
      completed,
      percentage: scheduled ? Math.round((completed / scheduled) * 100) : null,
    };
  });
}

function renderCompletionChart() {
  if (!completionChart) return;
  const data = getLast30DaysCompletion();
  const dictionary = translations[currentLanguage];
  const locale =
    { en: "en-US", fr: "fr-FR", ar: "ar-MA" }[currentLanguage] || "en-US";
  completionChart.setAttribute(
    "aria-label",
    dictionary.habitCompletionLast30Days,
  );
  const availableDays = data.filter((item) => item.scheduled > 0);
  if (!availableDays.length) {
    completionChart.innerHTML = `<p class="analytics-empty">${escapeHabitText(dictionary.noChartData)}</p>`;
    return;
  }

  const width = 440;
  const height = 145;
  const plot = { left: 34, right: 8, top: 9, bottom: 26 };
  const plotWidth = width - plot.left - plot.right;
  const plotHeight = height - plot.top - plot.bottom;
  const segments = [];
  let segment = [];
  data.forEach((item, index) => {
    if (!item.scheduled) {
      if (segment.length) segments.push(segment);
      segment = [];
      return;
    }

    const x = plot.left + (index / (data.length - 1)) * plotWidth;
    const y = plot.top + (1 - item.percentage / 100) * plotHeight;
    segment.push({ ...item, x, y });
  });
  if (segment.length) segments.push(segment);
  const points = segments.flat();
  const lineForSegment = (segmentPoints) =>
    segmentPoints.reduce((path, point, index) => {
      if (index === 0) return `M ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
      const previous = segmentPoints[index - 1];
      const beforePrevious = segmentPoints[index - 2] || previous;
      const next = segmentPoints[index + 1] || point;
      const control1X = previous.x + (point.x - beforePrevious.x) / 6;
      const control1Y = previous.y + (point.y - beforePrevious.y) / 6;
      const control2X = point.x - (next.x - previous.x) / 6;
      const control2Y = point.y - (next.y - previous.y) / 6;
      return `${path} C ${control1X.toFixed(1)} ${control1Y.toFixed(1)}, ${control2X.toFixed(1)} ${control2Y.toFixed(1)}, ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    }, "");
  const linePaths = segments
    .map(
      (segmentPoints) =>
        `<path class="completion-line" d="${lineForSegment(segmentPoints)}"/>`,
    )
    .join("");
  const areaPaths = segments
    .filter((segmentPoints) => segmentPoints.length > 1)
    .map((segmentPoints) => {
      const line = lineForSegment(segmentPoints);
      const firstPoint = segmentPoints[0];
      const lastPoint = segmentPoints[segmentPoints.length - 1];
      return `<path class="completion-area" d="${line} L ${lastPoint.x.toFixed(1)} ${plot.top + plotHeight} L ${firstPoint.x.toFixed(1)} ${plot.top + plotHeight} Z"/>`;
    })
    .join("");
  const yGrid = [0, 25, 50, 75, 100]
    .map((value) => {
      const y = plot.top + (1 - value / 100) * plotHeight;
      return `<line x1="${plot.left}" y1="${y}" x2="${width - plot.right}" y2="${y}" /><text x="0" y="${y + 3}">${value}%</text>`;
    })
    .join("");
  const labels = [0, 7, 14, 21, 29]
    .map(
      (index) =>
        `<text class="chart-x-label" x="${plot.left + (index / (data.length - 1)) * plotWidth}" y="${height - 4}">${escapeHabitText(new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }).format(data[index].date))}</text>`,
    )
    .join("");
  const dots = points
    .map(
      (point) =>
        `<circle class="completion-dot" cx="${point.x}" cy="${point.y}" r="2.8" />`,
    )
    .join("");
  const formatDate = (date) =>
    new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }).format(
      date,
    );
  const minPercentage = Math.min(...points.map((point) => point.percentage));
  const maxPercentage = Math.max(...points.map((point) => point.percentage));
  const description = dictionary.completionChartDescription
    .replace("{count}", String(points.length))
    .replace("{startDate}", formatDate(points[0].date))
    .replace("{endDate}", formatDate(points[points.length - 1].date))
    .replace("{min}", String(minPercentage))
    .replace("{max}", String(maxPercentage));
  completionChart.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="completion-chart-title" aria-describedby="completion-chart-description"><title id="completion-chart-title">${escapeHabitText(dictionary.habitCompletionLast30Days)}</title><desc id="completion-chart-description">${escapeHabitText(description)}</desc><defs><linearGradient id="completion-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#9147f5" stop-opacity=".48"/><stop offset="1" stop-color="#9147f5" stop-opacity="0"/></linearGradient></defs><g class="chart-grid">${yGrid}</g>${areaPaths}${linePaths}${dots}<g class="chart-labels">${labels}</g></svg>`;
}

function renderCategoryChart() {
  if (!categoryDonut || !categoryLegend) return;
  const dictionary = translations[currentLanguage];
  const categoryCounts = new Map(
    habitCategories.map((category) => [category, 0]),
  );
  habits.forEach((habit) => {
    const category = getHabitCategory(habit);
    categoryCounts.set(category, categoryCounts.get(category) + 1);
  });
  const counts = habitCategories
    .map((category) => ({ category, count: categoryCounts.get(category) }))
    .filter((entry) => entry.count > 0);
  const total = habits.length;
  categoryTotal.textContent = total;
  categoryDonut.setAttribute("role", "img");
  categoryDonut.setAttribute(
    "aria-label",
    `${dictionary.habitsByCategory}: ${total} ${dictionary.habitsCount}`,
  );
  if (!total) {
    categoryDonut.style.background = "rgba(255,255,255,.08)";
    categoryLegend.innerHTML = `<p class="analytics-empty">${escapeHabitText(dictionary.noHabitsYet)}</p>`;
    return;
  }

  const percentages = counts.map((entry, index) => {
    const exactPercentage = (entry.count / total) * 100;
    const percentage = Math.floor(exactPercentage);
    return {
      ...entry,
      percentage,
      remainder: exactPercentage - percentage,
      index,
    };
  });
  const remainingPercentagePoints =
    100 - percentages.reduce((sum, entry) => sum + entry.percentage, 0);
  [...percentages]
    .sort(
      (first, second) =>
        second.remainder - first.remainder || first.index - second.index,
    )
    .slice(0, remainingPercentagePoints)
    .forEach((entry) => {
      percentages[entry.index].percentage += 1;
    });

  let start = 0;
  const segments = counts.map(({ category, count }) => {
    const end = start + (count / total) * 100;
    const segment = `${categoryColors[category]} ${start}% ${end}%`;
    start = end;
    return segment;
  });
  categoryDonut.style.background = `conic-gradient(${segments.join(", ")})`;
  categoryLegend.innerHTML = percentages
    .map(({ category, percentage }) => {
      const label = dictionary[habitCategoryTranslationKeys[category]];
      return `<div class="category-legend-row"><span><i style="background:${categoryColors[category]}"></i>${escapeHabitText(label)}</span><strong>${percentage}%</strong></div>`;
    })
    .join("");
}

function renderReferenceCharts() {
  renderCompletionChart();
  renderCategoryChart();
}

function getHabitMonthlyStats(habit, year, month) {
  const today = new Date();
  const daysInMonth = getDaysInMonth(year, month);

  let scheduled = 0;
  let completed = 0;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    date.setHours(0, 0, 0, 0);

    const todayDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );

    if (date > todayDate) {
      continue;
    }

    if (!shouldCountHabitOnDate(habit, year, month, day)) {
      continue;
    }

    scheduled += 1;

    const dateKey = createDateKey(year, month, day);

    if (trackerData[habit.id]?.[dateKey] === "completed") {
      completed += 1;
    }
  }

  const percentage =
    scheduled === 0 ? 0 : Math.round((completed / scheduled) * 100);

  return {
    scheduled,
    completed,
    percentage,
  };
}

function trapFocusInsideModal(event) {
  if (event.key !== "Tab" || !confirmModal?.classList.contains("is-open")) {
    return;
  }

  const focusableElements = confirmModal.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );

  if (!focusableElements.length) {
    return;
  }

  const firstElement = focusableElements[0];

  const lastElement = focusableElements[focusableElements.length - 1];

  if (event.shiftKey && document.activeElement === firstElement) {
    event.preventDefault();
    lastElement.focus();
    return;
  }

  if (!event.shiftKey && document.activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus();
  }
}

function getAnalyticsData() {
  const today = new Date();

  const year = today.getFullYear();
  const month = today.getMonth();

  const monthlyStats = getMonthlyScore(year, month);

  const dictionary = translations[currentLanguage];

  const habitStats = habits.map((habit) => {
    const stats = getHabitMonthlyStats(habit, year, month);

    const name = habit.name || dictionary[habit.nameKey] || "Habit";

    return {
      habit,
      name,
      ...stats,
    };
  });

  const measurableHabits = habitStats.filter((item) => item.scheduled > 0);

  let strongest = null;
  let weakest = null;

  if (measurableHabits.length > 0) {
    strongest = measurableHabits.reduce((best, current) =>
      current.percentage > best.percentage ? current : best,
    );

    weakest = measurableHabits.reduce((worst, current) =>
      current.percentage < worst.percentage ? current : worst,
    );
  }

  return {
    completionRate: monthlyStats.percentage,

    completedTotal: monthlyStats.completed,

    strongest,
    weakest,
  };
}

function renderAnalytics() {
  const data = getAnalyticsData();

  analyticsCompletionRate.textContent = `${data.completionRate}%`;

  analyticsCompletedTotal.textContent = data.completedTotal;

  if (data.strongest) {
    analyticsStrongestHabit.textContent = data.strongest.name;

    analyticsStrongestRate.textContent = `${data.strongest.percentage}%`;
  } else {
    analyticsStrongestHabit.textContent = "—";
    analyticsStrongestRate.textContent = "0%";
  }

  if (data.weakest) {
    analyticsWeakestHabit.textContent = data.weakest.name;

    analyticsWeakestRate.textContent = `${data.weakest.percentage}%`;
  } else {
    analyticsWeakestHabit.textContent = "—";
    analyticsWeakestRate.textContent = "0%";
  }
}

function renderStats(language) {
  const todayStats = getTodayStats();

  const today = new Date();

  const monthlyStats = getMonthlyScore(today.getFullYear(), today.getMonth());

  const weeklyStats = getWeeklyStats();

  const currentStreak = getCurrentStreak();

  const bestStreak = getBestStreak();

  todayProgressValue.innerHTML = `${todayStats.completed} <span>/ ${todayStats.total}</span>`;

  todayProgressPercent.textContent = `${todayStats.percentage}%`;

  todayProgressRing.setAttribute(
    "aria-label",
    `${todayStats.percentage} percent`,
  );

  monthlyScoreValue.textContent = monthlyStats.percentage;

  if (todayTasksCount) {
    if (language === "fr") {
      todayTasksCount.textContent = `${todayStats.total} tâches`;
    } else if (language === "ar") {
      todayTasksCount.textContent = `${todayStats.total} مهام`;
    } else {
      todayTasksCount.textContent = `${todayStats.total} tasks`;
    }
  }

  if (language === "fr") {
    weeklyProgressText.textContent = `${weeklyStats.percentage} % terminés`;
  } else if (language === "ar") {
    weeklyProgressText.textContent = `اكتمل ${weeklyStats.percentage}٪`;
  } else {
    weeklyProgressText.textContent = `${weeklyStats.percentage}% completed`;
  }

  weeklyProgressBar.style.width = `${weeklyStats.percentage}%`;

  currentStreakValue.textContent = currentStreak;

  bestStreakValue.textContent = bestStreak;
}

function getMonthLabel(year, month, language) {
  const localeMap = {
    en: "en-US",
    fr: "fr-FR",
    ar: "ar-MA",
  };

  return new Intl.DateTimeFormat(localeMap[language] || "en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month, 1));
}

function escapeHabitText(value) {
  return String(value ?? "").replace(
    /[&<>'"]/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[
        character
      ],
  );
}

function getHabitWeekDates() {
  const anchor = new Date();
  anchor.setHours(0, 0, 0, 0);
  const day = anchor.getDay();
  const offset =
    userPreferences.weekStart === "sunday" ? day : day === 0 ? 6 : day - 1;
  anchor.setDate(anchor.getDate() - offset);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(anchor);
    date.setDate(anchor.getDate() + index);
    return date;
  });
}

function getHabitDisplayName(
  habit,
  dictionary = translations[currentLanguage],
) {
  return habit.name || dictionary[habit.nameKey] || "Habit";
}

function getHabitCategory(habit) {
  return habit.category && habitCategories.includes(habit.category)
    ? habit.category
    : getDefaultHabitCategory(habit);
}

function getDefaultHabitCategory(habit) {
  return (
    defaultHabits.find((defaultHabit) => defaultHabit.id === habit.id)
      ?.category || "Other"
  );
}

function getHabitCategoryLabel(
  category,
  dictionary = translations[currentLanguage],
) {
  return dictionary[habitCategoryTranslationKeys[category]] || category;
}

function isMorningHabit(habit) {
  if (!habit.time || habit.time === "all-day") return false;
  const [hour, minute] = habit.time.split(":").map(Number);
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return false;
  }
  const totalMinutes = hour * 60 + minute;
  return totalMinutes >= 300 && totalMinutes < 720;
}

function getFilteredHabits(dictionary) {
  const query = habitSearchQuery.trim().toLowerCase();
  return habits.filter((habit) => {
    const name = getHabitDisplayName(habit, dictionary);
    const target = habit.target || dictionary[habit.targetKey] || "";
    const category = getHabitCategory(habit);
    const categoryLabel = getHabitCategoryLabel(category, dictionary);
    const schedule = habit.schedule || {};
    const scheduledDays = Array.isArray(schedule.days)
      ? schedule.days.join(" ")
      : "";
    const searchText = `${name} ${target} ${category} ${categoryLabel} ${habit.time || ""} ${schedule.type || ""} ${scheduledDays}`;
    const matchesSearch = !query || searchText.toLowerCase().includes(query);
    const matchesFilter =
      activeHabitFilter === "all" ||
      (activeHabitFilter === "morning"
        ? isMorningHabit(habit)
        : getHabitCategory(habit) === activeHabitFilter);
    return matchesSearch && matchesFilter;
  });
}

function renderHabitFilters(dictionary = translations[currentLanguage]) {
  if (!habitFilters) return;
  const counts = habitCategories.reduce((result, category) => {
    result[category] = habits.filter(
      (habit) => getHabitCategory(habit) === category,
    ).length;
    return result;
  }, {});
  const filters = [
    { id: "all", label: dictionary.allHabits, count: habits.length },
    {
      id: "morning",
      label: dictionary.morning,
      count: habits.filter(isMorningHabit).length,
    },
    ...habitCategories
      .filter((category) => counts[category] > 0)
      .map((category) => ({
        id: category,
        label: getHabitCategoryLabel(category, dictionary),
        count: counts[category],
      })),
  ];
  if (!filters.some((filter) => filter.id === activeHabitFilter))
    activeHabitFilter = "all";
  habitFilters.innerHTML = filters
    .map(
      (filter) =>
        `<button class="habit-filter${filter.id === activeHabitFilter ? " is-active" : ""}" type="button" role="tab" aria-selected="${filter.id === activeHabitFilter}" data-habit-filter="${escapeHabitText(filter.id)}">${escapeHabitText(filter.label)} <span>(${filter.count})</span></button>`,
    )
    .join("");
}

function renderReferenceHabitList(language) {
  const dictionary = translations[language];
  if (!habitList) return;
  const dates = getHabitWeekDates();
  const locale = { en: "en-US", fr: "fr-FR", ar: "ar-MA" }[language] || "en-US";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  renderHabitFilters(dictionary);
  const visibleHabits = getFilteredHabits(dictionary);
  if (!visibleHabits.length) {
    const title = habits.length
      ? dictionary.noMatchingHabits
      : dictionary.noHabitsYet;
    const description = habits.length
      ? dictionary.tryAnotherFilter
      : dictionary.createFirstHabit;
    habitList.innerHTML = `<div class="empty-state"><strong>${escapeHabitText(title)}</strong><p>${escapeHabitText(description)}</p></div>`;
    return;
  }
  habitList.innerHTML = visibleHabits
    .map((habit) => {
      const habitName = getHabitDisplayName(habit, dictionary);
      const target = habit.target || dictionary[habit.targetKey] || "Daily";
      const category = getHabitCategory(habit);
      const scheduledDays = dates.filter((date) =>
        shouldCountHabitOnDate(
          habit,
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
        ),
      ).length;
      const completedDays = dates.filter((date) => {
        const key = createDateKey(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
        );
        return (
          date <= today &&
          shouldCountHabitOnDate(
            habit,
            date.getFullYear(),
            date.getMonth(),
            date.getDate(),
          ) &&
          trackerData[habit.id]?.[key] === "completed"
        );
      }).length;
      const dayButtons = dates
        .map((date) => {
          const dateKey = createDateKey(
            date.getFullYear(),
            date.getMonth(),
            date.getDate(),
          );
          const scheduled = shouldCountHabitOnDate(
            habit,
            date.getFullYear(),
            date.getMonth(),
            date.getDate(),
          );
          const isFuture = date > today;
          const completed =
            scheduled &&
            !isFuture &&
            trackerData[habit.id]?.[dateKey] === "completed";
          const dayLabel = new Intl.DateTimeFormat(locale, { weekday: "short" })
            .format(date)
            .replace(".", "");
          const accessibleDate = new Intl.DateTimeFormat(locale, {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          }).format(date);
          const stateClass = completed
            ? " is-complete"
            : !scheduled
              ? " is-unavailable"
              : isFuture
                ? " is-future"
                : "";
          return `<div class="habit-day-column"><span class="habit-day-label">${escapeHabitText(dayLabel)}</span><button class="habit-day${stateClass}" type="button" data-habit-id="${escapeHabitText(habit.id)}" data-date="${dateKey}" aria-label="${escapeHabitText(habitName)}: ${escapeHabitText(accessibleDate)}" aria-pressed="${completed}" ${!scheduled || isFuture ? "disabled" : ""}>${completed ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12 4 4 8-9"></path></svg>' : ""}</button></div>`;
        })
        .join("");
      return `<article class="reference-habit-row"><div class="reference-habit-icon reference-habit-icon--${escapeHabitText(habit.color || "blue")}" aria-hidden="true">${escapeHabitText(habit.icon || "•")}</div><div class="reference-habit-copy"><h3>${escapeHabitText(habitName)}</h3><p>${escapeHabitText(target)} <span>· ${escapeHabitText(getHabitCategoryLabel(category, dictionary))}</span></p></div><div class="habit-week-scroll" tabindex="0" aria-label="${escapeHabitText(habitName)} weekly completion"><div class="habit-week-grid">${dayButtons}</div></div><span class="habit-week-count">${completedDays} / ${scheduledDays}</span><div class="habit-actions"><button class="habit-more-button" type="button" aria-haspopup="true" aria-expanded="false" aria-label="${escapeHabitText(dictionary.manageHabitActions)} ${escapeHabitText(habitName)}">⋮</button><div class="habit-actions-menu" role="group" aria-label="${escapeHabitText(dictionary.manageHabitActions)} ${escapeHabitText(habitName)}" hidden><button type="button" data-habit-action="edit" data-habit-id="${escapeHabitText(habit.id)}">${escapeHabitText(dictionary.editAction)}</button><button type="button" data-habit-action="delete" data-habit-id="${escapeHabitText(habit.id)}">${escapeHabitText(dictionary.deleteHabit)}</button></div></div></article>`;
    })
    .join("");
}

function renderTodayHabits(language) {
  renderReferenceHabitList(language);
}

function renderTracker(language) {
  const daysRow = document.getElementById("tracker-days");
  const trackerBody = document.getElementById("tracker-body");
  const dictionary = translations[language];

  const daysInMonth = getDaysInMonth(displayedYear, displayedMonth);

  const realToday = new Date();

  const isCurrentMonth =
    realToday.getFullYear() === displayedYear &&
    realToday.getMonth() === displayedMonth;

  currentMonthLabel.textContent = getMonthLabel(
    displayedYear,
    displayedMonth,
    language,
  );

  daysRow.innerHTML = `<th>${dictionary.habit}</th>`;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const heading = document.createElement("th");

    heading.textContent = day;
    heading.scope = "col";

    if (isCurrentMonth && day === realToday.getDate()) {
      heading.classList.add("is-today");
    }

    daysRow.appendChild(heading);
  }

  trackerBody.innerHTML = "";

  habits.forEach((habit) => {
    const row = document.createElement("tr");

    const nameCell = document.createElement("td");

    const habitName = habit.name || dictionary[habit.nameKey] || "Habit";

    nameCell.textContent = habitName;

    row.appendChild(nameCell);

    for (let day = 1; day <= daysInMonth; day += 1) {
      const cell = document.createElement("td");

      const dateKey = createDateKey(displayedYear, displayedMonth, day);

      const state = trackerData[habit.id]?.[dateKey];

      const isPast = isPastDate(displayedYear, displayedMonth, day);

      const isBeforeStart = isBeforeHabitStart(habit, dateKey);
      const isScheduled = isHabitScheduledOnDate(
        habit,
        displayedYear,
        displayedMonth,
        day,
      );

      cell.classList.add("tracker-cell");

      if (state === "completed") {
        cell.classList.add("is-complete");
      } else if (isPast && !isBeforeStart && isScheduled) {
        cell.classList.add("is-missed");
      }

      if (isCurrentMonth && day === realToday.getDate()) {
        cell.classList.add("is-today");
      }

      let stateText = dictionary.empty;

      if (state === "completed") {
        stateText = dictionary.completed;
      } else if (isPast && !isBeforeStart && isScheduled) {
        stateText = dictionary.missed;
      }

      cell.setAttribute("aria-label", `${habitName}, ${day}: ${stateText}`);

      cell.innerHTML = '<span aria-hidden="true"></span>';

      row.appendChild(cell);
    }

    trackerBody.appendChild(row);
  });
}

function closeLanguageMenu() {
  languageRoot.classList.remove("is-open");
  languageTrigger.setAttribute("aria-expanded", "false");
}

let connectionStatusTimeout = null;
let wasOffline = !navigator.onLine;

function showConnectionStatus(messageKey, state) {
  if (!connectionStatus) return;
  connectionStatus.dataset.i18n = messageKey;
  connectionStatus.dataset.state = state;
  connectionStatus.textContent = translations[currentLanguage][messageKey];
  connectionStatus.hidden = false;
}

function updateConnectionStatus() {
  if (!connectionStatus) return;
  clearTimeout(connectionStatusTimeout);

  if (!navigator.onLine) {
    wasOffline = true;
    showConnectionStatus("offlineMode", "offline");
    return;
  }

  if (wasOffline) {
    wasOffline = false;
    showConnectionStatus("connectionRestored", "online");
    connectionStatusTimeout = setTimeout(() => {
      if (navigator.onLine) connectionStatus.hidden = true;
    }, 5000);
  } else {
    connectionStatus.hidden = true;
  }
}

window.addEventListener("offline", () => {
  wasOffline = true;
  updateConnectionStatus();
});

window.addEventListener("online", () => {
  updateConnectionStatus();
});

updateConnectionStatus();

function setLanguage(language) {
  const safeLanguage = translations[language] ? language : "en";
  const dictionary = translations[safeLanguage];
  currentLanguage = safeLanguage;
  userPreferences.language = safeLanguage;
  document.documentElement.lang = safeLanguage;
  document.documentElement.dir = safeLanguage === "ar" ? "rtl" : "ltr";
  languageCode.textContent = safeLanguage.toUpperCase();
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    const key = element.dataset.i18n;
    if (dictionary[key]) element.textContent = dictionary[key];
  });

  document.querySelectorAll("[data-i18n-aria]").forEach((element) => {
    const key = element.dataset.i18nAria;
    if (dictionary[key]) element.setAttribute("aria-label", dictionary[key]);
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    const key = element.dataset.i18nPlaceholder;
    if (dictionary[key]) element.setAttribute("placeholder", dictionary[key]);
  });

  if (habitSearchInput) {
    habitSearchInput.placeholder = dictionary.searchHabits;
  }

  document.querySelectorAll("[data-lang]").forEach((button) => {
    button.setAttribute(
      "aria-selected",
      String(button.dataset.lang === safeLanguage),
    );
  });

  localStorage.setItem("habitflow-language", safeLanguage);

  saveUserPreferences();
  renderTodayHabits(safeLanguage);
  renderTracker(safeLanguage);
  renderStats(safeLanguage);
  renderAnalytics();
  renderAnalyticsCharts();

  closeLanguageMenu();
}

function openSidebar() {
  sidebar.classList.add("is-open");
  sidebarOverlay.classList.add("is-visible");
  mobileMenuButton.setAttribute("aria-expanded", "true");
  document.body.style.overflow = "hidden";
}

function closeSidebar() {
  sidebar.classList.remove("is-open");
  sidebarOverlay.classList.remove("is-visible");
  mobileMenuButton.setAttribute("aria-expanded", "false");
  document.body.style.overflow = "";
}

function renderManageHabits(language) {
  const dictionary = translations[language];

  manageHabitsList.innerHTML = "";

  if (habits.length === 0) {
    manageHabitsList.innerHTML = `
    <div class="empty-state">
      <strong>${escapeHabitText(dictionary.noHabitsYet)}</strong>
      <p>${escapeHabitText(dictionary.manageHabitsEmpty)}</p>
    </div>
  `;

    return;
  }

  habits.forEach((habit) => {
    const row = document.createElement("div");
    row.className = "manage-habit-row";

    const habitName = habit.name || dictionary[habit.nameKey] || "Habit";

    const habitTarget = habit.target || dictionary[habit.targetKey] || "";

    const timeText =
      habit.time === "all-day"
        ? dictionary.allDay
        : habit.time || dictionary.allDay;

    row.innerHTML = `
      <div class="manage-habit-row__icon">
        ${habit.icon}
      </div>

      <div class="manage-habit-row__copy">
        <h3>${habitName}</h3>

        <p>
          ${habitTarget} · ${timeText}
        </p>
      </div>

      <div class="manage-habit-row__actions">
        <button
          type="button"
          class="edit-habit"
          data-habit-id="${habit.id}"
        >
          Edit
        </button>

        <button
          type="button"
          class="delete-habit"
          data-habit-id="${habit.id}"
        >
          Delete
        </button>
      </div>
    `;

    manageHabitsList.appendChild(row);
  });
}

function openManageHabitsModal() {
  renderManageHabits(currentLanguage);
  manageHabitsPreviousFocus = document.activeElement;
  manageHabitsModal.classList.add("is-open");
  manageHabitsModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeManageHabitsModal() {
  if (manageHabitsPreviousFocus?.isConnected) {
    manageHabitsPreviousFocus.focus();
  }
  manageHabitsPreviousFocus = null;
  manageHabitsModal.classList.remove("is-open");
  manageHabitsModal.setAttribute("aria-hidden", "true");

  closeHabitForm();

  document.body.style.overflow = "";
}
function openSettingsModal() {
  if (!settingsModal) {
    return;
  }

  settingsModal.classList.add("is-open");
  settingsModal.setAttribute("aria-hidden", "false");

  document.body.classList.add("modal-open");

  if (settingsNameInput) {
    settingsNameInput.value = userProfile.name;

    settingsNameInput.focus();
  }
  if (settingsLanguage) {
    settingsLanguage.value = userPreferences.language;
  }

  if (settingsWeekStart) {
    settingsWeekStart.value = userPreferences.weekStart;
  }
}
if (saveSettingsButton) {
  saveSettingsButton.addEventListener("click", () => {
    const name = settingsNameInput.value.trim();

    if (!name) {
      settingsNameInput.focus();
      return;
    }

    userProfile.name = name;
    userPreferences.language = settingsLanguage.value;

    userPreferences.weekStart = settingsWeekStart.value;

    saveUserProfile();
    saveUserPreferences();
    renderProfile();
    setLanguage(userPreferences.language);

    closeSettingsModal();
  });
}
if (settingsNameInput) {
  settingsNameInput.addEventListener("input", () => {
    const name = settingsNameInput.value.trim();

    const previewName = name || "Tracki Rask User";

    settingsNamePreview.textContent = previewName;

    settingsAvatarPreview.textContent = getInitials(previewName);
  });
}
function closeSettingsModal() {
  if (!settingsModal) {
    return;
  }

  settingsModal.classList.remove("is-open");
  settingsModal.setAttribute("aria-hidden", "true");

  document.body.classList.remove("modal-open");

  if (openSettingsButton) {
    openSettingsButton.focus();
  }
}

addHabitButton.addEventListener("click", () => {
  openHabitForm();
});

cancelHabitForm.addEventListener("click", closeHabitForm);

cancelHabitButton.addEventListener("click", closeHabitForm);

habitScheduleInput.addEventListener("change", () => {
  const isCustom = habitScheduleInput.value === "custom";

  customDaysContainer.hidden = !isCustom;

  if (!isCustom) {
    customDayInputs.forEach((input) => {
      input.checked = false;
    });
  }
});

if (openSettingsButton) {
  openSettingsButton.addEventListener("click", openSettingsModal);
}

if (closeSettingsButton) {
  closeSettingsButton.addEventListener("click", closeSettingsModal);
}

if (cancelSettingsButton) {
  cancelSettingsButton.addEventListener("click", closeSettingsModal);
}

if (exportDataButton) {
  exportDataButton.addEventListener("click", exportHabitFlowData);
}

if (importDataButton && importDataInput) {
  importDataButton.addEventListener("click", () => {
    importDataInput.click();
  });

  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      const confirmed = await openConfirmModal(
        "Are you sure you want to log out?",
        "Log out",
      );

      if (!confirmed) return;

      await logoutUser();
    });
  }
}

if (importDataInput) {
  importDataInput.addEventListener("change", async () => {
    const file = importDataInput.files?.[0];

    if (!file) {
      return;
    }

    try {
      const text = await file.text();

      const backup = JSON.parse(text);

      if (!isValidHabitFlowBackup(backup)) {
        showToast(translations[currentLanguage].invalidBackup, "error");
        return;
      }

      const confirmed = await openConfirmModal(
        translations[currentLanguage].importConfirm,
        "Confirm import",
      );
      if (!confirmed) {
        return;
      }

      applyImportedBackup(backup);

      showToast(translations[currentLanguage].importSuccess);
    } catch (error) {
      console.error("Failed to import Tracki Rask backup:", error);

      showToast(translations[currentLanguage].importError, "error");
    } finally {
      importDataInput.value = "";
    }
  });
}

if (resetDataButton) {
  resetDataButton.addEventListener("click", resetHabitFlowData);
}

if (confirmOkButton) {
  confirmOkButton.addEventListener("click", () => {
    closeConfirmModal(true);
  });
}

if (confirmCancelButton) {
  confirmCancelButton.addEventListener("click", () => {
    closeConfirmModal(false);
  });
}

if (closeConfirmButton) {
  closeConfirmButton.addEventListener("click", () => {
    closeConfirmModal(false);
  });
}

if (confirmModal) {
  confirmModal.addEventListener("click", (event) => {
    if (event.target === confirmModal) {
      closeConfirmModal(false);
    }
  });
}

if (settingsModal) {
  settingsModal.addEventListener("click", (event) => {
    if (event.target === settingsModal) {
      closeSettingsModal();
    }
  });
}

habitForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = habitNameInput.value.trim();
  const target = habitTargetInput.value.trim();
  const time = habitTimeInput.value || "all-day";
  const icon = habitIconInput.value;
  const color = habitColorInput.value;
  const category = habitCategoryInput?.value || "Other";
  const scheduleType = habitScheduleInput.value;

  const scheduleDays = scheduleType === "custom" ? getSelectedCustomDays() : [];

  if (!name || !target) return;

  if (scheduleType === "custom" && scheduleDays.length === 0) return;

  const submitButton = habitForm.querySelector('[type="submit"]');

  if (submitButton) submitButton.disabled = true;

  try {
    let habitToSave;

    const habitIndex = editingHabitId
      ? habits.findIndex((habit) => habit.id === editingHabitId)
      : -1;

    if (editingHabitId) {
      if (habitIndex === -1) {
        throw new Error("Habit not found.");
      }

      const oldHabit = habits[habitIndex];

      habitToSave = {
        ...oldHabit,
        name,
        nameKey: undefined,
        target,
        targetKey: undefined,
        icon,
        color,
        time,
        category,
        schedule: {
          type: scheduleType,
          days: scheduleDays,
        },
      };
    } else {
      habitToSave = {
        id: createHabitId(name),
        name,
        target,
        icon,
        color,
        time,
        category,
        createdAt: getTodayDateKey(),
        schedule: {
          type: scheduleType,
          days: scheduleDays,
        },
      };
    }

    // Save to Supabase first.
    await saveHabitToSupabase(habitToSave);

    // Update local application state after cloud success.
    if (editingHabitId) {
      habits[habitIndex] = habitToSave;
    } else {
      habits.push(habitToSave);
      trackerData[habitToSave.id] = {};
    }

    // Keep a local backup.
    saveAppData();

    renderTodayHabits(currentLanguage);
    renderManageHabits(currentLanguage);
    renderTracker(currentLanguage);
    renderStats(currentLanguage);
    renderAnalytics();
    renderAnalyticsCharts();

    closeHabitForm();

    showToast("Habit saved successfully.");
  } catch (error) {
    console.error("Habit save failed:", error);

    showToast(`Could not save habit to Supabase: ${error.message}`, "error");
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

manageHabitsButton?.addEventListener("click", openManageHabitsModal);

habitAddButton?.addEventListener("click", () => {
  openManageHabitsModal();
  setTimeout(() => openHabitForm(), 0);
});

habitSearchInput?.addEventListener("input", (event) => {
  habitSearchQuery = event.target.value;
  renderTodayHabits(currentLanguage);
});

habitFilters?.addEventListener("click", (event) => {
  const filterButton = event.target.closest("[data-habit-filter]");
  if (!filterButton) return;
  activeHabitFilter = filterButton.dataset.habitFilter;
  renderTodayHabits(currentLanguage);
});

openSettingsNav?.addEventListener("click", openSettingsModal);

closeManageHabitsButton.addEventListener("click", closeManageHabitsModal);

manageHabitsModal.addEventListener("click", (event) => {
  if (event.target === manageHabitsModal) {
    closeManageHabitsModal();
  }
});

manageHabitsList.addEventListener("click", (event) => {
  const editButton = event.target.closest(".edit-habit");

  const deleteButton = event.target.closest(".delete-habit");

  if (editButton) {
    const habitId = editButton.dataset.habitId;

    const habit = habits.find((item) => item.id === habitId);

    if (habit) {
      openHabitForm(habit);
    }

    return;
  }

  if (deleteButton) {
    const habitId = deleteButton.dataset.habitId;

    requestHabitDeletion(habitId, "manage");
  }
});

function openHabitForm(habit = null) {
  habitForm.hidden = false;
  addHabitButton.hidden = true;

  editingHabitId = habit ? habit.id : null;
  if (habitFormTitle) {
    habitFormTitle.textContent = habit
      ? translations[currentLanguage].editHabit
      : translations[currentLanguage].addHabit;
  }
  if (habitFormEyebrow) {
    habitFormEyebrow.textContent = habit
      ? translations[currentLanguage].editingHabit
      : translations[currentLanguage].newHabit;
  }

  if (habit) {
    const dictionary = translations[currentLanguage];

    habitNameInput.value = habit.name || dictionary[habit.nameKey] || "";

    habitTargetInput.value = habit.target || dictionary[habit.targetKey] || "";

    habitTimeInput.value = habit.time === "all-day" ? "" : habit.time || "";

    habitIconInput.value = habit.icon || "✦";
    habitColorInput.value = habit.color || "green";
    if (habitCategoryInput) habitCategoryInput.value = getHabitCategory(habit);

    const schedule = habit.schedule || {
      type: "everyday",
      days: [],
    };

    habitScheduleInput.value = schedule.type;

    const isCustom = schedule.type === "custom";

    customDaysContainer.hidden = !isCustom;

    customDayInputs.forEach((input) => {
      input.checked = isCustom && schedule.days.includes(Number(input.value));
    });
  } else {
    habitNameInput.focus();
  }
}

function closeHabitForm() {
  habitForm.hidden = true;
  addHabitButton.hidden = false;
  if (habitFormTitle) {
    habitFormTitle.textContent = translations[currentLanguage].addHabit;
  }
  if (habitFormEyebrow) {
    habitFormEyebrow.textContent = translations[currentLanguage].newHabit;
  }

  editingHabitId = null;

  habitForm.reset();

  habitScheduleInput.value = "everyday";
  customDaysContainer.hidden = true;

  customDayInputs.forEach((input) => {
    input.checked = false;
  });
}

function createHabitId(name) {
  const cleanName = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const baseId = cleanName || "habit";

  return `${baseId}-${Date.now()}`;
}

async function deleteHabit(habitId) {
  // Delete from Supabase first.
  await deleteHabitFromSupabase(habitId);

  // Update local state only after cloud success.
  habits = habits.filter((habit) => habit.id !== habitId);

  delete trackerData[habitId];

  saveAppData();

  renderManageHabits(currentLanguage);
  renderTodayHabits(currentLanguage);
  renderTracker(currentLanguage);
  renderStats(currentLanguage);
  renderAnalytics();
  renderAnalyticsCharts();

  showToast("Habit deleted successfully.");
}

async function requestHabitDeletion(habitId, origin) {
  if (habitDeletionPending) return;

  const habit = habits.find((item) => item.id === habitId);
  if (!habit) return;

  habitDeletionPending = true;

  try {
    const dictionary = translations[currentLanguage];
    const habitName = getHabitDisplayName(habit, dictionary);

    const message = dictionary.deleteHabitConfirmMessage.replace(
      "{habitName}",
      habitName,
    );

    const confirmed = await openConfirmModal(
      message,
      dictionary.deleteHabitConfirmTitle,
      dictionary.confirmDeleteHabit,
      dictionary.cancel,
    );

    if (!confirmed || !habits.some((item) => item.id === habitId)) {
      return;
    }

    await deleteHabit(habitId);

    const focusTarget =
      origin === "manage"
        ? manageHabitsList?.querySelector(".edit-habit") ||
          closeManageHabitsButton
        : habitList?.querySelector(".habit-more-button") || habitAddButton;

    focusTarget?.focus();
  } catch (error) {
    console.error("Habit deletion failed:", error);

    showToast(
      `Could not delete habit from Supabase: ${error.message}`,
      "error",
    );
  } finally {
    habitDeletionPending = false;
  }
}

languageTrigger.addEventListener("click", (event) => {
  event.stopPropagation();
  const isOpen = languageRoot.classList.toggle("is-open");
  languageTrigger.setAttribute("aria-expanded", String(isOpen));
});

languageMenu.addEventListener("click", (event) => {
  const button = event.target.closest("[data-lang]");
  if (button) setLanguage(button.dataset.lang);
});

document.addEventListener("click", (event) => {
  if (!languageRoot.contains(event.target)) closeLanguageMenu();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") {
    return;
  }

  if (confirmModal?.classList.contains("is-open")) {
    closeConfirmModal(false);
    return;
  }

  if (settingsModal?.classList.contains("is-open")) {
    closeSettingsModal();
    return;
  }

  if (manageHabitsModal?.classList.contains("is-open")) {
    closeManageHabitsModal();
  }
});

document.addEventListener("keydown", trapFocusInsideModal);

mobileMenuButton.addEventListener("click", openSidebar);
sidebarOverlay.addEventListener("click", closeSidebar);

function syncNavigationToHash() {
  const hash = window.location.hash;
  document
    .querySelector(".main-content")
    ?.classList.toggle("tracker-mode", hash === "#habit-tracker");
  const activeLink = [...document.querySelectorAll("a.nav-link")].find(
    (link) => link.hash === hash,
  );
  if (!activeLink) return;
  document
    .querySelectorAll(".nav-link.active")
    .forEach((link) => link.classList.remove("active"));
  document
    .querySelectorAll("a.nav-link[aria-current]")
    .forEach((link) => link.removeAttribute("aria-current"));
  activeLink.classList.add("active");
  activeLink.setAttribute("aria-current", "page");
}

window.addEventListener("hashchange", syncNavigationToHash);

document.querySelectorAll(".nav-link").forEach((link) => {
  link.addEventListener("click", () => {
    document
      .querySelectorAll(".nav-link")
      .forEach((item) => item.classList.remove("active"));
    link.classList.add("active");
    if (link.matches("a.nav-link")) {
      document
        .querySelectorAll("a.nav-link[aria-current]")
        .forEach((item) => item.removeAttribute("aria-current"));
      link.setAttribute("aria-current", "page");
    }
    closeSidebar();

    const target = link.getAttribute("href")?.replace(/^#/, "");
    if (target) {
      document
        .querySelector(".main-content")
        ?.classList.toggle("tracker-mode", target === "habit-tracker");
      document.dispatchEvent(
        new CustomEvent("ener:navigate", {
          detail: { target },
        }),
      );
    }
  });
});

syncNavigationToHash();

habitList.addEventListener("click", (event) => {
  const actionButton = event.target.closest("[data-habit-action]");

  if (actionButton) {
    const habit = habits.find(
      (item) => item.id === actionButton.dataset.habitId,
    );

    if (!habit) return;

    if (actionButton.dataset.habitAction === "edit") {
      openManageHabitsModal();
      openHabitForm(habit);
    } else if (actionButton.dataset.habitAction === "delete") {
      requestHabitDeletion(habit.id, "habit-list");
    }

    return;
  }

  // Weekly completion.
  const dayButton = event.target.closest(".habit-day");

  if (dayButton && !dayButton.disabled) {
    void toggleHabitCompletionOnCloud(
      dayButton.dataset.habitId,
      dayButton.dataset.date,
    );

    return;
  }

  // Habit actions menu.
  const moreButton = event.target.closest(".habit-more-button");

  if (moreButton) {
    const menu = moreButton.nextElementSibling;
    const isOpen = menu && menu.hidden;

    habitList.querySelectorAll(".habit-actions-menu").forEach((item) => {
      item.hidden = true;
      item.previousElementSibling.setAttribute("aria-expanded", "false");
    });

    if (isOpen) {
      menu.hidden = false;
      moreButton.setAttribute("aria-expanded", "true");
    }

    return;
  }

  // Daily habit completion.
  const button = event.target.closest(".habit-check");

  if (!button || button.disabled) return;

  void toggleHabitCompletionOnCloud(button.dataset.habitId, getTodayDateKey());
});

document.addEventListener("click", (event) => {
  if (event.target.closest(".habit-actions")) return;
  habitList
    .querySelectorAll(".habit-actions-menu:not([hidden])")
    .forEach((menu) => {
      menu.hidden = true;
      menu.previousElementSibling.setAttribute("aria-expanded", "false");
    });
});

document.querySelectorAll("[data-month-action]").forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.monthAction;

    if (action === "previous") {
      displayedMonth -= 1;

      if (displayedMonth < 0) {
        displayedMonth = 11;
        displayedYear -= 1;
      }
    }

    if (action === "next") {
      displayedMonth += 1;

      if (displayedMonth > 11) {
        displayedMonth = 0;
        displayedYear += 1;
      }
    }

    renderTracker(currentLanguage);
  });
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 820) closeSidebar();
});

loadAppData();
loadUserProfile();
loadUserPreferences();

renderProfile();

setLanguage(userPreferences.language);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./service-worker.js")
      .then(() => {
        console.log("Service Worker registered ✅");
      })
      .catch((error) => {
        console.error("Service Worker registration failed:", error);
      });
  });
}

let deferredInstallPrompt = null;

const installAppBtn = document.getElementById("install-app-btn");

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();

  deferredInstallPrompt = event;

  if (installAppBtn) {
    installAppBtn.hidden = false;
  }
});

if (installAppBtn) {
  installAppBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;

    deferredInstallPrompt.prompt();

    const { outcome } = await deferredInstallPrompt.userChoice;

    if (outcome === "accepted") {
      installAppBtn.hidden = true;
    }

    deferredInstallPrompt = null;
  });
}

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;

  if (installAppBtn) {
    installAppBtn.hidden = true;
  }

  console.log("Tracki Rask installed ✅");
});

/* =========================
   LIGHT / DARK MODE
========================= */

document.documentElement.setAttribute("data-theme", "dark");
localStorage.setItem("habitflow-theme", "dark");
