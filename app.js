const defaults = {
  name: "ব্রাদার্স ইকো টার্ফ",
  location: "লামা পৌরসভার দক্ষিণ পাশে, লামা, বান্দরবান",
  dayPrice: 1000,
  nightPrice: 1200,
  paymentNumber: "01615442626",
  nagadNumber: "01615442626",
  whatsappNumber: "01615442626",
  password: "123456",
  menu: {
    booking: true,
    details: true,
    finance: true,
    shareholders: true,
    gallery: true,
    share: true
  }
};

const stateKey = "brothersEcoTurfState";
const $ = (id) => document.getElementById(id);
let state = loadState();
let selectedSlot = null;
let selectedPeriod = "day";
let editingShareholderId = null;

function loadState() {
  const stored = JSON.parse(localStorage.getItem(stateKey) || "null");
  if (!stored) return { settings: structuredClone(defaults), bookings: [], ledger: [], shareholders: [], gallery: [], customLogo: "", customFields: [] };
  return {
    settings: {
      ...structuredClone(defaults),
      ...(stored.settings || {}),
      menu: { ...defaults.menu, ...((stored.settings && stored.settings.menu) || {}) }
    },
    bookings: stored.bookings || [],
    ledger: stored.ledger || [],
    shareholders: stored.shareholders || [],
    gallery: stored.gallery || [],
    customLogo: stored.customLogo || "",
    customFields: stored.customFields || []
  };
}

function saveState() {
  localStorage.setItem(stateKey, JSON.stringify(state));
}

function toLocalDate(date = new Date()) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
}

function formatMoney(amount) {
  return "৳" + Number(amount || 0).toLocaleString("bn-BD");
}

function bnNumber(value) {
  return String(value).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value == null ? "" : value;
  return div.innerHTML;
}

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("toast").classList.remove("show"), 2400);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("কপি হয়েছে");
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
    toast("কপি হয়েছে");
  }
}

function applySettings() {
  const s = state.settings;
  $("brandName").textContent = s.name;
  $("brandLocation").textContent = s.location;
  document.title = s.name;
  if (state.customLogo) {
    document.querySelectorAll(".brand-logo, .login-logo").forEach((image) => image.src = state.customLogo);
  }
  $("dayPrice").textContent = formatMoney(s.dayPrice);
  $("nightPrice").textContent = formatMoney(s.nightPrice);
  $("paymentNumber").textContent = s.paymentNumber;
  const publicUrl = new URL(location.href);
  publicUrl.searchParams.set("public", "1");
  $("shareUrl").textContent = publicUrl.href;

  $("settingName").value = s.name;
  $("settingLocation").value = s.location;
  $("settingDayPrice").value = s.dayPrice;
  $("settingNightPrice").value = s.nightPrice;
  $("settingPaymentNumber").value = s.paymentNumber;
  $("settingNagadNumber").value = s.nagadNumber;
  $("settingWhatsAppNumber").value = s.whatsappNumber;
  Object.entries(s.menu).forEach(([key, visible]) => {
    const checkbox = $("menu" + key.charAt(0).toUpperCase() + key.slice(1));
    if (checkbox) {
      checkbox.checked = visible;
      const button = document.querySelector(`[data-toggle-menu="${key}"]`);
      if (button) button.textContent = visible ? "−" : "+";
    }
  });

  document.querySelectorAll("[data-menu-key]").forEach((button) => {
    button.hidden = !s.menu[button.dataset.menuKey];
  });
  renderSlots();
}

function setInitialDates() {
  const today = toLocalDate();
  $("bookingDate").min = today;
  $("bookingDate").value = today;
  $("detailsDate").value = today;
}

function showView(viewId) {
  document.querySelectorAll(".content-view").forEach((view) => view.hidden = true);
  $(viewId).hidden = false;
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === viewId);
  });
  if (viewId === "detailsView") renderDetails();
  if (viewId === "financeView") renderFinance();
  if (viewId === "shareholdersView") renderShareholders();
  if (viewId === "galleryView") renderGallery();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

$("homeBtn").addEventListener("click", () => {
  $("adminView").hidden = true;
  $("mainView").hidden = false;
  showView("bookingView");
});

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => showView(button.dataset.view));
});

