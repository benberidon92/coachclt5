// ================================
// Glass Doctor Sales Trainer (Voice-Only)
// ================================

// Elements
const messagesEl = document.getElementById("messages");
const startBtn   = document.getElementById("start-btn");
const micBtn     = document.getElementById("mic-btn");     // <- add in HTML
const exportBtn  = document.getElementById("export-btn");

// State
let stage = 0;
let current = { area: null, level: null };
let sessionTranscript = [];
let scoreHistory = [];
let listening = false;
let recognition = null;

// ================================
// Helpers
// ================================
function addMessage(sender, text) {
  const div = document.createElement("div");
  div.className = `message ${sender}`;
  div.innerText = text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  sessionTranscript.push({ sender, text });

  if (sender === "bot") {
    speakWithElevenLabs(text);
  }
}

async function speakWithElevenLabs(text) {
  try {
    const res = await fetch("/.netlify/functions/voice", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
    const data = await res.json();
    if (data.audioUrl) {
      const audio = new Audio(data.audioUrl);
      audio.play();
    } else {
      console.warn("No audioUrl returned from voice function.");
    }
  } catch (err) {
    console.error("TTS error:", err);
  }
}

function randomPick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ================================
// Scenarios & Emotions
// ================================
const scenarios = {
  easy: {
    residential: [
      "My front window cracked when my kid’s ball hit it.",
      "One of our bedroom windows has a chip in the corner."
    ],
    auto: [
      "I think there’s a tiny chip on my windshield."
    ],
    commercial: [
      "There’s a small crack in our office entry door glass."
    ]
  },
  moderate: {
    residential: [
      "The upstairs windows have condensation trapped inside.",
      "Our sliding door glass looks foggy."
    ],
    auto: [
      "The windshield crack is spreading across the bottom."
    ],
    commercial: [
      "Our storefront glass is cloudy and hard to see through."
    ]
  },
  difficult: {
    residential: [
      "We want to upgrade to a heavy-glass shower but one panel is cracked.",
      "We’re considering Low-E glass for energy savings."
    ],
    auto: [
      "The back window shattered and I may need ADAS recalibration."
    ],
    commercial: [
      "We need an emergency board-up tonight—the entry is open."
    ]
  }
};

const emotionResponses = {
  friendly: [
    "Thanks, that helps a lot.",
    "I appreciate you explaining that.",
    "That sounds good to me."
  ],
  neutral: [
    "Okay, I follow you.",
    "Alright, that makes sense.",
    "Got it."
  ],
  skeptical: [
    "I’m not sure that’s necessary.",
    "Why should I choose your company?",
    "It sounds pricey."
  ],
  frustrated: [
    "I’ve already spent too much time on this.",
    "Why is this such a hassle?",
    "Can you just make this easy?"
  ],
  stressed: [
    "Money is tight right now.",
    "This is overwhelming.",
    "I’m worried about the cost."
  ],
  excited: [
    "That’s exactly what I needed!",
    "Perfect—let’s do it.",
    "Sounds great!"
  ]
};

let customerEmotion = "neutral";

// ================================
/** Voice Capture (SpeechRecognition) */
// ================================
function initRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    addMessage("bot", "I couldn’t access speech recognition in this browser. Please use Chrome on desktop or Android.");
    return null;
  }
  const r = new SR();
  r.lang = "en-US";
  r.interimResults = false;
  r.maxAlternatives = 1;

  r.onresult = (e) => {
    const text = e.results[0][0].transcript.trim();
    addMessage("rep", text);
    handleRepUtterance(text);
  };

  r.onend = () => {
    listening = false;
    micBtn.classList.remove("live");
    micBtn.textContent = "🎤 Hold to Speak";
  };

  r.onerror = (err) => {
    console.error("SpeechRecognition error:", err);
    listening = false;
    micBtn.classList.remove("live");
    micBtn.textContent = "🎤 Hold to Speak";
    addMessage("bot", "I had trouble hearing that—try again.");
  };

  return r;
}

function pressToTalkStart() {
  if (!recognition) recognition = initRecognition();
  if (!recognition) return;
  if (listening) return; // already
  listening = true;
  micBtn.classList.add("live");
  micBtn.textContent = "● Listening…";
  try { recognition.start(); } catch (_) {}
}

function pressToTalkStop() {
  if (!recognition) return;
  try { recognition.stop(); } catch (_) {}
}

// ================================
// Roleplay Flow
// ================================
function startRoleplay() {
  messagesEl.innerHTML = "";
  stage = 0;
  current = { area: null, level: null };
  sessionTranscript = [];
  customerEmotion = "neutral";

  addMessage("bot",
    "👋 Hello, welcome to your custom training session! Speak naturally, ask for advice if you’re unsure, and have fun. Now let’s get started! Do you want to work on Residential, Auto, or Commercial calls today?"
  );
}

