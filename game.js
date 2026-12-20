/* ==========================================================================
   POHÁDKOVÁ VÝPRAVA SYSLA SNÍLKA – Vyjmenovaná slova po S
   Hlavní hra (4. třída) + Lehčí verze (3. třída)
   ========================================================================== */

// Zde později vlož URL nového Google Apps Scriptu pro hru po S (napojené na tabulku / e-shop)
const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbwBwg2CtPxFq96PVshc6WKBbjFENt6ezbLDys1ENKrdLiVdunr5YVYDbZRTkGBXigHnFA/exec";

const stationCodes = { 1: "4", 2: "8", 3: "2", 4: "6", 5: "1" };
const FINAL_CODE = "48261";

const state = {
  playerName: "Poutník",
  classCode: "",
  mode: "standard", // 'standard' | 'easy'
  completed: { 1: false, 2: false, 3: false, 4: false, 5: false },
  currentStation: 0,
  currentHint:
    "Klikni na některé z 5 míst na mapě údolí. Za každý splněný úkol získáš číslici kódu ke kouzelné truhle!",
  hasAttemptedCurrent: false,
  soundOn: false,
  startTime: null,
  mistakes: 0,
  mistakesByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  mistakeDetails: [],
  hintsUsed: 0,
  hintsByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
};

function getModeLabel(mode) {
  return mode === "easy" ? "3. třída (Lehčí) - S" : "4. třída (Plná) - S";
}

/* === POČÍTADLO === */
function loadTotalPlays() {
  if (!GOOGLE_SHEET_URL) return;
  fetch(`${GOOGLE_SHEET_URL}?action=stats`)
    .then((r) => r.json())
    .then((data) => {
      const el = document.getElementById("hub-total-plays");
      if (el && data && data.ok) {
        el.textContent = `🦉 Celkem výprav: ${data.totalPlays}`;
      }
    })
    .catch(() => {});
}

function trackGamePlay(modeName) {
  const storageKey = "sysel_s_play_count";
  const currentCount = Number(localStorage.getItem(storageKey) || "0") + 1;
  localStorage.setItem(storageKey, String(currentCount));

  if (!GOOGLE_SHEET_URL) return;
  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "start_game",
      date: new Date().toISOString(),
      name: state.playerName,
      code: state.classCode,
      modeLabel: getModeLabel(modeName),
    }),
  }).catch(() => {});
}

function getElapsedFormatted() {
  if (!state.startTime) return "0:00";
  const totalSec = Math.max(
    0,
    Math.floor((Date.now() - state.startTime) / 1000),
  );
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/* === ZVUKY === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTone(freq, type = "sine", duration = 0.18) {
  if (!state.soundOn) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioCtx.currentTime + duration,
  );
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}
function playSuccess() {
  playTone(523.25, "triangle", 0.14);
  setTimeout(() => playTone(659.25, "triangle", 0.14), 120);
  setTimeout(() => playTone(783.99, "triangle", 0.25), 240);
}
function playError() {
  playTone(190, "sawtooth", 0.25);
}
function toggleSound() {
  state.soundOn = !state.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = state.soundOn ? "🔊" : "🔇";
}

function recordMistake(stationId, stationName, detail) {
  state.mistakes++;
  if (stationId >= 1 && stationId <= 5) {
    state.mistakesByStation[stationId] =
      (state.mistakesByStation[stationId] || 0) + 1;
  }
  const entry = `${stationName}: ${detail}`;
  if (!state.mistakeDetails.includes(entry)) state.mistakeDetails.push(entry);
}

/* === PŘIHLÁŠENÍ KÓDEM (PŘIPRAVENO NA E-SHOP) === */
async function verifyCodeAndOpenHub() {
  const nameInput = document.getElementById("player-name").value.trim();
  const codeInput = document
    .getElementById("class-code")
    .value.trim()
    .toUpperCase();
  const errEl = document.getElementById("login-error");

  if (!codeInput) {
    if (errEl) {
      errEl.textContent =
        "Zadej prosím přístupový kód od paní učitelky nebo z e-mailu.";
      errEl.classList.remove("hidden");
    }
    return;
  }

  if (errEl) {
    errEl.textContent = "Ověřuji kouzelný kód...";
    errEl.classList.remove("hidden");
  }

  try {
    const res = await fetch(
      `${GOOGLE_SHEET_URL}?action=check&code=${encodeURIComponent(codeInput)}`,
    );
    const data = await res.json();

    if (!data.valid) {
      if (errEl) {
        errEl.textContent =
          data.message || "Neplatný přístupový kód. Zkontroluj překlepy.";
        errEl.classList.remove("hidden");
      }
      return;
    }

    if (errEl) errEl.classList.add("hidden");
    state.playerName = nameInput || data.name || "Poutník";
    state.classCode = codeInput;

    sessionStorage.setItem(
      "sysel_s_auth",
      JSON.stringify({
        playerName: state.playerName,
        classCode: state.classCode,
      }),
    );

    openHubScreen();
  } catch (err) {
    if (errEl) {
      errEl.textContent =
        "Nepodařilo se spojit se serverem pro ověření kódu. Zkus to prosím znovu.";
      errEl.classList.remove("hidden");
    }
  }
}

function openHubScreen() {
  document.getElementById("screen-login").classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("guide-widget")?.classList.add("hidden");
  document.getElementById("hub-floating-btn")?.classList.add("hidden");

  const hubBadge = document.getElementById("hub-user-badge");
  if (hubBadge)
    hubBadge.textContent = `🦉 ${state.playerName} • Kód: ${state.classCode}`;

  document.getElementById("screen-hub").classList.remove("hidden");
  loadTotalPlays();
}

function logoutToLogin() {
  sessionStorage.removeItem("sysel_s_auth");
  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("screen-login").classList.remove("hidden");
}

function resetGameProgress() {
  state.completed = { 1: false, 2: false, 3: false, 4: false, 5: false };
  state.currentStation = 0;
  state.startTime = Date.now();
  state.mistakes = 0;
  state.mistakesByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  state.mistakeDetails = [];
  state.hintsUsed = 0;
  state.hintsByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    if (pin) {
      pin.classList.remove("done");
      pin.querySelector(".pin-check")?.classList.add("hidden");
    }
    const digitEl = document.getElementById(`digit-${i}`);
    if (digitEl) {
      digitEl.textContent = "?";
      digitEl.classList.remove("unlocked");
    }
  }
  const chestPin = document.getElementById("pin-chest");
  if (chestPin) {
    chestPin.classList.add("locked");
    chestPin.classList.remove("ready");
  }
}

function launchEscapeGame(mode = "standard") {
  state.mode = mode;
  resetGameProgress();
  trackGamePlay(mode);

  const badge = document.getElementById("player-badge");
  if (badge)
    badge.textContent = `${state.playerName} (${mode === "easy" ? "3. tř." : "4. tř."})`;
  const soundBtn = document.getElementById("btn-sound");
  if (soundBtn) soundBtn.textContent = state.soundOn ? "🔊" : "🔇";

  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("top-bar").classList.remove("hidden");
  document.getElementById("hub-floating-btn")?.classList.remove("hidden");

  showMap();
  playSuccess();
}