$("adminBtn").addEventListener("click", () => {
  $("mainView").hidden = true;
  $("adminView").hidden = false;
  if ($("adminPanel").hidden) $("adminPassword").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

$("copyPayment").addEventListener("click", (event) => {
  event.stopPropagation();
  copyText(`বিকাশ: ${state.settings.paymentNumber} | নগদ: ${state.settings.nagadNumber}`);
});

$("whatsappChannel").addEventListener("click", () => {
  const number = state.settings.whatsappNumber.replace(/\D/g, "");
  const dial = number.startsWith("880") ? number : "880" + number.replace(/^0/, "");
  window.open("https://wa.me/" + dial, "_blank", "noopener");
});

document.querySelectorAll(".period").forEach((button) => {
  button.addEventListener("click", () => {
    const period = button.dataset.period;
    const isActive = button.classList.contains("active");
    if (isActive) {
      const willExpand = $("slots").hidden;
      button.classList.remove("expanded");
      if (willExpand) {
        button.classList.add("expanded");
        $("slots").hidden = false;
        renderSlots();
      } else {
        $("slots").hidden = true;
      }
    } else {
      document.querySelectorAll(".period").forEach((item) => {
        item.classList.remove("active", "expanded");
      });
      button.classList.add("active", "expanded");
      selectedPeriod = period;
      selectedSlot = null;
      $("slots").hidden = false;
      renderSlots();
    }
  });
});

$("bookingDate").addEventListener("change", () => {
  selectedSlot = null;
  renderSlots();
  renderSummary();
});

$("paymentMethod").addEventListener("change", () => {
  const cash = $("paymentMethod").value === "ক্যাশ";
  $("transactionField").hidden = cash;
  $("transactionId").required = !cash;
  if (cash) $("transactionId").value = "";
});

function renderSlots() {
  const date = $("bookingDate").value;
  const times = selectedPeriod === "day"
    ? [
      ["06:00","৬টা"],["07:00","৭টা"],["08:00","৮টা"],["09:00","৯টা"],
      ["10:00","১০টা"],["11:00","১১টা"],["12:00","১২টা"],["13:00","১টা"],
      ["14:00","২টা"],["15:00","৩টা"],["16:00","৪টা"],["17:00","৫টা"]
    ]
    : [
      ["18:00","৬টা"],["19:00","৭টা"],["20:00","৮টা"],["21:00","৯টা"],
      ["22:00","১০টা"],["23:00","১১টা"],["00:00","১২টা"],["01:00","১টা"],
      ["02:00","২টা"],["03:00","৩টা"],["04:00","৪টা"],["05:00","৫টা"]
    ];
  const price = selectedPeriod === "day" ? state.settings.dayPrice : state.settings.nightPrice;
  $("slots").innerHTML = "";
  let available = 0;
  times.forEach(([time, label]) => {
    const taken = state.bookings.some((booking) => booking.date === date && booking.time === time);
    if (!taken) available++;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "slot";
    button.disabled = taken;
    let periodLabel = "রাত";
    if (selectedPeriod === "day") {
      const hour = Number(time.split(":")[0]);
      periodLabel = hour < 12 ? "সকাল" : hour === 12 ? "দুপুর" : hour < 17 ? "বিকেল" : "সন্ধ্যা";
    } else {
      const hour = Number(time.split(":")[0]);
      periodLabel = hour >= 18 ? "রাত" : "ভোর";
    }
    button.innerHTML = `<strong>${label} ${periodLabel}</strong><small>${formatMoney(price)}</small>`;
    if (selectedSlot === time) button.classList.add("active");
    button.addEventListener("click", () => {
      selectedSlot = time;
      $("selectedPrice").textContent = `${bnNumber(time)} · ${formatMoney(price)}`;
      renderSlots();
    });
    $("slots").appendChild(button);
  });
  $("availableCount").textContent = bnNumber(available);
  if (!selectedSlot) $("selectedPrice").textContent = "স্লট বাছাই করুন";
  renderSummary();
}

function renderSummary() {
  const today = toLocalDate();
  const count = state.bookings.filter((booking) => booking.date === today).length;
  $("todayBookingCount").textContent = bnNumber(count);
}

$("bookingForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!selectedSlot) {
    toast("দিন বা রাতের একটি স্লট বাছাই করুন");
    return;
  }
  const date = $("bookingDate").value;
  if (state.bookings.some((booking) => booking.date === date && booking.time === selectedSlot)) {
    toast("এই স্লটটি ইতিমধ্যে বুকড");
    return;
  }
  const amount = selectedPeriod === "day" ? state.settings.dayPrice : state.settings.nightPrice;
  const booking = {
    id: Date.now(),
    date,
    time: selectedSlot,
    period: selectedPeriod,
    name: $("customerName").value.trim(),
    phone: $("customerPhone").value.trim(),
    paymentMethod: $("paymentMethod").value,
    transactionId: $("paymentMethod").value === "ক্যাশ" ? "মাঠে ক্যাশ" : $("transactionId").value.trim(),
    amount,
    createdAt: new Date().toISOString()
  };
  state.bookings.unshift(booking);
  saveState();
  $("bookingForm").reset();
  $("bookingDate").value = date;
  selectedSlot = null;
  renderAll();
  toast("বুকিং সফলভাবে সংরক্ষিত হয়েছে");
});

