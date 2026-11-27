
"use strict";

/*
  إعداد الحسابات:
  1. أنشئ مشروعًا على https://supabase.com
  2. من إعدادات المشروع انسخ Project URL وPublishable key.
  3. ضعهما أدناه.
  لا تضع service_role key أو أي مفتاح سري في هذا الملف.
*/
const SUPABASE_URL = "";
const SUPABASE_PUBLISHABLE_KEY = "";

const hasSupabaseConfig =
  SUPABASE_URL.startsWith("https://") &&
  SUPABASE_PUBLISHABLE_KEY.length > 10;

const supabaseClient =
  hasSupabaseConfig && window.supabase
    ? window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
      )
    : null;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const defaultTasks = [
  { id: "read", title: "اقرأ 10 صفحات من كتاب", detail: "خصص وقتًا للمعرفة", points: 10 },
  { id: "learn", title: "تعلم شيئًا جديدًا", detail: "حتى لو لمدة 15 دقيقة", points: 10 },
  { id: "organize", title: "رتب مهامك لليوم", detail: "حدد أولوياتك", points: 10 },
  { id: "move", title: "مارس نشاطًا بدنيًا مناسبًا", detail: "اختر نشاطًا يناسبك", points: 10 },
  { id: "reflect", title: "راجع إنجازاتك اليوم", detail: "فكر فيما تعلمته", points: 10 }
];

const weeklyTemplates = [
  { id: "reading", title: "أسبوع القراءة", detail: "خصص وقتًا للقراءة كل يوم.", target: 7, unit: "أيام" },
  { id: "focus", title: "أسبوع التركيز", detail: "أكمل جلسة تركيز يومية.", target: 5, unit: "جلسات" },
  { id: "learning", title: "أسبوع التعلم", detail: "تعلم مهارة أو معلومة جديدة.", target: 5, unit: "أيام" },
  { id: "planning", title: "أسبوع التنظيم", detail: "خطط ليومك مسبقًا.", target: 7, unit: "أيام" }
];

const monthlyTemplates = [
  { id: "book", title: "اقرأ كتابًا", detail: "قسم القراءة إلى أهداف أسبوعية.", target: 4, unit: "أسابيع" },
  { id: "skill", title: "تعلم مهارة جديدة", detail: "تقدم في مهارة تختارها بنفسك.", target: 20, unit: "جلسة تعلم" },
  { id: "focus", title: "طوّر عادة التركيز", detail: "أكمل جلسات تركيز بانتظام.", target: 20, unit: "جلسة" }
];

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function periodKey(type) {
  const now = new Date();

  if (type === "daily") return localDateKey(now);

  if (type === "weekly") {
    const day = (now.getDay() + 6) % 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - day);
    return localDateKey(monday);
  }

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const storageKey = "levelup-progress-v1";

function loadState() {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    showToast("تعذر حفظ البيانات على هذا الجهاز.");
  }
}

function ensureState() {
  if (!state.daily || state.daily.period !== periodKey("daily")) {
    state.daily = { period: periodKey("daily"), completed: [] };
  }

  if (!state.weekly || state.weekly.period !== periodKey("weekly")) {
    state.weekly = { period: periodKey("weekly"), selected: {}, completed: {} };
  }

  if (!state.monthly || state.monthly.period !== periodKey("monthly")) {
    state.monthly = { period: periodKey("monthly"), selected: "", progress: 0 };
  }

  if (!state.habits || state.habits.period !== periodKey("daily")) {
    state.habits = { period: periodKey("daily"), values: {} };
  }

  if (!Number.isFinite(state.points)) state.points = 0;
  if (!Number.isFinite(state.focusMinutes)) state.focusMinutes = 0;
  if (!Number.isFinite(state.tasbeeh)) state.tasbeeh = 0;
  if (!Array.isArray(state.activityDates)) state.activityDates = [];
}
ensureState();

let currentPage = "home";
let authMode = "login";
let currentUser = null;
let selectedFocusMinutes = 25;
let remainingSeconds = selectedFocusMinutes * 60;
let timerInterval = null;
let timerRunning = false;
let toastTimeout = null;

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 2800);
}

function markActivity() {
  const today = localDateKey();
  if (!state.activityDates.includes(today)) {
    state.activityDates.push(today);
  }
}

