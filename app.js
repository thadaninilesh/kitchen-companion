import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  writeBatch,
  serverTimestamp,
  arrayUnion,
  arrayRemove
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
setPersistence(auth, browserLocalPersistence).catch(console.error);

const MAX_MEMBERS_PER_HOME = 10;
const RECIPE_FORMAT_VERSION = 3;

const GEMINI_MODELS = [
  { id: "gemini-3.5-flash-lite", thinking: "low" },
  { id: "gemini-helium", thinking: "low" },
  { id: "gemini-4-hydrogen", thinking: "low" }
];

const BUILTIN_COOKING_GLOSSARY = [
  { term: "dry baking", explanation: "Baking in a cooker/kadhai WITHOUT water—using a stand or salt base with whistle & gasket removed so dry heat acts like an oven." },
  { term: "gasket and whistle", explanation: "Remove both rubber gasket and whistle so the cooker doesn't build steam pressure, letting dry oven-like heat bake the cake." },
  { term: "whistle and gasket", explanation: "Remove both whistle and rubber gasket so the cooker acts like a dry oven instead of steaming under pressure." },
  { term: "preheat", explanation: "Warming the empty cooker or pan for 8–10 minutes first so batter starts rising evenly the moment it goes in." },
  { term: "preheating", explanation: "Warming the empty cooker or pan first so the dish cooks evenly and rises properly right away." },
  { term: "preheated", explanation: "Already warmed up before placing food inside, ensuring even baking and crispness." },
  { term: "fold in", explanation: "Gently cutting through and turning batter from bottom to top with a spoon so air bubbles stay trapped for fluffiness." },
  { term: "folding", explanation: "Gently mixing from bottom to top instead of stirring fast, keeping trapped air inside for a soft, fluffy texture." },
  { term: "fold", explanation: "Gently turning batter over from bottom to top to combine dry flour without knocking out trapped air." },
  { term: "whisk", explanation: "Beating ingredients briskly with a fork or wire whisk until smooth, airy, and lump-free." },
  { term: "whisking", explanation: "Beating briskly to blend wet ingredients smoothly and trap light air." },
  { term: "grease", explanation: "Brushing a thin layer of oil or ghee inside the tin/pan so the dish pops out easily without sticking." },
  { term: "greasing", explanation: "Coating the pan lightly with oil or ghee to prevent sticking." },
  { term: "tadka", explanation: "Tempering whole spices like jeera or rai in hot oil/ghee for a few seconds to release aroma before adding to dal or sabzi." },
  { term: "tempering", explanation: "Crackling whole spices briefly in hot oil/ghee to unlock flavor." },
  { term: "bhuna", explanation: "Slow-sauteing onion, tomato, and spices until moisture dries and oil just begins to separate for deep flavor." },
  { term: "simmer", explanation: "Cooking gently on low flame with tiny bubbles, letting flavors blend without boiling dry or burning." },
  { term: "simmering", explanation: "Gentle low-flame cooking so gravies thicken and flavors deepen evenly." },
  { term: "dum", explanation: "Slow-cooking in a tightly covered pot on very low flame so steam finishes cooking gently inside." },
  { term: "blanching", explanation: "Dropping veggies/greens in boiling water for 1–2 minutes, then ice water, to keep bright color and remove rawness." },
  { term: "hung curd", explanation: "Regular dahi tied in a cloth/strainer for 2–3 hours to drain water, giving thick, creamy texture with far fewer calories." },
  { term: "double boiler", explanation: "Melting chocolate or custard in a bowl placed over simmering water so direct flame never burns it." },
  { term: "saute", explanation: "Cooking quickly in minimal oil on medium heat while stirring until softened or lightly browned." },
  { term: "marinate", explanation: "Coating paneer or chicken in curd and spices for 10–30 mins so it stays juicy and absorbs flavor." }
];

const APPLIANCE_LIST = [
  { id: "gas_stove", label: "🔥 Gas Stove / Burners" },
  { id: "induction", label: "⚡ Induction Cooktop" },
  { id: "pressure_cooker", label: "🍲 Pressure Cooker" },
  { id: "kadhai_pan", label: "🍳 Kadhai / Non-stick Pan" },
  { id: "tawa", label: "🫓 Tawa (Roti / Dosa / Chilla)" },
  { id: "microwave", label: "📡 Microwave" },
  { id: "air_fryer", label: "🍟 Air Fryer" },
  { id: "otg_oven", label: "🔥 OTG / Baking Oven" },
  { id: "mixer_grinder", label: "🌀 Mixer / Grinder" },
  { id: "hand_blender", label: "🥣 Hand Blender" },
  { id: "chopper", label: "🔪 Chopper / Food Processor" },
  { id: "toaster", label: "🥪 Toaster / Sandwich Maker" },
  { id: "rice_cooker", label: "🍚 Rice Cooker" },
  { id: "kettle", label: "🫖 Electric Kettle" },
  { id: "steamer", label: "🥟 Steamer / Idli Maker" },
  { id: "grill_pan", label: "🥩 Grill Pan / Tandoor" }
];

const INGREDIENT_CATALOG = [
  {
    category: "Proteins, Eggs & Dairy",
    items: [
      "Paneer", "Low-fat Paneer", "Tofu", "Eggs", "Egg Whites",
      "Chicken Breast", "Boneless Chicken", "Curry-cut Chicken",
      "Curd / Dahi", "Hung Curd", "Greek Yogurt", "Milk",
      "Buttermilk / Chaas", "Low-fat Cheese / Mozzarella", "Soya Chunks", "Protein Powder"
    ]
  },
  {
    category: "Dals, Legumes & Sprouts",
    items: [
      "Yellow Moong Dal", "Green Moong (Sabut)", "Moong Sprouts",
      "Toor / Arhar Dal", "Masoor Dal", "Chana Dal", "Urad Dal",
      "Kabuli Chana (Chickpeas)", "Kala Chana", "Rajma", "Lobia (Black-eyed peas)"
    ]
  },
  {
    category: "Flours, Grains & Millets (No Maida)",
    items: [
      "Besan (Chickpea Flour)", "Whole Wheat Atta", "Rolled Oats", "Oats Flour",
      "Suji / Rava", "Idli Rava", "Rice", "Brown Rice", "Poha", "Daliya (Broken Wheat)",
      "Vermicelli (Seviyan)", "Sabudana", "Makhana (Fox Nuts)", "Murmura (Puffed Rice)",
      "Dosa / Idli Batter", "Whole Wheat Bread", "Ragi Flour", "Jowar Flour", "Bajra Flour", "Quinoa"
    ]
  },
  {
    category: "Beverages, Baking & Sweeteners",
    items: [
      "Tea Leaves (Chai Patti)", "Green Tea", "Coffee Powder", "Filter Coffee",
      "Cocoa Powder", "Dark Chocolate / Choco Chips", "Baking Powder", "Baking Soda",
      "Eno / Fruit Salt", "Vanilla Essence", "Sugar", "Brown Sugar",
      "Jaggery / Gud", "Honey", "Dates (Khajoor)", "Stevia",
      "Coconut Milk", "Almond Milk", "Rose Water", "Saffron (Kesar)"
    ]
  },
  {
    category: "Vegetables & Fruits",
    items: [
      "Onion", "Tomato", "Garlic", "Ginger", "Green Chilli", "Coriander Leaves",
      "Curry Leaves", "Mint Leaves", "Palak (Spinach)", "Bhindi (Okra)",
      "Potato (Aloo)", "Sweet Potato", "Capsicum", "Bell Peppers (Red/Yellow)",
      "Carrot", "Beans", "Green Peas", "Gobhi (Cauliflower)", "Cabbage",
      "Broccoli", "Mushroom", "Lauki (Bottle Gourd)", "Tori (Ridge Gourd)",
      "Baingan (Eggplant)", "Beetroot", "Cucumber", "Sweet Corn", "Methi Leaves",
      "Lemon", "Banana", "Apple", "Mango", "Berries"
    ]
  },
  {
    category: "Spices & Masalas",
    items: [
      "Salt", "Black Salt", "Haldi (Turmeric)", "Red Chilli Powder",
      "Kashmiri Red Chilli", "Dhania Powder (Coriander)", "Jeera (Cumin Seeds)",
      "Roasted Jeera Powder", "Garam Masala", "Kitchen King Masala",
      "Chole Masala", "Rajma Masala", "Sambar Powder", "Pav Bhaji Masala",
      "Chaat Masala", "Black Pepper", "Rai (Mustard Seeds)", "Hing (Asafoetida)",
      "Kasuri Methi", "Ajwain (Carom Seeds)", "Saunf (Fennel)", "Methi Dana",
      "Tej Patta (Bay Leaf)", "Dalchini (Cinnamon)", "Laung (Cloves)",
      "Elaichi (Cardamom)", "Cardamom Powder", "Nutmeg (Jaiphal)",
      "Amchur (Dry Mango)", "Oregano / Italian Herbs", "Chilli Flakes"
    ]
  },
  {
    category: "Oils, Nuts, Seeds & Condiments",
    items: [
      "Mustard Oil", "Olive Oil", "Groundnut / Cooking Oil", "Desi Ghee",
      "Butter", "Tomato Puree / Passata", "Green Chutney", "Tamarind (Imli)",
      "Peanuts", "Almonds", "Cashews", "Walnuts", "Raisins (Kishmish)",
      "Fresh / Desiccated Coconut", "Sesame Seeds (Til)", "Chia / Flax Seeds",
      "Pumpkin / Sunflower Seeds", "Soy Sauce", "Vinegar"
    ]
  }
];