function renderDetails() {
  const date = $("detailsDate").value;
  const rows = state.bookings.filter((booking) => !date || booking.date === date);
  $("detailsTable").innerHTML = rows.length ? rows.map((booking) => `
    <tr>
      <td>${escapeHtml(booking.date)}</td>
      <td>${escapeHtml(booking.time)} · ${booking.period === "night" ? "রাত" : "দিন"}</td>
      <td><strong>${escapeHtml(booking.name)}</strong><br><small>${escapeHtml(booking.phone)}</small></td>
      <td>${escapeHtml(booking.paymentMethod)}<br><small>${escapeHtml(booking.transactionId)}</small></td>
      <td>${formatMoney(booking.amount)}</td>
    </tr>
  `).join("") : `<tr><td colspan="5">এই তারিখে কোনো বুকিং নেই</td></tr>`;
}
$("detailsDate").addEventListener("change", renderDetails);

$("ledgerForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const amount = Number($("ledgerAmount").value);
  if (!amount || amount < 1) return;
  state.ledger.unshift({
    id: Date.now(),
    type: $("ledgerType").value,
    amount,
    note: $("ledgerNote").value.trim(),
    date: toLocalDate()
  });
  $("ledgerAmount").value = "";
  $("ledgerNote").value = "";
  saveState();
  renderFinance();
  toast("হিসাব যোগ হয়েছে");
});

function renderFinance() {
  const bookingIncome = state.bookings.reduce((sum, booking) => sum + Number(booking.amount || 0), 0);
  const ledgerIncome = state.ledger.filter((item) => item.type === "income").reduce((sum, item) => sum + Number(item.amount), 0);
  const expense = state.ledger.filter((item) => item.type === "expense").reduce((sum, item) => sum + Number(item.amount), 0);
  const income = bookingIncome + ledgerIncome;
  $("totalIncome").textContent = formatMoney(income);
  $("totalExpense").textContent = formatMoney(expense);
  $("totalProfit").textContent = formatMoney(income - expense);

  const bookingRows = state.bookings.map((booking) => ({
    id: "booking-" + booking.id,
    type: "income",
    amount: booking.amount,
    note: `${booking.name} · বুকিং`,
    date: booking.date,
    removable: false
  }));
  const ledgerRows = state.ledger.map((item) => ({ ...item, removable: true }));
  const rows = [...ledgerRows, ...bookingRows].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  $("ledgerList").innerHTML = rows.length ? rows.map((item) => `
    <div class="ledger-row">
      <span class="${item.type}">${item.type === "income" ? "+" : "-"}</span>
      <strong>${escapeHtml(item.note)}</strong>
      <strong>${formatMoney(item.amount)}</strong>
      <span class="ledger-date">${escapeHtml(item.date)}</span>
      ${item.removable ? `<button class="delete-btn" type="button" data-ledger-id="${item.id}">মুছুন</button>` : "<span></span>"}
    </div>
  `).join("") : `<div class="ledger-row"><span>এখনো হিসাব নেই</span></div>`;

  document.querySelectorAll("[data-ledger-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.ledger = state.ledger.filter((item) => String(item.id) !== button.dataset.ledgerId);
      saveState();
      renderFinance();
      toast("হিসাব মুছে গেছে");
    });
  });
}