function confirmLeaveGame() {
  document.getElementById("modal-leave-game")?.classList.remove("hidden");
}
function closeLeaveModal() {
  document.getElementById("modal-leave-game")?.classList.add("hidden");
}
function goToHubNow() {
  closeLeaveModal();
  resetGameProgress();
  openHubScreen();
}

/* === MAPA A STANOVIŠTĚ === */
function showMap() {
  state.currentStation = 0;
  state.hasAttemptedCurrent = true;
  state.currentHint =
    "Klikni na některé z 5 míst na mapě údolí. Za každý splněný úkol se ti nahoře odemkne jedna číslice kódu ke kouzelné truhle!";
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("screen-map").classList.remove("hidden");
  document.getElementById("guide-widget")?.classList.remove("hidden");
  document.getElementById("guide-bubble")?.classList.add("hidden");
  document.getElementById("btn-back-map")?.classList.add("invisible-slot");

  let count = 0;
  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    const digitEl = document.getElementById(`digit-${i}`);
    if (state.completed[i]) {
      count++;
      if (pin) {
        pin.classList.add("done");
        pin.querySelector(".pin-check")?.classList.remove("hidden");
      }
      if (digitEl) {
        digitEl.textContent = stationCodes[i];
        digitEl.classList.add("unlocked");
      }
    }
  }

  const chestPin = document.getElementById("pin-chest");
  const chestLabel = document.getElementById("chest-label");
  if (count === 5) {
    chestPin?.classList.remove("locked");
    chestPin?.classList.add("ready");
    if (chestLabel) chestLabel.textContent = "🔓 Odemknout truhlu! (5/5)";
    state.currentHint =
      "Húú! Máš všech 5 číslic kódu (4-8-2-6-1). Klikni na kouzelnou truhlu na kopci a odemkni ji!";
  } else {
    if (chestLabel) chestLabel.textContent = `🔒 Kouzelná truhla (${count}/5)`;
  }
}

function completeStation(id) {
  state.completed[id] = true;
  const digitEl = document.getElementById(`digit-${id}`);
  if (digitEl) {
    digitEl.textContent = stationCodes[id];
    digitEl.classList.add("unlocked");
  }
  playSuccess();

  const box = document.getElementById("station-feedback");
  if (!box) return;
  box.innerHTML = `
    <div>🎉 Skvělá práce! Získal jsi číslici <strong>${stationCodes[id]}</strong> do kódu ke kouzelné truhle!</div>
    <button class="btn-primary" style="margin-top: 10px;" onclick="showMap()">Zpět na mapu údolí 🌲</button>
  `;
  box.className = "feedback-box ok";
  box.classList.remove("hidden");
}

function showFeedback(text, isOk) {
  const box = document.getElementById("station-feedback");
  if (!box) return;
  box.textContent = text;
  box.className = "feedback-box " + (isOk ? "ok" : "err");
  box.classList.remove("hidden");
}

const stationConfigs = {
  1: {
    title: "1. Lesní lukostřelba",
    desc: "Namiř na správný dřevěný terč a tref slovo, které patří do věty!",
    bg: "images/stanoviste-1.jpg",
  },
  2: {
    title: "2. Sýrová spižírna",
    desc: "Roztřiď zásoby do správných košů! Chytáky s měkkým I/Í odlož bokem.",
    bg: "images/stanoviste-1.jpg",
  },
  3: {
    title: "3. Smrkové bludiště",
    desc: "Najdi cestu ven z lesa! Vyber vždy pravopisně správnou větu.",
    bg: "images/stanoviste-1.jpg",
  },
  4: {
    title: "4. Sýkorkův svitek",
    desc: "Najdi všechny pravopisné chyby na starém svitku, klikni na ně a zkontroluj je!",
    bg: "images/stanoviste-1.jpg",
  },
  5: {
    title: "5. Kouzelná váha sovy Sáry",
    desc: "Vyřeš hádanky a polož na misku váhy správný pytlík se slovem po S!",
    bg: "images/stanoviste-1.jpg",
  },
};

function openStation(id) {
  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) {
    if (id === 2) guideWidget.classList.add("hidden");
    else guideWidget.classList.remove("hidden");
  }
  document.getElementById("guide-bubble")?.classList.add("hidden");
  document.getElementById("btn-back-map")?.classList.remove("invisible-slot");

  state.currentStation = id;
  state.hasAttemptedCurrent = false;
  const cfg = stationConfigs[id];
  if (!cfg) return;

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");
  document.getElementById("station-title").textContent = cfg.title;
  document.getElementById("station-desc").textContent = cfg.desc;
  document.getElementById("station-bg").style.backgroundImage =
    `url('images/stanoviste-${id}.jpg')`;
  const body = document.getElementById("station-body");
  body.innerHTML = "";
  if (id === 1) renderArchery(body);
  if (id === 2) renderPantry(body);
  if (id === 3) renderForestMaze(body);
  if (id === 4) renderScroll(body);
  if (id === 5) renderMagicScale(body);
}