const BASIC_SPICES_PRESET = [
  "Salt", "Haldi (Turmeric)", "Red Chilli Powder", "Dhania Powder (Coriander)",
  "Jeera (Cumin Seeds)", "Garam Masala", "Rai (Mustard Seeds)", "Hing (Asafoetida)",
  "Black Pepper", "Onion", "Tomato", "Ginger", "Garlic", "Green Chilli",
  "Coriander Leaves", "Groundnut / Cooking Oil"
];

const VESSEL_ICON_MAP = {
  katori: "🥣",
  big_mug: "🥛",
  measuring_cup: "🥛",
  chai_cup: "☕",
  glass: "🥛",
  tablespoon: "🥄",
  teaspoon: "🥄",
  grams: "⚖️",
  piece: "🔢",
  pinch: "🤏"
};

const state = {
  authUser: null,
  profile: null,
  homes: [],
  activeHomeId: localStorage.getItem("activeHomeId") || null,
  pendingInvites: [],
  favorites: [],
  unsubHomes: null,
  unsubInvites: null,
  unsubFavs: null,
  authMode: "login",
  deferredInstallPrompt: null,
  cookMode: "ingredients",
  selectedIngredients: new Set(),
  customIngredients: [],
  ingSearch: "",
  mealType: "Breakfast",
  mealWeight: "Light Meal",
  prepMode: "Single Meal",
  servings: "1.5",
  lastRecipe: null,
  recentDishNames: [],
  variantIndex: 0,
  dishQuery: "",
  dishMustItems: [],
  dishOptItems: [],
  dishCheckedItems: new Set(),
  dishExtraItems: [],
  activeGlossary: []
};

const $ = (id) => document.getElementById(id);

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

function isValidPhone(phone) {
  return /^[6-9]\d{9}$/.test(phone);
}

function containsMaida(text) {
  const cleaned = String(text || "")
    .replace(/\b(no|zero|without|free of|instead of|replaces?|replacing|avoid(ing)?|skip(ping)?)\s+(any\s+)?(maida|all[\s-]?purpose flour|refined flour)\b/gi, "")
    .replace(/\b(maida|refined flour)[\s-]?free\b/gi, "");
  return /\b(maida|all[\s-]?purpose flour|refined flour)\b/i.test(cleaned);
}

function recipeHasMaida(obj) {
  if (!obj || typeof obj !== "object") return containsMaida(obj);
  const fields = [
    ...(obj.mustHave || []),
    ...(obj.optional || []),
    ...(obj.ingredientsWithQty || []).map((x) => `${x.quantity || ""} ${x.item || ""}`),
    ...(obj.steps || [])
  ];
  return containsMaida(fields.join(" | "));
}

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2800);
}

function showScreen(screenId) {
  ["view-loading", "view-auth", "view-verify-email", "view-onboarding", "view-main"].forEach((id) => {
    $(id).classList.toggle("hidden", id !== screenId);
  });
}

function cleanupListeners() {
  if (state.unsubHomes) { state.unsubHomes(); state.unsubHomes = null; }
  if (state.unsubInvites) { state.unsubInvites(); state.unsubInvites = null; }
  if (state.unsubFavs) { state.unsubFavs(); state.unsubFavs = null; }
}

document.addEventListener("click", (e) => {
  const pop = $("term-popover");
  if (!pop || pop.classList.contains("hidden")) return;
  if (pop.contains(e.target) || e.target.closest(".term-link")) return;
  pop.classList.add("hidden");
});

function openTermPopover(btnEl, termObj) {
  const pop = $("term-popover");
  $("term-popover-title").textContent = termObj.term;
  $("term-popover-body").textContent = termObj.explanation;
  pop.classList.remove("hidden");

  const rect = btnEl.getBoundingClientRect();
  const popW = Math.min(290, window.innerWidth - 24);
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - popW - 12));
  const popH = pop.offsetHeight || 90;
  let top = rect.bottom + 8;
  if (top + popH > window.innerHeight - 76) {
    top = Math.max(12, rect.top - popH - 8);
  }
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  state.deferredInstallPrompt = e;
  $("btn-install-pwa").classList.remove("hidden");
});

$("btn-install-pwa").addEventListener("click", async () => {
  if (!state.deferredInstallPrompt) return;
  state.deferredInstallPrompt.prompt();
  await state.deferredInstallPrompt.userChoice;
  state.deferredInstallPrompt = null;
  $("btn-install-pwa").classList.add("hidden");
});

$("tab-login").addEventListener("click", () => setAuthMode("login"));
$("tab-register").addEventListener("click", () => setAuthMode("register"));

function setAuthMode(mode) {
  state.authMode = mode;
  $("tab-login").classList.toggle("active", mode === "login");
  $("tab-register").classList.toggle("active", mode === "register");
  $("register-only-fields").classList.toggle("hidden", mode === "login");
  $("btn-pin-submit").textContent = mode === "login" ? "Sign In" : "Create Account & Verify Email";
  $("btn-forgot-pin").classList.toggle("hidden", mode === "register");
  $("auth-error").classList.add("hidden");
  $("auth-info").classList.add("hidden");
}

$("btn-google-signin").addEventListener("click", async () => {
  $("auth-error").classList.add("hidden");
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    showAuthError(err.message);
  }
});

$("form-pin-auth").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("auth-error").classList.add("hidden");
  $("auth-info").classList.add("hidden");

  const email = $("auth-email").value.trim().toLowerCase();
  const pin = $("auth-pin").value.trim();

  if (!/^\d{6}$/.test(pin)) return showAuthError("PIN must be exactly 6 digits.");

  try {
    if (state.authMode === "register") {
      const name = $("auth-name").value.trim();
      const phone = normalizePhone($("auth-phone").value);
      if (!name) return showAuthError("Please enter your full name.");
      if (!isValidPhone(phone)) return showAuthError("Enter a valid 10-digit Indian mobile number.");

      localStorage.setItem("pendingProfile", JSON.stringify({ name, phone }));
      const cred = await createUserWithEmailAndPassword(auth, email, pin);
      await updateProfile(cred.user, { displayName: name });
      await sendEmailVerification(cred.user);
    } else {
      await signInWithEmailAndPassword(auth, email, pin);
    }
  } catch (err) {
    showAuthError(friendlyAuthError(err.code, err.message));
  }
});

$("btn-forgot-pin").addEventListener("click", async () => {
  const email = $("auth-email").value.trim().toLowerCase();
  if (!email) return showAuthError("Enter your email address above first.");
  try {
    await sendPasswordResetEmail(auth, email);
    $("auth-info").textContent = "PIN reset link sent to your email. You can set a new 6-digit PIN there.";
    $("auth-info").classList.remove("hidden");
  } catch (err) {
    showAuthError(friendlyAuthError(err.code, err.message));
  }
});

function showAuthError(msg) {
  $("auth-error").textContent = msg;
  $("auth-error").classList.remove("hidden");
}

function friendlyAuthError(code, fallback) {
  const map = {
    "auth/email-already-in-use": "This email already has an account. Switch to Sign In.",
    "auth/invalid-credential": "Wrong email or 6-digit PIN.",
    "auth/user-not-found": "No account found with this email.",
    "auth/wrong-password": "Incorrect 6-digit PIN.",
    "auth/too-many-requests": "Too many attempts. Please wait a minute and try again."
  };
  return map[code] || fallback;
}