$("loginForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if ($("adminPassword").value === state.settings.password) {
    $("loginPanel").hidden = true;
    $("adminPanel").hidden = false;
    $("adminPassword").value = "";
    renderAdmin();
  } else {
    toast("পাসওয়ার্ড সঠিক নয়");
  }
});

$("logoutBtn").addEventListener("click", () => {
  $("loginPanel").hidden = false;
  $("adminPanel").hidden = true;
  $("mainView").hidden = false;
  $("adminView").hidden = true;
  showView("bookingView");
});

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((item) => item.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((panel) => panel.hidden = true);
    tab.classList.add("active");
    $(tab.dataset.tab).hidden = false;
  });
});

$("settingsForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.settings.name = $("settingName").value.trim();
  state.settings.location = $("settingLocation").value.trim();
  state.settings.dayPrice = Number($("settingDayPrice").value);
  state.settings.nightPrice = Number($("settingNightPrice").value);
  state.settings.paymentNumber = $("settingPaymentNumber").value.trim();
  state.settings.nagadNumber = $("settingNagadNumber").value.trim();
  state.settings.whatsappNumber = $("settingWhatsAppNumber").value.trim();
  const password = $("settingPassword").value;
  if (password) state.settings.password = password;
  $("settingPassword").value = "";
  state.settings.menu = {
    booking: $("menuBooking").checked,
    details: $("menuDetails").checked,
    finance: $("menuFinance").checked,
    shareholders: $("menuShareholders").checked,
    gallery: $("menuGallery").checked,
    share: $("menuShare").checked
  };
  state.customFields = [...document.querySelectorAll(".custom-setting-row")].map((row) => ({
    label: row.querySelector(".custom-field-label").value.trim(),
    value: row.querySelector(".custom-field-value").value.trim()
  })).filter((field) => field.label);
  saveState();
  applySettings();
  toast("সেটিংস সেভ হয়েছে");
});

function renderCustomSettings() {
  $("customSettingsRows").innerHTML = (state.customFields || []).map((field, index) => `
    <div class="custom-setting-row" data-custom-index="${index}">
      <input class="custom-field-label" type="text" value="${escapeHtml(field.label)}" placeholder="ঘরের নাম">
      <input class="custom-field-value" type="text" value="${escapeHtml(field.value)}" placeholder="তথ্য">
      <button type="button" class="remove-custom-field" data-remove-custom="${index}" title="ঘর মুছুন">−</button>
    </div>
  `).join("");
  document.querySelectorAll("[data-remove-custom]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.removeCustom);
      state.customFields.splice(index, 1);
      saveState();
      renderCustomSettings();
      toast("ঘর মুছে গেছে");
    });
  });
}

$("addCustomField").addEventListener("click", () => {
  state.customFields = state.customFields || [];
  state.customFields.push({ label: "", value: "" });
  renderCustomSettings();
  const last = document.querySelector(".custom-setting-row:last-child .custom-field-label");
  if (last) last.focus();
});

$("applyUpdate").addEventListener("click", applyTextUpdate);
$("updateInstruction").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.ctrlKey) applyTextUpdate();
});

function convertBanglaDigits(text) {
  return text.replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d));
}