/* === 1. LESNÍ LUKOSTŘELBA (8 lehčí / 12 plná) === */
function renderArchery(container) {
  const allQuestions = [
    {
      sentence: "Na talíři nám ráno voněl čerstvý ___ chléb.",
      options: ["sýrový", "sírový"],
      correct: "sýrový",
      hint: "Od slova SÝR (mléčný výrobek) → tvrdé Ý.",
    },
    {
      sentence: "Ve zkumavce cítil chemik štiplavý ___ zápach.",
      options: ["sýrový", "sírový"],
      correct: "sírový",
      hint: "Od slova SÍRA (chemický prvek) → měkké Í.",
    },
    {
      sentence: "Můj malý ___ si nejraději hraje s dřevěným vláčkem.",
      options: ["syn", "sin"],
      correct: "syn",
      hint: "„Syn“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      sentence: "V lese pod starým dubem vykukoval malý ___.",
      options: ["sysel", "sisel"],
      correct: "sysel",
      hint: "„Sysel“ (hlodavec) je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      sentence: "Obuvník musí pevně ___ roztrženou podrážku boty.",
      options: ["sešít", "sešýt"],
      correct: "sešít",
      hint: "„Sešít“ není vyjmenované slovo po S → měkké Í.",
    },
    {
      sentence: "Kdo je po dobrém obědě ___ , nemá už hlad.",
      options: ["sytý", "sitý"],
      correct: "sytý",
      hint: "„Sytý“ (nasycený) je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      sentence: "V pokoji se ozývalo hlasité hadí ___.",
      options: ["syčení", "sičení"],
      correct: "syčení",
      hint: "„Syčet“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      sentence: "V okně seděl krásný barevný ___ a díval se do zahrady.",
      options: ["sýček", "síček"],
      correct: "sýček",
      hint: "„Sýček“ (malá sova) je vyjmenované slovo po S → tvrdé Ý.",
    },
    {
      sentence: "Máma vzala jemné ___ a prosela hladkou mouku.",
      options: ["sýto", "síto"],
      correct: "síto",
      hint: "„Síto“ (na prosévání mouky) není vyjmenované slovo → měkké Í.",
    },
    {
      sentence: "Na střeše babiččiny chalupy ___ malá mokrá sova.",
      options: ["usychala", "usichala"],
      correct: "usychala",
      hint: "„Usychat“ (od SÝT / SÝT? ne, od SYCHRAVÝ/USYCHAT – tvrdé Y!).",
    },
    {
      sentence: "Venku foukal studený vítr, bylo opravdu ___ počasí.",
      options: ["sychravé", "sichravé"],
      correct: "sychravé",
      hint: "„Sychravý“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      sentence: "Kovář potřebuje ke své práci hodně ___.",
      options: ["sýly", "síly"],
      correct: "síly",
      hint: "„Síla“ není vyjmenované slovo po S → měkké Í.",
    },
  ];
  const questions =
    state.mode === "easy" ? allQuestions.slice(0, 8) : allQuestions;
  let idx = 0,
    answered = false;

  function draw() {
    const q = questions[idx];
    state.currentHint = q.hint;
    state.hasAttemptedCurrent = false;
    answered = false;

    container.innerHTML = `
      <div class="archery-arena">
        <div class="archery-sentence-card">
          <div class="step-counter">Výstřel ${idx + 1} z ${questions.length}</div>
          <div id="archery-sentence-text">${q.sentence}</div>
        </div>
        <div class="targets-row">
          ${q.options
            .map(
              (opt) => `
            <button class="wood-target-btn" data-val="${opt}">
              <span class="target-word">${opt}</span>
              <span class="target-sub">🏹 Vystřelit šíp</span>
            </button>`,
            )
            .join("")}
        </div>
        <div id="archery-next-wrap" style="text-align:center; margin-top: 8px;" class="hidden"></div>
      </div>`;

    container.querySelectorAll(".wood-target-btn").forEach((btn) => {
      btn.onclick = () => {
        if (answered) return;
        if (btn.dataset.val === q.correct) {
          answered = true;
          playSuccess();
          document.getElementById("archery-sentence-text").innerHTML =
            q.sentence.replace(
              "___",
              `<span class="filled-word">${q.correct}</span>`,
            );
          container.querySelectorAll(".wood-target-btn").forEach((b) => {
            b.disabled = true;
            if (b.dataset.val === q.correct) b.classList.add("ans-correct");
          });
          showFeedback(`✅ Přímý zásah! ${q.hint}`, true);
          if (idx + 1 < questions.length) {
            const nextWrap = document.getElementById("archery-next-wrap");
            nextWrap.classList.remove("hidden");
            nextWrap.innerHTML = `<button class="btn-primary" id="btn-arch-next">Další terč (${idx + 2}/${questions.length}) ➡</button>`;
            document.getElementById("btn-arch-next").onclick = () => {
              idx++;
              document
                .getElementById("station-feedback")
                ?.classList.add("hidden");
              draw();
            };
          } else {
            completeStation(1);
          }
        } else {
          state.hasAttemptedCurrent = true;
          recordMistake(
            1,
            "1. Lesní lukostřelba",
            `ve větě „${q.sentence}“ patří „${q.correct}“`,
          );
          playError();
          btn.classList.add("ans-wrong");
          setTimeout(() => btn.classList.remove("ans-wrong"), 450);
          showFeedback(
            "Šíp minul terč! Zkus druhý (nebo klikni na sovu Sáru).",
            false,
          );
        }
      };
    });
  }
  draw();
}