$("btn-check-verified").addEventListener("click", async () => {
  if (!auth.currentUser) return;
  await auth.currentUser.reload();
  if (auth.currentUser.emailVerified) {
    await handleAuthenticatedUser(auth.currentUser);
  } else {
    $("verify-msg").textContent = "Not verified yet. Tap the link in your email, then try again.";
    $("verify-msg").classList.remove("hidden");
  }
});

$("btn-resend-verify").addEventListener("click", async () => {
  if (!auth.currentUser) return;
  try {
    await sendEmailVerification(auth.currentUser);
    $("verify-msg").textContent = "Fresh verification link sent! Check Inbox & Spam.";
    $("verify-msg").classList.remove("hidden");
  } catch (err) {
    $("verify-msg").textContent = err.message;
    $("verify-msg").classList.remove("hidden");
  }
});

$("btn-verify-signout").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  cleanupListeners();
  state.authUser = user;
  state.profile = null;
  state.homes = [];
  state.pendingInvites = [];
  state.favorites = [];

  if (!user) return showScreen("view-auth");

  if (!user.emailVerified) {
    $("verify-email-address").textContent = user.email;
    $("verify-msg").classList.add("hidden");
    return showScreen("view-verify-email");
  }

  await handleAuthenticatedUser(user);
});

async function handleAuthenticatedUser(user) {
  showScreen("view-loading");
  const userSnap = await getDoc(doc(db, "users", user.uid));

  if (userSnap.exists() && userSnap.data().phone && userSnap.data().name) {
    state.profile = userSnap.data();
    return enterMainApp();
  }

  const pendingRaw = localStorage.getItem("pendingProfile");
  if (pendingRaw) {
    const pending = JSON.parse(pendingRaw);
    try {
      await completeUserProfile(user, pending.name, pending.phone);
      localStorage.removeItem("pendingProfile");
      return enterMainApp();
    } catch (err) {
      localStorage.removeItem("pendingProfile");
      $("onboard-error").textContent = err.message;
      $("onboard-error").classList.remove("hidden");
    }
  }

  $("onboard-email").value = user.email || "";
  $("onboard-name").value = user.displayName || "";
  $("onboard-phone").value = "";
  showScreen("view-onboarding");
}

$("form-onboarding").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("onboard-error").classList.add("hidden");
  const name = $("onboard-name").value.trim();
  const phone = normalizePhone($("onboard-phone").value);
  if (!name) return showOnboardError("Please enter your name.");
  if (!isValidPhone(phone)) return showOnboardError("Enter a valid 10-digit Indian mobile number.");
  try {
    await completeUserProfile(state.authUser, name, phone);
    enterMainApp();
  } catch (err) {
    showOnboardError(err.message);
  }
});

function showOnboardError(msg) {
  $("onboard-error").textContent = msg;
  $("onboard-error").classList.remove("hidden");
}

