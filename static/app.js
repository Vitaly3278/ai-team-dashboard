const askBtn = document.getElementById("askBtn");
const stopBtn = document.getElementById("stopBtn");
const copyBtn = document.getElementById("copyBtn");
const questionInput = document.getElementById("question");
const answerEl = document.getElementById("answer");
const statusEl = document.getElementById("status");
const historyList = document.getElementById("historyList");
const presetsEl = document.getElementById("presets");
const metricTotalEl = document.getElementById("metricTotal");
const metricSuccessEl = document.getElementById("metricSuccess");
const metricAvgEl = document.getElementById("metricAvg");
const resetStatsBtn = document.getElementById("resetStatsBtn");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

const HISTORY_KEY = "team-brief-ai-history";
const MAX_HISTORY_ITEMS = 5;
const STATS_KEY = "team-brief-ai-stats";
const PRESET_QUESTIONS = [
  "Составь план релиза новой фичи на 7 дней с рисками и зависимостями.",
  "Сформируй краткое резюме встречи: решения, владельцы задач, сроки.",
  "Предложи приоритизацию задач спринта по Impact/Effort.",
  "Подготовь шаблон ежедневного async-статуса для команды.",
];
let typingTimer = null;
let activeController = null;

function formatMs(ms) {
  return `${Math.round(ms)} ms`;
}

function normalizeHistoryItem(item) {
  if (typeof item === "string") {
    return { question: item, answer: "" };
  }
  if (item && typeof item === "object" && typeof item.question === "string") {
    return {
      question: item.question,
      answer: typeof item.answer === "string" ? item.answer : "",
    };
  }
  return null;
}

function startTypingIndicator() {
  if (typingTimer) {
    clearInterval(typingTimer);
  }

  let dots = 0;
  const render = () => {
    dots = (dots % 3) + 1;
    const suffix = ".".repeat(dots);
    const text = `Печатает ответ${suffix}`;
    setStatus(text);
    answerEl.textContent = text;
  };

  render();
  typingTimer = setInterval(render, 420);
}

function stopTypingIndicator() {
  if (typingTimer) {
    clearInterval(typingTimer);
    typingTimer = null;
  }
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map(normalizeHistoryItem).filter(Boolean).slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

function saveHistory(items) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)));
}

function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    return raw ? JSON.parse(raw) : { total: 0, successful: 0, totalLatencyMs: 0 };
  } catch {
    return { total: 0, successful: 0, totalLatencyMs: 0 };
  }
}

function saveStats(stats) {
  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

function renderStats() {
  const stats = loadStats();
  const successRate = stats.total ? Math.round((stats.successful / stats.total) * 100) : 0;
  const avgLatency = stats.total ? stats.totalLatencyMs / stats.total : 0;

  metricTotalEl.textContent = String(stats.total);
  metricSuccessEl.textContent = `${successRate}%`;
  metricAvgEl.textContent = formatMs(avgLatency);
}

function updateStats(isSuccess, latencyMs) {
  const stats = loadStats();
  stats.total += 1;
  if (isSuccess) {
    stats.successful += 1;
  }
  stats.totalLatencyMs += latencyMs;
  saveStats(stats);
  renderStats();
}

function resetStats() {
  saveStats({ total: 0, successful: 0, totalLatencyMs: 0 });
  renderStats();
  setStatus("Статистика запросов сброшена.");
}

function clearHistory() {
  saveHistory([]);
  renderHistory();
  setStatus("Последние запросы очищены.");
}

function renderHistory() {
  const items = loadHistory();
  historyList.innerHTML = "";

  if (!items.length) {
    const empty = document.createElement("li");
    empty.textContent = "История пока пуста";
    historyList.appendChild(empty);
    return;
  }

  items.forEach((item) => {
    const li = document.createElement("li");
    const details = document.createElement("details");
    details.className = "history-entry";

    const summary = document.createElement("summary");
    summary.textContent = item.question;

    const answer = document.createElement("div");
    answer.className = "history-answer";
    answer.textContent = item.answer || "Ответ не сохранён для этой записи.";

    details.appendChild(summary);
    details.appendChild(answer);
    li.appendChild(details);
    historyList.appendChild(li);
  });
}

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("error", isError);
}

function renderPresets() {
  presetsEl.innerHTML = "";
  PRESET_QUESTIONS.forEach((prompt) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "preset-btn";
    button.textContent = prompt.slice(0, 48) + (prompt.length > 48 ? "..." : "");
    button.title = prompt;
    button.addEventListener("click", () => {
      questionInput.value = prompt;
      questionInput.focus();
      setStatus("Пресет вставлен. Нажмите «Спросить AI».");
    });
    presetsEl.appendChild(button);
  });
}

async function askAI() {
  const question = questionInput.value.trim();
  if (question.length < 3) {
    setStatus("Введите более подробный вопрос (минимум 3 символа).", true);
    return;
  }

  askBtn.disabled = true;
  stopBtn.disabled = false;
  copyBtn.disabled = true;
  startTypingIndicator();
  const startedAt = performance.now();
  activeController = new AbortController();

  try {
    const response = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
      signal: activeController.signal,
    });
    const data = await response.json();

    if (!response.ok || !data.ok) {
      throw new Error(data.error || "Ошибка при получении ответа.");
    }

    stopTypingIndicator();
    answerEl.textContent = data.answer;
    copyBtn.disabled = false;
    const elapsed = performance.now() - startedAt;
    setStatus(`Готово за ${formatMs(elapsed)}.`);
    updateStats(true, elapsed);

    const currentHistory = loadHistory();
    const updated = [
      { question, answer: data.answer },
      ...currentHistory.filter((item) => item.question !== question),
    ].slice(0, MAX_HISTORY_ITEMS);
    saveHistory(updated);
    renderHistory();
  } catch (error) {
    stopTypingIndicator();
    const elapsed = performance.now() - startedAt;
    if (error.name === "AbortError") {
      answerEl.textContent = "Запрос остановлен пользователем.";
      setStatus("Остановлено.");
    } else {
      answerEl.textContent = "Не удалось получить ответ.";
      setStatus(error.message || "Произошла ошибка.", true);
      updateStats(false, elapsed);
    }
  } finally {
    stopTypingIndicator();
    activeController = null;
    askBtn.disabled = false;
    stopBtn.disabled = true;
  }
}

function stopRequest() {
  if (!activeController) {
    return;
  }
  activeController.abort();
}

async function copyAnswer() {
  const text = answerEl.textContent.trim();
  if (!text || text === "Здесь появится ответ..." || text === "Не удалось получить ответ.") {
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    setStatus("Ответ скопирован в буфер.");
  } catch {
    setStatus("Не получилось скопировать ответ.", true);
  }
}

askBtn.addEventListener("click", askAI);
stopBtn.addEventListener("click", stopRequest);
copyBtn.addEventListener("click", copyAnswer);
resetStatsBtn.addEventListener("click", resetStats);
clearHistoryBtn.addEventListener("click", clearHistory);

renderPresets();
renderStats();
renderHistory();