/* === 2. SÝROVÁ SPIŽÍRNA (TŘÍDĚNÍ DO 5 KOŠŮ + CHYTÁKY) === */
function renderPantry(container) {
  const easyRounds = [
    {
      title: "Lehčí verze: 5 košů + 2 chytáky",
      chests: [
        { id: "SYN", title: "1. SYN", items: [] },
        { id: "SYTY", title: "2. SYTÝ", items: [] },
        { id: "SYR", title: "3. SÝR", items: [] },
        { id: "SYSEL", title: "4. SYSEL", items: [] },
        { id: "SYCEK", title: "5. SÝČEK", items: [] },
      ],
      words: [
        { text: "synovec", target: "SYN" },
        { text: "synek", target: "SYN" },
        { text: "sytost", target: "SYTY" },
        { text: "nasycený", target: "SYTY" },
        { text: "sýrový", target: "SYR" },
        { text: "sýrárna", target: "SYR" },
        { text: "syslí", target: "SYSEL" },
        { text: "sýčkovat", target: "SYCEK" },
        { text: "síto", target: "TRAP" },
        { text: "síla", target: "TRAP" },
      ],
    },
  ];
  const standardRounds = [
    {
      title: "1. část: První pětice vyjmenovaných slov po S",
      chests: [
        { id: "SYN", title: "1. SYN", items: [] },
        { id: "SYTY", title: "2. SYTÝ", items: [] },
        { id: "SYR", title: "3. SÝR", items: [] },
        { id: "SYSEL", title: "4. SYSEL", items: [] },
        { id: "SYCEK", title: "5. SÝČEK", items: [] },
      ],
      words: [
        { text: "synovec", target: "SYN" },
        { text: "synek", target: "SYN" },
        { text: "sytost", target: "SYTY" },
        { text: "nasycený", target: "SYTY" },
        { text: "sýrový", target: "SYR" },
        { text: "sýrárna", target: "SYR" },
        { text: "syslí", target: "SYSEL" },
        { text: "syslík", target: "SYSEL" },
        { text: "sýčkovat", target: "SYCEK" },
        { text: "sýčkův", target: "SYCEK" },
        { text: "síto", target: "TRAP" },
        { text: "síla", target: "TRAP" },
        { text: "sítko", target: "TRAP" },
      ],
    },
    {
      title: "2. část: Druhá pětice slov po S",
      chests: [
        { id: "SYCET", title: "1. SYČET", items: [] },
        { id: "SYPAT", title: "2. SYPAT", items: [] },
        { id: "SYROVY", title: "3. SYROVÝ", items: [] },
        { id: "SYCHRAVY", title: "4. SYCHRAVÝ", items: [] },
        { id: "USYCHAT", title: "5. USYCHAT", items: [] },
      ],
      words: [
        { text: "zasyčet", target: "SYCET" },
        { text: "sykot", target: "SYCET" },
        { text: "nasypat", target: "SYPAT" },
        { text: "sypký", target: "SYPAT" },
        { text: "syrovinka", target: "SYROVY" },
        { text: "syrovátka", target: "SYROVY" },
        { text: "sychravo", target: "SYCHRAVY" },
        { text: "vysychat", target: "USYCHAT" },
        { text: "osychat", target: "USYCHAT" },
        { text: "síra", target: "TRAP" },
        { text: "sírka", target: "TRAP" },
        { text: "sešít", target: "TRAP" },
      ],
    },
  ];
  const rounds = state.mode === "easy" ? easyRounds : standardRounds;
  rounds.forEach((r) => r.words.sort(() => Math.random() - 0.5));

  let roundIdx = 0,
    trapItems = [],
    selectedWordIdx = null;

  function handlePlace(wordIdx, targetId) {
    const r = rounds[roundIdx];
    const word = r.words[wordIdx];
    if (!word || word.done) return;

    if (word.target === targetId) {
      word.done = true;
      selectedWordIdx = null;
      if (targetId === "TRAP") trapItems.push(word.text);
      else r.chests.find((c) => c.id === targetId)?.items.push(word.text);
      playSuccess();

      if (r.words.every((w) => w.done)) {
        roundIdx++;
        if (roundIdx < rounds.length) {
          trapItems = [];
          draw();
          showFeedback(
            "Skvěle! První pětice košů je plná. Teď druhá část!",
            true,
          );
        } else {
          container.innerHTML = `<div class="archery-sentence-card">Výborně! Roztřídil jsi všechny zásoby ve spižírně!</div>`;
          completeStation(2);
        }
      } else {
        draw();
        showFeedback(
          `✅ Správně! Kartička „${word.text}“ je na svém místě.`,
          true,
        );
      }
    } else {
      recordMistake(
        2,
        "2. Sýrová spižírna",
        `slovo „${word.text}“ nepatří do zvoleného koše`,
      );
      playError();
      showFeedback(
        word.target === "TRAP"
          ? `❌ Chyták! „${word.text}“ je slovo s měkkým I/Í – dej ho bokem!`
          : `❌ Slovo „${word.text}“ do tohoto koše nepatří.`,
        false,
      );
    }
  }

  function draw() {
    const r = rounds[roundIdx];
    const remaining = r.words.filter((w) => !w.done).length;
    container.innerHTML = `
      <div style="text-align:center; margin-bottom:8px;">
        <span class="step-counter">Kolo ${roundIdx + 1}/${rounds.length} (${r.title}) • Zbývá: ${remaining}</span>
      </div>
      <div class="drag-words-pool">
        ${r.words.map((w, i) => (w.done ? "" : `<div class="drag-card ${selectedWordIdx === i ? "selected-card" : ""}" draggable="true" data-i="${i}">🧀 ${w.text}</div>`)).join("")}
      </div>
      <div class="five-chests-row">
        ${r.chests.map((c) => `<div class="chest-dropzone chest-mini" data-target="${c.id}"><div class="chest-emoji-icon">🧺</div><h4>${c.title}</h4><div class="chest-items">${c.items.map((t) => `<span class="sorted-badge">${t}</span>`).join("")}</div></div>`).join("")}
      </div>
      <div class="chest-dropzone trap-zone" data-target="TRAP">
        <div class="trap-header">🚫 <strong>Chytáky (nepříbuzná slova s I / Í)</strong> – odlož sem</div>
        <div class="chest-items">${trapItems.map((t) => `<span class="trap-badge">${t}</span>`).join("")}</div>
      </div>`;

    container.querySelectorAll(".drag-card").forEach((card) => {
      const idx = Number(card.dataset.i);
      card.addEventListener("click", () => {
        selectedWordIdx = selectedWordIdx === idx ? null : idx;
        draw();
      });
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", String(idx));
      });
    });

    container.querySelectorAll(".chest-dropzone").forEach((zone) => {
      zone.addEventListener("click", () => {
        if (selectedWordIdx !== null)
          handlePlace(selectedWordIdx, zone.dataset.target);
      });
      zone.addEventListener("dragover", (e) => {
        e.preventDefault();
        zone.classList.add("drag-over");
      });
      zone.addEventListener("dragleave", () =>
        zone.classList.remove("drag-over"),
      );
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("drag-over");
        handlePlace(
          Number(e.dataTransfer.getData("text/plain")),
          zone.dataset.target,
        );
      });
    });
  }
  draw();
}

