const ALL_QUESTIONS = window.QUIZ_QUESTIONS || [];
const STORAGE_KEY = "surgery_ch8_practice_v2";
const OLD_STORAGE_KEY = "surgery_ch8_practice_v1";

function readState(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}");
  } catch {
    return {};
  }
}

let state = readState(STORAGE_KEY);
state.selections = state.selections || {};
state.answers = state.answers || {};
state.wrongIds = Array.isArray(state.wrongIds) ? state.wrongIds : [];

if (!Object.keys(state.selections).length) {
  const oldState = readState(OLD_STORAGE_KEY);
  if (oldState.answers) {
    Object.entries(oldState.answers).forEach(([id, answer]) => {
      if (answer && Array.isArray(answer.selected)) {
        state.selections[id] = [...answer.selected];
        state.answers[id] = answer;
      }
    });
    state.wrongIds = Array.isArray(oldState.wrongIds) ? [...oldState.wrongIds] : [];
  }
}

let currentList = [...ALL_QUESTIONS];
let index = 0;

const $ = (id) => document.getElementById(id);

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function sameAnswer(left, right) {
  return [...left].sort().join(",") === [...right].sort().join(",");
}

function selectionFor(id) {
  return Array.isArray(state.selections[id]) ? state.selections[id] : [];
}

function buildList(mode, resetIndex = true) {
  if (mode === "random20") currentList = shuffle(ALL_QUESTIONS).slice(0, 20);
  else if (mode === "random50") currentList = shuffle(ALL_QUESTIONS).slice(0, 50);
  else if (mode === "wrong") currentList = ALL_QUESTIONS.filter((q) => state.wrongIds.includes(q.id));
  else currentList = [...ALL_QUESTIONS];

  if (resetIndex) index = 0;
  if (index >= currentList.length) index = Math.max(0, currentList.length - 1);
  render();
}

function toggleOption(question, key) {
  if (state.answers[question.id]) return;
  const current = selectionFor(question.id);
  const nextSelection = question.type === "multiple"
    ? (current.includes(key) ? current.filter((item) => item !== key) : [...current, key])
    : [key];

  if (nextSelection.length) state.selections[question.id] = nextSelection;
  else delete state.selections[question.id];
  save();
  render(false);
}

function retryOne(id) {
  delete state.answers[id];
  delete state.selections[id];
  state.wrongIds = state.wrongIds.filter((item) => item !== id);
  save();
  render(false);
}