function applyTextUpdate() {
  const instruction = $("updateInstruction").value.trim();
  if (!instruction) {
    toast("পরিবর্তনের নির্দেশনা লিখুন");
    return;
  }
  const text = convertBanglaDigits(instruction).replace(/,/g, "");
  const changes = [];

  const numberAfter = (labels) => {
    for (const label of labels) {
      const pattern = new RegExp(label + "[^0-9]*(\\d+)", "i");
      const match = text.match(pattern);
      if (match) return Number(match[1]);
    }
    return null;
  };

  const dayPrice = /দিন/.test(text) ? numberAfter(["দিন(?:ের)?(?: দাম| ভাড়া| রেট)?"]) : null;
  if (dayPrice) {
    state.settings.dayPrice = dayPrice;
    changes.push("দিনের দাম");
  }
  const nightPrice = /রাত/.test(text) ? numberAfter(["রাত(?:ের)?(?: দাম| ভাড়া| রেট)?"]) : null;
  if (nightPrice) {
    state.settings.nightPrice = nightPrice;
    changes.push("রাতের দাম");
  }

  const valueAfter = (labels) => {
    for (const label of labels) {
      const match = text.match(new RegExp("(?:সেট কর|কর|হোক|যেন|দাও)[^]*?" + label + "\\s*(.+)$", "i"));
      if (match) return match[1].trim();
    }
    return null;
  };

  if (/অ্যাপ.*নাম|নাম.*অ্যাপ/.test(text)) {
    const match = text.match(/(?:অ্যাপ(?:ের)? নাম|নাম)\s*[:=-]?\s*(.+)$/i);
    if (match) {
      state.settings.name = match[1].replace(/(?:সেট|করো|কর)$/i, "").trim();
      changes.push("অ্যাপের নাম");
    }
  }
  if (/লোকেশন|অবস্থান|ঠিকানা/.test(text)) {
    const match = text.match(/(?:লোকেশন|অবস্থান|ঠিকানা)\s*[:=-]?\s*(.+)$/i);
    if (match) {
      state.settings.location = match[1].trim();
      changes.push("লোকেশন");
    }
  }

  const bkash = text.match(/(?:বিকাশ).*?(01\d{9}|01\d{8})/);
  if (bkash) {
    state.settings.paymentNumber = bkash[1];
    changes.push("বিকাশ নম্বর");
  }
  const nagad = text.match(/(?:নগদ).*?(01\d{9}|01\d{8})/);
  if (nagad) {
    state.settings.nagadNumber = nagad[1];
    changes.push("নগদ নম্বর");
  }
  const whatsapp = text.match(/(?:হোয়াটসঅ্যাপ|হোয়াটসঅ্যাপ|whatsapp).*?(01\d{9}|01\d{8})/i);
  if (whatsapp) {
    state.settings.whatsappNumber = whatsapp[1];
    changes.push("WhatsApp নম্বর");
  }

  const menuWords = { booking: "বুকিং", details: "বুকিং চিত্র", finance: "আয় ও ব্যয়", shareholders: "শেয়ার হোল্ডার", gallery: "গ্যালারি", share: "লিংক ও শেয়ার" };
  Object.entries(menuWords).forEach(([key, label]) => {
    if (new RegExp(label + ".*?(লুকাও|হাইড|বন্ধ|বাদ)", "i").test(text)) {
      state.settings.menu[key] = false;
      changes.push(label + " অপশন বন্ধ");
    } else if (new RegExp(label + ".*?(দেখাও|শুরু|যোগ|চালু)", "i").test(text)) {
      state.settings.menu[key] = true;
      changes.push(label + " অপশন চালু");
    }
  });

  if (!changes.length) {
    $("updateResult").hidden = false;
    $("updateResult").textContent = "সঠিক নির্দেশনা শনাক্ত হয়নি। উদাহরণ: দিনের দাম ১২০০, রাতের দাম ১৫০০, বিকাশ নম্বর 01700000000, গ্যালারি হাইড করো";
    return;
  }
  saveState();
  applySettings();
  $("updateInstruction").value = "";
  $("updateResult").hidden = false;
  $("updateResult").textContent = "আপডেট হয়েছে: " + changes.join(", ");
  toast("সেটিংস আপডেট হয়েছে");
}

function getSpeechRecognition() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}
const SpeechRecognition = getSpeechRecognition();
if (SpeechRecognition) {
  $("voiceBtn").addEventListener("click", () => {
    const recognition = new SpeechRecognition();
    recognition.lang = "bn-BD";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    $("voiceBtn").textContent = "🎙️ শুনছি...";
    recognition.onresult = (event) => {
      $("updateInstruction").value = event.results[0][0].transcript;
      applyTextUpdate();
    };
    recognition.onerror = () => {
      $("voiceBtn").textContent = "🎙️ ভয়েস দিয়ে বলুন";
      toast("ভয়েস শনাক্ত করা যায়নি");
    };
    recognition.onend = () => $("voiceBtn").textContent = "🎙️ ভয়েস দিয়ে বলুন";
    recognition.start();
  });
} else {
  $("voiceBtn").addEventListener("click", () => toast("এই ব্রাউজারে ভয়েস সাপোর্ট নেই"));
}