/* === 3. SMRKOVÉ BLUDIŠTĚ (15 KROKŮ) === */
function renderForestMaze(container) {
  // 16 souřadnic = start + 15 kroků (mřížka 10 sloupců × 6 řádků)
  const fullPathCoords = [
    [0, 1],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 3],
    [2, 4],
    [3, 4],
    [4, 4],
    [4, 3],
    [4, 2],
    [5, 2],
    [6, 2],
    [6, 3],
    [7, 3],
    [8, 3],
    [9, 3],
  ];

  const allSteps = [
    {
      prompt: "1. Kudy vede cesta? Vyber správnou větu:",
      good: {
        label: "Na louce se vyhříval malý sysel.",
        hint: "„sysel“ je vyjmenované slovo po S → tvrdé Y.",
      },
      bad: {
        label: "Pod stromem běhal rychlý sisel.",
        hint: "Chyba! „sysel“ má tvrdé Y.",
      },
    },
    {
      prompt: "2. Která věta je bez chyby?",
      good: {
        label: "Maminka koupila v obchodě tvrdý sýr.",
        hint: "„sýr“ je vyjmenované slovo po S → tvrdé Ý.",
      },
      bad: {
        label: "Na stole ležel chutný sír.",
        hint: "Chyba! Mléčný „sýr“ má tvrdé Ý.",
      },
    },
    {
      prompt: "3. Který rozcestník je správně?",
      good: {
        label: "Král byl hrdý na svého odvážného syna.",
        hint: "„syn“ je vyjmenované slovo po S → tvrdé Y.",
      },
      bad: {
        label: "V pohádce zachránil království mladší sin.",
        hint: "Chyba! „syn“ má tvrdé Y.",
      },
    },
    {
      prompt: "4. Dávej pozor na chytáky!",
      good: {
        label: "Kuchař proséval mouku přes jemné síto.",
        hint: "„síto“ není vyjmenované slovo → měkké Í.",
      },
      bad: {
        label: "V kuchyni viselo staré dřevěné sýto.",
        hint: "Chyba! „síto“ není vyjmenované slovo → měkké Í.",
      },
    },
    {
      prompt: "5. Pokračuj správným směrem:",
      good: {
        label: "Z trávy se ozvalo tiché zasyčení zmije.",
        hint: "„syčet“ je vyjmenované slovo po S → tvrdé Y.",
      },
      bad: {
        label: "Husy začaly hlasitě sičet.",
        hint: "Chyba! „syčet“ má tvrdé Y.",
      },
    },
    {
      prompt: "6. Která věta je napsaná správně?",
      good: {
        label: "Po dlouhém dešti bylo venku sychravé ráno.",
        hint: "„sychravý“ je vyjmenované slovo po S → tvrdé Y.",
      },
      bad: {
        label: "Na podzim bývá často sichravé počasí.",
        hint: "Chyba! „sychravý“ má tvrdé Y.",
      },
    },
    {
      prompt: "7. Kterou cestou vyjdeme z lesa?",
      good: {
        label: "Malá kytička bez vody brzy usychá.",
        hint: "„usychat“ je vyjmenované slovo po S → tvrdé Y.",
      },
      bad: {
        label: "Prádlo na slunci pomalu usichá.",
        hint: "Chyba! „usychat“ má tvrdé Y.",
      },
    },
    {
      prompt: "8. Drž se správné stezky!",
      good: {
        label: "Silák zvedl těžký kámen vší silou.",
        hint: "„síla“ není vyjmenované slovo → měkké Í.",
      },
      bad: {
        label: "Na zvednutí kmene neměl dost sýly.",
        hint: "Chyba! „síla“ má měkké Í.",
      },
    },
    {
      prompt: "9. Která věta má správný pravopis?",
      good: {
        label: "Po vydatné polévce už jsem úplně sytý.",
        hint: "„sytý“ (nasycený) je vyjmenované slovo po S → tvrdé Y.",
      },
      bad: {
        label: "Vlk po obědě nebyl ani trochu sitý.",
        hint: "Chyba! „sytý“ má tvrdé Y.",
      },
    },
    {
      prompt: "10. Pozor na houkajícího ptáka:",
      good: {
        label: "Na staré lípě v noci houkal malý sýček.",
        hint: "„sýček“ (malá sova) je vyjmenované slovo po S → tvrdé Ý.",
      },
      bad: {
        label: "Ze střechy se ozýval síček.",
        hint: "Chyba! „sýček“ má tvrdé Ý.",
      },
    },
    {
      prompt: "11. Která věta je v pořádku?",
      good: {
        label: "V zimě musíme ptáčkům nasypat do krmítka.",
        hint: "„sypat“ je vyjmenované slovo po S → tvrdé Y.",
      },
      bad: {
        label: "Děti začaly na chodník sipat písek.",
        hint: "Chyba! „sypat“ má tvrdé Y.",
      },
    },
    {
      prompt: "12. Rozliš správně význam slova!",
      good: {
        label: "Králík rád chroupe syrovou mrkev.",
        hint: "„syrový“ (nevařený) je vyjmenované slovo po S → tvrdé Y.",
      },
      bad: {
        label: "Na pánvi zbylo ještě sirové těsto.",
        hint: "Chyba! Nevařený = „syrový“ s tvrdým Y.",
      },
    },
    {
      prompt: "13. Chyták se sírou!",
      good: {
        label: "Chemik cítil ze zkumavky štiplavou síru.",
        hint: "„síra“ není vyjmenované slovo po S → měkké Í.",
      },
      bad: {
        label: "Zápalky obsahují žlutou sýru.",
        hint: "Chyba! Chemický prvek „síra“ má měkké Í.",
      },
    },
    {
      prompt: "14. Předposlední rozcestí:",
      good: {
        label: "Babička musela tatínkovi sešít roztržený rukáv.",
        hint: "„sešít“ není vyjmenované slovo po S → měkké Í.",
      },
      bad: {
        label: "Švadlena slíbila tu díru rychle sešýt.",
        hint: "Chyba! „sešít“ má měkké Í.",
      },
    },
    {
      prompt: "15. Závěrečný krok z bludiště!",
      good: {
        label: "V létě nám po bouřce brzy vysychají louže.",
        hint: "„vysychat“ je příbuzné k „usychat“ → tvrdé Y.",
      },
      bad: {
        label: "Na horkém slunci rychle visichá tráva.",
        hint: "Chyba! „vysychat“ má tvrdé Y.",
      },
    },
  ];

  const isEasy = state.mode === "easy";
  // Pro 3. třídu (easy) dáme 10 kroků, pro 4. třídu (standard) všech 15
  const steps = isEasy ? allSteps.slice(0, 10) : allSteps;
  const pathCoords = fullPathCoords.slice(0, steps.length + 1);
  let stepIdx = 0,
    swapOrder = false;

  function renderSvgMaze(cur) {
    const cols = 10,
      rows = 6,
      cell = 38,
      pad = 10;
    const w = cols * cell + pad * 2,
      h = rows * cell + pad * 2;
    const isPath = (c, r) =>
      pathCoords.some(([pc, pr]) => pc === c && pr === r);
    const isVisited = (c, r) =>
      pathCoords.slice(0, cur + 1).some(([pc, pr]) => pc === c && pr === r);
    let cells = "";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * cell,
          y = pad + r * cell;
        if (!isPath(c, r)) {
          cells += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="7" fill="#14532d" stroke="#052e16" stroke-width="1.5" />
          <text x="${x + cell / 2}" y="${y + cell / 2 + 5}" text-anchor="middle" font-size="14">🌲</text>`;
        } else {
          const v = isVisited(c, r);
          cells += `<rect x="${x + 3}" y="${y + 3}" width="${cell - 6}" height="${cell - 6}" rx="8" fill="${v ? "#fef08a" : "#dcfce7"}" stroke="${v ? "#d97706" : "#22c55e"}" stroke-width="2" />`;
        }
      }
    }
    const cc = pathCoords[Math.min(cur, pathCoords.length - 1)];
    const gc = pathCoords[pathCoords.length - 1];
    return `<svg viewBox="0 0 ${w} ${h}" class="maze-svg-board">
      <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="14" fill="#166534" stroke="#f59e0b" stroke-width="3" />
      ${cells}
      <text x="${pad + gc[0] * cell + cell / 2}" y="${pad + gc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="16">🏁</text>
      <circle cx="${pad + cc[0] * cell + cell / 2}" cy="${pad + cc[1] * cell + cell / 2}" r="13" fill="#fff" stroke="#d97706" stroke-width="2.5" />
      <text x="${pad + cc[0] * cell + cell / 2}" y="${pad + cc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="15">🐿️</text>
    </svg>`;
  }

  let locked = false;

  function choose(isGood, btnEl) {
    if (locked) return;
    locked = true;
    const s = steps[stepIdx];

    if (btnEl) {
      if (isGood) {
        btnEl.classList.add("maze-sign-correct");
        btnEl.style.background =
          "linear-gradient(180deg, #86efac 0%, #22c55e 100%)";
        btnEl.style.borderColor = "#14532d";
        btnEl.style.color = "#052e16";
        btnEl.style.boxShadow =
          "0 4px 0 #15803d, 0 0 18px rgba(34, 197, 94, 0.9)";
        btnEl.style.transform = "scale(1.04)";
        btnEl.innerHTML = `✅ ${s.good.label}`;
      } else {
        btnEl.classList.add("maze-sign-wrong");
        btnEl.style.background =
          "linear-gradient(180deg, #fca5a5 0%, #ef4444 100%)";
        btnEl.style.borderColor = "#7f1d1d";
        btnEl.style.color = "#ffffff";
        btnEl.style.boxShadow =
          "0 4px 0 #991b1b, 0 0 18px rgba(239, 68, 68, 0.9)";
        btnEl.innerHTML = `❌ ${s.bad.label}`;
      }
    }

    if (isGood) {
      showFeedback(`✅ Správně! ${s.good.hint}`, true);
      playSuccess();
      setTimeout(() => {
        stepIdx++;
        swapOrder = Math.random() > 0.5;
        locked = false;
        document.getElementById("station-feedback")?.classList.add("hidden");
        if (stepIdx >= steps.length) {
          container.innerHTML = `<div class="maze-layout">${renderSvgMaze(steps.length)}<div class="maze-controls-card"><div class="step-counter">Hotovo!</div><p class="maze-prompt">🐿️ Sysel Snílek našel cestu z bludiště!</p></div></div>`;
          completeStation(3);
        } else {
          draw();
        }
      }, 1300);
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(3, "3. Smrkové bludiště", s.bad.hint);
      playError();
      const wentBack = stepIdx > 0;
      showFeedback(
        wentBack
          ? `❌ ${s.bad.hint} Sysel se vrací o krok zpět!`
          : `❌ ${s.bad.hint}`,
        false,
      );
      setTimeout(() => {
        if (stepIdx > 0) stepIdx--;
        locked = false;
        draw();
      }, 1300);
    }
  }

  function draw() {
    const s = steps[stepIdx];
    state.currentHint = s.good.hint;
    state.hasAttemptedCurrent = false;
    const b1 = `<button class="maze-sign-btn" onclick="window._mazePick(true, this)">🌲 ${s.good.label}</button>`;
    const b2 = `<button class="maze-sign-btn" onclick="window._mazePick(false, this)">🌲 ${s.bad.label}</button>`;
    container.innerHTML = `<div class="maze-layout">${renderSvgMaze(stepIdx)}<div class="maze-controls-card"><div class="step-counter">Rozcestí ${stepIdx + 1} z ${steps.length}</div><p class="maze-prompt">${s.prompt}</p><div class="maze-signs-col">${swapOrder ? b2 + b1 : b1 + b2}</div></div></div>`;
  }
  window._mazePick = choose;
  draw();
}