async function completeUserProfile(user, name, phone) {
  const dirRef = doc(db, "phoneDirectory", phone);
  const dirSnap = await getDoc(dirRef);
  if (dirSnap.exists() && dirSnap.data().uid !== user.uid) {
    throw new Error("This mobile number is already registered to another account.");
  }

  const profileData = { uid: user.uid, name, phone, email: user.email, updatedAt: serverTimestamp() };
  const batch = writeBatch(db);
  batch.set(doc(db, "users", user.uid), profileData, { merge: true });
  batch.set(dirRef, { uid: user.uid, name, phone });

  const defaultHomeRef = doc(collection(db, "homes"));
  batch.set(defaultHomeRef, {
    name: "My Home",
    createdBy: user.uid,
    memberUids: [user.uid],
    members: { [user.uid]: { name, phone, email: user.email } },
    appliances: ["gas_stove", "pressure_cooker", "kadhai_pan", "tawa", "mixer_grinder"],
    pantryIngredients: BASIC_SPICES_PRESET,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  await batch.commit();
  state.profile = profileData;
  state.activeHomeId = defaultHomeRef.id;
  localStorage.setItem("activeHomeId", state.activeHomeId);
}

function enterMainApp() {
  showScreen("view-main");
  renderProfileInfo();

  const homesQ = query(collection(db, "homes"), where("memberUids", "array-contains", state.authUser.uid));
  state.unsubHomes = onSnapshot(homesQ, (snap) => {
    const prevHomeId = state.activeHomeId;
    state.homes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (!state.homes.some((h) => h.id === state.activeHomeId)) {
      state.activeHomeId = state.homes[0]?.id || null;
      if (state.activeHomeId) localStorage.setItem("activeHomeId", state.activeHomeId);
    }
    if (state.activeHomeId !== prevHomeId || state.selectedIngredients.size === 0) {
      syncLocalIngredientsFromHome();
    }
    if (state.activeHomeId && (state.activeHomeId !== prevHomeId || !state.unsubFavs)) {
      listenToFavorites(state.activeHomeId);
    }
    renderHomesUI();
    renderCookContext();
  });

  const invitesQ = query(
    collection(db, "invites"),
    where("toPhone", "==", state.profile.phone),
    where("status", "==", "pending")
  );
  state.unsubInvites = onSnapshot(invitesQ, (snap) => {
    state.pendingInvites = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderInvitesUI();
  });
}

function getActiveHome() {
  return state.homes.find((h) => h.id === state.activeHomeId) || null;
}

function syncLocalIngredientsFromHome() {
  const home = getActiveHome();
  if (!home) return;
  const saved = Array.isArray(home.pantryIngredients) ? home.pantryIngredients : [];
  state.selectedIngredients = new Set(saved.filter((x) => !containsMaida(x)));
  const known = new Set(INGREDIENT_CATALOG.flatMap((c) => c.items));
  state.customIngredients = saved.filter((x) => !known.has(x) && !containsMaida(x));
  renderIngredientsBrowser();
}

function listenToFavorites(homeId) {
  if (state.unsubFavs) { state.unsubFavs(); state.unsubFavs = null; }
  const favQ = collection(db, "homes", homeId, "favorites");
  state.unsubFavs = onSnapshot(favQ, (snap) => {
    state.favorites = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderFavoritesList();
  });
}

function renderProfileInfo() {
  $("prof-name").textContent = state.profile.name;
  $("prof-phone").textContent = state.profile.phone;
  $("prof-email").textContent = state.profile.email;
}

function renderInvitesUI() {
  const list = $("pending-invites-list");
  list.innerHTML = "";
  const count = state.pendingInvites.length;
  $("invites-section").classList.toggle("hidden", count === 0);
  $("nav-invite-dot").classList.toggle("hidden", count === 0);
  $("invite-count").textContent = String(count);

  state.pendingInvites.forEach((inv) => {
    const item = document.createElement("div");
    item.className = "invite-item";
    item.innerHTML = `
      <div>
        <strong>${escapeHtml(inv.homeName)}</strong>
        <p class="muted small">${escapeHtml(inv.invitedByName)} (${inv.invitedByPhone}) invited you to join.</p>
      </div>
      <div class="row-actions">
        <button class="btn btn-primary btn-sm" data-action="approve">Approve</button>
        <button class="btn btn-secondary btn-sm" data-action="reject">Reject</button>
      </div>
    `;
    item.querySelector('[data-action="approve"]').addEventListener("click", () => respondToInvite(inv, "accepted"));
    item.querySelector('[data-action="reject"]').addEventListener("click", () => respondToInvite(inv, "rejected"));
    list.appendChild(item);
  });
}

async function respondToInvite(inv, decision) {
  try {
    if (decision === "accepted") {
      const batch = writeBatch(db);
      batch.update(doc(db, "homes", inv.homeId), {
        memberUids: arrayUnion(state.authUser.uid),
        [`members.${state.authUser.uid}`]: {
          name: state.profile.name, phone: state.profile.phone, email: state.profile.email
        },
        updatedAt: serverTimestamp()
      });
      batch.update(doc(db, "invites", inv.id), {
        status: "accepted", toUid: state.authUser.uid, respondedAt: serverTimestamp()
      });
      await batch.commit();
      state.activeHomeId = inv.homeId;
      localStorage.setItem("activeHomeId", inv.homeId);
      listenToFavorites(inv.homeId);
      showToast(`Joined "${inv.homeName}"!`);
    } else {
      await updateDoc(doc(db, "invites", inv.id), {
        status: "rejected", toUid: state.authUser.uid, respondedAt: serverTimestamp()
      });
      showToast("Invitation rejected.");
    }
  } catch (err) {
    showToast("Could not update invite (Home may already have 10 members).");
  }
}

function renderHomesUI() {
  const pillList = $("homes-pill-list");
  const inviteSelect = $("invite-home-select");
  const manageWrap = $("profile-homes-manage");
  pillList.innerHTML = "";
  inviteSelect.innerHTML = "";
  manageWrap.innerHTML = "";

  if (state.homes.length === 0) {
    $("header-home-name").textContent = "No Home Selected";
    $("active-home-panel").classList.add("hidden");
    return;
  }

  state.homes.forEach((h) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = `home-pill ${h.id === state.activeHomeId ? "active" : ""}`;
    pill.textContent = h.name;
    pill.addEventListener("click", () => {
      state.activeHomeId = h.id;
      localStorage.setItem("activeHomeId", h.id);
      syncLocalIngredientsFromHome();
      listenToFavorites(h.id);
      renderHomesUI();
      renderCookContext();
    });
    pillList.appendChild(pill);

    const opt = document.createElement("option");
    opt.value = h.id;
    opt.textContent = `${h.name} (${h.memberUids.length}/${MAX_MEMBERS_PER_HOME})`;
    inviteSelect.appendChild(opt);

    const box = document.createElement("div");
    box.className = "manage-home-row";
    box.innerHTML = `
      <div class="section-header" style="margin-bottom:0">
        <strong>${escapeHtml(h.name)} (${h.memberUids.length}/${MAX_MEMBERS_PER_HOME})</strong>
        <button class="btn btn-chip" type="button" data-leave="${h.id}">Leave</button>
      </div>
      <div class="stack" style="gap:4px">
        ${Object.entries(h.members || {}).map(([uid, m]) => `
          <div class="member-row">
            <span>${escapeHtml(m.name)} (${m.phone})${uid === state.authUser.uid ? " • You" : ""}</span>
          </div>
        `).join("")}
      </div>
    `;
    box.querySelector(`[data-leave="${h.id}"]`).addEventListener("click", () => leaveHome(h));
    manageWrap.appendChild(box);
  });

  if (state.activeHomeId) inviteSelect.value = state.activeHomeId;

  const activeHome = getActiveHome();
  if (!activeHome) return;

  $("active-home-panel").classList.remove("hidden");
  $("header-home-name").textContent = activeHome.name;
  $("home-detail-title").textContent = activeHome.name;
  $("appliances-home-label").textContent = activeHome.name;
  $("key-home-name").textContent = activeHome.name;
  $("gemini-key-input").value = activeHome.geminiApiKey || "";

  const count = activeHome.memberUids.length;
  $("home-member-summary").textContent = `${count} of ${MAX_MEMBERS_PER_HOME} members • ${
    count > 1 ? "Shared Family Home" : "Personal Kitchen"
  }`;

  const chipsWrap = $("home-members-chips");
  chipsWrap.innerHTML = "";
  Object.entries(activeHome.members || {}).forEach(([uid, m]) => {
    const chip = document.createElement("span");
    chip.className = "member-chip";
    chip.textContent = `${m.name}${uid === state.authUser.uid ? " (You)" : ""}`;
    chipsWrap.appendChild(chip);
  });

  renderAppliances(activeHome);
}

function renderAppliances(home) {
  const wrap = $("appliances-checklist");
  wrap.innerHTML = "";
  const selected = new Set(home.appliances || []);

  APPLIANCE_LIST.forEach((item) => {
    const isChecked = selected.has(item.id);
    const label = document.createElement("label");
    label.className = `appliance-item ${isChecked ? "checked" : ""}`;
    label.innerHTML = `<input type="checkbox" ${isChecked ? "checked" : ""} /><span>${item.label}</span>`;
    label.querySelector("input").addEventListener("change", async (e) => {
      const checked = e.target.checked;
      label.classList.toggle("checked", checked);
      $("appliance-save-status").textContent = "Saving...";
      try {
        await updateDoc(doc(db, "homes", home.id), {
          appliances: checked ? arrayUnion(item.id) : arrayRemove(item.id),
          updatedAt: serverTimestamp()
        });
        $("appliance-save-status").textContent = "Synced";
      } catch (err) {
        $("appliance-save-status").textContent = "Error";
        showToast("Failed to update appliances.");
      }
    });
    wrap.appendChild(label);
  });
}

// ==========================================
// COOK TAB: MODE SWITCHER, CACHING & AI CHEF
// ==========================================

$("mode-by-ingredients").addEventListener("click", () => setCookMode("ingredients"));
$("mode-by-dish").addEventListener("click", () => setCookMode("dish"));

function setCookMode(mode) {
  state.cookMode = mode;
  $("mode-by-ingredients").classList.toggle("active", mode === "ingredients");
  $("mode-by-dish").classList.toggle("active", mode === "dish");
  $("cook-panel-ingredients").classList.toggle("hidden", mode !== "ingredients");
  $("cook-panel-dish").classList.toggle("hidden", mode !== "dish");
  $("btn-another-recipe").classList.toggle("hidden", mode !== "ingredients");
}

function getActiveApplianceNames() {
  const home = getActiveHome();
  if (!home) return [];
  return APPLIANCE_LIST
    .filter((a) => (home.appliances || []).includes(a.id))
    .map((a) => a.label.replace(/^[^\s]+\s/, ""));
}

function renderCookContext() {
  const home = getActiveHome();
  if (!home) return;
  const labels = getActiveApplianceNames();
  $("ing-home-name").textContent = home.name;
  $("chef-context-line").textContent = labels.length
    ? `${home.name} • Appliances: ${labels.join(", ")}`
    : `${home.name} • No appliances checked yet (add in Home tab)`;

  const hasKey = Boolean(home.geminiApiKey && home.geminiApiKey.trim().length > 10);
  $("chef-missing-key-alert").classList.toggle("hidden", hasKey);
}

$("btn-goto-key").addEventListener("click", () => {
  switchTab("profile");
  $("gemini-key-input").focus();
});

$("form-gemini-key").addEventListener("submit", async (e) => {
  e.preventDefault();
  const home = getActiveHome();
  if (!home) return;
  const key = $("gemini-key-input").value.trim();
  if (!key) return showToast("Paste your Gemini API key first.");
  await updateDoc(doc(db, "homes", home.id), {
    geminiApiKey: key,
    updatedAt: serverTimestamp()
  });
  $("key-status-msg").textContent = `Key saved securely for "${home.name}"!`;
  $("key-status-msg").classList.remove("hidden");
  showToast("Gemini API key saved!");
});

$("btn-test-key").addEventListener("click", async () => {
  const key = $("gemini-key-input").value.trim() || getActiveHome()?.geminiApiKey;
  if (!key) return showToast("Enter a key first.");
  $("key-status-msg").textContent = "Testing connection...";
  $("key-status-msg").classList.remove("hidden");
  try {
    await callGeminiRaw(key, "Reply with OK", null);
    $("key-status-msg").textContent = "✅ Key works! AI Home Chef is ready.";
  } catch (err) {
    $("key-status-msg").textContent = "❌ Key test failed: " + err.message;
  }
});

function syncPrefButtons(groupIds, stateKey, val) {
  state[stateKey] = val;
  groupIds.forEach((id) => {
    const container = $(id);
    if (!container) return;
    container.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.dataset.val === val);
    });
  });
}

function bindSyncedSegGroups(groupIds, stateKey) {
  groupIds.forEach((id) => {
    const container = $(id);
    if (!container) return;
    container.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => syncPrefButtons(groupIds, stateKey, btn.dataset.val));
    });
  });
}

bindSyncedSegGroups(["opt-meal-type"], "mealType");
bindSyncedSegGroups(["opt-meal-weight", "dish-opt-meal-weight"], "mealWeight");
bindSyncedSegGroups(["opt-prep-mode", "dish-opt-prep-mode"], "prepMode");
bindSyncedSegGroups(["opt-servings", "dish-opt-servings"], "servings");

$("ing-search").addEventListener("input", (e) => {
  state.ingSearch = e.target.value.trim().toLowerCase();
  renderIngredientsBrowser();
});

$("btn-basic-masala").addEventListener("click", () => {
  BASIC_SPICES_PRESET.forEach((item) => state.selectedIngredients.add(item));
  savePantryDebounced();
  renderIngredientsBrowser();
  showToast("Basic spices & onion/tomato added!");
});

$("btn-clear-ing").addEventListener("click", () => {
  state.selectedIngredients.clear();
  savePantryDebounced();
  renderIngredientsBrowser();
});