function handleRepUtterance(text) {
  const lower = text.toLowerCase();

  // Emotion de-escalation cues
  if (/(i (understand|hear) you|i’m sorry|let me help|we’ll make this easy|i can help)/i.test(text)) {
    // rep is de-escalating
    if (customerEmotion === "frustrated" || customerEmotion === "stressed" || customerEmotion === "skeptical") {
      customerEmotion = "neutral";
      addMessage("bot", "Thanks for working with me—let’s keep going.");
      return;
    }
  }

  stage++;

  // Stage 1: pick area (Residential/Auto/Commercial)
  if (stage === 1) {
    if (lower.includes("res")) current.area = "residential";
    else if (lower.includes("auto") || lower.includes("car")) current.area = "auto";
    else if (lower.includes("com") || lower.includes("store") || lower.includes("business")) current.area = "commercial";

    if (!current.area) {
      stage--; // retry
      addMessage("bot", "Please say Residential, Auto, or Commercial.");
      return;
    }

    addMessage("bot", `Great—${capitalize(current.area)} it is. Now say: Easy, Moderate, or Difficult.`);
    return;
  }

  // Stage 2: pick difficulty
  if (stage === 2) {
    if (lower.includes("easy")) current.level = "easy";
    else if (lower.includes("mod")) current.level = "moderate";
    else if (lower.includes("hard") || lower.includes("diff")) current.level = "difficult";

    if (!current.level) {
      stage--; // retry
      addMessage("bot", "Please say Easy, Moderate, or Difficult.");
      return;
    }

    const issue = randomPick(scenarios[current.level][current.area]);
    addMessage("bot", `Here’s the scenario: "${issue}". Go ahead and lead the call.`);
    // start with a slightly tougher emotion for moderate/difficult
    customerEmotion = current.level === "easy" ? "friendly" : (current.level === "moderate" ? "skeptical" : "frustrated");
    return;
  }

  // Ongoing conversation: detect intent & respond
  if (/(price|cost|expens)/i.test(lower)) {
    customerEmotion = customerEmotion === "friendly" ? "neutral" : "skeptical";
    addMessage("bot", "I’m worried about the cost—can you walk me through options?");
    return;
  }

  if (/(financ|payment|afford|monthly)/i.test(lower)) {
    customerEmotion = "stressed";
    addMessage("bot", "Do you have financing? Monthly payments might help my budget.");
    return;
  }

  if (/(schedul|book|appoint|morning|afternoon|tuesday|wednesday|thursday|friday)/i.test(lower)) {
    customerEmotion = "friendly";
    addMessage("bot", "That works—would morning or afternoon be better?");
    return;
  }

  if (/(warranty|guarantee|done right|promise|membership|advantage plan)/i.test(lower)) {
    addMessage("bot", "Good to know—can you explain the warranty and Advantage Plan briefly?");
    return;
  }

  if (/(thank(s)?|appreciate)/i.test(lower)) {
    // assume close and end
    endSession();
    return;
  }

  // If the rep asks for advice
  if (/(advice|tip|help me|what should i say|not sure)/i.test(lower)) {
    coachTip();
    return;
  }

  // Default: emotion-based, nudging forward
  addMessage("bot", randomPick(emotionResponses[customerEmotion]));
}

// ================================
// Coach, Summary, Scoring, Export
// ================================
function coachTip() {
  const tips = [
    "Use the C.U.S.T.O.M.E.R. model—connect before you quote.",
    "Ask open questions, then reflect back what you heard.",
    "Offer three options, including a monthly payment plan.",
    "Close assumptively: ‘I can do Tuesday morning or Thursday afternoon—what works best?’"
  ];
  addMessage("bot", "📝 Coach Tip: " + randomPick(tips));
}

function endSession() {
  addMessage("bot", "Thanks for stopping by, I'll talk to you soon.");

  // Quick strengths & takeaways
  const strengths = [
    "You built rapport quickly.",
    "You acknowledged emotions before offering solutions.",
    "You framed financing clearly.",
    "You used assumptive language."
  ];
  const takeaways = [
    "Ask one more open question before presenting options.",
    "Link each option to what the customer values.",
    "Introduce timing and next steps sooner.",
    "Summarize and confirm before closing."
  ];

  const s1 = randomPick(strengths);
  let s2 = randomPick(strengths);
  while (s2 === s1) s2 = randomPick(strengths);

  const t1 = randomPick(takeaways);
  let t2 = randomPick(takeaways);
  while (t2 === t1) t2 = randomPick(takeaways);

  addMessage("bot", `✅ Two best attributes: ${s1}; ${s2}.`);
  addMessage("bot", `💡 Two actionable takeaways: ${t1}; ${t2}.`);
  addMessage("bot", "Remember to align with the C.U.S.T.O.M.E.R. model and close assumptively.");

  const score = Math.floor(Math.random() * 5) + 1;
  scoreHistory.push({ date: new Date().toLocaleString(), score });
  addMessage("bot", `⭐ Session score: ${score}/5`);
}

function exportScores() {
  if (!scoreHistory.length) {
    addMessage("bot", "No scores yet to export.");
    return;
  }
  let csv = "Date,Score\n";
  scoreHistory.forEach(r => {
    csv += `"${r.date}",${r.score}\n`;
  });
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "training_scores.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// ================================
// Events
// ================================
startBtn.addEventListener("click", startRoleplay);
exportBtn.addEventListener("click", exportScores);

// Press-and-hold mic UX (desktop & mobile)
if (micBtn) {
  micBtn.addEventListener("mousedown", pressToTalkStart);
  micBtn.addEventListener("mouseup", pressToTalkStop);
  micBtn.addEventListener("mouseleave", pressToTalkStop);

  micBtn.addEventListener("touchstart", (e) => { e.preventDefault(); pressToTalkStart(); }, { passive: false });
  micBtn.addEventListener("touchend",   (e) => { e.preventDefault(); pressToTalkStop();  }, { passive: false });
}

// ================================
// Utils
// ================================
function capitalize(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