/* === 4. SÝKORKŮV SVITEK (HLEDÁNÍ CHYB – 4 delší svitky pro 4. tř. / 2 pro 3. tř.) === */
function renderScroll(container) {
  const isEasy = state.mode === "easy";

  const standardScrolls = [
    {
      title: "1. svitek: Syslí svačina",
      hint: "Pozor na chytáky: „síto“, „síly“ a „sítko“ se píšou s měkkým Í. Najdi 5 chyb po S!",
      tokens: [
        { t: "Malý", err: false },
        { t: "sisel", err: true, fix: "sysel" },
        { t: "se", err: false },
        { t: "ráno", err: false },
        { t: "probudil", err: false },
        { t: "v", err: false },
        { t: "noře", err: false },
        { t: "a", err: false },
        { t: "přinesl", err: false },
        { t: "si", err: false },
        { t: "ze", err: false },
        { t: "spižírny", err: false },
        { t: "tvrdý", err: false },
        { t: "sír.", err: true, fix: "sýr." },
        { t: "Potom", err: false },
        { t: "přes", err: false },
        { t: "jemné", err: false },
        { t: "síto", err: false },
        { t: "nasipal", err: true, fix: "nasypal" },
        { t: "mouku,", err: false },
        { t: "aby", err: false },
        { t: "byl", err: false },
        { t: "po", err: false },
        { t: "snídani", err: false },
        { t: "dobře", err: false },
        { t: "sitý", err: true, fix: "sytý" },
        { t: "a", err: false },
        { t: "měl", err: false },
        { t: "na", err: false },
        { t: "výpravu", err: false },
        { t: "dost", err: false },
        { t: "síly.", err: false },
        { t: "Na", err: false },
        { t: "chvilku", err: false },
        { t: "se", err: false },
        { t: "za", err: false },
        { t: "ním", err: false },
        { t: "stavil", err: false },
        { t: "i", err: false },
        { t: "jeho", err: false },
        { t: "sin.", err: true, fix: "syn." },
      ],
    },
    {
      title: "2. svitek: Podzimní les",
      hint: "Slova „sešít“ a „silnice“ jsou správně s měkkým I/Í. Najdi 5 chyb po S!",
      tokens: [
        { t: "Venku", err: false },
        { t: "bylo", err: false },
        { t: "opravdu", err: false },
        { t: "sichravé", err: true, fix: "sychravé" },
        { t: "podzimní", err: false },
        { t: "ráno.", err: false },
        { t: "Na", err: false },
        { t: "starém", err: false },
        { t: "dubu", err: false },
        { t: "u", err: false },
        { t: "silnice", err: false },
        { t: "seděl", err: false },
        { t: "malý", err: false },
        { t: "síček", err: true, fix: "sýček" },
        { t: "a", err: false },
        { t: "tiše", err: false },
        { t: "houkal.", err: false },
        { t: "Mokrá", err: false },
        { t: "tráva", err: false },
        { t: "na", err: false },
        { t: "mýtině", err: false },
        { t: "pomalu", err: false },
        { t: "usichala.", err: true, fix: "usychala." },
        { t: "Bylo", err: false },
        { t: "třeba", err: false },
        { t: "pečlivě", err: false },
        { t: "sešít", err: false },
        { t: "roztržený", err: false },
        { t: "kabát,", err: false },
        { t: "protože", err: false },
        { t: "sousedův", err: false },
        { t: "sinovec", err: true, fix: "synovec" },
        { t: "chtěl", err: false },
        { t: "jít", err: false },
        { t: "na", err: false },
        { t: "houby", err: false },
        { t: "do", err: false },
        { t: "lesa", err: false },
        { t: "v", err: false },
        { t: "sychravém", err: false },
        { t: "větru.", err: false },
        { t: "V", err: false },
        { t: "křoví", err: false },
        { t: "se", err: false },
        { t: "navíc", err: false },
        { t: "ozvalo", err: false },
        { t: "hadí", err: false },
        { t: "sičení.", err: true, fix: "syčení." },
      ],
    },
    {
      title: "3. svitek: Kouzelná dílna",
      hint: "Pozor na rozdíl mezi „sýrový“ (sýr) a „sírový“ (síra) a na slovo „sešít“! Najdi 5 chyb.",
      tokens: [
        { t: "Mladý", err: false },
        { t: "chemik", err: false },
        { t: "pracoval", err: false },
        { t: "v", err: false },
        { t: "kamenné", err: false },
        { t: "dílně,", err: false },
        { t: "kde", err: false },
        { t: "byl", err: false },
        { t: "cítit", err: false },
        { t: "štiplavý", err: false },
        { t: "sýrový", err: true, fix: "sírový" },
        { t: "zápach.", err: false },
        { t: "Na", err: false },
        { t: "dřevěném", err: false },
        { t: "stole", err: false },
        { t: "měl", err: false },
        { t: "připravenou", err: false },
        { t: "misku", err: false },
        { t: "na", err: false },
        { t: "sirou", err: true, fix: "syrovou" },
        { t: "zeleninu", err: false },
        { t: "a", err: false },
        { t: "vedle", err: false },
        { t: "ní", err: false },
        { t: "leželo", err: false },
        { t: "staré", err: false },
        { t: "sýto.", err: true, fix: "síto." },
        { t: "Když", err: false },
        { t: "mu", err: false },
        { t: "do", err: false },
        { t: "práce", err: false },
        { t: "přišel", err: false },
        { t: "malý", err: false },
        { t: "pomocník,", err: false },
        { t: "musel", err: false },
        { t: "rychle", err: false },
        { t: "sešýt", err: true, fix: "sešít" },
        { t: "prasklý", err: false },
        { t: "pytlík,", err: false },
        { t: "ze", err: false },
        { t: "kterého", err: false },
        { t: "začala", err: false },
        { t: "ven", err: false },
        { t: "sipat", err: true, fix: "sypat" },
        { t: "kouzelná", err: false },
        { t: "sůl.", err: false },
      ],
    },
    {
      title: "4. svitek: Závěrečná výprava",
      hint: "Poslední svitek! Pozor na „síla“, „usychat“, „sytý“ a „sýr“. Najdi 5 chyb!",
      tokens: [
        { t: "Po", err: false },
        { t: "dlouhé", err: false },
        { t: "cestě", err: false },
        { t: "údolím", err: false },
        { t: "se", err: false },
        { t: "na", err: false },
        { t: "horách", err: false },
        { t: "objevila", err: false },
        { t: "velká", err: false },
        { t: "sýla", err: true, fix: "síla" },
        { t: "bouřky.", err: false },
        { t: "V", err: false },
        { t: "létě", err: false },
        { t: "však", err: false },
        { t: "louže", err: false },
        { t: "po", err: false },
        { t: "dešti", err: false },
        { t: "rychle", err: false },
        { t: "visichají.", err: true, fix: "vysychají." },
        { t: "Sysel", err: false },
        { t: "Snílek", err: false },
        { t: "si", err: false },
        { t: "v", err: false },
        { t: "klidu", err: false },
        { t: "vytáhl", err: false },
        { t: "z", err: false },
        { t: "batohu", err: false },
        { t: "velkou", err: false },
        { t: "sírovou", err: true, fix: "sýrovou" },
        { t: "housku,", err: false },
        { t: "protože", err: false },
        { t: "už", err: false },
        { t: "měl", err: false },
        { t: "pořádný", err: false },
        { t: "hlad.", err: false },
        { t: "Jakmile", err: false },
        { t: "se", err: false },
        { t: "dobře", err: false },
        { t: "nasitil,", err: true, fix: "nasytil," },
        { t: "vydal", err: false },
        { t: "se", err: false },
        { t: "s", err: false },
        { t: "radostí", err: false },
        { t: "hledat", err: false },
        { t: "tajnou", err: false },
        { t: "truhlu,", err: false },
        { t: "kterou", err: false },
        { t: "hlídal", err: false },
        { t: "chytrý", err: false },
        { t: "síček.", err: true, fix: "sýček." },
      ],
    },
  ];

  const easyScrolls = standardScrolls.slice(0, 2);
  const scrolls = isEasy ? easyScrolls : standardScrolls;

  let sIdx = 0,
    selected = new Set(),
    evaluated = false;

  function draw() {
    const cur = scrolls[sIdx];
    const errCount = cur.tokens.filter((t) => t.err).length;
    state.currentHint = cur.hint;
    const allOk =
      evaluated &&
      [...selected].every((i) => cur.tokens[i].err) &&
      selected.size === errCount;
    const html = cur.tokens
      .map((tok, i) => {
        const sel = selected.has(i);
        let cls = "book-word",
          txt = tok.t;
        if (!evaluated && sel) cls += " book-word-selected";
        else if (evaluated && sel && tok.err) {
          cls += " found-error";
          txt = tok.fix;
        } else if (evaluated && sel && !tok.err) cls += " book-word-wrong";
        return `<span class="${cls}" onclick="window._scrollToggle(${i})">${txt}</span>`;
      })
      .join(" ");

    let btn = !evaluated
      ? `<button class="btn-primary" onclick="window._scrollCheck()">📜 Zkontrolovat (${selected.size}/${errCount})</button>`
      : allOk && sIdx < scrolls.length - 1
        ? `<button class="btn-primary" onclick="window._scrollNext()">Další svitek (${sIdx + 2}/${scrolls.length}) ➡</button>`
        : !allOk
          ? `<button class="btn-primary" onclick="window._scrollRetry()">🔄 Zkusit znovu</button>`
          : "";

    container.innerHTML = `<div style="text-align:center;margin-bottom:10px;"><span class="step-counter">${cur.title} (${sIdx + 1}/${scrolls.length}) • Označeno: ${selected.size}/${errCount}</span></div><div class="book-page">${html}</div><div style="text-align:center;margin-top:12px;">${btn}</div>`;
  }

  window._scrollToggle = (i) => {
    if (evaluated) return;
    const errCount = scrolls[sIdx].tokens.filter((t) => t.err).length;
    if (selected.has(i)) selected.delete(i);
    else if (selected.size < errCount) selected.add(i);
    draw();
  };
  window._scrollCheck = () => {
    const cur = scrolls[sIdx];
    const errCount = cur.tokens.filter((t) => t.err).length;
    if (selected.size < errCount) {
      showFeedback(
        `Označil jsi jen ${selected.size} z ${errCount} slov.`,
        false,
      );
      return;
    }
    evaluated = true;
    const ok = [...selected].filter((i) => cur.tokens[i].err).length;
    if (ok === errCount) {
      playSuccess();
      draw();
      if (sIdx < scrolls.length - 1)
        showFeedback("Výborně! Všechny chyby opraveny!", true);
      else completeStation(4);
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(
        4,
        "4. Sýkorkův svitek",
        `v „${cur.title}“ nenalezeny všechny chyby`,
      );
      playError();
      draw();
      showFeedback(`Našel jsi ${ok} z ${errCount} chyb. Zkus to znovu!`, false);
    }
  };
  window._scrollRetry = () => {
    selected.clear();
    evaluated = false;
    draw();
  };
  window._scrollNext = () => {
    sIdx++;
    selected.clear();
    evaluated = false;
    draw();
  };
  draw();
}