async function resizeImage(file, maxSize = 900, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      image.onerror = reject;
      image.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

$("shareholderForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const photoFile = $("shareholderPhoto").files[0];
  let photo = "";
  if (photoFile) {
    try {
      photo = await resizeImage(photoFile, 600, 0.72);
    } catch {
      toast("ছবি পড়তে সমস্যা হয়েছে");
      return;
    }
  }
  if (editingShareholderId) {
    const person = state.shareholders.find((item) => item.id === editingShareholderId);
    if (person) {
      person.name = $("shareholderName").value.trim();
      person.phone = $("shareholderPhone").value.trim();
      person.nominee = $("shareholderNominee").value.trim();
      person.relation = $("shareholderRelation").value.trim();
      if (photo) person.photo = photo;
    }
  } else {
    state.shareholders.unshift({
      id: Date.now(),
      name: $("shareholderName").value.trim(),
      phone: $("shareholderPhone").value.trim(),
      nominee: $("shareholderNominee").value.trim(),
      relation: $("shareholderRelation").value.trim(),
      photo
    });
  }
  editingShareholderId = null;
  $("shareholderForm").reset();
  saveState();
  renderShareholders();
  renderAdmin();
  toast("শেয়ার হোল্ডারের তথ্য সেভ হয়েছে");
});

function normalizePhone(phone) {
  return phone.replace(/\D/g, "");
}

function whatsappUrl(phone) {
  let number = normalizePhone(phone);
  number = number.startsWith("880") ? number : "880" + number.replace(/^0/, "");
  return "https://wa.me/" + number;
}

function renderShareholders() {
  $("shareholdersList").innerHTML = state.shareholders.length ? state.shareholders.map((person) => `
    <article class="person-card">
      ${person.photo ? `<img class="person-photo" src="${person.photo}" alt="${escapeHtml(person.name)}">` : `<div class="person-photo"></div>`}
      <div class="person-info">
        <strong>${escapeHtml(person.name)}</strong>
        <small>মোবাইল: ${escapeHtml(person.phone)}</small>
        <small>নমিনি: ${escapeHtml(person.nominee)}</small>
        ${person.relation ? `<small>সম্পর্ক: ${escapeHtml(person.relation)}</small>` : ""}
        <a class="whatsapp-link" href="${whatsappUrl(person.phone)}" target="_blank" rel="noopener">● WhatsApp মেসেজ</a>
      </div>
    </article>
  `).join("") : `<article class="card"><p>এখনো শেয়ার হোল্ডারের তথ্য যোগ করা হয়নি</p></article>`;
}

$("galleryUpload").addEventListener("change", async (event) => {
  const files = [...event.target.files];
  if (!files.length) return;
  for (const file of files) {
    try {
      const image = await resizeImage(file, 1200, 0.82);
      state.gallery.unshift({ id: Date.now() + Math.random(), image });
    } catch {
      toast("একটি ছবি যোগ করা যায়নি");
    }
  }
  event.target.value = "";
  saveState();
  renderGallery();
  toast("গ্যালারি আপডেট হয়েছে");
});

function renderGallery() {
  $("galleryGrid").innerHTML = state.gallery.length ? state.gallery.map((item, index) => `
    <div class="gallery-item"><img src="${item.image}" alt="গ্যালারি ছবি ${index + 1}"></div>
  `).join("") : `<p>এখনো গ্যালারিতে ছবি নেই</p>`;
}