$("btn-add-custom-ing").addEventListener("click", addCustomIngredient);
$("custom-ing-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); addCustomIngredient(); }
});

function addCustomIngredient() {
  const raw = $("custom-ing-input").value.trim();
  if (!raw) return;
  if (containsMaida(raw)) {
    $("custom-ing-input").value = "";
    return showToast("Maida is blocked! Try whole wheat atta, besan, or oats.");
  }
  if (!state.customIngredients.includes(raw) && !INGREDIENT_CATALOG.some((c) => c.items.includes(raw))) {
    state.customIngredients.push(raw);
  }
  state.selectedIngredients.add(raw);
  $("custom-ing-input").value = "";
  savePantryDebounced();
  renderIngredientsBrowser();
}

let pantryTimer = null;
function savePantryDebounced() {
  const home = getActiveHome();
  if (!home) return;
  clearTimeout(pantryTimer);
  pantryTimer = setTimeout(() => {
    updateDoc(doc(db, "homes", home.id), {
      pantryIngredients: Array.from(state.selectedIngredients),
      updatedAt: serverTimestamp()
    }).catch(() => {});
  }, 500);
}

function renderIngredientsBrowser() {
  const wrap = $("ingredients-browser");
  const preview = $("selected-ing-preview");
  $("selected-ing-count").textContent = String(state.selectedIngredients.size);

  preview.innerHTML = "";
  preview.classList.toggle("hidden", state.selectedIngredients.size === 0);
  Array.from(state.selectedIngredients).forEach((name) => {
    const tag = document.createElement("span");
    tag.className = "sel-tag";
    tag.innerHTML = `${escapeHtml(name)} <span>✕</span>`;
    tag.addEventListener("click", () => {
      state.selectedIngredients.delete(name);
      savePantryDebounced();
      renderIngredientsBrowser();
    });
    preview.appendChild(tag);
  });

  wrap.innerHTML = "";
  const catalog = [...INGREDIENT_CATALOG];
  if (state.customIngredients.length > 0) {
    catalog.unshift({ category: "Custom Added", items: state.customIngredients });
  }

  const q = state.ingSearch;
  let anyMatch = false;

  catalog.forEach((cat) => {
    const filtered = q ? cat.items.filter((i) => i.toLowerCase().includes(q)) : cat.items;
    if (filtered.length === 0) return;
    anyMatch = true;

    const section = document.createElement("div");
    const title = document.createElement("div");
    title.className = "ing-cat-title";
    title.textContent = cat.category;
    section.appendChild(title);

    const grid = document.createElement("div");
    grid.className = "checklist-grid";

    filtered.forEach((item) => {
      const checked = state.selectedIngredients.has(item);
      const lbl = document.createElement("label");
      lbl.className = `ing-item ${checked ? "checked" : ""}`;
      lbl.innerHTML = `<input type="checkbox" ${checked ? "checked" : ""} /><span>${escapeHtml(item)}</span>`;
      lbl.querySelector("input").addEventListener("change", (e) => {
        if (e.target.checked) state.selectedIngredients.add(item);
        else state.selectedIngredients.delete(item);
        savePantryDebounced();
        renderIngredientsBrowser();
      });
      grid.appendChild(lbl);
    });

    section.appendChild(grid);
    wrap.appendChild(section);
  });

  if (!anyMatch) {
    wrap.innerHTML = `<p class="muted small">No matching ingredient found. Use "+ Add" above to add it!</p>`;
  }
}

async function hashCacheObj(obj) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify({ v: RECIPE_FORMAT_VERSION, ...obj })));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

const RECIPE_SCHEMA = {
  type: "object",
  properties: {
    dishName: { type: "string" },
    tagline: { type: "string" },
    cookingTimeMinutes: { type: "integer" },
    appliancesUsed: { type: "array", items: { type: "string" } },
    totalNutrition: {
      type: "object",
      properties: {
        caloriesKcal: { type: "integer" },
        proteinG: { type: "number" },
        carbsG: { type: "number" },
        fatG: { type: "number" },
        fiberG: { type: "number" }
      },
      required: ["caloriesKcal", "proteinG", "carbsG", "fatG", "fiberG"]
    },
    portionGuide: { type: "string" },
    ingredientsWithQty: {
      type: "array",
      description: "Each ingredient MUST specify exact Indian vessel + tbsp/tsp/g equivalent, never plain '1 cup'.",
      items: {
        type: "object",
        properties: {
          item: { type: "string" },
          quantity: { type: "string", description: "Example: '1 katori (~150 ml / 10 tbsp)' or '2 tbsp (6 tsp)'" },
          vesselType: { type: "string", description: "One of: katori, big_mug, chai_cup, tablespoon, teaspoon, grams, piece, pinch" }
        },
        required: ["item", "quantity", "vesselType"]
      }
    },
    steps: {
      type: "array",
      description: "MANDATORY: Put ingredient quantities in parentheses inside EVERY step, e.g. 'Whisk suji (1 katori / 10 tbsp) and curd (4 tbsp)'. Explicitly name techniques like 'dry baking', 'tadka', 'bhuna', 'preheat', 'fold in'.",
      items: { type: "string" }
    },
    glossary: {
      type: "array",
      description: "2 to 5 unfamiliar cooking terms/techniques appearing verbatim in steps (e.g. 'dry baking', 'gasket and whistle', 'preheat', 'fold', 'tadka') with <=30 word explanations.",
      items: {
        type: "object",
        properties: {
          term: { type: "string" },
          explanation: { type: "string" }
        },
        required: ["term", "explanation"]
      }
    },
    healthyOrStorageTip: { type: "string" }
  },
  required: [
    "dishName", "tagline", "cookingTimeMinutes", "appliancesUsed",
    "totalNutrition", "portionGuide", "ingredientsWithQty", "steps", "glossary", "healthyOrStorageTip"
  ]
};

const SHARED_CHEF_RULES = `
MEASUREMENT CLARITY RULE:
- NEVER write a vague "1 cup" alone! Always clarify the Indian vessel AND tablespoon/teaspoon or gram equivalent:
  e.g. "1 katori (~150 ml / 10 tbsp)", "1 big mug (~240 ml / 16 tbsp)", "1 chai cup (~120 ml / 8 tbsp)", "2 tbsp (6 tsp)".
- Set vesselType on each ingredient to one of: "katori", "big_mug", "chai_cup", "tablespoon", "teaspoon", "grams", "piece", "pinch".

INLINE STEP QUANTITIES & TERMINOLOGY RULE:
- MANDATORY: In EVERY step, write the exact quantity in parentheses right next to each ingredient! Example: "Whisk eggs (2), jaggery powder (4 tbsp), and ghee (1.5 tbsp) until smooth."
- If baking in a pressure cooker/kadhai without water, explicitly use the phrase "dry baking" AND clarify "do NOT add water, remove the whistle and gasket, and place a salt layer or stand at the bottom".
- Put 2–5 cooking techniques appearing verbatim in the steps into "glossary" with <=30-word explanations.`;

$("btn-generate-recipe").addEventListener("click", () => generateRecipeFromIngredients(false));
$("btn-another-recipe").addEventListener("click", () => generateRecipeFromIngredients(true));

