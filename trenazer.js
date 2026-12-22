/* ==========================================================================
   POHÁDKOVÝ TRENAŽÉR – Vyjmenovaná slova po S
   (Stejná mapa a stanoviště jako hlavní hra + 5 sad úkolů v každém stanovišti
    + skutečné SVG bludiště + obrázek Kouzelné váhy)
   ========================================================================== */
const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbxfmd7T9G-tGneIvoLwSrgpxwsbmkrZ6-LZwFI_WYQK3ciOdQJSoQgQ-8wNiP1YZ8eU/exec";

const trainerState = {
  playerName: "Poutník",
  classCode: "",
  level: "standard", // "easy" (3. třída) | "standard" (4. třída)
  discipline: "archery",
  setIdx: 0, // 0..4 (Sada 1..5)
  completed: {},
  tasks: [],
  idx: 0,
  correct: 0,
  streak: 0,
  bestStreak: 0,
  answered: false,
  soundOn: false,
  mistakeDetails: [],
  resultsSent: false,
};

/* === ZVUKY === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = "sine", duration = 0.16) {
  if (!trainerState.soundOn) return;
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
  playTone(523.25, "triangle", 0.13);
  setTimeout(() => playTone(659.25, "triangle", 0.13), 110);
  setTimeout(() => playTone(783.99, "triangle", 0.22), 220);
}

function playError() {
  playTone(210, "sawtooth", 0.24);
}

function toggleSound() {
  trainerState.soundOn = !trainerState.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = trainerState.soundOn ? "🔊" : "🔇";
}

function recordTrainerMistake(task) {
  let label = "";
  if (task.type === "archery" || task.type === "scale") {
    label = task.correct;
  } else if (task.type === "pantry") {
    label = task.word;
  } else if (task.type === "maze") {
    label = task.bad;
  } else if (task.type === "scroll") {
    label = task.fix.replace(/[.,!?]/g, "");
  }
  if (label && !trainerState.mistakeDetails.includes(label)) {
    trainerState.mistakeDetails.push(label);
  }
}

/* === BANKA ÚLOH: 5 STANOVIŠŤ × 5 SAD PO 6 ÚKOLECH === */
const BANK = {
  archery: [
    // Sada 1
    {
      level: "easy",
      sentence: "Můj mladší ___ si hraje s kostkami.",
      options: ["syn", "sin"],
      correct: "syn",
      explain: "„syn“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Po dobrém obědě jsem úplně ___.",
      options: ["sytý", "sitý"],
      correct: "sytý",
      explain: "„sytý“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Na rohlík si namažu čerstvý ___.",
      options: ["sýr", "sír"],
      correct: "sýr",
      explain: "„sýr“ (mléčný výrobek) → tvrdé Ý.",
    },
    {
      level: "easy",
      sentence: "Na louce vykoukl z nory malý ___.",
      options: ["sysel", "sisel"],
      correct: "sysel",
      explain: "„sysel“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "V noci se ze stromu ozýval ___.",
      options: ["sýček", "síček"],
      correct: "sýček",
      explain: "„sýček“ (malá sova) → tvrdé Ý.",
    },
    {
      level: "easy",
      sentence: "Babička prosévala mouku přes jemné ___.",
      options: ["síto", "sýto"],
      correct: "síto",
      explain: "Chyták! „síto“ není vyjmenované slovo → měkké Í.",
    },
    // Sada 2
    {
      level: "easy",
      sentence: "Had se rozzlobil a začal hlasitě ___.",
      options: ["syčet", "sičet"],
      correct: "syčet",
      explain: "„syčet“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Ptáčkům můžeme v zimě ___ zrníčka.",
      options: ["sypat", "sipat"],
      correct: "sypat",
      explain: "„sypat“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Kuchař krájí ___ brambor.",
      options: ["syrový", "sirový"],
      correct: "syrový",
      explain: "„syrový“ (nevařený) → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Venku je dnes opravdu ___ počasí.",
      options: ["sychravé", "sichravé"],
      correct: "sychravé",
      explain: "„sychravý“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Květiny v horku rychle ___.",
      options: ["usychají", "usichají"],
      correct: "usychají",
      explain: "„usychat“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Kovář potřebuje ke své práci velkou ___.",
      options: ["sílu", "sýlu"],
      correct: "sílu",
      explain: "Chyták! „síla“ není vyjmenované slovo → měkké Í.",
    },
    // Sada 3
    {
      level: "standard",
      sentence: "Náš ___ přijel na víkend k babičce.",
      options: ["synovec", "sinovec"],
      correct: "synovec",
      explain: "„synovec“ je příbuzné k SYN → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "V obchodě prodávají různé druhy ___.",
      options: ["sýrů", "sírů"],
      correct: "sýrů",
      explain: "„sýr“ → tvrdé Ý.",
    },
    {
      level: "standard",
      sentence: "Na chleba jsme si dali ___ pomazánku.",
      options: ["sýrovou", "sírovou"],
      correct: "sýrovou",
      explain: "Od slova SÝR → tvrdé Ý.",
    },
    {
      level: "standard",
      sentence: "Zápalky obsahují na hlavičce ___.",
      options: ["síru", "sýru"],
      correct: "síru",
      explain: "„síra“ (chemický prvek) → měkké Í.",
    },
    {
      level: "standard",
      sentence: "Obuvník musí pevně ___ roztrženou botu.",
      options: ["sešít", "sešýt"],
      correct: "sešít",
      explain: "„sešít“ (od šít) → měkké Í.",
    },
    {
      level: "standard",
      sentence: "Ten ___ chlapec pomohl staré paní.",
      options: ["synek", "sinek"],
      correct: "synek",
      explain: "„synek“ je příbuzné k SYN → tvrdé Y.",
    },
    // Sada 4
    {
      level: "standard",
      sentence: "Rybář vytáhl z vody těžkou ___.",
      options: ["síť", "sýť"],
      correct: "síť",
      explain: "„síť“ není vyjmenované slovo → měkké Í.",
    },
    {
      level: "standard",
      sentence: "Na cestě ležel ___ písek.",
      options: ["sypký", "sipký"],
      correct: "sypký",
      explain: "„sypký“ souvisí se slovem SYPAT → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "V lese jsme našli chutnou houbu ___.",
      options: ["syrovinku", "sirovinku"],
      correct: "syrovinku",
      explain: "„syrovinka“ souvisí se slovem SYROVÝ → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Zápalku neboli ___ raději nech na stole.",
      options: ["sírku", "sýrku"],
      correct: "sírku",
      explain: "„sírka“ je od slova SÍRA → měkké Í.",
    },
    {
      level: "standard",
      sentence: "Ve zkumavce cítil chemik ___ zápach.",
      options: ["sírový", "sýrový"],
      correct: "sírový",
      explain: "Od slova SÍRA → měkké Í.",
    },
    {
      level: "standard",
      sentence: "V létě louka rychle ___.",
      options: ["vysychala", "vysichala"],
      correct: "vysychala",
      explain: "„vysychat“ souvisí s USYCHAT → tvrdé Y.",
    },
    // Sada 5
    {
      level: "standard",
      sentence: "Náš soused rád ___ špatné počasí.",
      options: ["sýčkuje", "síčkuje"],
      correct: "sýčkuje",
      explain: "„sýčkovat“ je příbuzné ke slovu SÝČEK → tvrdé Ý.",
    },
    {
      level: "standard",
      sentence: "Teta pracuje v moderní ___.",
      options: ["sýrárně", "sírárně"],
      correct: "sýrárně",
      explain: "„sýrárna“ je od slova SÝR → tvrdé Ý.",
    },
    {
      level: "standard",
      sentence: "Po snídani jsem cítil příjemnou ___.",
      options: ["sytost", "sitost"],
      correct: "sytost",
      explain: "„sytost“ je od slova SYTÝ → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "V zimě jede po silnici žlutý ___.",
      options: ["sypač", "sipač"],
      correct: "sypač",
      explain: "„sypač“ je od slova SYPAT → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Z trávy se ozval tichý hadí ___.",
      options: ["sykot", "sikot"],
      correct: "sykot",
      explain: "„sykot“ je od slova SYČET → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Na čaj používáme malé jemné ___.",
      options: ["sítko", "sýtko"],
      correct: "sítko",
      explain: "„sítko“ je od slova SÍTO → měkké Í.",
    },
  ],

  pantry: [
    // Sada 1
    {
      level: "easy",
      word: "synovec",
      options: ["SYN", "SYTÝ", "SÝR", "🚫 Chyták (I/Í)"],
      correct: "SYN",
      explain: "„synovec“ patří ke slovu SYN.",
    },
    {
      level: "easy",
      word: "sytost",
      options: ["SYN", "SYTÝ", "SÝR", "🚫 Chyták (I/Í)"],
      correct: "SYTÝ",
      explain: "„sytost“ patří ke slovu SYTÝ.",
    },
    {
      level: "easy",
      word: "sýrový",
      options: ["SYN", "SYTÝ", "SÝR", "🚫 Chyták (I/Í)"],
      correct: "SÝR",
      explain: "„sýrový“ patří ke slovu SÝR.",
    },
    {
      level: "easy",
      word: "síto",
      options: ["SYN", "SYSEL", "SÝR", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „síto“ má měkké Í.",
    },
    {
      level: "easy",
      word: "syslí",
      options: ["SYSEL", "SÝČEK", "SYTÝ", "🚫 Chyták (I/Í)"],
      correct: "SYSEL",
      explain: "„syslí“ patří ke slovu SYSEL.",
    },
    {
      level: "easy",
      word: "sýčkovat",
      options: ["SYSEL", "SÝČEK", "SYN", "🚫 Chyták (I/Í)"],
      correct: "SÝČEK",
      explain: "„sýčkovat“ patří ke slovu SÝČEK.",
    },
    // Sada 2
    {
      level: "easy",
      word: "zasyčet",
      options: ["SYČET", "SYPAT", "SYROVÝ", "🚫 Chyták (I/Í)"],
      correct: "SYČET",
      explain: "„zasyčet“ patří ke slovu SYČET.",
    },
    {
      level: "easy",
      word: "nasypat",
      options: ["SYČET", "SYPAT", "USYCHAT", "🚫 Chyták (I/Í)"],
      correct: "SYPAT",
      explain: "„nasypat“ patří ke slovu SYPAT.",
    },
    {
      level: "easy",
      word: "syrovinka",
      options: ["SÝR", "SYROVÝ", "SYCHRAVÝ", "🚫 Chyták (I/Í)"],
      correct: "SYROVÝ",
      explain: "„syrovinka“ patří ke slovu SYROVÝ.",
    },
    {
      level: "easy",
      word: "síla",
      options: ["SYN", "SYPAT", "SYČET", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „síla“ má měkké Í.",
    },
    {
      level: "easy",
      word: "sychravo",
      options: ["SYCHRAVÝ", "USYCHAT", "SYPAT", "🚫 Chyták (I/Í)"],
      correct: "SYCHRAVÝ",
      explain: "„sychravo“ patří ke slovu SYCHRAVÝ.",
    },
    {
      level: "easy",
      word: "vysychat",
      options: ["SYCHRAVÝ", "USYCHAT", "SYROVÝ", "🚫 Chyták (I/Í)"],
      correct: "USYCHAT",
      explain: "„vysychat“ patří ke slovu USYCHAT.",
    },
    // Sada 3
    {
      level: "standard",
      word: "synek",
      options: ["SYN", "SYTÝ", "SYSEL", "🚫 Chyták (I/Í)"],
      correct: "SYN",
      explain: "„synek“ patří ke slovu SYN.",
    },
    {
      level: "standard",
      word: "nasycený",
      options: ["SYN", "SYTÝ", "SÝR", "🚫 Chyták (I/Í)"],
      correct: "SYTÝ",
      explain: "„nasycený“ patří ke slovu SYTÝ.",
    },
    {
      level: "standard",
      word: "sýrárna",
      options: ["SÝR", "SYROVÝ", "SYSEL", "🚫 Chyták (I/Í)"],
      correct: "SÝR",
      explain: "„sýrárna“ patří ke slovu SÝR.",
    },
    {
      level: "standard",
      word: "sítko",
      options: ["SÝR", "SYTÝ", "SYPAT", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „sítko“ je od síto (měkké Í).",
    },
    {
      level: "standard",
      word: "syslík",
      options: ["SYSEL", "SÝČEK", "SYN", "🚫 Chyták (I/Í)"],
      correct: "SYSEL",
      explain: "„syslík“ je zdrobnělina od SYSEL.",
    },
    {
      level: "standard",
      word: "sýčkův",
      options: ["SYSEL", "SÝČEK", "SÝR", "🚫 Chyták (I/Í)"],
      correct: "SÝČEK",
      explain: "„sýčkův“ patří ke slovu SÝČEK.",
    },
    // Sada 4
    {
      level: "standard",
      word: "sykot",
      options: ["SYČET", "SYPAT", "USYCHAT", "🚫 Chyták (I/Í)"],
      correct: "SYČET",
      explain: "„sykot“ je od slova SYČET.",
    },
    {
      level: "standard",
      word: "sypký",
      options: ["SYČET", "SYPAT", "SYROVÝ", "🚫 Chyták (I/Í)"],
      correct: "SYPAT",
      explain: "„sypký“ je od slova SYPAT.",
    },
    {
      level: "standard",
      word: "syrovátka",
      options: ["SÝR", "SYROVÝ", "SYCHRAVÝ", "🚫 Chyták (I/Í)"],
      correct: "SYROVÝ",
      explain: "„syrovátka“ patří ke slovu SYROVÝ.",
    },
    {
      level: "standard",
      word: "síra",
      options: ["SÝR", "SYROVÝ", "SYČET", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „síra“ má měkké Í.",
    },
    {
      level: "standard",
      word: "osychat",
      options: ["USYCHAT", "SYCHRAVÝ", "SYPAT", "🚫 Chyták (I/Í)"],
      correct: "USYCHAT",
      explain: "„osychat“ patří ke slovu USYCHAT.",
    },
    {
      level: "standard",
      word: "sírka",
      options: ["SÝR", "SYČET", "SYPAT", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „sírka“ je od síra (měkké Í).",
    },
    // Sada 5
    {
      level: "standard",
      word: "sešít",
      options: ["SYČET", "SYPAT", "USYCHAT", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „sešít“ je od šít (měkké Í).",
    },
    {
      level: "standard",
      word: "sypač",
      options: ["SYPAT", "SYČET", "SYTÝ", "🚫 Chyták (I/Í)"],
      correct: "SYPAT",
      explain: "„sypač“ je od slova SYPAT.",
    },
    {
      level: "standard",
      word: "zásyp",
      options: ["SYPAT", "SÝR", "USYCHAT", "🚫 Chyták (I/Í)"],
      correct: "SYPAT",
      explain: "„zásyp“ je od slova SYPAT.",
    },
    {
      level: "standard",
      word: "sírový",
      options: ["SÝR", "SYROVÝ", "SYTÝ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „sírový“ je od síra (měkké Í).",
    },
    {
      level: "standard",
      word: "síť",
      options: ["SYPAT", "SYSEL", "SÝČEK", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „síť“ má měkké Í.",
    },
    {
      level: "standard",
      word: "sychravý",
      options: ["SYCHRAVÝ", "USYCHAT", "SYROVÝ", "🚫 Chyták (I/Í)"],
      correct: "SYCHRAVÝ",
      explain: "„sychravý“ je vyjmenované slovo po S.",
    },
  ],

  maze: [
    // Sada 1
    {
      level: "easy",
      good: "Malý synek si hraje na dvoře.",
      bad: "Sousedův sin přišel na návštěvu.",
      explain: "„syn“ a „synek“ se píšou s tvrdým Y.",
    },
    {
      level: "easy",
      good: "Po vydatném obědě jsem úplně sytý.",
      bad: "Vlk po dlouhém lovu nebyl sitý.",
      explain: "„sytý“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      good: "Na chleba si rád dávám tvrdý sýr.",
      bad: "V lednici zbyl už jen kousek síru.",
      explain: "Mléčný „sýr“ je vyjmenované slovo po S → tvrdé Ý.",
    },
    {
      level: "easy",
      good: "Na louce vylezl ze své nory sysel.",
      bad: "Pod starým dubem běhal rychlý sisel.",
      explain: "„sysel“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      good: "V noci na střeše houkal malý sýček.",
      bad: "Ze staré lípy se ozýval síček.",
      explain: "„sýček“ (malá sova) je vyjmenované slovo po S → tvrdé Ý.",
    },
    {
      level: "easy",
      good: "Babička prosévala mouku přes jemné síto.",
      bad: "V kuchyni viselo staré dřevěné sýto.",
      explain: "„síto“ není vyjmenované slovo → měkké Í.",
    },
    // Sada 2
    {
      level: "easy",
      good: "Zmije v trávě začala nahlas syčet.",
      bad: "Rozzlobená husa začala hlasitě sičet.",
      explain: "„syčet“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      good: "V zimě musíme ptáčkům sypat zrní.",
      bad: "Děti začaly na chodník sipat písek.",
      explain: "„sypat“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      good: "Králík rád chroupe syrovou mrkev.",
      bad: "Na pánvi zbylo ještě sirové těsto.",
      explain: "Nevařený = „syrový“ s tvrdým Y.",
    },
    {
      level: "easy",
      good: "Po dešti bylo venku sychravé ráno.",
      bad: "Na podzim bývá často sichravé počasí.",
      explain: "„sychravý“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      good: "Květina bez vody na slunci brzy usychá.",
      bad: "Prádlo na šňůře pomalu usichá.",
      explain: "„usychat“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      good: "Silák zvedl těžký kámen vší silou.",
      bad: "Na zvednutí klády neměl dost sýly.",
      explain: "„síla“ není vyjmenované slovo → měkké Í.",
    },
    // Sada 3
    {
      level: "standard",
      good: "V sousedním městě otevřeli novou sýrárnu.",
      bad: "Na náměstí voněla malá sírárna.",
      explain: "„sýrárna“ je od slova SÝR → tvrdé Ý.",
    },
    {
      level: "standard",
      good: "Na stole ležela krabička zápalkových sírek.",
      bad: "V kapse měl schovanou jedną sýrku.",
      explain: "„sírka“ je od slova SÍRA → měkké Í.",
    },
    {
      level: "standard",
      good: "Sousedův synovec hraje dobře fotbal.",
      bad: "Náš sinovec přijede na prázdniny.",
      explain: "„synovec“ je od slova SYN → tvrdé Y.",
    },
    {
      level: "standard",
      good: "Chemik cítil ze zkumavky štiplavou síru.",
      bad: "Zápalky mají na hlavičce žlutou sýru.",
      explain: "„síra“ se píše s měkkým Í.",
    },
    {
      level: "standard",
      good: "Písek na pláži je jemný a sypký.",
      bad: "Cukr v misce byl úplně sipký.",
      explain: "„sypký“ je od slova SYPAT → tvrdé Y.",
    },
    {
      level: "standard",
      good: "Na plotě visela stará rybářská síť.",
      bad: "Rybář vytáhl z vody prázdnou sýť.",
      explain: "„síť“ není vyjmenované slovo → měkké Í.",
    },
    // Sada 4
    {
      level: "standard",
      good: "Sýčkovat o neúspěchu není vůbec pěkné.",
      bad: "Náš soused rád síčkuje špatné počasí.",
      explain: "„sýčkovat“ je od slova SÝČEK → tvrdé Ý.",
    },
    {
      level: "standard",
      good: "Na čaj v kuchyni používáme malé sítko.",
      bad: "Přes drobné sýtko jsme cedili polévku.",
      explain: "„sítko“ je od slova SÍTO → měkké Í.",
    },
    {
      level: "standard",
      good: "Po dobré večeři cítím příjemnou sytost.",
      bad: "Byl to pocit úplné sitosti.",
      explain: "„sytost“ je od slova SYTÝ → tvrdé Y.",
    },
    {
      level: "standard",
      good: "V lese jsme našli jedlou houbu syrovinku.",
      bad: "V košíku ležela jedna pěkná sirovinka.",
      explain: "„syrovinka“ je od slova SYROVÝ → tvrdé Y.",
    },
    {
      level: "standard",
      good: "Po letní bouřce louže pomalu osychají.",
      bad: "Mokrý ručník na plotě brzy osichá.",
      explain: "„osychat“ souvisí s USYCHAT → tvrdé Y.",
    },
    {
      level: "standard",
      good: "Z dálky se ozval tichý hadí sykot.",
      bad: "Ze křoví jsme zaslechli prudký sikot.",
      explain: "„sykot“ je od slova SYČET → tvrdé Y.",
    },
    // Sada 5
    {
      level: "standard",
      good: "Na podlaze byla rozsypaná hladká mouka.",
      bad: "Na schodech ležela visypaná sůl.",
      explain: "Předpona vy- má vždy tvrdé Y.",
    },
    {
      level: "standard",
      good: "Synkovi moc chutná sýrová roláda.",
      bad: "K snídani jsme měli sírový chléb.",
      explain: "„sýrový“ je od slova SÝR → tvrdé Ý.",
    },
    {
      level: "standard",
      good: "Babička pomohla tatínkovi sešít kabát.",
      bad: "Švadlena slíbila rukáv rychle sešýt.",
      explain: "„sešít“ (od šít) má měkké Í.",
    },
    {
      level: "standard",
      good: "Syslí doupě je pod drnem dobře ukryté.",
      bad: "Objevili jsme v trávě sislí chodbičku.",
      explain: "„syslí“ je od slova SYSEL → tvrdé Y.",
    },
    {
      level: "standard",
      good: "Po namrzlé silnici projel žlutý sypač.",
      bad: "V zimě jezdí po cestách sipače.",
      explain: "„sypač“ je od slova SYPAT → tvrdé Y.",
    },
    {
      level: "standard",
      good: "V zimě jsou dny krátké a sychravé.",
      bad: "Dnes ráno bylo opravdu sichravé počasí.",
      explain: "„sychravý“ je vyjmenované slovo po S → tvrdé Y.",
    },
  ],

  scroll: [
    // Sada 1
    {
      level: "easy",
      tokens: ["Můj", "sin", "rád", "čte."],
      errIdx: 1,
      fix: "syn",
      explain: "„syn“ je vyjmenované slovo po S → tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["Jsem", "po", "večeři", "sitý."],
      errIdx: 3,
      fix: "sytý.",
      explain: "„sytý“ se píše s tvrdým Y.",
    },
    {
      level: "easy",
      tokens: ["Na", "chlebu", "mám", "sír."],
      errIdx: 3,
      fix: "sýr.",
      explain: "„sýr“ se píše s tvrdým Ý.",
    },
    {
      level: "easy",
      tokens: ["Na", "poli", "běhá", "sisel."],
      errIdx: 3,
      fix: "sysel.",
      explain: "„sysel“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      tokens: ["V", "noci", "houká", "síček."],
      errIdx: 3,
      fix: "sýček.",
      explain: "„sýček“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      tokens: ["Prosívám", "mouku", "přes", "sýto."],
      errIdx: 3,
      fix: "síto.",
      explain: "„síto“ není vyjmenované slovo → měkké Í.",
    },
    // Sada 2
    {
      level: "easy",
      tokens: ["Had", "začal", "hlasitě", "sičet."],
      errIdx: 3,
      fix: "syčet.",
      explain: "„syčet“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      tokens: ["Děti", "jdou", "sipat", "ptáčkům."],
      errIdx: 2,
      fix: "sypat",
      explain: "„sypat“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      tokens: ["Nejez", "ten", "sirový", "brambor."],
      errIdx: 2,
      fix: "syrový",
      explain: "„syrový“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      tokens: ["Ráno", "bylo", "velmi", "sichravé."],
      errIdx: 3,
      fix: "sychravé.",
      explain: "„sychravý“ se píše s tvrdým Y.",
    },
    {
      level: "easy",
      tokens: ["Růže", "na", "slunci", "usichá."],
      errIdx: 3,
      fix: "usychá.",
      explain: "„usychat“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      tokens: ["Měl", "obrovskou", "sýlu", "v", "rukách."],
      errIdx: 2,
      fix: "sílu",
      explain: "„síla“ není vyjmenované slovo → měkké Í.",
    },
    // Sada 3
    {
      level: "standard",
      tokens: ["Přijel", "k", "nám", "sinovec."],
      errIdx: 3,
      fix: "synovec.",
      explain: "„synovec“ je od slova SYN.",
    },
    {
      level: "standard",
      tokens: ["Koupila", "jsem", "sírovou", "pomazánku."],
      errIdx: 2,
      fix: "sýrovou",
      explain: "„sýrová“ je od slova SÝR.",
    },
    {
      level: "standard",
      tokens: ["Rybář", "roztrhl", "svoji", "sýť."],
      errIdx: 3,
      fix: "síť.",
      explain: "„síť“ se píše s měkkým Í.",
    },
    {
      level: "standard",
      tokens: ["Hlavička", "zápalky", "obsahuje", "sýru."],
      errIdx: 3,
      fix: "síru.",
      explain: "„síra“ se píše s měkkým Í.",
    },
    {
      level: "standard",
      tokens: ["Na", "cestě", "byl", "sipký", "písek."],
      errIdx: 3,
      fix: "sypký",
      explain: "„sypký“ je od slova SYPAT.",
    },
    {
      level: "standard",
      tokens: ["Malý", "sislík", "zalezl", "do", "nory."],
      errIdx: 1,
      fix: "syslík",
      explain: "„syslík“ je od slova SYSEL.",
    },
    // Sada 4
    {
      level: "standard",
      tokens: ["Ten", "malý", "sinek", "zlobí."],
      errIdx: 2,
      fix: "synek",
      explain: "„synek“ je od slova SYN.",
    },
    {
      level: "standard",
      tokens: ["Zápach", "sýry", "byl", "cítit", "daleko."],
      errIdx: 1,
      fix: "síry",
      explain: "„síra“ má měkké Í.",
    },
    {
      level: "standard",
      tokens: ["Na", "stole", "leží", "sýtko", "na", "čaj."],
      errIdx: 3,
      fix: "sítko",
      explain: "„sítko“ je od slova SÍTO (měkké Í).",
    },
    {
      level: "standard",
      tokens: ["Můj", "strýc", "rád", "síčkuje."],
      errIdx: 3,
      fix: "sýčkuje.",
      explain: "„sýčkovat“ je od slova SÝČEK.",
    },
    {
      level: "standard",
      tokens: ["V", "lese", "jsme", "našli", "sirovinku."],
      errIdx: 4,
      fix: "syrovinku.",
      explain: "„syrovinka“ je od slova SYROVÝ.",
    },
    {
      level: "standard",
      tokens: ["Mokrý", "ručník", "pomalu", "osichá."],
      errIdx: 3,
      fix: "osychá.",
      explain: "„osychat“ je od slova USYCHAT.",
    },
    // Sada 5
    {
      level: "standard",
      tokens: ["Z", "trávy", "se", "ozval", "sikot."],
      errIdx: 4,
      fix: "sykot.",
      explain: "„sykot“ je od slova SYČET.",
    },
    {
      level: "standard",
      tokens: ["Potřebuji", "si", "sešýt", "čepici."],
      errIdx: 2,
      fix: "sešít",
      explain: "„sešít“ (od šít) má měkké Í.",
    },
    {
      level: "standard",
      tokens: ["Sypač", "jede", "po", "namrzlé", "sýlnici."],
      errIdx: 4,
      fix: "silnici.",
      explain: "„silnice“ má měkké I.",
    },
    {
      level: "standard",
      tokens: ["V", "obchodě", "je", "nová", "sírárna."],
      errIdx: 4,
      fix: "sýrárna.",
      explain: "„sýrárna“ je od slova SÝR.",
    },
    {
      level: "standard",
      tokens: ["Když", "piji", "sirovátku,", "chutná", "mi."],
      errIdx: 2,
      fix: "syrovátku,",
      explain: "„syrovátka“ je od slova SYROVÝ.",
    },
    {
      level: "standard",
      tokens: ["Na", "stole", "ležela", "sýrka."],
      errIdx: 3,
      fix: "sírka.",
      explain: "„sírka“ (zápalka) je od SÍRA (měkké Í).",
    },
  ],

  scale: [
    // Sada 1
    {
      level: "easy",
      question: "Kdo je mužský potomek svých rodičů?",
      options: ["syn", "sin", "síto"],
      correct: "syn",
      explain: "„syn“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      question: "Jak se cítíš, když jsi dobře najedený?",
      options: ["sytý", "sitý", "sýček"],
      correct: "sytý",
      explain: "„sytý“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      question: "Mléčný výrobek na chleba nebo do sendviče:",
      options: ["sýr", "sír", "síra"],
      correct: "sýr",
      explain: "„sýr“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      question: "Malý lesní hlodavec, který bydlí v noře:",
      options: ["sysel", "sisel", "sýček"],
      correct: "sysel",
      explain: "„sysel“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      question: "Malá sova, která se v noci ozývá ze stromu:",
      options: ["sýček", "síček", "síla"],
      correct: "sýček",
      explain: "„sýček“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      question: "Nástroj v kuchyni na prosévání mouky:",
      options: ["síto", "sýto", "sýr"],
      correct: "síto",
      explain: "„síto“ není vyjmenované slovo (měkké Í).",
    },
    // Sada 2
    {
      level: "easy",
      question: "Jaký zvuk vydává naštvaný had?",
      options: ["syčet", "sičet", "sypat"],
      correct: "syčet",
      explain: "„syčet“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      question: "Dávat písek na ledovku nebo zrní do krmítka:",
      options: ["sypat", "sipat", "sešít"],
      correct: "sypat",
      explain: "„sypat“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      question: "Brambor, který se ještě neuvařil, je:",
      options: ["syrový", "sirový", "sytý"],
      correct: "syrový",
      explain: "„syrový“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      question: "Vlhké, chladné a mlhavé počasí je:",
      options: ["sychravé", "sichravé", "sypké"],
      correct: "sychravé",
      explain: "„sychravý“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      question: "Co dělá louka nebo květina bez vody?",
      options: ["usychá", "usichá", "syčí"],
      correct: "usychá",
      explain: "„usychat“ je vyjmenované slovo po S.",
    },
    {
      level: "easy",
      question: "Co potřebuje kovář nebo vzpěrač?",
      options: ["sílu", "sýlu", "síru"],
      correct: "sílu",
      explain: "„síla“ není vyjmenované slovo (měkké Í).",
    },
    // Sada 3
    {
      level: "standard",
      question: "Kdo je syn tvého bratra nebo sestry?",
      options: ["synovec", "sinovec", "synek"],
      correct: "synovec",
      explain: "„synovec“ je příbuzné k SYN.",
    },
    {
      level: "standard",
      question: "Co má na hlavičce obyčejná zápalka?",
      options: ["síru", "sýru", "sýr"],
      correct: "síru",
      explain: "„síra“ se píše s měkkým Í.",
    },
    {
      level: "standard",
      question: "Co je to sítko?",
      options: ["malé síto", "malý sýr", "druh houby"],
      correct: "malé síto",
      explain: "„sítko“ je od slova SÍTO (měkké Í).",
    },
    {
      level: "standard",
      question: "Jedlá houba příbuzná slovu syrový:",
      options: ["syrovinka", "sirovinka", "sýrárna"],
      correct: "syrovinka",
      explain: "„syrovinka“ je od slova SYROVÝ.",
    },
    {
      level: "standard",
      question: "Člověk, který předpovídá něco špatného:",
      options: ["sýčkuje", "síčkuje", "syčí"],
      correct: "sýčkuje",
      explain: "„sýčkovat“ je od slova SÝČEK.",
    },
    {
      level: "standard",
      question: "Co používá rybář k chytání ryb?",
      options: ["síť", "sýť", "sítko"],
      correct: "síť",
      explain: "„síť“ se píše s měkkým Í.",
    },
    // Sada 4
    {
      level: "standard",
      question: "Auto nebo člověk, který sype posyp:",
      options: ["sypač", "sipač", "sykot"],
      correct: "sypač",
      explain: "„sypač“ je od slova SYPAT.",
    },
    {
      level: "standard",
      question: "Opak slova hladový:",
      options: ["sytý", "sitý", "sychravý"],
      correct: "sytý",
      explain: "„sytý“ je vyjmenované slovo po S.",
    },
    {
      level: "standard",
      question: "Kde se vyrábějí různé druhy sýrů?",
      options: ["v sýrárně", "v sírárně", "v síťovce"],
      correct: "v sýrárně",
      explain: "„sýrárna“ je od slova SÝR.",
    },
    {
      level: "standard",
      question: "Jiný název pro zápalku:",
      options: ["sírka", "sýrka", "sýra"],
      correct: "sírka",
      explain: "„sírka“ je od slova SÍRA (měkké Í).",
    },
    {
      level: "standard",
      question: "Zvuk unikající páry nebo hada:",
      options: ["sykot", "sikot", "síť"],
      correct: "sykot",
      explain: "„sykot“ je od slova SYČET.",
    },
    {
      level: "standard",
      question: "Vzniká při srážení mléka při výrobě sýra:",
      options: ["syrovátka", "sirovátka", "síra"],
      correct: "syrovátka",
      explain: "„syrovátka“ patří ke slovu SYROVÝ.",
    },
    // Sada 5
    {
      level: "standard",
      question: "Které slovo NEPATŘÍ mezi vyjmenovaná po S?",
      options: ["síto", "sýček", "syrový"],
      correct: "síto",
      explain: "„síto“ má měkké Í.",
    },
    {
      level: "standard",
      question: "Které slovo je napsáno SPRÁVNĚ?",
      options: ["nasycený", "nasicený", "sýť"],
      correct: "nasycený",
      explain: "„nasycený“ je od slova SYTÝ.",
    },
    {
      level: "standard",
      question: "Co znamená slovo osychat?",
      options: ["pomalu schnout", "sypat se", "syčet"],
      correct: "pomalu schnout",
      explain: "„osychat“ je od slova USYCHAT.",
    },
    {
      level: "standard",
      question: "Která věta obsahuje slovo s měkkým Í?",
      options: ["Používám síť.", "Sysel má noru.", "Sýr je dobrý."],
      correct: "Používám síť.",
      explain: "„síť“ není vyjmenované slovo.",
    },
    {
      level: "standard",
      question: "Kdo je syslík?",
      options: ["malý sysel", "malý sýček", "malý syn"],
      correct: "malý sysel",
      explain: "„syslík“ je zdrobnělina od SYSEL.",
    },
    {
      level: "standard",
      question: "Prášek, který se sype na rány či pokožku:",
      options: ["zásyp", "zásip", "sírka"],
      correct: "zásyp",
      explain: "„zásyp“ je od slova SYPAT.",
    },
  ],
};

const DISCIPLINE_META = {
  archery: {
    title: "1. Lesní lukostřelba (i/y ve větách)",
    bg: "images/stanoviste-1.jpg",
  },
  pantry: {
    title: "2. Sýrová spižírna (třídění slov)",
    bg: "images/stanoviste-2.jpg",
  },
  maze: {
    title: "3. Smrkové bludiště (správná věta)",
    bg: "images/stanoviste-3.jpg",
  },
  scroll: {
    title: "4. Sýkorkův svitek (lovec chyb)",
    bg: "images/stanoviste-4.jpg",
  },
  scale: {
    title: "5. Kouzelná váha (hádanky)",
    bg: "images/stanoviste-5.jpg",
  },
  mix: {
    title: "🎲 Velký mix po S (všech 5 stanovišť)",
    bg: "images/mapa-udoli.jpg",
  },
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function setTrainerLevel(lvl) {
  trainerState.level = lvl;
  document
    .getElementById("lvl-easy")
    ?.classList.toggle("active", lvl === "easy");
  document
    .getElementById("lvl-standard")
    ?.classList.toggle("active", lvl === "standard");
}

function showTrainerMenu() {
  document.getElementById("trainer-screen").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.add("hidden");
  document.getElementById("trainer-menu").classList.remove("hidden");
}

function buildTaskPool(discipline, setIdx) {
  const mapTyped = (type, list) => list.map((item) => ({ ...item, type }));

  if (discipline === "mix") {
    const all = [
      ...mapTyped("archery", BANK.archery),
      ...mapTyped("pantry", BANK.pantry),
      ...mapTyped("maze", BANK.maze),
      ...mapTyped("scroll", BANK.scroll),
      ...mapTyped("scale", BANK.scale),
    ];
    const filtered =
      trainerState.level === "easy"
        ? all.filter((i) => i.level === "easy")
        : all;
    return shuffle(filtered).slice(0, 10);
  }

  const list = mapTyped(discipline, BANK[discipline] || []);
  const start = setIdx * 6;
  const slice = list.slice(start, start + 6);
  return shuffle(slice.length ? slice : list.slice(0, 6));
}

function renderSetSelector(discipline) {
  const el = document.getElementById("set-selector");
  if (!el) return;
  if (discipline === "mix") {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = [0, 1, 2, 3, 4]
    .map(
      (i) => `
      <button
        type="button"
        class="set-pill-btn ${trainerState.setIdx === i ? "active" : ""}"
        onclick="startDiscipline('${discipline}', ${i})"
      >
        Sada ${i + 1}
      </button>`,
    )
    .join("");
}

function startDiscipline(discipline, setIdx = 0) {
  trainerState.discipline = discipline;
  trainerState.setIdx = setIdx;
  trainerState.tasks = buildTaskPool(discipline, setIdx);
  trainerState.idx = 0;
  trainerState.correct = 0;
  trainerState.streak = 0;
  trainerState.bestStreak = 0;
  trainerState.answered = false;
  trainerState.mistakeDetails = [];
  trainerState.resultsSent = false;

  const meta = DISCIPLINE_META[discipline] || DISCIPLINE_META.archery;

  document.getElementById("trainer-menu").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.remove("hidden");
  document.getElementById("trainer-screen").classList.remove("hidden");

  const bgEl = document.getElementById("trainer-station-bg");
  if (bgEl) bgEl.style.backgroundImage = `url('${meta.bg}')`;

  document.getElementById("arena-title").textContent = meta.title;
  document.getElementById("arena-level-tag").textContent =
    trainerState.level === "easy" ? "🌿 3. třída" : "🦉 4. třída";

  renderSetSelector(discipline);
  renderCurrentTask();

  if (GOOGLE_SHEET_URL) {
    const lvlLabel = trainerState.level === "easy" ? "3. třída" : "4. třída";
    const setLabel = discipline === "mix" ? "" : ` – Sada ${setIdx + 1}`;
    fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        event: "start_game",
        code: trainerState.classCode || "Volná hra",
        name: trainerState.playerName,
        modeLabel: `Trenažér po S – ${meta.title}${setLabel} (${lvlLabel})`,
      }),
    }).catch(() => {});
  }
}

function updateStatsBar() {
  const total = trainerState.tasks.length;
  const currentNum = Math.min(trainerState.idx + 1, total);
  document.getElementById("stat-progress").textContent =
    `Úkol ${currentNum} / ${total}`;
  document.getElementById("stat-correct").textContent =
    `✅ Správně: ${trainerState.correct}`;
  document.getElementById("stat-streak").textContent =
    `🔥 Série: ${trainerState.streak}`;
}

/* === SVG BLUDIŠTĚ PRO 3. STANOVIŠTĚ === */
function renderTrainerMazeSvg(cur, totalSteps) {
  const pathCoords = [
    [0, 1],
    [1, 1],
    [1, 2],
    [2, 2],
    [3, 2],
    [3, 1],
    [4, 1],
  ].slice(0, totalSteps + 1);
  const cols = 5,
    rows = 4,
    cell = 44,
    pad = 10;
  const w = cols * cell + pad * 2,
    h = rows * cell + pad * 2;
  const isPath = (c, r) => pathCoords.some(([pc, pr]) => pc === c && pr === r);
  const isVisited = (c, r) =>
    pathCoords.slice(0, cur + 1).some(([pc, pr]) => pc === c && pr === r);

  let cells = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * cell,
        y = pad + r * cell;
      if (!isPath(c, r)) {
        cells += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="7" fill="#14532d" stroke="#052e16" stroke-width="1.5" />
        <text x="${x + cell / 2}" y="${y + cell / 2 + 5}" text-anchor="middle" font-size="16">🌲</text>`;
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
    <text x="${pad + gc[0] * cell + cell / 2}" y="${pad + gc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="18">🏁</text>
    <circle cx="${pad + cc[0] * cell + cell / 2}" cy="${pad + cc[1] * cell + cell / 2}" r="14" fill="#fff" stroke="#d97706" stroke-width="2.5" />
    <text x="${pad + cc[0] * cell + cell / 2}" y="${pad + cc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="16">🐿️</text>
  </svg>`;
}

function renderCurrentTask() {
  trainerState.answered = false;
  updateStatsBar();

  document.getElementById("arena-feedback").classList.add("hidden");
  document.getElementById("arena-next-wrap").classList.add("hidden");

  const task = trainerState.tasks[trainerState.idx];
  const content = document.getElementById("arena-content");

  if (task.type === "archery") {
    content.innerHTML = `
      <div class="archery-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Doplň správné slovo do věty</div>
        <div>${task.sentence}</div>
      </div>
      <div class="targets-row">
        ${task.options
          .map(
            (opt) => `
          <button class="wood-target-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            <span class="target-word">${opt}</span>
            <span class="target-sub">🏹 Vystřelit šíp</span>
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (task.type === "pantry") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="archery-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Kam patří toto slovo?</div>
        <div style="font-size: 1.7rem; color: #78350f;">🧀 ${task.word}</div>
      </div>
      <div class="trainer-options-grid">
        ${opts
          .map(
            (opt) => `
          <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            ${opt.startsWith("🚫") ? opt : "🧺 " + opt}
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (task.type === "maze") {
    const pair = shuffle([
      { text: task.good, ok: true },
      { text: task.bad, ok: false },
    ]);
    content.innerHTML = `
      <div class="maze-layout">
        ${renderTrainerMazeSvg(trainerState.idx, trainerState.tasks.length)}
        <div class="maze-controls-card">
          <div class="step-counter">Rozcestí ${trainerState.idx + 1} z ${trainerState.tasks.length}</div>
          <p class="maze-prompt">Která věta je napsaná pravopisně správně?</p>
          <div class="maze-signs-col">
            ${pair
              .map(
                (item) => `
              <button class="maze-sign-btn" data-ok="${item.ok}" onclick="handleSentenceChoice(this, ${item.ok})">
                🌲 ${item.text}
              </button>`,
              )
              .join("")}
          </div>
        </div>
      </div>`;
  } else if (task.type === "scroll") {
    content.innerHTML = `
      <div class="archery-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Klikni na 1 chybně napsané slovo ve větě</div>
      </div>
      <div class="book-page" style="text-align: center; font-size: 1.4rem;">
        ${task.tokens
          .map(
            (tok, i) => `
          <span class="book-word" id="spot-tok-${i}" onclick="handleSpotClick(${i})">${tok}</span>`,
          )
          .join(" ")}
      </div>`;
  } else if (task.type === "scale") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="scale-arena" style="margin: 0 auto;">
        <div class="scale-riddle-card">
          <div class="step-counter">Hádanka sovy Sáry</div>
          <div class="scale-riddle-text">${task.question}</div>
        </div>
        <div class="scale-img-wrap">
          <img src="images/vaha.png" alt="Kouzelná váha" class="real-scale-img" />
          <div class="scale-pan-label" id="trainer-scale-label">?</div>
        </div>
        <div class="scale-sacks-row">
          ${opts
            .map(
              (opt) => `
            <button class="flour-sack-btn" data-opt="${opt}" onclick="handleScaleChoice(this, '${opt}')">
              🌾 ${opt}
            </button>`,
            )
            .join("")}
        </div>
      </div>`;
  }
}

function finishTaskStep(isOk, explanation) {
  trainerState.answered = true;
  const fb = document.getElementById("arena-feedback");

  if (isOk) {
    trainerState.correct++;
    trainerState.streak++;
    if (trainerState.streak > trainerState.bestStreak)
      trainerState.bestStreak = trainerState.streak;
    playSuccess();
    fb.textContent = `✅ Správně! ${explanation}`;
    fb.className = "feedback-box ok";
  } else {
    trainerState.streak = 0;
    recordTrainerMistake(trainerState.tasks[trainerState.idx]);
    playError();
    fb.textContent = `❌ Tentokrát to nevyšlo. ${explanation}`;
    fb.className = "feedback-box err";
  }

  fb.classList.remove("hidden");
  updateStatsBar();
  document.getElementById("arena-next-wrap").classList.remove("hidden");
}

function handleChoice(btnEl, picked) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = picked === task.correct;

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.opt === task.correct) b.classList.add("ans-correct");
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleScaleChoice(btnEl, picked) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = picked === task.correct;
  const panLabel = document.getElementById("trainer-scale-label");

  if (panLabel) {
    panLabel.textContent = picked;
    panLabel.classList.add(isOk ? "is-balanced" : "is-wrong");
  }

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.opt === task.correct) b.classList.add("ans-correct");
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleSentenceChoice(btnEl, isOk) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.ok === "true") b.classList.add("ans-correct");
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleSpotClick(clickedIdx) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = clickedIdx === task.errIdx;

  const rightEl = document.getElementById(`spot-tok-${task.errIdx}`);
  if (rightEl) {
    rightEl.classList.add("found-error");
    rightEl.textContent = task.fix;
  }
  if (!isOk) {
    const wrongEl = document.getElementById(`spot-tok-${clickedIdx}`);
    if (wrongEl) wrongEl.classList.add("book-word-wrong");
  }
  finishTaskStep(isOk, task.explain);
}

function nextTrainerTask() {
  trainerState.idx++;
  if (trainerState.idx >= trainerState.tasks.length) {
    showTrainerSummary();
  } else {
    renderCurrentTask();
  }
}

function updateStarsBar() {
  const keys = ["archery", "pantry", "maze", "scroll", "scale"];
  let earned = 0;
  keys.forEach((key) => {
    const el = document.getElementById(`star-${key}`);
    if (!el) return;
    if (trainerState.completed[key]) {
      earned++;
      el.textContent = "⭐";
      el.classList.add("unlocked");
    } else {
      el.textContent = "☆";
      el.classList.remove("unlocked");
    }
  });
  return earned;
}

function showTrainerSummary() {
  const total = trainerState.tasks.length;
  const pct = Math.round((trainerState.correct / total) * 100);
  document.getElementById("arena-feedback").classList.add("hidden");
  document.getElementById("arena-next-wrap").classList.add("hidden");

  let earnedNewStar = false;
  if (pct >= 60 && trainerState.discipline !== "mix") {
    if (!trainerState.completed[trainerState.discipline]) earnedNewStar = true;
    trainerState.completed[trainerState.discipline] = true;
    const pin = document.getElementById(`tpin-${trainerState.discipline}`);
    if (pin) {
      pin.classList.add("done");
      pin.querySelector(".pin-check")?.classList.remove("hidden");
    }
  }

  if (GOOGLE_SHEET_URL && !trainerState.resultsSent) {
    trainerState.resultsSent = true;
    const mistakesCount = total - trainerState.correct;
    const stationNumMap = {
      archery: 1,
      pantry: 2,
      maze: 3,
      scroll: 4,
      scale: 5,
    };
    const stNum = stationNumMap[trainerState.discipline];
    const mBySt = stNum ? { [stNum]: mistakesCount } : {};
    const lvlLabel = trainerState.level === "easy" ? "3. třída" : "4. třída";
    const discTitle =
      DISCIPLINE_META[trainerState.discipline]?.title || "Trenažér po S";
    const mistakesText = trainerState.mistakeDetails.length
      ? ` | chyby: ${trainerState.mistakeDetails.join(", ")}`
      : "";

    fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        code: trainerState.classCode || "Volná hra",
        name: trainerState.playerName,
        timeFormatted: "Trenažér",
        totalMistakes: mistakesCount,
        mistakesByStation: mBySt,
        mistakeDetails: `${discTitle} – Sada ${trainerState.setIdx + 1} (${trainerState.correct}/${total})${mistakesText}`,
        hintsSummary: "0×",
        modeLabel: `Trenažér po S (${lvlLabel})`,
      }),
    }).catch(() => {});
  }

  const totalStars = updateStarsBar();
  const nextSet = (trainerState.setIdx + 1) % 5;

  let medal = "🌟";
  let msg = "Skvělá práce! Vyjmenovaná slova po S máš v malíčku!";
  if (pct < 60) {
    medal = "🌿";
    msg =
      "Dobrý začátek! Získej alespoň 60 %, ať se ti rozsvítí zlatá hvězdička ⭐.";
  } else if (totalStars === 5) {
    medal = "🏆";
    msg =
      "NEUVĚŘITELNÉ! Nasbíral jsi všech 5 zlatých hvězdiček ze všech stanovišť!";
  } else if (earnedNewStar) {
    medal = "⭐";
    msg = `Paráda! Získáváš zlatou hvězdičku za toto stanoviště (máš už ${totalStars} z 5)!`;
  } else if (pct < 90) {
    medal = "🏅";
    msg = "Moc pěkný výsledek! Zkus další sadu, ať to máš bez jediné chyby.";
  }

  playSuccess();

  document.getElementById("arena-content").innerHTML = `
    <div style="text-align: center; padding: 16px 8px;">
      <div style="font-size: 3.4rem; margin-bottom: 8px;">${medal}</div>
      <h2>${totalStars === 5 ? "Mistr vyjmenovaných slov po S!" : "Trénink dokončen!"}</h2>
      <p class="intro-story" style="margin: 10px 0 16px;">${msg}</p>
      <div class="score-pills" style="justify-content: center; margin-bottom: 20px;">
        <span class="pill-stat ok">✅ Úspěšnost: ${trainerState.correct} / ${total} (${pct} %)</span>
        <span class="pill-stat">🔥 Nejdelší série: ${trainerState.bestStreak}</span>
        <span class="pill-stat">⭐ Hvězdičky: ${totalStars} / 5</span>
      </div>
      <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
        ${
          trainerState.discipline !== "mix"
            ? `<button class="btn-primary" onclick="startDiscipline('${trainerState.discipline}', ${nextSet})">➡ Další sada (Sada ${nextSet + 1})</button>`
            : ""
        }
        <button class="btn-wood" onclick="startDiscipline('${trainerState.discipline}', ${trainerState.setIdx})">
          🔄 Zkusit znovu
        </button>
        <button class="btn-wood" onclick="showTrainerMenu()">
          🗺️ Zpět na mapu trenažéru
        </button>
      </div>
    </div>`;
}

/* === NAČTENÍ JMÉNA Z PŘIHLÁŠENÍ === */
window.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("sysel_s_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.playerName) {
        trainerState.playerName = parsed.playerName;
        trainerState.classCode = parsed.classCode || "";
      }
    } catch (_) {}
  }

  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = trainerState.classCode
      ? `${trainerState.playerName} (${trainerState.classCode})`
      : trainerState.playerName;
  }
});