function render(shouldScroll = true) {
  if (!currentList.length) {
    $("card").innerHTML = '<div class="empty">暂时没有错题。先完成一些练习并交卷吧。</div>';
    updateStats();
    updateSheet();
    return;
  }

  const question = currentList[index];
  const selected = selectionFor(question.id);
  const graded = state.answers[question.id];

  $("badge").textContent = `第 ${question.id} 题 · ${question.typeName}${question.type === "multiple" ? "（可多选）" : ""}`;
  $("question").textContent = question.question;
  $("options").innerHTML = "";

  question.options.forEach((option) => {
    const button = document.createElement("button");
    const key = document.createElement("span");
    const text = document.createElement("span");
    button.className = "option";
    button.type = "button";
    button.dataset.key = option.key;
    key.className = "key";
    key.textContent = option.key;
    text.textContent = option.text;
    button.append(key, text);

    if (selected.includes(option.key)) button.classList.add("selected");
    if (graded) {
      if (question.correct.includes(option.key)) button.classList.add("correct");
      if (selected.includes(option.key) && !question.correct.includes(option.key)) button.classList.add("wrong");
      button.disabled = true;
    } else {
      button.addEventListener("click", () => toggleOption(question, option.key));
    }
    $("options").appendChild(button);
  });

  const result = $("result");
  if (graded) {
    result.className = `result show ${graded.correct ? "ok" : "bad"}`;
    const message = graded.correct
      ? "回答正确。"
      : `回答错误。正确答案：${question.correct.join("、")}`;
    result.innerHTML = `<div>${message}</div><button class="retry-one" type="button" id="retryOne">重新作答此题</button>`;
    $("retryOne").addEventListener("click", () => retryOne(question.id));
  } else if (selected.length) {
    result.className = "result pending";
    result.textContent = "选择已自动保存。你可以继续答题，最后点击“随时交卷”统一判分。";
  } else {
    result.className = "result";
    result.textContent = "";
  }

  $("prev").disabled = index === 0;
  $("next").textContent = index === currentList.length - 1 ? "去交卷" : "下一题";
  updateStats();
  updateSheet();
  if (shouldScroll) window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateStats() {
  const ids = currentList.map((question) => question.id);
  const selectedCount = ids.filter((id) => selectionFor(id).length > 0).length;
  const gradedAnswers = ids.map((id) => state.answers[id]).filter(Boolean);
  const correct = gradedAnswers.filter((answer) => answer.correct).length;
  const wrong = gradedAnswers.length - correct;
  $("doneCount").textContent = selectedCount;
  $("correctCount").textContent = correct;
  $("wrongCount").textContent = wrong;
  $("scoreText").textContent = `已选择 ${selectedCount} 题 · 已判分 ${gradedAnswers.length} 题`;
  $("progressText").textContent = currentList.length ? `第 ${index + 1} / ${currentList.length} 题` : "0 题";
  const percent = currentList.length ? (selectedCount / currentList.length) * 100 : 0;
  $("progressBar").style.width = `${Math.min(100, percent)}%`;
}

function updateSheet() {
  const grid = $("grid");
  grid.innerHTML = "";
  currentList.forEach((question, itemIndex) => {
    const button = document.createElement("button");
    const answer = state.answers[question.id];
    button.className = "qnum";
    button.type = "button";
    button.textContent = itemIndex + 1;
    if (selectionFor(question.id).length) button.classList.add("done");
    if (answer?.correct) button.classList.add("correctq");
    if (answer && !answer.correct) button.classList.add("wrongq");
    if (itemIndex === index) button.classList.add("current");
    button.addEventListener("click", () => {
      index = itemIndex;
      $("modal").classList.remove("show");
      render();
    });
    grid.appendChild(button);
  });
}

function showSummary(correct, wrong, blank) {
  const answered = correct + wrong;
  const rate = answered ? Math.round((correct / answered) * 100) : 0;
  $("summaryScore").textContent = `${rate}%`;
  $("summaryCorrect").textContent = correct;
  $("summaryWrong").textContent = wrong;
  $("summaryBlank").textContent = blank;
  $("practiceWrong").disabled = wrong === 0;
  $("summaryModal").classList.add("show");
}

function submitAll() {
  if (!currentList.length) return;
  const answeredQuestions = currentList.filter((question) => selectionFor(question.id).length > 0);
  const blank = currentList.length - answeredQuestions.length;

  if (!answeredQuestions.length) {
    alert("你还没有选择答案，请先完成至少 1 题。");
    return;
  }

  if (blank > 0 && !confirm(`本轮已答 ${answeredQuestions.length} 题，还有 ${blank} 题未答。现在交卷并检测已答题目吗？`)) return;

  let correct = 0;
  let wrong = 0;
  answeredQuestions.forEach((question) => {
    const selected = selectionFor(question.id);
    const isCorrect = sameAnswer(selected, question.correct);
    state.answers[question.id] = { selected: [...selected], correct: isCorrect };
    if (isCorrect) {
      correct += 1;
      state.wrongIds = state.wrongIds.filter((id) => id !== question.id);
    } else {
      wrong += 1;
      if (!state.wrongIds.includes(question.id)) state.wrongIds.push(question.id);
    }
  });
  state.lastSubmission = { at: Date.now(), correct, wrong, blank };
  save();
  render(false);
  showSummary(correct, wrong, blank);
}

$("prev").addEventListener("click", () => {
  if (index > 0) {
    index -= 1;
    render();
  }
});

$("next").addEventListener("click", () => {
  if (index < currentList.length - 1) {
    index += 1;
    render();
  } else {
    submitAll();
  }
});

$("submitAll").addEventListener("click", submitAll);
$("mode").addEventListener("change", (event) => buildList(event.target.value));
$("restart").addEventListener("click", () => {
  const mode = $("mode").value;
  const ids = currentList.map((question) => question.id);
  if (!ids.length) return;
  if (!confirm("重新开始会清除当前练习中的选择和判分记录。确定继续吗？")) return;
  ids.forEach((id) => {
    delete state.selections[id];
    delete state.answers[id];
  });
  state.wrongIds = state.wrongIds.filter((id) => !ids.includes(id));
  save();
  buildList(mode);
});

$("sheet").addEventListener("click", () => {
  updateSheet();
  $("modal").classList.add("show");
});
$("closeModal").addEventListener("click", () => $("modal").classList.remove("show"));
$("modal").addEventListener("click", (event) => {
  if (event.target === $("modal")) $("modal").classList.remove("show");
});
$("closeSummary").addEventListener("click", () => $("summaryModal").classList.remove("show"));
$("summaryModal").addEventListener("click", (event) => {
  if (event.target === $("summaryModal")) $("summaryModal").classList.remove("show");
});
$("practiceWrong").addEventListener("click", () => {
  $("summaryModal").classList.remove("show");
  $("mode").value = "wrong";
  buildList("wrong");
});

save();
buildList("all");