async function generateRecipeFromIngredients(excludePrevious) {
  const home = getActiveHome();
  if (!home) return;
  const apiKey = home.geminiApiKey?.trim();
  if (!apiKey) {
    showToast("Please add your free Gemini API key in the Profile tab first.");
    return switchTab("profile");
  }
  if (state.selectedIngredients.size < 2) return showToast("Select at least 2 ingredients to cook with!");

  const appliances = getActiveApplianceNames();
  if (appliances.length === 0) return showToast("Select at least 1 kitchen appliance in the Home tab!");

  const note = $("chef-note").value.trim();
  if (containsMaida(note)) return showToast("Maida is strictly excluded! Remove maida from your note.");

  if (!excludePrevious) {
    state.recentDishNames = [];
    state.variantIndex = 0;
  } else {
    state.variantIndex += 1;
  }

  $("btn-generate-recipe").disabled = true;
  $("recipe-loading").classList.remove("hidden");
  $("recipe-result-card").classList.add("hidden");

  try {
    const cacheKey = await hashCacheObj({
      mode: "ingredients",
      ingredients: Array.from(state.selectedIngredients).map((s) => s.toLowerCase()).sort(),
      appliances: [...appliances].sort(),
      mealType: state.mealType,
      mealWeight: state.mealWeight,
      prepMode: state.prepMode,
      servings: state.servings,
      note: note.toLowerCase(),
      variant: state.variantIndex
    });
    const localKey = `rcache_${cacheKey}`;

    const cached = await checkCaches(localKey, cacheKey);
    if (cached) {
      state.lastRecipe = cached;
      state.recentDishNames.push(cached.dishName);
      return renderRecipeCard(cached);
    }

    const systemPrompt = `You are a practical Indian Home Cooking & Weight-Loss Chef.
RULES:
1. NEVER use maida (refined/all-purpose flour). Use besan, moong dal, oats, whole wheat atta, suji/rava, or millets instead.
2. Focus ONLY on simple, low-oil Indian HOME-STYLE cooking.
3. ONLY use cooking methods possible with: ${appliances.join(", ")}.
4. Primarily use the user's selected ingredients & spices (plain water is always available).
5. Know classic & healthy Indian dishes: dosa, sambar, paneer butter masala, chole, kala chana, rajma, bhindi fry, aloo bhindi, dal palak, dal tadka, chilla, chilla pizza, chilla quesadilla, chicken breast, chicken masala, butter chicken, egg masala, egg bhurji, omelette.
6. Scale every ingredient accurately for ${state.servings} people (1.5 = 1 full + 1 light portion).
7. Calculate nutrition macros (Calories, Protein, Carbs, Fat, Fiber) for the ENTIRE PREPARED MEAL IN FULL.
${SHARED_CHEF_RULES}`;

    const userPrompt = `Plan 1 healthy Indian home-style dish:
- Appliances: ${appliances.join(", ")}
- Ingredients: ${Array.from(state.selectedIngredients).join(", ")}
- Meal: ${state.mealType} | ${state.mealWeight} | ${state.prepMode} | People: ${state.servings}
${note ? `- Note: ${note}` : ""}
${state.recentDishNames.length ? `- Do NOT repeat: ${state.recentDishNames.join(", ")}` : ""}
Remember: Put (quantities) inside EVERY step, clarify Indian vessels (katori/big mug/chai cup + tbsp), and include glossary terms.`;

    let recipe = await callGeminiWithNoMaida(apiKey, userPrompt, systemPrompt, RECIPE_SCHEMA);
    const fullRecipe = { ...recipe, servings: state.servings, mealType: state.mealType, prepMode: state.prepMode };

    saveToCaches(localKey, cacheKey, fullRecipe);
    state.lastRecipe = fullRecipe;
    state.recentDishNames.push(fullRecipe.dishName);
    renderRecipeCard(fullRecipe);
  } catch (err) {
    showToast("AI Chef error: " + err.message);
  } finally {
    $("btn-generate-recipe").disabled = false;
    $("recipe-loading").classList.add("hidden");
  }
}

$("form-dish-lookup").addEventListener("submit", async (e) => {
  e.preventDefault();
  const home = getActiveHome();
  if (!home) return;
  const apiKey = home.geminiApiKey?.trim();
  if (!apiKey) {
    showToast("Please add your free Gemini API key in the Profile tab first.");
    return switchTab("profile");
  }

  const dishQuery = $("dish-query-input").value.trim();
  if (!dishQuery) return;
  if (containsMaida(dishQuery)) {
    return showToast("Maida is blocked! Ask for the dish name (e.g. Naan or Pizza) for a healthy version.");
  }

  const appliances = getActiveApplianceNames();
  if (appliances.length === 0) return showToast("Select at least 1 kitchen appliance in the Home tab!");

  state.dishQuery = dishQuery;
  state.dishExtraItems = [];
  $("btn-fetch-dish-ings").disabled = true;
  $("dish-ing-loading").classList.remove("hidden");
  $("dish-ing-step2").classList.add("hidden");
  $("recipe-result-card").classList.add("hidden");

  try {
    const cacheKey = await hashCacheObj({
      mode: "dish_blueprint",
      dish: dishQuery.toLowerCase(),
      appliances: [...appliances].sort()
    });
    const localKey = `rcache_${cacheKey}`;

    let blueprint = await checkCaches(localKey, cacheKey);

    if (!blueprint) {
      const systemPrompt = `You are a practical Indian Home Cooking & Weight-Loss Chef.
When asked for a specific dish:
1. NEVER list maida (refined/all-purpose flour) in mustHave or optional ingredients. Use whole wheat atta, besan, moong dal, oats, suji/rava, or millets instead.
2. Adapt for simple HOME-STYLE cooking using ONLY: ${appliances.join(", ")}.
3. Split into:
   - mustHave: 5-10 essential core ingredients & spices.
   - optional: 4-8 flavor boosters or healthy add-ins.
4. In adaptationNote, briefly explain how it adapts to their appliances or healthy swaps.`;

      const userPrompt = `Dish requested: "${dishQuery}"
Available appliances: ${appliances.join(", ")}
Return mustHave and optional ingredients for a healthy home-style version.`;

      const blueprintSchema = {
        type: "object",
        properties: {
          cleanDishTitle: { type: "string" },
          adaptationNote: { type: "string" },
          mustHave: { type: "array", items: { type: "string" } },
          optional: { type: "array", items: { type: "string" } }
        },
        required: ["cleanDishTitle", "adaptationNote", "mustHave", "optional"]
      };

      blueprint = await callGeminiWithNoMaida(apiKey, userPrompt, systemPrompt, blueprintSchema);
      saveToCaches(localKey, cacheKey, blueprint);
    }

    state.dishQuery = blueprint.cleanDishTitle || dishQuery;
    state.dishMustItems = (blueprint.mustHave || []).filter((x) => !containsMaida(x));
    state.dishOptItems = (blueprint.optional || []).filter((x) => !containsMaida(x));

    const pantryLower = new Set(Array.from(state.selectedIngredients).map((x) => x.toLowerCase()));
    state.dishCheckedItems = new Set(state.dishMustItems);
    state.dishOptItems.forEach((opt) => {
      const optLow = opt.toLowerCase();
      for (const p of pantryLower) {
        if (optLow.includes(p) || p.includes(optLow)) {
          state.dishCheckedItems.add(opt);
          break;
        }
      }
    });

    $("dish-step2-title").textContent = `2. Ingredients for ${state.dishQuery}`;
    if (blueprint.adaptationNote) {
      $("dish-swap-note").textContent = blueprint.adaptationNote;
      $("dish-swap-note").classList.remove("hidden");
    } else {
      $("dish-swap-note").classList.add("hidden");
    }

    renderDishIngredientStep();
    $("dish-ing-step2").classList.remove("hidden");
  } catch (err) {
    showToast("Could not load ingredients: " + err.message);
  } finally {
    $("btn-fetch-dish-ings").disabled = false;
    $("dish-ing-loading").classList.add("hidden");
  }
});

$("btn-dish-add-extra").addEventListener("click", addDishExtra);
$("dish-extra-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); addDishExtra(); }
});

function addDishExtra() {
  const val = $("dish-extra-input").value.trim();
  if (!val) return;
  if (containsMaida(val)) {
    $("dish-extra-input").value = "";
    return showToast("Maida is blocked! Try whole wheat atta, besan, or oats.");
  }
  if (!state.dishOptItems.includes(val) && !state.dishMustItems.includes(val)) {
    state.dishOptItems.push(val);
  }
  state.dishCheckedItems.add(val);
  $("dish-extra-input").value = "";
  renderDishIngredientStep();
}

function renderDishIngredientStep() {
  const renderList = (elId, items) => {
    const wrap = $(elId);
    wrap.innerHTML = "";
    items.forEach((item) => {
      const checked = state.dishCheckedItems.has(item);
      const lbl = document.createElement("label");
      lbl.className = `ing-item ${checked ? "checked" : ""}`;
      lbl.innerHTML = `<input type="checkbox" ${checked ? "checked" : ""} /><span>${escapeHtml(item)}</span>`;
      lbl.querySelector("input").addEventListener("change", (e) => {
        if (e.target.checked) state.dishCheckedItems.add(item);
        else state.dishCheckedItems.delete(item);
        lbl.classList.toggle("checked", e.target.checked);
      });
      wrap.appendChild(lbl);
    });
  };

  renderList("dish-must-list", state.dishMustItems);
  renderList("dish-opt-list", state.dishOptItems);
}