function getStreak() {
  const dates = new Set(state.activityDates);
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);

  if (!dates.has(localDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (dates.has(localDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

function updateStats() {
  $("#points-total").textContent = state.points;
  $("#tasks-total").textContent = `${state.daily.completed.length} / ${defaultTasks.length}`;
  $("#focus-total").textContent = state.focusMinutes;
  $("#streak-total").textContent = getStreak();

  const completed = state.daily.completed.length;
  const percentage = Math.round(completed / defaultTasks.length * 100);
  $("#daily-progress-label").textContent = `${percentage}%`;
  $("#daily-progress-bar").style.width = `${percentage}%`;
}

function renderTasks(containerSelector, tasks, type = "daily") {
  const container = $(containerSelector);
  if (!container) return;

  const completed = type === "daily"
    ? state.daily.completed
    : [];

  container.innerHTML = tasks.map((task) => {
    const isDone = completed.includes(task.id);
    return `
      <label class="task-item ${isDone ? "completed" : ""}">
        <input class="task-check" type="checkbox"
          data-task="${escapeHTML(task.id)}"
          ${isDone ? "checked" : ""}>
        <span class="task-copy">
          <strong>${escapeHTML(task.title)}</strong>
          <small>${escapeHTML(task.detail)}</small>
        </span>
        <span class="points">+${task.points} نقطة</span>
      </label>
    `;
  }).join("");
}

function renderAllTasks() {
  renderTasks("#home-tasks", defaultTasks);
  renderTasks("#daily-tasks", defaultTasks);
  updateStats();
}

function changeTask(taskId, isChecked) {
  const task = defaultTasks.find((item) => item.id === taskId);
  if (!task) return;

  const alreadyDone = state.daily.completed.includes(taskId);
  if (alreadyDone === isChecked) return;

  if (isChecked) {
    state.daily.completed.push(taskId);
    state.points += task.points;
    markActivity();
    showToast(`أحسنت! حصلت على ${task.points} نقاط.`);
  } else {
    state.daily.completed = state.daily.completed.filter((id) => id !== taskId);
    state.points = Math.max(0, state.points - task.points);
  }

  saveState();
  renderAllTasks();
}

function navigate(page) {
  const validPages = ["home", "daily", "focus", "religion", "games", "weekly", "monthly"];
  if (!validPages.includes(page)) return;

  currentPage = page;
  $$(".page").forEach((section) => {
    section.classList.toggle("active", section.id === `page-${page}`);
  });

  $$(".nav-link").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  const activeButton = $(`.nav-link[data-page="${page}"]`);
  $("#page-heading").textContent = activeButton
    ? activeButton.querySelector("span").textContent
    : "الرئيسية";

  $("#sidebar").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.addEventListener("click", (event) => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) {
    event.preventDefault();
    navigate(pageButton.dataset.page);
  }
});

document.addEventListener("change", (event) => {
  const taskInput = event.target.closest("[data-task]");
  if (taskInput) changeTask(taskInput.dataset.task, taskInput.checked);

  const habitInput = event.target.closest("[data-habit]");
  if (habitInput) {
    state.habits.values[habitInput.dataset.habit] = habitInput.checked;
    if (habitInput.checked) markActivity();
    saveState();
  }
});

$("#menu-toggle").addEventListener("click", () => {
  $("#sidebar").classList.toggle("open");
});

function renderHabits() {
  $$("[data-habit]").forEach((input) => {
    input.checked = Boolean(state.habits.values[input.dataset.habit]);
  });
}

function renderTasbeeh() {
  $("#tasbeeh-count").textContent = state.tasbeeh;
}

$("#tasbeeh-add").addEventListener("click", () => {
  state.tasbeeh++;
  markActivity();
  saveState();
  renderTasbeeh();
});

$("#tasbeeh-reset").addEventListener("click", () => {
  state.tasbeeh = 0;
  saveState();
  renderTasbeeh();
  showToast("تم تصفير العداد.");
});

// Focus timer
function updateTimerDisplay() {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  $("#timer-display").textContent =
    `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  const total = selectedFocusMinutes * 60;
  const progress = total > 0 ? (total - remainingSeconds) / total : 0;
  const degrees = Math.round(progress * 360);

  $(".timer-circle").style.background =
    `radial-gradient(circle, #1a1428 58%, transparent 59%), conic-gradient(#9b7bff ${degrees}deg, #38294e ${degrees}deg)`;
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  timerRunning = false;
  $("#timer-start").textContent = "ابدأ التركيز";
}

function resetTimer() {
  stopTimer();
  remainingSeconds = selectedFocusMinutes * 60;
  $("#timer-status").textContent = "جاهز للتركيز";
  updateTimerDisplay();
}

$$(".timer-preset").forEach((button) => {
  button.addEventListener("click", () => {
    if (timerRunning) {
      showToast("أوقف الجلسة قبل تغيير مدتها.");
      return;
    }

    $$(".timer-preset").forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    selectedFocusMinutes = Number(button.dataset.minutes);
    resetTimer();
  });
});

$("#timer-start").addEventListener("click", () => {
  if (timerRunning) {
    stopTimer();
    $("#timer-status").textContent = "الجلسة متوقفة مؤقتًا";
    return;
  }

  if (remainingSeconds <= 0) resetTimer();

  timerRunning = true;
  $("#timer-start").textContent = "إيقاف مؤقت";
  $("#timer-status").textContent = "أنت في جلسة تركيز";
  timerInterval = setInterval(() => {
    remainingSeconds--;
    updateTimerDisplay();

    if (remainingSeconds <= 0) {
      stopTimer();
      state.focusMinutes += selectedFocusMinutes;
      state.points += 5;
      markActivity();
      saveState();
      updateStats();
      $("#timer-status").textContent = "أحسنت! اكتملت الجلسة";
      showToast(`اكتملت جلسة التركيز! +5 نقاط`);
      remainingSeconds = 0;
      updateTimerDisplay();
    }
  }, 1000);
});

$("#timer-reset").addEventListener("click", resetTimer);

// Memory game
const memorySymbols = ["🌙", "⭐", "🌿", "📚", "🎯", "💎"];
let memoryCards = [];
let firstCard = null;
let lockBoard = false;
let moves = 0;
let matchedPairs = 0;
let gameToken = 0;

function renderMemoryGame() {
  const grid = $("#memory-grid");
  grid.innerHTML = memoryCards.map((card, index) => `
    <button class="memory-card-button ${card.revealed ? "revealed" : ""} ${card.matched ? "matched" : ""}"
      data-memory="${index}"
      aria-label="${card.revealed || card.matched ? escapeHTML(card.symbol) : "بطاقة مخفية"}"
      ${card.matched || card.revealed || lockBoard ? "disabled" : ""}>
      ${card.revealed || card.matched ? escapeHTML(card.symbol) : "?"}
    </button>
  `).join("");

  $("#moves-count").textContent = moves;
  $("#pairs-count").textContent = `${matchedPairs} / ${memorySymbols.length}`;
}

function startMemoryGame() {
  gameToken++;
  const shuffled = [...memorySymbols, ...memorySymbols]
    .map((symbol) => ({ symbol, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort);

  memoryCards = shuffled.map((item) => ({
    symbol: item.symbol,
    revealed: false,
    matched: false
  }));

  firstCard = null;
  lockBoard = false;
  moves = 0;
  matchedPairs = 0;
  $("#game-message").textContent = "اضغط على بطاقتين لبدء اللعب.";
  renderMemoryGame();
}

$("#memory-grid").addEventListener("click", (event) => {
  const button = event.target.closest("[data-memory]");
  if (!button || lockBoard) return;

  const index = Number(button.dataset.memory);
  const card = memoryCards[index];
  if (!card || card.matched || card.revealed) return;

  card.revealed = true;

  if (firstCard === null) {
    firstCard = index;
    renderMemoryGame();
    return;
  }

  moves++;
  const firstIndex = firstCard;
  const first = memoryCards[firstIndex];
  firstCard = null;

  if (first.symbol === card.symbol) {
    first.matched = true;
    card.matched = true;
    matchedPairs++;
    renderMemoryGame();

    if (matchedPairs === memorySymbols.length) {
      state.points += 15;
      markActivity();
      saveState();
      updateStats();
      $("#game-message").textContent = `ممتاز! أكملت اللعبة في ${moves} حركة وحصلت على 15 نقطة.`;
      showToast("فزت في لعبة الذاكرة! +15 نقطة");
    } else {
      $("#game-message").textContent = "رائع! وجدت زوجًا متطابقًا.";
    }
    return;
  }

  lockBoard = true;
  renderMemoryGame();
  const token = gameToken;

  setTimeout(() => {
    if (token !== gameToken) return;
    first.revealed = false;
    card.revealed = false;
    lockBoard = false;
    renderMemoryGame();
  }, 850);
});

$("#memory-restart").addEventListener("click", startMemoryGame);

// Weekly challenges
function renderChallengeCards(type) {
  const isWeekly = type === "weekly";
  const templates = isWeekly ? weeklyTemplates : monthlyTemplates;
  const container = isWeekly ? $("#weekly-challenges") : $("#monthly-challenges");

  if (isWeekly) {
    container.innerHTML = templates.map((challenge) => {
      const selected = Boolean(state.weekly.selected[challenge.id]);
      const count = Number(state.weekly.completed[challenge.id] || 0);
      const percent = Math.min(100, Math.round(count / challenge.target * 100));

      return `
        <article class="challenge-card">
          <span class="pill">تحدي أسبوعي</span>
          <h3>${escapeHTML(challenge.title)}</h3>
          <p>${escapeHTML(challenge.detail)}</p>
          <div class="progress-label"><span>التقدم</span><strong>${count} / ${challenge.target}</strong></div>
          <div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div>
          <button class="btn ${selected ? "btn-outline" : "btn-primary"}"
            data-week-select="${challenge.id}">
            ${selected ? "تمت الإضافة إلى خطتي" : "أضف إلى خطتي"}
          </button>
          ${selected ? `<button class="btn btn-outline" data-week-progress="${challenge.id}">تسجيل تقدم +1 ${escapeHTML(challenge.unit)}</button>` : ""}
        </article>
      `;
    }).join("");
    return;
  }

  const active = templates.find((item) => item.id === state.monthly.selected);
  const progress = Number(state.monthly.progress || 0);
  container.innerHTML = templates.map((challenge) => {
    const selected = challenge.id === state.monthly.selected;
    const count = selected ? progress : 0;
    const percent = Math.min(100, Math.round(count / challenge.target * 100));

    return `
      <article class="challenge-card">
        <span class="pill">تحدي شهري</span>
        <h3>${escapeHTML(challenge.title)}</h3>
        <p>${escapeHTML(challenge.detail)}</p>
        <div class="progress-label"><span>التقدم</span><strong>${count} / ${challenge.target}</strong></div>
        <div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div>
        <button class="btn ${selected ? "btn-outline" : "btn-primary"}"
          data-month-select="${challenge.id}">
          ${selected ? "تحديك الحالي" : "اختر هذا التحدي"}
        </button>
        ${selected ? `<button class="btn btn-outline" data-month-progress>تسجيل خطوة +1</button>` : ""}
        ${selected && progress >= challenge.target ? `<p class="challenge-status">تهانينا! أكملت هدفك الشهري.</p>` : ""}
      </article>
    `;
  }).join("");

  if (active && progress >= active.target && !state.monthly.rewarded) {
    state.monthly.rewarded = true;
    state.points += 30;
    saveState();
    updateStats();
    showToast("تهانينا! +30 نقطة لإكمال التحدي الشهري.");
  }
}

document.addEventListener("click", (event) => {
  const weekSelect = event.target.closest("[data-week-select]");
  if (weekSelect) {
    const id = weekSelect.dataset.weekSelect;
    state.weekly.selected[id] = !state.weekly.selected[id];
    saveState();
    renderChallengeCards("weekly");
    return;
  }

  const weekProgress = event.target.closest("[data-week-progress]");
  if (weekProgress) {
    const id = weekProgress.dataset.weekProgress;
    const challenge = weeklyTemplates.find((item) => item.id === id);
    const oldCount = Number(state.weekly.completed[id] || 0);

    if (oldCount >= challenge.target) {
      showToast("لقد أكملت هذا التحدي بالفعل.");
      return;
    }

    state.weekly.completed[id] = oldCount + 1;
    state.points += 5;
    markActivity();
    saveState();
    renderChallengeCards("weekly");
    updateStats();
    showToast("+5 نقاط للتقدم في التحدي الأسبوعي.");
    return;
  }

  const monthSelect = event.target.closest("[data-month-select]");
  if (monthSelect) {
    state.monthly.selected = monthSelect.dataset.monthSelect;
    state.monthly.progress = 0;
    state.monthly.rewarded = false;
    saveState();
    renderChallengeCards("monthly");
    return;
  }

  if (event.target.closest("[data-month-progress]")) {
    const challenge = monthlyTemplates.find((item) => item.id === state.monthly.selected);
    if (!challenge) return;

    if (state.monthly.progress >= challenge.target) {
      showToast("لقد أكملت هذا التحدي بالفعل.");
      return;
    }

    state.monthly.progress++;
    state.points += 3;
    markActivity();
    saveState();
    renderChallengeCards("monthly");
    updateStats();
    showToast("+3 نقاط للتقدم في التحدي الشهري.");
  }
});

// Authentication UI
function setAuthMode(mode) {
  authMode = mode;
  $$(".auth-tab").forEach((button) => {
    button.classList.toggle("active", button.dataset.authMode === mode);
  });

  const signup = mode === "signup";
  $("#name-label").classList.toggle("hidden", !signup);
  $("#auth-name").classList.toggle("hidden", !signup);
  $("#auth-name").required = signup;
  $("#auth-password").autocomplete = signup ? "new-password" : "current-password";
  $("#auth-submit").textContent = signup ? "إنشاء حساب" : "تسجيل الدخول";
  $("#auth-title").textContent = signup ? "أنشئ حسابك" : "أهلًا بعودتك";
  $("#auth-description").textContent = signup
    ? "ابدأ رحلتك واحفظ حسابك."
    : "سجّل الدخول لمتابعة رحلتك.";
  $("#auth-message").textContent = "";
}

$$("[data-auth-mode]").forEach((button) => {
  button.addEventListener("click", () => setAuthMode(button.dataset.authMode));
});

function openAuthModal() {
  $("#auth-message").textContent = "";

  if (!supabaseClient) {
    $("#auth-message").textContent = "أضف إعدادات Supabase في script.js لتفعيل الحسابات الحقيقية.";
  }

  $("#auth-modal").classList.remove("hidden");
}

function closeAuthModal() {
  $("#auth-modal").classList.add("hidden");
}

$("#auth-open").addEventListener("click", openAuthModal);
$("#top-auth").addEventListener("click", openAuthModal);
$("#auth-close").addEventListener("click", closeAuthModal);

$("#auth-modal").addEventListener("click", (event) => {
  if (event.target.id === "auth-modal") closeAuthModal();
});

function renderUser(user) {
  currentUser = user;
  const signedIn = Boolean(user);
  const metadata = user?.user_metadata || {};
  const displayName = metadata.display_name || user?.email?.split("@")[0] || "زائر";

  $("#profile-name").textContent = displayName;
  $("#avatar").textContent = displayName.charAt(0).toUpperCase();
  $("#profile-status").textContent = signedIn ? "حساب مسجل" : "وضع التجربة";
  $("#auth-open").classList.toggle("hidden", signedIn);
  $("#top-auth").classList.toggle("hidden", signedIn);
  $("#logout-btn").classList.toggle("hidden", !signedIn);

  const notice = $("#auth-notice");

  if (!supabaseClient) {
    notice.textContent = "وضع التجربة: تعمل الميزات الأساسية، لكن تسجيل الدخول الحقيقي غير مفعّل. أضف إعدادات Supabase لإنشاء الحسابات.";
    notice.classList.remove("hidden");
  } else {
    notice.classList.add("hidden");
  }
}

$("#auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!supabaseClient) {
    $("#auth-message").textContent = "افتح Supabase وأنشئ مشروعًا، ثم أضف رابط المشروع ومفتاح Publishable إلى script.js.";
    return;
  }

  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  const displayName = $("#auth-name").value.trim();

  $("#auth-submit").disabled = true;
  $("#auth-message").textContent = "جارٍ تنفيذ الطلب...";

  try {
    let result;

    if (authMode === "signup") {
      result = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName }
        }
      });

      if (result.error) throw result.error;

      if (result.data.session) {
        renderUser(result.data.user);
        closeAuthModal();
        showToast("تم إنشاء حسابك بنجاح.");
      } else {
        $("#auth-message").textContent =
          "تم إرسال طلب التسجيل. تحقق من بريدك الإلكتروني لتأكيد الحساب إذا كان تأكيد البريد مفعّلًا.";
      }
    } else {
      result = await supabaseClient.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;

      renderUser(result.data.user);
      closeAuthModal();
      showToast("تم تسجيل الدخول بنجاح.");
    }
  } catch (error) {
    $("#auth-message").textContent =
      error.message || "تعذر إكمال العملية. تحقق من بياناتك وحاول مجددًا.";
  } finally {
    $("#auth-submit").disabled = false;
  }
});

$("#logout-btn").addEventListener("click", async () => {
  if (!supabaseClient) return;

  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    showToast("تعذر تسجيل الخروج. حاول مرة أخرى.");
    return;
  }

  renderUser(null);
  showToast("تم تسجيل الخروج.");
});

async function initializeAuth() {
  if (!supabaseClient) {
    renderUser(null);
    return;
  }

  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    $("#auth-notice").textContent = "تعذر التحقق من الجلسة. تحقق من إعدادات الحساب.";
    $("#auth-notice").classList.remove("hidden");
    renderUser(null);
    return;
  }

  renderUser(data.session?.user || null);

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    renderUser(session?.user || null);
  });
}

// Start the app
renderAllTasks();
renderHabits();
renderTasbeeh();
updateTimerDisplay();
startMemoryGame();
renderChallengeCards("weekly");
renderChallengeCards("monthly");
initializeAuth();