function renderAdmin() {
  $("adminBookingTable").innerHTML = state.bookings.length ? state.bookings.map((booking) => `
    <tr>
      <td>${escapeHtml(booking.date)}</td>
      <td>${escapeHtml(booking.time)}</td>
      <td><strong>${escapeHtml(booking.name)}</strong><br><small>${escapeHtml(booking.phone)}</small></td>
      <td>${formatMoney(booking.amount)}</td>
      <td>${escapeHtml(booking.paymentMethod)}<br><small>${escapeHtml(booking.transactionId)}</small></td>
      <td><button class="delete-btn" type="button" data-admin-booking-id="${booking.id}">মুছুন</button></td>
    </tr>
  `).join("") : `<tr><td colspan="6">এখনো কোনো বুকিং নেই</td></tr>`;

  document.querySelectorAll("[data-admin-booking-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.bookings = state.bookings.filter((booking) => String(booking.id) !== button.dataset.adminBookingId);
      saveState();
      renderAll();
      toast("বুকিং মুছে গেছে");
    });
  });

  const adminShareholdersTab = $("shareholdersAdminTab");
  const existingCard = adminShareholdersTab.querySelector(".shareholder-list");
  if (existingCard) existingCard.remove();
  if (state.shareholders.length) {
    const list = document.createElement("article");
    list.className = "card data-card shareholder-list";
    list.innerHTML = `<h2>তথ্য পরিবর্তন / মুছে দিন</h2>${state.shareholders.map((person) => `
      <div class="ledger-row">
        <strong>${escapeHtml(person.name)}</strong>
        <span>${escapeHtml(person.phone)}</span>
        <span>${escapeHtml(person.nominee)}</span>
        <button class="outline-btn" type="button" data-edit-shareholder="${person.id}">সম্পাদনা</button>
        <button class="delete-btn" type="button" data-delete-shareholder="${person.id}">মুছুন</button>
      </div>
    `).join("")}`;
    adminShareholdersTab.appendChild(list);
  }

  document.querySelectorAll("[data-edit-shareholder]").forEach((button) => {
    button.addEventListener("click", () => {
      const person = state.shareholders.find((item) => String(item.id) === button.dataset.editShareholder);
      if (!person) return;
      editingShareholderId = person.id;
      $("shareholderName").value = person.name;
      $("shareholderPhone").value = person.phone;
      $("shareholderNominee").value = person.nominee;
      $("shareholderRelation").value = person.relation || "";
      $("shareholdersAdminTab").scrollIntoView({ behavior: "smooth" });
    });
  });

  document.querySelectorAll("[data-delete-shareholder]").forEach((button) => {
    button.addEventListener("click", () => {
      state.shareholders = state.shareholders.filter((person) => String(person.id) !== button.dataset.deleteShareholder);
      saveState();
      renderAdmin();
      renderShareholders();
      toast("শেয়ার হোল্ডার মুছে গেছে");
    });
  });

  const galleryPanel = $("galleryAdminTab");
  galleryPanel.querySelectorAll(".gallery-item").forEach((item) => item.remove());
  if (state.gallery.length) {
    const grid = document.createElement("div");
    grid.className = "gallery-grid";
    grid.innerHTML = state.gallery.map((item) => `
      <div class="gallery-item"><img src="${item.image}" alt="গ্যালারি ছবি"><button type="button" data-delete-gallery="${item.id}" aria-label="ছবি মুছুন">×</button></div>
    `).join("");
    galleryPanel.appendChild(grid);
  }
  document.querySelectorAll("[data-delete-gallery]").forEach((button) => {
    button.addEventListener("click", () => {
      state.gallery = state.gallery.filter((item) => String(item.id) !== button.dataset.deleteGallery);
      saveState();
      renderGallery();
      renderAdmin();
      toast("ছবি মুছে গেছে");
    });
  });
}

let installPrompt = null;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
});

$("downloadAppBtn").addEventListener("click", async () => {
  if (installPrompt) {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
  } else {
    toast("ব্রাউজারের মেনু থেকে অ্যাপ ইনস্টল করুন");
  }
});

$("publicInstall").addEventListener("click", async () => {
  if (installPrompt) {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
  } else {
    toast("ব্রাউজারের মেনু থেকে অ্যাপ ইনস্টল করুন");
  }
});

$("shareAppBtn").addEventListener("click", async () => {
  const publicUrl = new URL(location.href);
  publicUrl.searchParams.set("public", "1");
  const data = { title: state.settings.name, text: "বুকিং করুন", url: publicUrl.href };
  if (navigator.share) {
    try {
      await navigator.share(data);
    } catch {}
  } else {
    await copyText(location.href);
  }
});
$("copyAppBtn").addEventListener("click", () => {
  const publicUrl = new URL(location.href);
  publicUrl.searchParams.set("public", "1");
  copyText(publicUrl.href);
});

document.querySelectorAll("[data-toggle-menu]").forEach((button) => {
  button.addEventListener("click", () => {
    const key = button.dataset.toggleMenu;
    const checkbox = $("menu" + key.charAt(0).toUpperCase() + key.slice(1));
    if (!checkbox) return;
    checkbox.checked = !checkbox.checked;
    button.textContent = checkbox.checked ? "−" : "+";
  });
});