/* === 5. KOUZELNÁ VÁHA SOVY SÁRY (OBMĚNĚNÉ STANOVIŠTĚ MÍSTO PŘESMYČEK) === */
/* === 5. KOUZELNÁ VÁHA SOVY SÁRY (S OBRÁZKEM VÁHY) === */
function renderMagicScale(container) {
  const allRiddles = [
    {
      riddle: "Kdo je opakem hladového?",
      options: ["sytý", "sitý", "síto"],
      correct: "sytý",
      hint: "„Sytý“ (nasycený) je vyjmenované slovo po S.",
    },
    {
      riddle: "Malý lesní hlodavec, který má rád zrní a bydlí v noře:",
      options: ["sisel", "sysel", "sýček"],
      correct: "sysel",
      hint: "„Sysel“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      riddle: "Jakou věc používá babička na prosévání mouky?",
      options: ["sýto", "síto", "sytý"],
      correct: "síto",
      hint: "„Síto“ není vyjmenované slovo → měkké Í.",
    },
    {
      riddle: "Nevařený a nepečený (např. mrkev nebo maso) je:",
      options: ["sirový", "syrový", "sýrový"],
      correct: "syrový",
      hint: "„Syrový“ (nevařený) je vyjmenované slovo po S.",
    },
    {
      riddle: "Vlhký, mlhavý a chladný den na podzim je:",
      options: ["sichravý", "sychravý", "sykavý"],
      correct: "sychravý",
      hint: "„Sychravý“ je vyjmenované slovo po S.",
    },
    {
      riddle: "Mužské dítě pro maminku a tatínka:",
      options: ["sin", "syn", "sýr"],
      correct: "syn",
      hint: "„Syn“ je vyjmenované slovo po S.",
    },
    {
      riddle: "Malá sova, která se v noci ozývá ze staré lípy nebo střechy:",
      options: ["síček", "sýček", "sysel"],
      correct: "sýček",
      hint: "„Sýček“ (malá sova) je vyjmenované slovo po S → tvrdé Ý.",
    },
    {
      riddle: "Co dělá had nebo rozzlobená husa, když vydávají ostrý zvuk?",
      options: ["sičí", "syčí", "sype"],
      correct: "syčí",
      hint: "„Syčet“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      riddle: "Když květina nemá dost vody, začne na slunci:",
      options: ["usichat", "usychat", "sypat"],
      correct: "usychat",
      hint: "„Usychat“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      riddle: "Mléčný výrobek, který se dává třeba na chleba nebo do sendviče:",
      options: ["sír", "sýr", "syrový"],
      correct: "sýr",
      hint: "„Sýr“ (mléčný výrobek) je vyjmenované slovo po S → tvrdé Ý.",
    },
  ];
  const riddles = state.mode === "easy" ? allRiddles.slice(0, 6) : allRiddles;
  let idx = 0;

  function draw(label = "?", statusClass = "") {
    const r = riddles[idx];
    state.currentHint = r.hint;
    state.hasAttemptedCurrent = false;
    container.innerHTML = `
      <div class="scale-arena">
        <div class="scale-riddle-card">
          <div class="step-counter">Hádanka ${idx + 1} z ${riddles.length}</div>
          <div class="scale-riddle-text">${r.riddle}</div>
        </div>
        <div class="scale-img-wrap ${statusClass}">
          <img src="images/vaha.png" alt="Kouzelná váha" class="real-scale-img" />
          <div class="scale-pan-label ${statusClass}">${label}</div>
        </div>
        <div class="scale-sacks-row">
          ${r.options.map((opt) => `<button class="flour-sack-btn" onclick="window._scalePick('${opt}')">🌾 ${opt}</button>`).join("")}
        </div>
      </div>`;
  }

  window._scalePick = (val) => {
    const r = riddles[idx];
    if (val === r.correct) {
      playSuccess();
      draw(r.correct, "is-balanced");
      showFeedback(`✅ Váha je v rovnováze! ${r.hint}`, true);
      if (idx + 1 < riddles.length) {
        setTimeout(() => {
          idx++;
          document.getElementById("station-feedback")?.classList.add("hidden");
          draw("?", "");
        }, 1300);
      } else {
        completeStation(5);
      }
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(
        5,
        "5. Kouzelná váha",
        `vybráno „${val}“ místo „${r.correct}“`,
      );
      playError();
      draw(val, "is-wrong");
      showFeedback(
        `Váha se převážila! „${val}“ není správně. Zkus jiný pytlík.`,
        false,
      );
    }
  };
  draw();
}