$("btn-generate-from-dish").addEventListener("click", async () => {
  const home = getActiveHome();
  if (!home) return;
  const apiKey = home.geminiApiKey?.trim();
  if (!apiKey) return showToast("Add your Gemini key in Profile first.");

  const finalized = Array.from(state.dishCheckedItems);
  if (finalized.length === 0) return showToast("Check at least a few ingredients you have!");

  const missingMust = state.dishMustItems.filter((m) => !state.dishCheckedItems.has(m));
  const appliances = getActiveApplianceNames();

  $("btn-generate-from-dish").disabled = true;
  $("recipe-loading").classList.remove("hidden");
  $("recipe-result-card").classList.add("hidden");

  try {
    const cacheKey = await hashCacheObj({
      mode: "specific_dish_recipe",
      dish: state.dishQuery.toLowerCase(),
      finalized: finalized.map((s) => s.toLowerCase()).sort(),
      appliances: [...appliances].sort(),
      mealWeight: state.mealWeight,
      prepMode: state.prepMode,
      servings: state.servings
    });
    const localKey = `rcache_${cacheKey}`;

    const cached = await checkCaches(localKey, cacheKey);
    if (cached) {
      state.lastRecipe = cached;
      return renderRecipeCard(cached);
    }

    const systemPrompt = `You are a practical Indian Home Cooking & Weight-Loss Chef.
RULES:
1. NEVER suggest maida (refined/all-purpose flour) anywhere.
2. Simple, low-oil Indian HOME-STYLE cooking only.
3. ONLY use cooking steps possible with: ${appliances.join(", ")}.
4. ONLY use the finalized ingredients the user actually checked (plus plain water). Adapt cleanly if a must-have item is missing.
5. Scale every ingredient accurately for ${state.servings} people (1.5 = 1 full + 1 light portion).
6. Calculate realistic nutrition macros (Calories, Protein, Carbs, Fat, Fiber) for the ENTIRE PREPARED MEAL IN FULL.
${SHARED_CHEF_RULES}`;

    const userPrompt = `Write the final home-style recipe for "${state.dishQuery}":
- Appliances: ${appliances.join(", ")}
- Finalized Ingredients: ${finalized.join(", ")}
${missingMust.length ? `- Missing Items (do NOT use): ${missingMust.join(", ")}` : ""}
- Meal Weight: ${state.mealWeight} | Prep Mode: ${state.prepMode} | People: ${state.servings}
Remember: Put (quantities) inside EVERY step, clarify Indian vessels (katori/big mug/chai cup + tbsp), and include 'dry baking' + glossary terms.`;

    const recipe = await callGeminiWithNoMaida(apiKey, userPrompt, systemPrompt, RECIPE_SCHEMA);
    const fullRecipe = {
      ...recipe,
      servings: state.servings,
      mealType: state.dishQuery,
      prepMode: state.prepMode
    };

    saveToCaches(localKey, cacheKey, fullRecipe);
    state.lastRecipe = fullRecipe;
    renderRecipeCard(fullRecipe);
  } catch (err) {
    showToast("AI Chef error: " + err.message);
  } finally {
    $("btn-generate-from-dish").disabled = false;
    $("recipe-loading").classList.add("hidden");
  }
});

async function checkCaches(localKey, cacheKey) {
  const localCached = localStorage.getItem(localKey);
  if (localCached) {
    const parsed = JSON.parse(localCached);
    if (!recipeHasMaida(parsed)) {
      showToast("⚡ Loaded instantly from device cache!");
      return parsed;
    }
  }
  const cacheSnap = await getDoc(doc(db, "recipeCache", cacheKey));
  if (cacheSnap.exists()) {
    const cached = cacheSnap.data().recipe;
    if (cached && !recipeHasMaida(cached)) {
      localStorage.setItem(localKey, JSON.stringify(cached));
      showToast("⚡ Served from shared recipe cache!");
      return cached;
    }
  }
  return null;
}

function saveToCaches(localKey, cacheKey, payload) {
  localStorage.setItem(localKey, JSON.stringify(payload));
  setDoc(doc(db, "recipeCache", cacheKey), { recipe: payload, createdAt: serverTimestamp() }).catch(() => {});
}

async function callGeminiWithNoMaida(apiKey, userPrompt, systemPrompt, schema) {
  let out = await callGeminiRaw(apiKey, userPrompt, { systemPrompt, schema });
  if (recipeHasMaida(out)) {
    out = await callGeminiRaw(
      apiKey,
      userPrompt + "\nCRITICAL: Your previous response included maida as an ingredient. Replace maida completely with whole wheat atta, suji/rava, besan, or oats.",
      { systemPrompt, schema }
    );
  }
  if (recipeHasMaida(out)) {
    throw new Error("Response violated the No-Maida rule. Please try again.");
  }
  return out;
}