document.querySelectorAll(".menu-control input[type='checkbox']").forEach((checkbox) => {
  checkbox.addEventListener("change", () => {
    const key = checkbox.id.replace("menu", "").toLowerCase();
    const keyName = key === "shareholders" ? "shareholders" : key;
    const button = document.querySelector(`[data-toggle-menu="${keyName}"]`);
    if (button) button.textContent = checkbox.checked ? "−" : "+";
  });
});

$("clearShareholderForm").addEventListener("click", () => {
  editingShareholderId = null;
  $("shareholderForm").reset();
  toast("নতুন তথ্যের জন্য ফর্ম পরিষ্কার হয়েছে");
});

$("logoUpload").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const logo = await resizeImage(file, 512, 0.88);
    state.customLogo = logo;
    saveState();
    document.querySelectorAll(".brand-logo, .login-logo").forEach((image) => image.src = logo);
    event.target.value = "";
    toast("লোগো পরিবর্তন হয়েছে");
  } catch {
    toast("লোগো পড়তে সমস্যা হয়েছে");
  }
});

$("settingsLogoUpload").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const logo = await resizeImage(file, 512, 0.88);
    state.customLogo = logo;
    saveState();
    document.querySelectorAll(".brand-logo, .login-logo").forEach((image) => image.src = logo);
    event.target.value = "";
    toast("লোগো পরিবর্তন হয়েছে");
  } catch {
    toast("লোগো পড়তে সমস্যা হয়েছে");
  }
});

function applyPublicMode() {
  const publicMode = new URL(location.href).searchParams.get("public") === "1";
  if (!publicMode) return;
  $("adminBtn").hidden = true;
  $("publicInstall").hidden = false;
  document.querySelectorAll("[data-menu-key]").forEach((button) => {
    const allowed = ["booking", "gallery", "share"];
    button.hidden = !allowed.includes(button.dataset.menuKey);
  });
  showView("bookingView");
  document.querySelector(".developer-footer").hidden = false;
}

function renderAll() {
  applySettings();
  renderCustomSettings();
  renderSlots();
  renderSummary();
  renderDetails();
  renderFinance();
  renderShareholders();
  renderGallery();
  renderAdmin();
}

const viewPreferenceKey = "brothersEcoTurfViewPreference";
let viewPreference = { mode: "auto", zoom: 100 };
try {
  viewPreference = { ...viewPreference, ...(JSON.parse(localStorage.getItem(viewPreferenceKey) || "null") || {}) };
} catch {}

function applyViewPreference() {
  const shell = document.querySelector(".app-shell");
  const width = window.innerWidth;
  if (viewPreference.mode === "mobile") {
    shell.style.maxWidth = "520px";
  } else if (viewPreference.mode === "desktop") {
    shell.style.maxWidth = "1180px";
  } else {
    shell.style.maxWidth = width <= 650 ? "520px" : "1180px";
  }
  shell.style.zoom = String(Math.max(80, Math.min(120, viewPreference.zoom)) / 100);
  $("zoomReset").textContent = Math.round(viewPreference.zoom) + "%";
  document.querySelectorAll("[data-view-mode]").forEach((button) => {
    button.classList.toggle("active", button.dataset.viewMode === viewPreference.mode);
  });
  localStorage.setItem(viewPreferenceKey, JSON.stringify(viewPreference));
}

document.querySelectorAll("[data-view-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    viewPreference.mode = button.dataset.viewMode;
    applyViewPreference();
  });
});

$("zoomOut").addEventListener("click", () => {
  viewPreference.zoom = Math.max(80, viewPreference.zoom - 10);
  applyViewPreference();
});
$("zoomIn").addEventListener("click", () => {
  viewPreference.zoom = Math.min(120, viewPreference.zoom + 10);
  applyViewPreference();
});
$("zoomReset").addEventListener("click", () => {
  viewPreference.zoom = 100;
  applyViewPreference();
});
window.addEventListener("resize", () => {
  if (viewPreference.mode === "auto") applyViewPreference();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js"));
}

setInitialDates();
renderAll();
applyPublicMode();
applyViewPreference();
