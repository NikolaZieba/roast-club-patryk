const $ = selector => document.querySelector(selector);
const gate = $("#gate");
const app = $("#app");
let isAnon = true;
let isAdmin = false;

const stateKey = "roast-club-state";

function getState() {
  try {
    const saved = JSON.parse(localStorage.getItem(stateKey));
    if (saved && Array.isArray(saved.roasts)) return saved;
  } catch {}
  return {
    topic: "Co Nikola zabrałby na bezludną wyspę?",
    roasts: []
  };
}

function saveState(state) {
  localStorage.setItem(stateKey, JSON.stringify(state));
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function showModal(id) {
  $("#" + id).classList.remove("hidden");
}
function hideModal(id) {
  $("#" + id).classList.add("hidden");
}

$("#gate-form").addEventListener("submit", event => {
  event.preventDefault();
  if ($("#code").value.trim().toUpperCase() === "NIKOLA123") {
    sessionStorage.setItem("roast-club-unlocked", "true");
    gate.classList.add("hidden");
    app.classList.remove("hidden");
  } else {
    $("#code-error").textContent = "Błędny kod dostępu! Spróbuj ponownie.";
  }
});

if (sessionStorage.getItem("roast-club-unlocked") === "true") {
  gate.classList.add("hidden");
  app.classList.remove("hidden");
}

$("#logout-button").addEventListener("click", () => {
  sessionStorage.removeItem("roast-club-unlocked");
  app.classList.add("hidden");
  gate.classList.remove("hidden");
  $("#code").value = "";
  $("#code-error").textContent = "";
});

$("#rules-button").addEventListener("click", () => showModal("rules-modal"));
$("#admin-button").addEventListener("click", () => showModal("admin-modal"));
document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => hideModal(button.dataset.close));
});

$("#text").addEventListener("input", () => {
  $("#count").textContent = `${$("#text").value.length} / 240`;
});

$("#anon-mode").addEventListener("click", () => {
  isAnon = true;
  $("#anon-mode").classList.add("active");
  $("#name-mode").classList.remove("active");
  $("#name").classList.add("hidden");
});
$("#name-mode").addEventListener("click", () => {
  isAnon = false;
  $("#name-mode").classList.add("active");
  $("#anon-mode").classList.remove("active");
  $("#name").classList.remove("hidden");
  $("#name").focus();
});

async function loadTopic() {
  const state = getState();
  $("#topic").textContent = state.topic;
  $("#topic-input").value = state.topic;
}

async function loadRoasts() {
  const roasts = getState().roasts;
  const approved = roasts.filter(roast => roast.status === "approved");
  $("#approved-count").textContent = approved.length;

  if (!approved.length) {
    $("#board").innerHTML = '<div class="empty">Brak roastów na tablicy. Bądź pierwszy/a!</div>';
  } else {
    $("#board").innerHTML = approved.map(roast => `
      <article class="card">
        <div class="card-meta"><b>${escapeHtml(roast.name || "Anonim")}</b><span>·</span><span>${new Date(roast.createdAt).toLocaleDateString("pl-PL")}</span></div>
        <p>${escapeHtml(roast.text)}</p>
      </article>
    `).join("");
  }

  const pending = roasts.filter(roast => roast.status !== "approved");
  $("#pending-list").innerHTML = pending.length ? pending.map(roast => `
    <div class="admin-item">
      <div class="card-meta"><b>${escapeHtml(roast.name || "Anonim")}</b></div>
      <p>${escapeHtml(roast.text)}</p>
      <div class="admin-actions">
        <button class="small-button" data-action="approve" data-id="${roast.id}">✓ Akceptuj</button>
        <button class="small-button danger" data-action="delete" data-id="${roast.id}">✕ Usuń</button>
      </div>
    </div>
  `).join("") : '<div class="empty">Brak oczekujących roastów.</div>';

  $("#approved-list").innerHTML = approved.length ? approved.map(roast => `
    <div class="admin-item">
      <div class="card-meta"><b>${escapeHtml(roast.name || "Anonim")}</b></div>
      <p>${escapeHtml(roast.text)}</p>
      <button class="small-button danger" data-action="delete" data-id="${roast.id}">Usuń</button>
    </div>
  `).join("") : '<div class="empty">Tablica jest pusta.</div>';
}

$("#roast-form").addEventListener("submit", async event => {
  event.preventDefault();
  const submit = $("#submit");
  submit.disabled = true;
  try {
    const text = $("#text").value.trim();
    if (text.length < 3) throw new Error("Wpisz co najmniej 3 znaki.");
    const state = getState();
    state.roasts.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: isAnon ? "Anonim" : ($("#name").value.trim() || "Anonim"),
      text,
      status: "approved",
      createdAt: new Date().toISOString()
    });
    saveState(state);
    await loadRoasts();
    $("#text").value = "";
    $("#name").value = "";
    $("#count").textContent = "0 / 240";
    $("#feedback").textContent = "Twój roast został wysłany i czeka na akceptację! 🔥";
    $("#feedback").classList.remove("hidden");
    setTimeout(() => $("#feedback").classList.add("hidden"), 4000);
  } catch (error) {
    $("#feedback").textContent = error.message;
    $("#feedback").classList.remove("hidden");
  } finally {
    submit.disabled = false;
  }
});

$("#refresh").addEventListener("click", loadRoasts);

$("#pin-form").addEventListener("submit", event => {
  event.preventDefault();
  if ($("#pin").value.trim() === "1234") {
    isAdmin = true;
    $("#admin-login").classList.add("hidden");
    $("#admin-dashboard").classList.remove("hidden");
    loadRoasts();
  } else {
    $("#pin-error").textContent = "Błędny kod PIN!";
  }
});

document.querySelectorAll(".admin-tabs button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".admin-tabs button").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    const tab = button.dataset.tab;
    $("#pending-list").classList.toggle("hidden", tab !== "pending");
    $("#approved-list").classList.toggle("hidden", tab !== "approved");
    $("#topic-panel").classList.toggle("hidden", tab !== "topic");
  });
});

document.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button || !isAdmin) return;
  const action = button.dataset.action;
  const id = button.dataset.id;
  button.disabled = true;
  const state = getState();
  if (action === "approve") {
    state.roasts = state.roasts.map(roast =>
      roast.id === id ? { ...roast, status: "approved" } : roast
    );
  } else {
    state.roasts = state.roasts.filter(roast => roast.id !== id);
  }
  saveState(state);
  await loadRoasts();
});

$("#save-topic").addEventListener("click", async () => {
  const topic = $("#topic-input").value.trim();
  if (!topic) return;
  const state = getState();
  state.topic = topic;
  saveState(state);
  await loadTopic();
});

loadTopic();
loadRoasts();