function extractGeminiText(data) {
  if (Array.isArray(data?.outputs)) {
    for (let i = data.outputs.length - 1; i >= 0; i--) {
      if (data.outputs[i]?.text) return data.outputs[i].text;
    }
  }
  if (Array.isArray(data?.steps)) {
    for (let i = data.steps.length - 1; i >= 0; i--) {
      const step = data.steps[i];
      if (Array.isArray(step?.content)) {
        const txt = step.content.map((c) => c?.text || "").join("").trim();
        if (txt) return txt;
      }
    }
  }
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

async function callGeminiRaw(apiKey, userPrompt, opts) {
  let lastErr = null;

  for (const m of GEMINI_MODELS) {
    const body = {
      model: m.id,
      input: userPrompt,
      generation_config: {
        thinking_level: m.thinking
      }
    };
    if (opts?.systemPrompt) body.system_instruction = opts.systemPrompt;
    if (opts?.schema) {
      body.response_format = {
        type: "text",
        mime_type: "application/json",
        schema: opts.schema
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);

    try {
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      clearTimeout(timer);

      const data = await res.json();
      if (!res.ok) {
        lastErr = new Error(data?.error?.message || `HTTP ${res.status}`);
        if (res.status === 429) throw new Error("Free quota busy—wait 20 seconds and tap again.");
        if (res.status === 404 || res.status === 400) continue;
        throw lastErr;
      }

      let text = extractGeminiText(data).trim();
      if (!text) throw new Error("Empty response from Gemini.");
      if (opts?.schema) {
        text = text.replace(/^\x60{3}json\s*/i, "").replace(/\x60{3}$/i, "").trim();
        return JSON.parse(text);
      }
      return text;
    } catch (err) {
      clearTimeout(timer);
      if (err.name === "AbortError") {
        lastErr = new Error(`${m.id} timed out`);
        continue;
      }
      throw err;
    }
  }

  throw lastErr || new Error("No Gemini model responded in time.");
}

function getVesselIcon(vesselType, qtyStr) {
  const key = String(vesselType || "").toLowerCase().trim();
  if (VESSEL_ICON_MAP[key]) return VESSEL_ICON_MAP[key];
  const q = String(qtyStr || "").toLowerCase();
  if (q.includes("katori") || q.includes("bowl")) return "🥣";
  if (q.includes("chai")) return "☕";
  if (q.includes("mug") || q.includes("cup") || q.includes("glass")) return "🥛";
  if (q.includes("tbsp") || q.includes("tsp") || q.includes("spoon")) return "🥄";
  if (q.includes("pinch")) return "🤏";
  if (q.includes("g") || q.includes("ml") || q.includes("kg")) return "⚖️";
  return "🧂";
}

function buildMergedGlossary(aiGlossary) {
  const merged = [];
  const seen = new Set();
  const addEntry = (g) => {
    if (!g?.term || !g?.explanation) return;
    const key = g.term.trim().toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    merged.push({ term: g.term.trim(), explanation: g.explanation.trim() });
  };
  (aiGlossary || []).forEach(addEntry);
  BUILTIN_COOKING_GLOSSARY.forEach(addEntry);
  return merged;
}

function formatStepHtml(stepText, glossary) {
  let html = escapeHtml(stepText);
  const tokens = [];

  const sortedTerms = (glossary || [])
    .map((g, idx) => ({ ...g, idx }))
    .sort((a, b) => b.term.length - a.term.length);

  sortedTerms.forEach((g) => {
    const escapedTerm = escapeHtml(g.term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b(${escapedTerm})\\b`, "gi");
    html = html.replace(regex, (match) => {
      const token = `@@GTERM_${tokens.length}@@`;
      tokens.push(`<button type="button" class="term-link" data-gidx="${g.idx}">${match}</button>`);
      return token;
    });
  });

  html = html.replace(/\(([^()]*\d[^()]*)\)/g, '<span class="step-qty">($1)</span>');

  tokens.forEach((replacement, i) => {
    html = html.replace(`@@GTERM_${i}@@`, replacement);
  });

  return html;
}

function renderRecipeCard(r) {
  $("term-popover").classList.add("hidden");
  state.activeGlossary = buildMergedGlossary(r.glossary);

  $("res-style-badge").textContent = `${r.mealType} • ${r.prepMode} • Home-Style`;
  $("res-title").textContent = r.dishName;
  $("res-subtitle").textContent = r.tagline;

  const meta = $("res-meta-pills");
  meta.innerHTML = `
    <span class="member-chip">⏱️ ${r.cookingTimeMinutes} mins</span>
    ${(r.appliancesUsed || []).map((a) => `<span class="member-chip">🍳 ${escapeHtml(a)}</span>`).join("")}
  `;

  $("res-servings-label").textContent = r.servings;
  $("mac-cal").textContent = `${Math.round(r.totalNutrition.caloriesKcal)} kcal`;
  $("mac-pro").textContent = `${r.totalNutrition.proteinG} g`;
  $("mac-carb").textContent = `${r.totalNutrition.carbsG} g`;
  $("mac-fat").textContent = `${r.totalNutrition.fatG} g`;
  $("mac-fib").textContent = `${r.totalNutrition.fiberG} g`;

  const pNote = $("res-portion-note");
  if (r.portionGuide) {
    pNote.textContent = r.portionGuide;
    pNote.classList.remove("hidden");
  } else {
    pNote.classList.add("hidden");
  }

  $("res-ingredients").innerHTML = (r.ingredientsWithQty || [])
    .map((ing) => {
      const icon = getVesselIcon(ing.vesselType, ing.quantity);
      return `<li><span class="ing-vessel-icon" title="${escapeHtml(ing.vesselType || "")}">${icon}</span><span><strong>${escapeHtml(ing.quantity)}</strong> — ${escapeHtml(ing.item)}</span></li>`;
    })
    .join("");

  const stepsEl = $("res-steps");
  stepsEl.innerHTML = (r.steps || [])
    .map((s) => `<li>${formatStepHtml(s, state.activeGlossary)}</li>`)
    .join("");

  stepsEl.querySelectorAll(".term-link").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const g = state.activeGlossary[Number(btn.dataset.gidx)];
      if (g) openTermPopover(btn, g);
    });
  });

  if (r.healthyOrStorageTip) {
    $("res-tips").textContent = r.healthyOrStorageTip;
    $("res-tips-box").classList.remove("hidden");
  } else {
    $("res-tips-box").classList.add("hidden");
  }

  $("recipe-result-card").classList.remove("hidden");
  $("recipe-result-card").scrollIntoView({ behavior: "smooth", block: "start" });
}

$("btn-save-favorite").addEventListener("click", async () => {
  const home = getActiveHome();
  if (!home || !state.lastRecipe) return;
  await addDoc(collection(db, "homes", home.id, "favorites"), {
    ...state.lastRecipe,
    savedBy: state.profile.name,
    savedAt: serverTimestamp()
  });
  showToast(`Saved to "${home.name}" favorites!`);
});

function renderFavoritesList() {
  const wrap = $("favorites-list");
  $("fav-count").textContent = String(state.favorites.length);
  wrap.innerHTML = "";
  if (state.favorites.length === 0) {
    wrap.innerHTML = `<p class="muted small" style="margin:0;">No saved favorites in this Home yet.</p>`;
    return;
  }

  state.favorites.forEach((fav) => {
    const row = document.createElement("div");
    row.className = "fav-item";
    row.innerHTML = `
      <div style="cursor:pointer; flex:1;" data-open="1">
        <strong>${escapeHtml(fav.dishName)}</strong>
        <p class="muted small" style="margin:2px 0 0;">
          ${fav.totalNutrition?.caloriesKcal || "-"} kcal • ${fav.totalNutrition?.proteinG || "-"}g protein • ${fav.servings || "-"} people
        </p>
      </div>
      <button class="btn btn-chip" type="button" data-del="1">Remove</button>
    `;
    row.querySelector('[data-open="1"]').addEventListener("click", () => renderRecipeCard(fav));
    row.querySelector('[data-del="1"]').addEventListener("click", async () => {
      await deleteDoc(doc(db, "homes", state.activeHomeId, "favorites", fav.id));
      showToast("Removed from favorites.");
    });
    wrap.appendChild(row);
  });
}

let modalHandler = null;
function openModal(title, initialValue, onSave) {
  $("modal-title").textContent = title;
  $("modal-input").value = initialValue || "";
  $("modal-backdrop").classList.remove("hidden");
  $("modal-input").focus();
  modalHandler = onSave;
}

$("modal-cancel").addEventListener("click", () => $("modal-backdrop").classList.add("hidden"));
$("modal-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const val = $("modal-input").value.trim();
  if (!val || !modalHandler) return;
  $("modal-backdrop").classList.add("hidden");
  await modalHandler(val);
});

$("btn-new-home").addEventListener("click", () => {
  openModal("Create New Home", "", async (name) => {
    const newRef = await addDoc(collection(db, "homes"), {
      name,
      createdBy: state.authUser.uid,
      memberUids: [state.authUser.uid],
      members: { [state.authUser.uid]: { name: state.profile.name, phone: state.profile.phone, email: state.profile.email } },
      appliances: ["gas_stove", "pressure_cooker", "kadhai_pan"],
      pantryIngredients: BASIC_SPICES_PRESET,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    state.activeHomeId = newRef.id;
    localStorage.setItem("activeHomeId", newRef.id);
    syncLocalIngredientsFromHome();
    listenToFavorites(newRef.id);
    showToast(`Created "${name}"`);
  });
});

$("btn-rename-home").addEventListener("click", () => {
  const activeHome = getActiveHome();
  if (!activeHome) return;
  openModal("Rename Home", activeHome.name, async (newName) => {
    await updateDoc(doc(db, "homes", activeHome.id), { name: newName, updatedAt: serverTimestamp() });
    showToast("Home renamed!");
  });
});

$("form-invite").addEventListener("submit", async (e) => {
  e.preventDefault();
  const feedback = $("invite-feedback");
  feedback.classList.add("hidden");

  const homeId = $("invite-home-select").value;
  const phone = normalizePhone($("invite-phone").value);
  const home = state.homes.find((h) => h.id === homeId);

  if (!home) return;
  if (!isValidPhone(phone)) return showInviteFeedback("Enter a valid 10-digit mobile number.");
  if (phone === state.profile.phone) return showInviteFeedback("You are already a member of this Home.");
  if (home.memberUids.length >= MAX_MEMBERS_PER_HOME) return showInviteFeedback(`Max ${MAX_MEMBERS_PER_HOME} members reached.`);
  if (Object.values(home.members || {}).some((m) => m.phone === phone)) {
    return showInviteFeedback("This person is already in this Home.");
  }

  try {
    await setDoc(doc(db, "invites", `${home.id}_${phone}`), {
      homeId: home.id,
      homeName: home.name,
      toPhone: phone,
      invitedByUid: state.authUser.uid,
      invitedByName: state.profile.name,
      invitedByPhone: state.profile.phone,
      status: "pending",
      createdAt: serverTimestamp()
    });
    $("invite-phone").value = "";
    showInviteFeedback(`Invitation sent to ${phone} for "${home.name}".`);
  } catch (err) {
    showInviteFeedback("Error sending invite: " + err.message);
  }
});

function showInviteFeedback(msg) {
  $("invite-feedback").textContent = msg;
  $("invite-feedback").classList.remove("hidden");
}

async function leaveHome(home) {
  if (home.memberUids.length <= 1) {
    return showToast("You're the only member here. Keep at least 1 Home.");
  }
  await updateDoc(doc(db, "homes", home.id), {
    memberUids: arrayRemove(state.authUser.uid),
    updatedAt: serverTimestamp()
  });
  showToast(`Left "${home.name}"`);
}

$("nav-home").addEventListener("click", () => switchTab("home"));
$("nav-cook").addEventListener("click", () => switchTab("cook"));
$("nav-profile").addEventListener("click", () => switchTab("profile"));

function switchTab(tab) {
  $("term-popover").classList.add("hidden");
  $("tab-home").classList.toggle("hidden", tab !== "home");
  $("tab-cook").classList.toggle("hidden", tab !== "cook");
  $("tab-profile").classList.toggle("hidden", tab !== "profile");
  $("nav-home").classList.toggle("active", tab === "home");
  $("nav-cook").classList.toggle("active", tab === "cook");
  $("nav-profile").classList.toggle("active", tab === "profile");
}

$("btn-signout").addEventListener("click", () => signOut(auth));

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