/* === TRUHLA A ODESLÁNÍ VÝSLEDKŮ === */
function openChestModal() {
  document.getElementById("chest-error")?.classList.add("hidden");
  const input = document.getElementById("final-code-input");
  if (input) {
    input.value = "";
    setTimeout(() => input.focus(), 100);
  }
  document.getElementById("modal-chest")?.classList.remove("hidden");
}
function closeChestModal() {
  document.getElementById("modal-chest")?.classList.add("hidden");
}
function checkChestCode() {
  if (document.getElementById("final-code-input").value.trim() === FINAL_CODE) {
    closeChestModal();
    showVictory();
  } else {
    state.mistakes++;
    playError();
    document.getElementById("chest-error")?.classList.remove("hidden");
  }
}

function sendResultsToGoogleSheet() {
  const parts = [];
  for (let i = 1; i <= 5; i++)
    if (state.hintsByStation[i] > 0)
      parts.push(`S${i}:${state.hintsByStation[i]}×`);
  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "finish_game",
      date: new Date().toISOString(),
      code: state.classCode || "Volná hra",
      name: state.playerName,
      timeFormatted: getElapsedFormatted(),
      totalMistakes: state.mistakes,
      mistakesByStation: state.mistakesByStation,
      mistakeDetails: state.mistakeDetails.length
        ? state.mistakeDetails.join(" | ")
        : "Bez chyb",
      hintsSummary:
        state.hintsUsed > 0
          ? `${state.hintsUsed}× (${parts.join(", ")})`
          : "0×",
      modeLabel: getModeLabel(state.mode),
    }),
  }).catch(() => {});
}

function showVictory() {
  document.getElementById("guide-widget")?.classList.add("hidden");
  document.getElementById("hub-floating-btn")?.classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("screen-victory").classList.remove("hidden");
  document.getElementById("diploma-name").textContent = state.playerName;
  document.getElementById("diploma-stats").textContent =
    state.mistakes === 0
      ? `🌟 Perfektní výprava bez jediné chyby! (Čas: ${getElapsedFormatted()}, nápovědy: ${state.hintsUsed}×)`
      : `Čas: ${getElapsedFormatted()} • Opravených zádrhelů: ${state.mistakes} • Nápovědy: ${state.hintsUsed}×`;
  playSuccess();
  sendResultsToGoogleSheet();
}

function toggleGuideHint() {
  const bubble = document.getElementById("guide-bubble");
  const hintEl = document.getElementById("guide-hint");
  if (!bubble) return;
  const isOpening = bubble.classList.contains("hidden");
  if (hintEl) {
    if (state.currentStation > 0 && !state.hasAttemptedCurrent) {
      hintEl.textContent =
        "Nejdřív to zkus sám, poutníku! Když se ti to nepovede, ráda ti poradím.";
    } else if (state.currentHint) {
      hintEl.textContent = state.currentHint;
      if (isOpening && state.currentStation >= 1 && state.currentStation <= 5) {
        state.hintsUsed++;
        state.hintsByStation[state.currentStation] =
          (state.hintsByStation[state.currentStation] || 0) + 1;
      }
    }
  }
  bubble.classList.toggle("hidden");
}

window.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("sysel_s_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed?.classCode) {
        state.playerName = parsed.playerName || "Poutník";
        state.classCode = parsed.classCode;
        openHubScreen();
      }
    } catch (_) {}
  }
  document.getElementById("class-code")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") verifyCodeAndOpenHub();
  });
});
