// بوت واتساب - استوديو أرح قلبك (نسخة 3: تأكيد الحجز من الإدارة + حجوزات الأسبوع)
// التشغيل: npm i express  ثم  node bot.js   (Node 18 أو أحدث)
// المتغيرات المطلوبة: TOKEN, PHONE_ID, VERIFY_TOKEN, OWNER_NUMBER (بصيغة 20xxxxxxxxxx، ولأكتر من رقم افصل بينهم بفاصلة)
// اختيارية: APP_SECRET (للتحقق من إن الطلبات جاية من ميتا), PORT
//
// لوحة الإدارة: من رقم OWNER_NUMBER ابعت للبوت "ادمن" (أو أي رسالة)
// اختصارات للإدارة: "طلبات" / "الأسبوع" / "القادم"

const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const { TOKEN, PHONE_ID, VERIFY_TOKEN, OWNER_NUMBER, APP_SECRET } = process.env;
for (const [k, v] of Object.entries({ TOKEN, PHONE_ID, VERIFY_TOKEN, OWNER_NUMBER })) {
  if (!v) { console.error(`❌ المتغير ${k} مش موجود`); process.exit(1); }
}
const { LANGS, T } = require("./lang.js");
const GRAPH = "https://graph.facebook.com/v27.0";
const apiFor = (phoneId) => `${GRAPH}/${phoneId}/messages`;
const BROADCAST_TEMPLATE = process.env.BROADCAST_TEMPLATE || ""; // قالب ميتا المعتمد للرسايل بعد 24 ساعة
const TRANSLATE = process.env.TRANSLATE === "on"; // زرار ترجمة رسايل العملاء للإدارة

// ====== عدّل هنا ======
const STUDIO = "استوديو أرح قلبك";
const SERVICES = {
  svc_audio: { name: "تسجيل صوت", info: "تسجيل صوتي بجودة عالية، والخدمة مجانية بالكامل 🤍" },
  svc_video: { name: "تسجيل فيديو", info: "تسجيل فيديو بجودة عالية، والخدمة مجانية بالكامل 🤍" },
  svc_khatma: { name: "تسجيل ختمة", info: "تسجيل ختمة كاملة بجودة عالية، والخدمة مجانية بالكامل 🤍" },
};
const TIMEZONE = "Africa/Cairo";
const DAYS_AHEAD = 6;                 // عدد أيام العمل اللي تظهر للحجز
const OFF_DAYS = [5];                 // 5 = الجمعة (0 = الأحد ... 6 = السبت)
const MAX_VIDEOS = 3;                 // أقصى عدد مقاطع فيديو في الحجز الواحد (بيظهر للعميل)
const WEEK_START = 6;                 // الأسبوع يبدأ يوم السبت
const HOURS = [14, 15, 16, 17, 18, 19, 20, 21]; // بداية كل موعد (آخر موعد 9 وينتهي 10)
const ADDRESS = "التجمع الخامس - كمبوند تمر حنة 1 - فيلا 172";
const MAPS_LINK = "https://maps.app.goo.gl/84zdCkdqwwqb9MVn6";
const LOCATION = { latitude: 30.0423336, longitude: 31.5334625, name: STUDIO, address: ADDRESS };
const ADDRESS_EN = "Villa 172, Tamr Henna 1 Compound, Fifth Settlement, New Cairo, Egypt";
const STUDIO_CALL = "+201002247922";  // رقم الاستوديو لمكالمات التليفون
const LANG_WORDS = ["لغة", "اللغة", "language", "lang"];
const TELEGRAM_LINK = "https://t.me/Astudio_ak";
const SOCIAL_LINK =
  "▶️ يوتيوب: https://youtube.com/@studio.ak1\n" +
  "📘 فيسبوك: https://www.facebook.com/share/1EJEc2SBLj/\n" +
  "📸 إنستجرام: https://www.instagram.com/astudio.ak\n" +
  "✈️ تليجرام: https://t.me/Astudio_ak";
const WORK_HOURS = "من السبت إلى الخميس، من 2 مساءً إلى 10 مساءً";
const MENU_WORDS = ["قائمة", "القائمة", "منيو", "menu", "0", "ابدأ", "start", "رجوع"];
const ADMIN_WORDS = ["ادمن", "أدمن", "admin", "لوحة", "الإدارة", "الادارة"];
const SESSION_TTL = 30 * 60 * 1000;   // الجلسة تنتهي بعد 30 دقيقة من غير رد
// ======================

const AR_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const hourLabel = (h) => `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? "مساءً" : "صباحاً"}`;
const OWNERS = OWNER_NUMBER.split(/[,،\s]+/).map((n) => n.replace(/\D/g, "")).filter(Boolean);
const isOwner = (phone) => OWNERS.includes(phone);
// العميل اللي عامل اسم مستخدم ممكن ميتا تبعت معرّفه بدل رقمه
const hasNumber = (id) => /^\d+$/.test(id);
const usernames = new Map(); // معرّف العميل -> اسم المستخدم
// ملفات صغيرة محفوظة على القرص
const load = (name, def) => { try { return JSON.parse(fs.readFileSync(`/var/data/${name}.json`, "utf8")); } catch { return def; } };
// الحفظ الآمن: نكتب في ملف مؤقت وبعدين نبدّله مرة واحدة، فلو السيرفر وقف في النص الملف القديم يفضل سليم
function safeWrite(file, txt) {
  const tmp = `${file}.tmp`, fd = fs.openSync(tmp, "w");
  try { fs.writeFileSync(fd, txt); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, file);
}
const store = (name, data) => { try { safeWrite(`/var/data/${name}.json`, JSON.stringify(data)); } catch (e) { console.error(name, e.message); } };
// كل شخص نرد عليه من نفس رقم الاستوديو اللي كلّمه
const routes = load("routes", {});
function setRoute(id, phoneId) {
  if (!phoneId || routes[id] === phoneId) return;
  routes[id] = phoneId; store("routes", routes);
}
// لغة كل عميل
const langs = load("langs", {});
const setLang = (id, l) => { langs[id] = l; store("langs", langs); };
const langOf = (id) => langs[id] || "ar";
const t = (id, key, vars = {}) => T[langOf(id)][key].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
const dayIn = (l, iso) => l === "ar" ? dayLabel(iso)
  : `${new Intl.DateTimeFormat(l, { weekday: "long", timeZone: "UTC" }).format(toUTC(iso))} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const hourIn = (l, h) => l === "ar" ? hourLabel(h)
  : new Intl.DateTimeFormat(l, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, h)));
const slotT = (to, date, hour) => `${dayIn(langOf(to), date)} - ${hourIn(langOf(to), hour)}`;
const detailsT = (b) => `👤 ${b.name}\n🎙️ ${t(b.phone, b.service)}\n📅 ${dayIn(langOf(b.phone), b.date)}\n🕐 ${hourIn(langOf(b.phone), b.hour)}`;
const addressT = (to) => langOf(to) === "ar" ? ADDRESS : ADDRESS_EN;
const contactLine = (id) => hasNumber(id)
  ? `الرقم: ${id}\nhttps://wa.me/${id}`
  : `الرقم مخفي${usernames.has(id) ? ` (اسم المستخدم: @${usernames.get(id)})` : ""}`;

// ---------- التاريخ والوقت بتوقيت مصر ----------
function nowInTZ() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false,
    }).formatToParts(new Date()).map((x) => [x.type, x.value])
  );
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24 };
}
const toUTC = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const addDays = (iso, n) => { const d = toUTC(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dayLabel = (iso) => `${AR_DAYS[toUTC(iso).getUTCDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const isPast = (date, hour) => { const n = nowInTZ(); return date < n.date || (date === n.date && hour <= n.hour); };

// بداية ونهاية الأسبوع (السبت → الجمعة). offset = 0 الحالي، 1 القادم
function weekRange(offset) {
  const today = nowInTZ().date;
  const back = (toUTC(today).getUTCDay() - WEEK_START + 7) % 7;
  const start = addDays(today, -back + 7 * offset);
  return { start, end: addDays(start, 6) };
}

// ---------- الحجوزات (محفوظة في ملف) ----------
// status: pending (بانتظار التأكيد) | alt_proposed (اتقترح موعد بديل) | confirmed | rejected
const STATUS_LABEL = {
  pending: "⏳ بانتظار تأكيد الإدارة",
  alt_proposed: "🔄 مقترح موعد بديل - بانتظار ردك",
  confirmed: "✅ مؤكد",
  rejected: "❌ مرفوض",
  cancelled: "🗑️ ملغي",
};
const DB_FILE = "/var/data/bookings.json";
const BACKUP_DIR = "/var/data/backup"; // نسخة كل يوم، وبنحتفظ بآخر 14
const BACKUP_KEEP = 14;
const PREV_FILE = `${DB_FILE}.prev`;   // آخر نسخة قبل آخر تعديل
const readBookings = (file) => { const a = JSON.parse(fs.readFileSync(file, "utf8")); if (!Array.isArray(a)) throw new Error("not a list"); return a; };
const backupFiles = () => { try { return fs.readdirSync(BACKUP_DIR).filter((f) => /^bookings-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort(); } catch { return []; } };
let recoveryNote = ""; // بيتبعت للإدارة لو الملف كان تالف ورجّعناه
function loadBookings() {
  try { return readBookings(DB_FILE); } catch (e) { console.error("bookings:", e.message); }
  const exists = fs.existsSync(DB_FILE);
  if (exists) try { fs.copyFileSync(DB_FILE, `${DB_FILE}.broken-${Date.now()}`); } catch {} // نسيب التالف للمراجعة
  for (const f of [PREV_FILE, ...backupFiles().reverse().map((x) => `${BACKUP_DIR}/${x}`)]) {
    try {
      const a = readBookings(f);
      recoveryNote = `🛟 ملف الحجوزات كان فيه مشكلة، ورجّعنا ${a.length} حجز من نسخة احتياطية (${f === PREV_FILE ? "آخر نسخة قبل آخر تعديل" : `يوم ${f.slice(-15, -5)}`}).\nراجع حجوزات الأسبوع، ممكن آخر حجز أو تعديل يكون ناقص.`;
      return a;
    } catch {}
  }
  if (exists) recoveryNote = "🚨 ملف الحجوزات تالف ومفيش نسخة احتياطية سليمة، فالبوت بدأ بقائمة فاضية.\nالملف التالف محفوظ على السيرفر، كلّم اللي بيساعدك في البوت.";
  return [];
}
let bookings = loadBookings();
// ترحيل الحجوزات القديمة (من النسخة اللي قبل كده) لتعتبر مؤكدة
let nextId = 1;
for (const b of bookings) { b.status ||= "confirmed"; nextId = Math.max(nextId, (b.id || 0) + 1); }
for (const b of bookings) if (!b.id) b.id = nextId++;
function saveBookings() {
  try { readBookings(DB_FILE); fs.copyFileSync(DB_FILE, PREV_FILE); } catch {} // مانبدّلش النسخة السليمة بملف تالف
  safeWrite(DB_FILE, JSON.stringify(bookings, null, 2));
}
function dailyBackup() {
  try {
    const file = `${BACKUP_DIR}/bookings-${nowInTZ().date}.json`;
    if (!bookings.length || fs.existsSync(file)) return;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    safeWrite(file, JSON.stringify(bookings));
    for (const f of backupFiles().slice(0, -BACKUP_KEEP)) fs.unlinkSync(`${BACKUP_DIR}/${f}`);
  } catch (e) { console.error("backup:", e.message); }
}
const findBooking = (id) => bookings.find((b) => b.id === Number(id));

// الموعد يعتبر محجوز فقط لو فيه حجز "مؤكد" عليه
const confirmedAt = (date, hour, exceptId) =>
  bookings.find((b) => b.status === "confirmed" && b.date === date && b.hour === hour && b.id !== exceptId);
const svcName = (b) => SERVICES[b.service]?.name || b.service;
const bookingDetails = (b) =>
  `الاسم: ${b.name}\nالخدمة: ${svcName(b)}\nاليوم: ${dayLabel(b.date)}\nالساعة: ${hourLabel(b.hour)}`;

function freeHours(date) {
  return HOURS.filter((h) => !confirmedAt(date, h) && !isPast(date, h));
}
function upcomingDays() {
  const today = nowInTZ().date;
  const out = [];
  for (let i = 0; out.length < DAYS_AHEAD && i < 30; i++) {
    const iso = addDays(today, i);
    if (OFF_DAYS.includes(toUTC(iso).getUTCDay())) continue;
    if (freeHours(iso).length === 0) continue; // اليوم ده مليان
    out.push({ iso, label: dayLabel(iso) });
  }
  return out;
}

// ---------- الجلسات ----------
const sessions = new Map(); // phone -> { step, ... , t }
const getSession = (from) => {
  const s = sessions.get(from);
  if (!s || Date.now() - s.t > SESSION_TTL) { sessions.delete(from); return { step: "idle" }; }
  return s;
};
const setSession = (from, s) => sessions.set(from, { ...s, t: Date.now() });
setInterval(() => { for (const [k, s] of sessions) if (Date.now() - s.t > SESSION_TTL) sessions.delete(k); }, 10 * 60 * 1000);

// ---------- الإرسال ----------
// رسايل مهمة بنتابع وصولها: لو ميتا رجّعت فشل بننبّه الإدارة. track = { what, phone }
const tracked = new Map();   // رقم الرسالة عند ميتا -> { what, phone, t }
const failedIds = new Map(); // فشل وصل قبل ما نسجّل الرسالة
function trackDelivery(wamid, info) {
  const now = Date.now();
  for (const m of [tracked, failedIds]) for (const [k, v] of m) if (now - v.t > 24 * 3600 * 1000) m.delete(k);
  const early = failedIds.get(wamid);
  if (early) { failedIds.delete(wamid); return alertUndelivered(info, early.code); }
  tracked.set(wamid, { ...info, t: now });
}
function onDeliveryFailed(wamid, code) {
  const info = tracked.get(wamid);
  if (!info) { failedIds.set(wamid, { code, t: Date.now() }); return; }
  tracked.delete(wamid);
  return alertUndelivered(info, code);
}
const failReason = (code) => code === 131047 ? "عدّى أكتر من 24 ساعة على آخر رسالة منه"
  : code === 131042 ? "مشكلة في وسيلة الدفع على حساب واتساب في ميتا"
  : code ? `خطأ من واتساب رقم ${code}` : "واتساب رفض الرسالة";
async function alertUndelivered({ what, phone, onFail }, code) {
  if (onFail && ![131047, 131042, 131026].includes(code)) return onFail(); // مشكلة في الصورة أو الكروت: نبعت البديل
  if (!what) return;
  await notifyOwner(`⚠️ الرسالة دي ماوصلتش للعميل: ${what}\nالسبب: ${failReason(code)}\n\n${hasNumber(phone) ? "كلّمه بنفسك:" : "رقمه مخفي، فمش هيعرف غير لما يكلم البوت تاني."}\n${contactLine(phone)}`);
}

async function send({ to, via, track, onFail, ...payload }) {
  const url = apiFor(via || (to && routes[to]) || PHONE_ID);
  if (to) payload = { ...(hasNumber(to) ? { to } : { recipient: to }), ...payload };
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
    });
    if (!r.ok) {
      const err = await r.text();
      console.error("send error:", err);
      if (!track && !onFail) return false;
      let code; try { code = JSON.parse(err).error?.code; } catch {}
      return (await alertUndelivered({ what: track, phone: to, onFail }, code)) === true;
    }
    if (track || onFail) {
      const wamid = (await r.json().catch(() => null))?.messages?.[0]?.id;
      if (wamid) await trackDelivery(wamid, { what: track, phone: to, onFail });
    }
    return true;
  } catch (e) {
    console.error("network error:", e.message);
    if (track || onFail) return (await alertUndelivered({ what: track, phone: to, onFail })) === true;
    return false;
  }
}
const text = (to, body, track) => send({ to, track, type: "text", text: { body, preview_url: true } });
const list = (to, body, button, title, rows) =>
  send({
    to, type: "interactive",
    interactive: { type: "list", body: { text: body }, action: { button, sections: [{ title, rows: rows.slice(0, 10) }] } },
  });
// أزرار سريعة (حد أقصى 3، وعنوان الزرار 20 حرف)
const buttons = (to, body, btns, track) =>
  send({
    to, track, type: "interactive",
    interactive: {
      type: "button", body: { text: body },
      action: { buttons: btns.slice(0, 3).map((b) => ({ type: "reply", reply: { id: b.id, title: b.title } })) },
    },
  });
const markRead = (id, via) => send({ via, status: "read", message_id: id });

async function notifyOwner(msg) {
  const ok = (await Promise.all(OWNERS.map((n) => text(n, msg)))).some(Boolean);
  if (!ok) console.warn("⚠️ مقدرتش أبعت للمالك. ابعت أي رسالة للبوت من رقم المالك (نافذة الـ 24 ساعة).");
  return ok;
}

// صورة المبنى من بره: تشتغل تلقائي لما ملف الصورة يتحط جنب الكود
const PHOTO_FILE = path.join(__dirname, "5890993275550765351_119.jpg");
const PHOTO_URL = `${process.env.RENDER_EXTERNAL_URL || "https://studio-whatsapp-bot-7qd9.onrender.com"}/building.jpg`;
const PHOTO_T = {
  ar: "صورة المبنى", en: "Building photo", fr: "Photo du bâtiment", es: "Foto del edificio", de: "Foto vom Gebäude",
  tr: "Bina fotoğrafı", ur: "عمارت کی تصویر", id: "Foto gedung", ms: "Gambar bangunan", ru: "Фото здания",
};
const photoBtn = (to) => fs.existsSync(PHOTO_FILE) ? [{ id: "building", title: bi(to, "building", `🏢 ${PHOTO_T[langOf(to)]}`) }] : [];

async function sendLocation(to) {
  await send({ to, type: "location", location: { ...LOCATION, address: addressT(to) } });
  return buttons(to, t(to, "loc", { a: addressT(to), m: MAPS_LINK }), [{ id: "arrived", title: bi(to, "arrived", `🚗 ${t(to, "m_arrived")}`) }, ...photoBtn(to)]);
}

// ======================================================================
//                              قائمة العميل
// ======================================================================
// أزرار العميل العربي: عربي | إنجليزي (الزرار سطر واحد وآخره 20 حرف، فالكلام مختصر)
const BI = {
  book: "احجز تسجيل | Book", my: "حجوزاتي | Bookings", more: "خدمات تانية | More",
  yes: "✅ أيوه | Yes", no: "❌ لأ | No", building: "🏢 المبنى | Building", arrived: "وصلت/تايه | Arrived",
  msg: "💬 رسالة | Message", cancel: "إلغاء حجز | Cancel", cancel_yes: "🗑️ ألغيه | Cancel", cancel_no: "سيبه | Keep it",
  send: "🎤 ابعتها | Send", menu: "↩️ القائمة | Menu", audio: "🎙️ صوت | Audio", video: "🎬 فيديو | Video",
  accept: "✅ موافق | Accept", decline: "❌ مش مناسب | Decline",
  s_main: "القائمة | Menu", s_rec: "تسجيلاتك | Recordings", s_visit: "زيارة الاستوديو | Visit", s_contact: "تواصل معانا | Contact", s_lang: "اللغة | Language",
};
const bi = (to, key, other, max = 20) => (langOf(to) === "ar" ? BI[key] : other).slice(0, max);
// اسم الاختيار بلغة العميل، وتحته الإنجليزي لو لغته عربي
const row = (to, icon, id, key) => ({
  id, title: `${icon} ${t(to, key)}`.slice(0, 24),
  ...(langOf(to) === "ar" ? { description: T.en[key] } : {}),
});
const backRow = (to) => row(to, "↩️", "back", "back");
const SVC_ICONS = { svc_audio: "🎙️", svc_video: "🎬", svc_khatma: "📖" };
const serviceRows = (to) => Object.keys(SERVICES).map((id) => infoRow(to, SVC_ICONS[id] || "▫️", id, id, id.replace("svc_", "d_")));

const askLang = (to) =>
  list(to, "🌐 اختار اللغة اللي تحب نكلمك بيها\nPlease choose your language", "اللغة | Language", "Languages",
    Object.entries(LANGS).map(([k, name]) => ({ id: `lang_${k}`, title: name })));

// ---------- العملاء والاشتراك في الرسايل ووضع الإجازة ----------
const XK = ["ask", "yes", "no", "ok", "stopped", "holiday", "maint", "msg"];
const XT = {
  ar: ["📢 تحب نبعتلك أخبار الاستوديو وعروضه ومواعيد التسجيل على الواتساب؟\n(تقدر توقفها في أي وقت بكلمة: إيقاف)", "أيوه، ابعتولي", "لأ، شكراً", "✅ تمام، هنبعتلك الجديد. لإيقاف الرسايل اكتب: إيقاف", "✅ تمام، مش هنبعتلك رسايل أخبار أو عروض. للاشتراك تاني اكتب: اشتراك", "🏖️ الاستوديو في إجازة حالياً ومش بنستقبل حجوزات جديدة.\nهنرجع قريب إن شاء الله 🌙", "🛠️ الاستوديو في فترة صيانة حالياً ومش بنستقبل حجوزات جديدة.\nهنرجع قريب إن شاء الله 🌙", "رسالة للإدارة"],
  en: ["📢 Would you like to get studio news, offers and recording dates on WhatsApp?\n(You can stop any time by typing: stop)", "Yes, please", "No, thanks", "✅ Great, we'll keep you posted. To stop, type: stop", "✅ Done, we won't send you news or offers. To subscribe again, type: subscribe", "🏖️ The studio is on holiday and isn't taking new bookings right now.\nWe'll be back soon, in sha Allah 🌙", "🛠️ The studio is under maintenance and isn't taking new bookings right now.\nWe'll be back soon, in sha Allah 🌙", "Message us"],
  fr: ["📢 Souhaitez-vous recevoir les nouvelles, offres et dates d'enregistrement du studio sur WhatsApp ?\n(Pour arrêter à tout moment, écrivez : stop)", "Oui", "Non, merci", "✅ Parfait, nous vous tiendrons informé. Pour arrêter, écrivez : stop", "✅ C'est fait, vous ne recevrez plus de nouvelles ni d'offres. Pour vous réabonner, écrivez : subscribe", "🏖️ Le studio est en congé et ne prend pas de nouvelles réservations pour le moment.\nNous revenons bientôt, in cha Allah 🌙", "🛠️ Le studio est en maintenance et ne prend pas de nouvelles réservations pour le moment.\nNous revenons bientôt, in cha Allah 🌙", "Nous écrire"],
  es: ["📢 ¿Quieres recibir noticias, ofertas y fechas de grabación del estudio por WhatsApp?\n(Puedes parar cuando quieras escribiendo: stop)", "Sí, por favor", "No, gracias", "✅ Perfecto, te mantendremos al día. Para parar, escribe: stop", "✅ Listo, no te enviaremos noticias ni ofertas. Para suscribirte de nuevo, escribe: subscribe", "🏖️ El estudio está de vacaciones y ahora no acepta nuevas reservas.\nVolveremos pronto, in sha Allah 🌙", "🛠️ El estudio está en mantenimiento y ahora no acepta nuevas reservas.\nVolveremos pronto, in sha Allah 🌙", "Escríbenos"],
  de: ["📢 Möchtest du Neuigkeiten, Angebote und Aufnahmetermine des Studios per WhatsApp bekommen?\n(Jederzeit beenden mit: stop)", "Ja, gerne", "Nein, danke", "✅ Super, wir halten dich auf dem Laufenden. Zum Beenden schreibe: stop", "✅ Erledigt, du bekommst keine Neuigkeiten oder Angebote mehr. Zum erneuten Abonnieren schreibe: subscribe", "🏖️ Das Studio hat gerade Urlaub und nimmt keine neuen Buchungen an.\nWir sind bald zurück, in scha Allah 🌙", "🛠️ Das Studio wird gerade gewartet und nimmt keine neuen Buchungen an.\nWir sind bald zurück, in scha Allah 🌙", "Schreib uns"],
  tr: ["📢 Stüdyo haberlerini, tekliflerini ve kayıt tarihlerini WhatsApp'tan almak ister misiniz?\n(İstediğiniz zaman durdurmak için yazın: stop)", "Evet, isterim", "Hayır, sağ olun", "✅ Harika, sizi haberdar edeceğiz. Durdurmak için yazın: stop", "✅ Tamam, size haber veya teklif göndermeyeceğiz. Yeniden abone olmak için yazın: subscribe", "🏖️ Stüdyomuz şu anda tatilde ve yeni randevu almıyor.\nYakında döneceğiz inşallah 🌙", "🛠️ Stüdyomuz şu anda bakımda ve yeni randevu almıyor.\nYakında döneceğiz inşallah 🌙", "Bize yazın"],
  ur: ["📢 کیا آپ واٹس ایپ پر اسٹوڈیو کی خبریں، پیشکشیں اور ریکارڈنگ کی تاریخیں حاصل کرنا چاہتے ہیں؟\n(کسی بھی وقت بند کرنے کے لیے لکھیں: stop)", "جی ہاں", "نہیں، شکریہ", "✅ بہت خوب، ہم آپ کو باخبر رکھیں گے۔ بند کرنے کے لیے لکھیں: stop", "✅ ٹھیک ہے، ہم آپ کو خبریں یا پیشکشیں نہیں بھیجیں گے۔ دوبارہ سبسکرائب کرنے کے لیے لکھیں: subscribe", "🏖️ اسٹوڈیو میں فی الحال چھٹی ہے اور نئی بکنگ نہیں لی جا رہی۔\nہم ان شاء اللہ جلد واپس آئیں گے 🌙", "🛠️ اسٹوڈیو میں فی الحال مرمت جاری ہے اور نئی بکنگ نہیں لی جا رہی۔\nہم ان شاء اللہ جلد واپس آئیں گے 🌙", "ہمیں لکھیں"],
  id: ["📢 Apakah Anda ingin menerima kabar, penawaran, dan jadwal rekaman studio lewat WhatsApp?\n(Bisa dihentikan kapan saja dengan mengetik: stop)", "Ya, mau", "Tidak, terima kasih", "✅ Baik, kami akan mengabari Anda. Untuk berhenti, ketik: stop", "✅ Selesai, kami tidak akan mengirim kabar atau penawaran. Untuk berlangganan lagi, ketik: subscribe", "🏖️ Studio sedang libur dan belum menerima pesanan baru.\nKami segera kembali, insya Allah 🌙", "🛠️ Studio sedang dalam perawatan dan belum menerima pesanan baru.\nKami segera kembali, insya Allah 🌙", "Kirim pesan"],
  ms: ["📢 Adakah anda ingin menerima berita, tawaran dan tarikh rakaman studio melalui WhatsApp?\n(Boleh dihentikan bila-bila masa dengan menaip: stop)", "Ya, mahu", "Tidak, terima kasih", "✅ Baik, kami akan maklumkan kepada anda. Untuk berhenti, taip: stop", "✅ Selesai, kami tidak akan menghantar berita atau tawaran. Untuk melanggan semula, taip: subscribe", "🏖️ Studio sedang bercuti dan tidak menerima tempahan baharu buat masa ini.\nKami akan kembali tidak lama lagi, insya-Allah 🌙", "🛠️ Studio sedang diselenggara dan tidak menerima tempahan baharu buat masa ini.\nKami akan kembali tidak lama lagi, insya-Allah 🌙", "Hantar mesej"],
  ru: ["📢 Хотите получать новости, предложения и даты записи студии в WhatsApp?\n(Отключить можно в любой момент, написав: stop)", "Да, хочу", "Нет, спасибо", "✅ Отлично, будем держать вас в курсе. Чтобы отключить, напишите: stop", "✅ Готово, мы не будем присылать новости и предложения. Чтобы подписаться снова, напишите: subscribe", "🏖️ Студия сейчас на каникулах и не принимает новые записи.\nСкоро вернёмся, иншааллах 🌙", "🛠️ В студии сейчас технические работы, новые записи не принимаются.\nСкоро вернёмся, иншааллах 🌙", "Написать нам"],
};
const x = (to, key) => XT[langOf(to)][XK.indexOf(key)];
const STOP_WORDS = ["إيقاف", "ايقاف", "stop", "unsubscribe"];
const SUB_WORDS = ["اشتراك", "subscribe"];

// ---------- نصوص الإلغاء والتقويم والرسايل الصوتية ----------
const NK = ["my_foot", "c_btn", "c_row", "c_ask", "c_yes", "c_no", "c_kept", "c_done", "c_gone", "c_admin", "cal", "cal_apple", "cal_off", "support_q", "v_ask", "v_send", "v_fail", "kh_req", "kh_off", "kh_full", "vid_max"];
const NT = {
  ar: ["لإلغاء حجز اضغط الزرار تحت 👇 ولتعديله اكتب: دعم", "إلغاء حجز", "إلغاء", "⚠️ متأكد إنك عايز تلغي الحجز ده؟", "أيوه، الغيه", "لأ، سيبه", "👌 تمام، حجزك زي ما هو.", "🗑️ تم إلغاء الحجز #{id}.\nتقدر تحجز موعد تاني في أي وقت، اكتب: قائمة", "الحجز ده اتلغى أو موعده عدّى. اكتب: قائمة", "نعتذر منك 🙏 إدارة الاستوديو اضطرت تلغي حجزك #{id} ({d}).\nتقدر تختار موعد تاني من القائمة، أو اكتب: دعم", "ضيف الموعد لتقويم موبايلك:", "تقويم آيفون", "الحجز ده مبقاش قائم", "✍️ اكتب رسالتك أو ابعتها فويس 🎤 وهتوصل للإدارة زي ما هي.\n(أو اكتب: قائمة للإلغاء)", "🎤 تحب نبعت رسالتك الصوتية لإدارة الاستوديو؟", "ابعتها للإدارة", "⚠️ مقدرناش نوصّل الرسالة الصوتية. ابعتها تاني أو اكتب رسالتك.", "نعتذر منك 🙏 بخصوص طلب تسجيل الختمة #{id}:\nتسجيل الختمات مش متاح حالياً، لأن الختمة بتاخد وقت طويل وعليها ضغط كبير.\n\nتقدر تحجز تسجيل صوت أو فيديو دلوقتي 👇", "نعتذر منك 🙏 تسجيل الختمات مش متاح حالياً، لأن الختمة بتاخد وقت طويل وعليها ضغط كبير.\n\nتقدر تحجز تسجيل صوت أو فيديو دلوقتي 👇", "نعتذر منك 🙏 بخصوص طلب تسجيل الختمة #{id}:\nتسجيل الختمات مش متاح حالياً، لأن العدد اكتمل.\n\nتقدر تحجز تسجيل صوت أو فيديو دلوقتي 👇", "🎬 في كل مرة تيجي تسجّل عندنا، متاح ليك {x} مقاطع فيديو فقط.\n📖 جهّز الآيات اللي هتقراها قبل ما تيجي 🌙"],
  en: ["To cancel a booking, tap the button below 👇 To change it, type: support", "Cancel a booking", "Cancel", "⚠️ Are you sure you want to cancel this booking?", "Yes, cancel it", "No, keep it", "👌 All good, your booking stays as it is.", "🗑️ Booking #{id} has been cancelled.\nYou can book another time whenever you like, type: menu", "This booking was already cancelled or its time has passed. Type: menu", "We're sorry 🙏 the studio had to cancel your booking #{id} ({d}).\nYou can pick another time from the menu, or type: support", "Add it to your phone's calendar:", "iPhone calendar", "This booking is no longer active", "✍️ Type your message or send a voice note 🎤 and it will reach the management as it is.\n(or type: menu to cancel)", "🎤 Would you like us to send your voice note to the studio management?", "Send it", "⚠️ We couldn't deliver the voice note. Please send it again or type your message.", "We're sorry 🙏 about your khatma request #{id}:\nFull khatma recording isn't available right now, as it takes a long time and demand is high.\n\nYou can book an audio or video recording now 👇", "We're sorry 🙏 full khatma recording isn't available right now, as it takes a long time and demand is high.\n\nYou can book an audio or video recording now 👇", "We're sorry 🙏 about your khatma request #{id}:\nFull khatma recording isn't available right now, as all places are taken.\n\nYou can book an audio or video recording now 👇", "🎬 Each time you come to record with us, you can record up to {x} video clips.\n📖 Please prepare the verses you'll recite before you come 🌙"],
  fr: ["Pour annuler, appuyez sur le bouton ci-dessous 👇 Pour modifier, écrivez : support", "Annuler un RDV", "Annuler", "⚠️ Voulez-vous vraiment annuler cette réservation ?", "Oui, annuler", "Non, garder", "👌 Très bien, votre réservation est maintenue.", "🗑️ La réservation #{id} a été annulée.\nVous pouvez réserver un autre créneau à tout moment, écrivez : menu", "Cette réservation est déjà annulée ou passée. Écrivez : menu", "Nous sommes désolés 🙏 le studio a dû annuler votre réservation #{id} ({d}).\nChoisissez un autre créneau dans le menu, ou écrivez : support", "Ajoutez-la au calendrier de votre téléphone :", "Calendrier iPhone", "Cette réservation n'est plus active", "✍️ Écrivez votre message ou envoyez un message vocal 🎤, il sera transmis tel quel à la direction.\n(ou écrivez : menu pour annuler)", "🎤 Voulez-vous envoyer votre message vocal à la direction du studio ?", "L'envoyer", "⚠️ Le message vocal n'a pas pu être transmis. Renvoyez-le ou écrivez votre message.", "Nous sommes désolés 🙏 concernant votre demande de khatma #{id} :\nL'enregistrement d'une khatma n'est pas disponible actuellement, car il prend beaucoup de temps et la demande est forte.\n\nVous pouvez réserver un enregistrement audio ou vidéo 👇", "Nous sommes désolés 🙏 l'enregistrement d'une khatma n'est pas disponible actuellement, car il prend beaucoup de temps et la demande est forte.\n\nVous pouvez réserver un enregistrement audio ou vidéo 👇", "Nous sommes désolés 🙏 concernant votre demande de khatma #{id} :\nL'enregistrement d'une khatma n'est pas disponible actuellement, car toutes les places sont prises.\n\nVous pouvez réserver un enregistrement audio ou vidéo 👇", "🎬 À chaque visite au studio, vous pouvez enregistrer {x} vidéos maximum.\n📖 Préparez les versets que vous allez réciter avant de venir 🌙"],
  es: ["Para cancelar, toca el botón de abajo 👇 Para cambiarla, escribe: support", "Cancelar reserva", "Cancelar", "⚠️ ¿Seguro que quieres cancelar esta reserva?", "Sí, cancelar", "No, mantener", "👌 Perfecto, tu reserva sigue igual.", "🗑️ La reserva #{id} ha sido cancelada.\nPuedes reservar otra hora cuando quieras, escribe: menu", "Esta reserva ya fue cancelada o su hora ya pasó. Escribe: menu", "Lo sentimos 🙏 el estudio tuvo que cancelar tu reserva #{id} ({d}).\nPuedes elegir otra hora en el menú, o escribe: support", "Añádela al calendario de tu teléfono:", "Calendario iPhone", "Esta reserva ya no está activa", "✍️ Escribe tu mensaje o envía una nota de voz 🎤 y llegará a la dirección tal cual.\n(o escribe: menu para cancelar)", "🎤 ¿Quieres que enviemos tu nota de voz a la dirección del estudio?", "Enviarla", "⚠️ No pudimos entregar la nota de voz. Envíala otra vez o escribe tu mensaje.", "Lo sentimos 🙏 sobre tu solicitud de jatma #{id}:\nLa grabación de la jatma completa no está disponible ahora, porque lleva mucho tiempo y hay mucha demanda.\n\nPuedes reservar una grabación de audio o video 👇", "Lo sentimos 🙏 la grabación de la jatma completa no está disponible ahora, porque lleva mucho tiempo y hay mucha demanda.\n\nPuedes reservar una grabación de audio o video 👇", "Lo sentimos 🙏 sobre tu solicitud de jatma #{id}:\nLa grabación de la jatma completa no está disponible ahora, porque el cupo está completo.\n\nPuedes reservar una grabación de audio o video 👇", "🎬 Cada vez que vengas a grabar, puedes grabar hasta {x} videos.\n📖 Prepara las aleyas que vas a recitar antes de venir 🌙"],
  de: ["Zum Stornieren tippe unten auf den Button 👇 Zum Ändern schreibe: support", "Termin stornieren", "Stornieren", "⚠️ Möchtest du diese Buchung wirklich stornieren?", "Ja, stornieren", "Nein, behalten", "👌 Alles klar, deine Buchung bleibt bestehen.", "🗑️ Buchung #{id} wurde storniert.\nDu kannst jederzeit einen neuen Termin buchen, schreibe: menu", "Diese Buchung wurde bereits storniert oder ist vorbei. Schreibe: menu", "Es tut uns leid 🙏 das Studio musste deine Buchung #{id} ({d}) stornieren.\nWähle im Menü einen anderen Termin oder schreibe: support", "Zum Kalender deines Handys hinzufügen:", "iPhone-Kalender", "Diese Buchung ist nicht mehr aktiv", "✍️ Schreibe deine Nachricht oder schicke eine Sprachnachricht 🎤, sie geht unverändert an die Leitung.\n(oder schreibe: menu zum Abbrechen)", "🎤 Sollen wir deine Sprachnachricht an die Studioleitung senden?", "Senden", "⚠️ Die Sprachnachricht konnte nicht zugestellt werden. Sende sie erneut oder schreibe uns.", "Es tut uns leid 🙏 zu deiner Khatma-Anfrage #{id}:\nKhatma-Aufnahmen sind derzeit nicht möglich, da sie viel Zeit brauchen und die Nachfrage groß ist.\n\nDu kannst jetzt eine Audio- oder Videoaufnahme buchen 👇", "Es tut uns leid 🙏 Khatma-Aufnahmen sind derzeit nicht möglich, da sie viel Zeit brauchen und die Nachfrage groß ist.\n\nDu kannst jetzt eine Audio- oder Videoaufnahme buchen 👇", "Es tut uns leid 🙏 zu deiner Khatma-Anfrage #{id}:\nKhatma-Aufnahmen sind derzeit nicht möglich, da alle Plätze vergeben sind.\n\nDu kannst jetzt eine Audio- oder Videoaufnahme buchen 👇", "🎬 Bei jedem Besuch im Studio kannst du bis zu {x} Videos aufnehmen.\n📖 Bereite die Verse, die du rezitierst, bitte vorher vor 🌙"],
  tr: ["İptal için aşağıdaki düğmeye dokunun 👇 Değiştirmek için yazın: support", "Randevu iptali", "İptal et", "⚠️ Bu randevuyu iptal etmek istediğinizden emin misiniz?", "Evet, iptal et", "Hayır, kalsın", "👌 Tamam, randevunuz olduğu gibi duruyor.", "🗑️ #{id} numaralı randevu iptal edildi.\nİstediğiniz zaman yeni randevu alabilirsiniz, yazın: menu", "Bu randevu iptal edilmiş veya zamanı geçmiş. Yazın: menu", "Özür dileriz 🙏 stüdyo #{id} numaralı randevunuzu ({d}) iptal etmek zorunda kaldı.\nMenüden başka bir saat seçebilir veya yazabilirsiniz: support", "Telefonunuzun takvimine ekleyin:", "iPhone takvimi", "Bu randevu artık geçerli değil", "✍️ Mesajınızı yazın veya sesli mesaj 🎤 gönderin, yönetime olduğu gibi iletilecek.\n(iptal için yazın: menu)", "🎤 Sesli mesajınızı stüdyo yönetimine iletelim mi?", "Gönder", "⚠️ Sesli mesaj iletilemedi. Lütfen tekrar gönderin veya mesajınızı yazın.", "Özür dileriz 🙏 #{id} numaralı hatim talebiniz hakkında:\nHatim kaydı uzun sürdüğü ve yoğun talep olduğu için şu anda mümkün değil.\n\nŞimdi ses veya video kaydı için randevu alabilirsiniz 👇", "Özür dileriz 🙏 hatim kaydı uzun sürdüğü ve yoğun talep olduğu için şu anda mümkün değil.\n\nŞimdi ses veya video kaydı için randevu alabilirsiniz 👇", "Özür dileriz 🙏 #{id} numaralı hatim talebiniz hakkında:\nKontenjan dolduğu için hatim kaydı şu anda mümkün değil.\n\nŞimdi ses veya video kaydı için randevu alabilirsiniz 👇", "🎬 Stüdyomuza her gelişinizde en fazla {x} video kaydedebilirsiniz.\n📖 Lütfen okuyacağınız ayetleri gelmeden önce hazırlayın 🌙"],
  ur: ["منسوخ کرنے کے لیے نیچے بٹن دبائیں 👇 تبدیلی کے لیے لکھیں: support", "بکنگ منسوخ کریں", "منسوخ", "⚠️ کیا آپ واقعی یہ بکنگ منسوخ کرنا چاہتے ہیں؟", "جی، منسوخ کریں", "نہیں، رہنے دیں", "👌 ٹھیک ہے، آپ کی بکنگ برقرار ہے۔", "🗑️ بکنگ #{id} منسوخ کر دی گئی۔\nآپ کسی بھی وقت نیا وقت بک کر سکتے ہیں، لکھیں: menu", "یہ بکنگ منسوخ ہو چکی ہے یا اس کا وقت گزر گیا ہے۔ لکھیں: menu", "ہم معذرت خواہ ہیں 🙏 اسٹوڈیو کو آپ کی بکنگ #{id} ({d}) منسوخ کرنی پڑی۔\nآپ مینو سے دوسرا وقت چن سکتے ہیں، یا لکھیں: support", "اسے اپنے فون کے کیلنڈر میں شامل کریں:", "آئی فون کیلنڈر", "یہ بکنگ اب فعال نہیں", "✍️ اپنا پیغام لکھیں یا وائس میسج 🎤 بھیجیں، وہ انتظامیہ کو جوں کا توں پہنچے گا۔\n(منسوخ کرنے کے لیے لکھیں: menu)", "🎤 کیا ہم آپ کا وائس میسج اسٹوڈیو انتظامیہ کو بھیج دیں؟", "بھیج دیں", "⚠️ وائس میسج نہیں پہنچ سکا۔ دوبارہ بھیجیں یا اپنا پیغام لکھیں۔", "ہم معذرت خواہ ہیں 🙏 آپ کی ختم قرآن کی درخواست #{id} کے بارے میں:\nختم قرآن کی ریکارڈنگ فی الحال دستیاب نہیں، کیونکہ اس میں کافی وقت لگتا ہے اور درخواستیں زیادہ ہیں۔\n\nآپ ابھی آڈیو یا ویڈیو ریکارڈنگ بک کر سکتے ہیں 👇", "ہم معذرت خواہ ہیں 🙏 ختم قرآن کی ریکارڈنگ فی الحال دستیاب نہیں، کیونکہ اس میں کافی وقت لگتا ہے اور درخواستیں زیادہ ہیں۔\n\nآپ ابھی آڈیو یا ویڈیو ریکارڈنگ بک کر سکتے ہیں 👇", "ہم معذرت خواہ ہیں 🙏 آپ کی ختم قرآن کی درخواست #{id} کے بارے میں:\nختم قرآن کی ریکارڈنگ فی الحال دستیاب نہیں، کیونکہ تمام جگہیں پُر ہو چکی ہیں۔\n\nآپ ابھی آڈیو یا ویڈیو ریکارڈنگ بک کر سکتے ہیں 👇", "🎬 آپ ہر بار ریکارڈنگ کے لیے آنے پر زیادہ سے زیادہ {x} ویڈیوز ریکارڈ کر سکتے ہیں۔\n📖 آنے سے پہلے وہ آیات تیار کر لیں جن کی آپ تلاوت کریں گے 🌙"],
  id: ["Untuk membatalkan, ketuk tombol di bawah 👇 Untuk mengubah, ketik: support", "Batalkan pesanan", "Batalkan", "⚠️ Yakin ingin membatalkan pesanan ini?", "Ya, batalkan", "Tidak, tetap", "👌 Baik, pesanan Anda tetap berlaku.", "🗑️ Pesanan #{id} telah dibatalkan.\nAnda bisa memesan waktu lain kapan saja, ketik: menu", "Pesanan ini sudah dibatalkan atau waktunya sudah lewat. Ketik: menu", "Mohon maaf 🙏 studio terpaksa membatalkan pesanan Anda #{id} ({d}).\nSilakan pilih waktu lain dari menu, atau ketik: support", "Tambahkan ke kalender ponsel Anda:", "Kalender iPhone", "Pesanan ini sudah tidak aktif", "✍️ Ketik pesan Anda atau kirim pesan suara 🎤, akan diteruskan apa adanya ke pengelola.\n(atau ketik: menu untuk batal)", "🎤 Ingin kami kirim pesan suara Anda ke pengelola studio?", "Kirim", "⚠️ Pesan suara gagal diteruskan. Silakan kirim lagi atau ketik pesan Anda.", "Mohon maaf 🙏 tentang permintaan rekaman khatam #{id}:\nRekaman khatam belum tersedia saat ini, karena membutuhkan waktu lama dan permintaannya tinggi.\n\nAnda bisa memesan rekaman audio atau video sekarang 👇", "Mohon maaf 🙏 rekaman khatam belum tersedia saat ini, karena membutuhkan waktu lama dan permintaannya tinggi.\n\nAnda bisa memesan rekaman audio atau video sekarang 👇", "Mohon maaf 🙏 tentang permintaan rekaman khatam #{id}:\nRekaman khatam belum tersedia saat ini, karena kuotanya sudah penuh.\n\nAnda bisa memesan rekaman audio atau video sekarang 👇", "🎬 Setiap kali datang rekaman, Anda bisa merekam hingga {x} video.\n📖 Siapkan ayat yang akan Anda baca sebelum datang 🌙"],
  ms: ["Untuk membatalkan, tekan butang di bawah 👇 Untuk menukar, taip: support", "Batal tempahan", "Batalkan", "⚠️ Anda pasti mahu membatalkan tempahan ini?", "Ya, batalkan", "Tidak, kekalkan", "👌 Baik, tempahan anda kekal seperti biasa.", "🗑️ Tempahan #{id} telah dibatalkan.\nAnda boleh menempah masa lain bila-bila masa, taip: menu", "Tempahan ini sudah dibatalkan atau masanya sudah berlalu. Taip: menu", "Maaf 🙏 studio terpaksa membatalkan tempahan anda #{id} ({d}).\nSila pilih masa lain dari menu, atau taip: support", "Tambah ke kalendar telefon anda:", "Kalendar iPhone", "Tempahan ini tidak lagi aktif", "✍️ Taip mesej anda atau hantar mesej suara 🎤, ia akan dihantar kepada pengurusan seperti sedia ada.\n(atau taip: menu untuk batal)", "🎤 Mahu kami hantar mesej suara anda kepada pengurusan studio?", "Hantar", "⚠️ Mesej suara tidak dapat dihantar. Sila hantar semula atau taip mesej anda.", "Maaf 🙏 tentang permintaan rakaman khatam #{id}:\nRakaman khatam tidak tersedia buat masa ini, kerana ia mengambil masa yang lama dan permintaan tinggi.\n\nAnda boleh menempah rakaman audio atau video sekarang 👇", "Maaf 🙏 rakaman khatam tidak tersedia buat masa ini, kerana ia mengambil masa yang lama dan permintaan tinggi.\n\nAnda boleh menempah rakaman audio atau video sekarang 👇", "Maaf 🙏 tentang permintaan rakaman khatam #{id}:\nRakaman khatam tidak tersedia buat masa ini, kerana tempat sudah penuh.\n\nAnda boleh menempah rakaman audio atau video sekarang 👇", "🎬 Setiap kali anda datang merakam, anda boleh merakam sehingga {x} video.\n📖 Sediakan ayat yang akan anda baca sebelum datang 🌙"],
  ru: ["Чтобы отменить запись, нажмите кнопку ниже 👇 Чтобы изменить, напишите: support", "Отменить запись", "Отменить", "⚠️ Вы уверены, что хотите отменить эту запись?", "Да, отменить", "Нет, оставить", "👌 Хорошо, ваша запись остаётся в силе.", "🗑️ Запись #{id} отменена.\nВы можете записаться на другое время, напишите: menu", "Эта запись уже отменена или её время прошло. Напишите: menu", "Приносим извинения 🙏 студии пришлось отменить вашу запись #{id} ({d}).\nВыберите другое время в меню или напишите: support", "Добавьте её в календарь телефона:", "Календарь iPhone", "Эта запись больше не действует", "✍️ Напишите сообщение или отправьте голосовое 🎤, мы передадим его администрации без изменений.\n(или напишите: menu для отмены)", "🎤 Отправить ваше голосовое сообщение администрации студии?", "Отправить", "⚠️ Не удалось передать голосовое сообщение. Отправьте его ещё раз или напишите текстом.", "Приносим извинения 🙏 по вашей заявке на запись хатма #{id}:\nЗапись полного хатма сейчас недоступна: она занимает много времени, а заявок очень много.\n\nВы можете записаться на аудио- или видеозапись 👇", "Приносим извинения 🙏 запись полного хатма сейчас недоступна: она занимает много времени, а заявок очень много.\n\nВы можете записаться на аудио- или видеозапись 👇", "Приносим извинения 🙏 по вашей заявке на запись хатма #{id}:\nЗапись полного хатма сейчас недоступна: все места заняты.\n\nВы можете записаться на аудио- или видеозапись 👇", "🎬 За каждое посещение студии можно записать до {x} видео.\n📖 Подготовьте аяты, которые будете читать, до визита 🌙"],
};
const n = (to, key, vars = {}) => NT[langOf(to)][NK.indexOf(key)].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

// ---------- إلغاء الحجز ----------
const canCancel = (b) => ["pending", "alt_proposed", "confirmed"].includes(b.status) && !isPast((b.alt || b).date, (b.alt || b).hour);
function cancelBooking(b, by) {
  b.status = "cancelled"; b.cancelledBy = by; b.cancelledAt = new Date().toISOString(); saveBookings();
}
// طلبات معلّقة على نفس الموعد اللي فضي
function waitingOn(b) {
  const w = bookings.filter((o) => o.status === "pending" && o.date === b.date && o.hour === b.hour);
  return w.length ? `\n\n⏳ فيه طلب معلّق على نفس الموعد: ${w.map((o) => "#" + o.id).join("، ")}. تقدر تأكده من «طلبات».` : "";
}
async function handleCustomerCancel(from, id) {
  const b = findBooking(id.slice(id.lastIndexOf("_") + 1));
  if (!b || b.phone !== from || !canCancel(b)) return text(from, n(from, "c_gone"));
  if (id.startsWith("cxl_no_")) return text(from, n(from, "c_kept"));
  if (id.startsWith("cxl_ask_")) {
    const d = b.alt || b;
    return buttons(from, `${n(from, "c_ask")}\n\n#${b.id} ${t(from, b.service)}\n${slotT(from, d.date, d.hour)}`, [
      { id: `cxl_yes_${b.id}`, title: bi(from, "cancel_yes", `🗑️ ${n(from, "c_yes")}`) },
      { id: `cxl_no_${b.id}`, title: bi(from, "cancel_no", n(from, "c_no")) },
    ]);
  }
  const was = b.status;
  cancelBooking(b, "customer");
  await text(from, n(from, "c_done", { id: b.id }));
  return notifyOwner(`🗑️ العميل لغى ${was === "confirmed" ? "حجز مؤكد، والموعد فضي" : "طلبه قبل التأكيد"}\nرقم الحجز: #${b.id}\n${bookingDetails(b)}\n${contactLine(b.phone)}${was === "confirmed" ? waitingOn(b) : ""}`);
}

// ---------- تسجيل الختمة مش متاح ----------
let khatmaOff = load("khatma_off", false); // true = أي عميل يختار ختمة يوصله اعتذار تلقائي
const sendKhatmaOff = (to, b, why = "kh_req") => buttons(to, b ? n(to, why, { id: b.id }) : n(to, "kh_off"),
  ["svc_audio", "svc_video"].map((k) => ({ id: k, title: bi(to, k.slice(4), `${SVC_ICONS[k]} ${t(to, k)}`) })),
  b && `اعتذار الختمة للطلب #${b.id} (${b.name})`);

// ---------- لينك التقويم ----------
const BASE_URL = process.env.RENDER_EXTERNAL_URL || "https://studio-whatsapp-bot-7qd9.onrender.com";
const calKey = (id) => crypto.createHmac("sha256", APP_SECRET || TOKEN).update(`cal:${id}`).digest("hex").slice(0, 16);
const calLink = (b) => `${BASE_URL}/cal/${b.id}-${calKey(b.id)}`;
// ساعة مصر -> UTC (بيراعي التوقيت الصيفي)
function cairoToUTC(date, hour) {
  const guess = toUTC(date).getTime() + hour * 3600000;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(guess)).map((e) => [e.type, e.value]));
  return new Date(2 * guess - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute));
}
const stamp = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
function calEvent(b) {
  const start = cairoToUTC(b.date, b.hour);
  return { start: stamp(start), end: stamp(new Date(start.getTime() + 3600000)), title: `${t(b.phone, b.service)} - ${STUDIO}`, where: addressT(b.phone), note: `#${b.id}\n${MAPS_LINK}` };
}
function calFile(b) {
  const e = calEvent(b), esc = (v) => v.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
  const fold = (line) => { // الحد الأقصى للسطر 75 بايت
    const out = [""];
    for (const ch of line) { if (Buffer.byteLength(out.at(-1) + ch) > 73) out.push(" "); out[out.length - 1] += ch; }
    return out.join("\r\n");
  };
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Arreh Qalbak Studio//Bot//AR", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:booking-${b.id}@arreh-qalbak`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${e.start}`, `DTEND:${e.end}`,
    `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(e.where)}`, `DESCRIPTION:${esc(e.note)}`,
    ...["-P1D", "-PT2H"].flatMap((w) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER:${w}`, "END:VALARM"]),
    "END:VEVENT", "END:VCALENDAR", ""].map(fold).join("\r\n");
}

// ---------- الرسايل الصوتية للإدارة ----------
// بننزّل الصوت من ميتا ونرفعه تاني على الرقم اللي هيبعت للإدارة، من غير ما نحفظه عندنا
async function relayVoice(mediaId) {
  const auth = { Authorization: `Bearer ${TOKEN}` };
  const get = async (url, opt = {}) => {
    const r = await fetch(url, { ...opt, headers: auth, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`media ${r.status}`);
    return r;
  };
  const info = await (await get(`${GRAPH}/${mediaId}`)).json();
  if (Number(info.file_size) > 16 * 1024 * 1024) throw new Error("media too big");
  const data = await (await get(info.url)).arrayBuffer();
  const base = (info.mime_type || "audio/ogg").split(";")[0].trim();
  const mime = base === "audio/ogg" ? "audio/ogg; codecs=opus" : base; // ميتا بتقبل ogg بترميز opus بس
  const ext = { "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "audio/amr": "amr" }[base] || "ogg";
  const ids = {};
  for (const phone of new Set(OWNERS.map((o) => routes[o] || PHONE_ID))) {
    const form = new FormData();
    form.append("messaging_product", "whatsapp");
    form.append("type", mime);
    form.append("file", new Blob([data], { type: mime }), `voice.${ext}`);
    ids[phone] = (await (await get(`${GRAPH}/${phone}/media`, { method: "POST", body: form })).json()).id;
  }
  return (owner) => ({ id: ids[routes[owner] || PHONE_ID], ...(ext === "ogg" ? { voice: true } : {}) });
}
async function sendVoice(from, mediaId) {
  sessions.delete(from);
  let idFor;
  try { idFor = await relayVoice(mediaId); }
  catch (e) {
    console.error("voice:", e.message);
    setSession(from, { step: "msg" });
    return text(from, n(from, "v_fail"));
  }
  const m = { id: nextMsgId++, from, text: "🎤 رسالة صوتية 👇", voice: true, at: new Date().toISOString() };
  messages.push(m); messages = messages.slice(-300); store("messages", messages);
  await sendMessageToOwner(m);
  const sent = await Promise.all(OWNERS.map((o) => send({ to: o, type: "audio", audio: idFor(o) })));
  if (!sent.some(Boolean)) { setSession(from, { step: "msg" }); return text(from, n(from, "v_fail")); }
  return text(from, t(from, "support_ok"));
}


// كل عميل كلّم البوت: { name, last: آخر رسالة منه, opt: موافق على الرسايل, asked: اتسأل }
const clients = load("clients", {});
function touchClient(id) {
  clients[id] = { ...clients[id], last: Date.now() };
  store("clients", clients);
}
function setOpt(id, opt) {
  clients[id] = { ...clients[id], opt, asked: true, optAt: Date.now() };
  store("clients", clients);
}
const inWindow = (id) => Date.now() - (clients[id]?.last || 0) < 23.5 * 3600 * 1000;
const askOpt = (to) => buttons(to, x(to, "ask"), [
  { id: "opt_yes", title: bi(to, "yes", `✅ ${x(to, "yes")}`) },
  { id: "opt_no", title: bi(to, "no", x(to, "no")) },
]);

// وضع الإجازة/الصيانة: null = شغّال
let closed = load("closed", null);
const CLOSED_LABEL = { holiday: "إجازة", maint: "صيانة", custom: "رسالة خاصة" };
function setClosed(val) { closed = val; store("closed", closed); }
const sendClosed = (to) => buttons(to, closed.type === "custom" ? closed.text : x(to, closed.type), [
  { id: "support", title: bi(to, "msg", `💬 ${x(to, "msg")}`) },
  { id: "my_booking", title: bi(to, "my", `🗂️ ${t(to, "m_my")}`) },
]);

// رسالة جماعية
const upcomingClients = () => [...new Set(bookings.filter((b) => b.status === "confirmed" && !isPast(b.date, b.hour)).map((b) => b.phone))];
const audience = (kind) => (kind === "subs" ? Object.keys(clients).filter((id) => clients[id].opt === true) : upcomingClients())
  .filter((id) => !isOwner(id));
const AUDIENCE_LABEL = { subs: "المشتركين في الرسايل", booked: "أصحاب الحجوزات القادمة" };
const reachable = (id) => inWindow(id) || Boolean(BROADCAST_TEMPLATE);
async function broadcast(kind, msg) {
  const res = { ok: 0, failed: 0, late: 0 };
  for (const id of audience(kind)) {
    let ok;
    if (inWindow(id)) {
      const foot = kind === "subs" ? "\n\n(لإيقاف الرسايل اكتب: إيقاف | To stop, type: stop)" : "";
      ok = await text(id, `📢 ${STUDIO}\n\n${msg}${foot}`);
    } else if (BROADCAST_TEMPLATE) {
      const param = msg.replace(/\s*\n+\s*/g, " - ").replace(/\s{2,}/g, " ").trim(); // القوالب مابتقبلش سطور جديدة
      ok = await send({ to: id, type: "template", template: {
        name: BROADCAST_TEMPLATE, language: { code: langOf(id) === "ar" ? "ar" : "en" },
        components: [{ type: "body", parameters: [{ type: "text", text: param }] }],
      } });
    } else { res.late++; continue; }
    if (ok) res.ok++; else res.failed++;
    await new Promise((done) => setTimeout(done, 100));
  }
  return res;
}

async function menu(to) {
  if (closed && !isOwner(to)) return sendClosed(to);
  await menuList(to);
  if (!isOwner(to) && !clients[to]?.asked) {
    clients[to] = { ...clients[to], asked: true }; store("clients", clients);
    return askOpt(to);
  }
}

// نصوص الترحيب والقوايم
const MK = ["book", "more", "s_rec", "s_visit", "s_contact", "d_audio", "d_video", "d_khatma", "d_receive", "d_location", "d_arrived", "d_support", "d_social", "lang"];
const MT = {
  ar: ["احجز تسجيل", "خدمات تانية", "تسجيلاتك", "زيارة الاستوديو", "تواصل معانا", "تلاوة بصوتك بجودة عالية", "{x} مقاطع في كل مرة", "المصحف كامل", "من تليجرام", "العنوان والخريطة", "نوصّلك بمكالمة تليفون", "كتابة أو فويس", "يوتيوب وفيسبوك وإنستجرام", "تغيير اللغة"],
  en: ["Book recording", "More services", "Your recordings", "Visit the studio", "Contact us", "Your recitation in high quality", "{x} clips per visit", "The complete Quran", "Through Telegram", "Address and map", "We guide you by phone", "Text or voice note", "YouTube, Facebook and Instagram", "Change language"],
  fr: ["Réserver", "Autres services", "Vos enregistrements", "Visiter le studio", "Nous contacter", "Votre récitation en haute qualité", "{x} vidéos par visite", "Le Coran complet", "Via Telegram", "Adresse et plan", "Nous vous guidons par téléphone", "Texte ou message vocal", "YouTube, Facebook et Instagram", "Changer de langue"],
  es: ["Reservar", "Más servicios", "Tus grabaciones", "Visitar el estudio", "Contacto", "Tu recitación en alta calidad", "{x} videos por visita", "El Corán completo", "Por Telegram", "Dirección y mapa", "Te guiamos por teléfono", "Texto o nota de voz", "YouTube, Facebook e Instagram", "Cambiar idioma"],
  de: ["Termin buchen", "Mehr Services", "Deine Aufnahmen", "Studio besuchen", "Kontakt", "Deine Rezitation in hoher Qualität", "{x} Videos pro Besuch", "Der komplette Koran", "Über Telegram", "Adresse und Karte", "Wir leiten dich telefonisch", "Text oder Sprachnachricht", "YouTube, Facebook und Instagram", "Sprache ändern"],
  tr: ["Randevu al", "Diğer hizmetler", "Kayıtlarınız", "Stüdyo ziyareti", "Bize ulaşın", "Yüksek kalitede tilavetiniz", "Her gelişte {x} video", "Kur'an'ın tamamı", "Telegram üzerinden", "Adres ve harita", "Telefonla yol tarifi", "Yazı veya sesli mesaj", "YouTube, Facebook ve Instagram", "Dili değiştir"],
  ur: ["ریکارڈنگ بک کریں", "مزید خدمات", "آپ کی ریکارڈنگز", "اسٹوڈیو کا دورہ", "ہم سے رابطہ", "آپ کی تلاوت اعلیٰ معیار میں", "ہر بار {x} ویڈیوز", "مکمل قرآن", "ٹیلیگرام کے ذریعے", "پتہ اور نقشہ", "فون پر رہنمائی", "تحریر یا وائس میسج", "یوٹیوب، فیس بک اور انسٹاگرام", "زبان تبدیل کریں"],
  id: ["Pesan rekaman", "Layanan lain", "Rekaman Anda", "Kunjungi studio", "Hubungi kami", "Tilawah Anda berkualitas tinggi", "{x} video per kunjungan", "Al-Qur'an lengkap", "Lewat Telegram", "Alamat dan peta", "Kami pandu lewat telepon", "Teks atau pesan suara", "YouTube, Facebook, dan Instagram", "Ganti bahasa"],
  ms: ["Tempah rakaman", "Perkhidmatan lain", "Rakaman anda", "Lawati studio", "Hubungi kami", "Bacaan anda berkualiti tinggi", "{x} video setiap lawatan", "Al-Quran lengkap", "Melalui Telegram", "Alamat dan peta", "Kami pandu melalui telefon", "Teks atau mesej suara", "YouTube, Facebook dan Instagram", "Tukar bahasa"],
  ru: ["Записаться", "Другие услуги", "Ваши записи", "Посетить студию", "Связаться с нами", "Ваше чтение в высоком качестве", "{x} видео за визит", "Весь Коран", "Через Telegram", "Адрес и карта", "Подскажем дорогу по телефону", "Текст или голосовое", "YouTube, Facebook и Instagram", "Сменить язык"],
};
const mt = (to, key) => MT[langOf(to)][MK.indexOf(key)].replace("{x}", MAX_VIDEOS);
// اختيار وتحته شرح: للعربي الاسم والشرح بالإنجليزي، ولباقي اللغات الشرح بلغته
const infoRow = (to, icon, id, key, info) => ({
  ...row(to, icon, id, key),
  description: (langOf(to) === "ar" ? `${T.en[key]} - ${MT.en[MK.indexOf(info)].replace("{x}", MAX_VIDEOS)}` : mt(to, info)).slice(0, 72),
});

// صورة الترحيب welcome.jpg (أقل من 5 ميجا) أو فيديو جولة welcome.mp4 (أقل من 16 ميجا): تشتغل تلقائي لما الملف يتحط جنب الكود
let welcomeBad = 0; // لو ميتا رفضت الصورة نبعت من غيرها ساعة
const welcomePhoto = () => {
  if (Date.now() - welcomeBad < 3600 * 1000) return null;
  for (const [f, mb] of [["welcome.mp4", 16], ["welcome.jpg", 5]]) // لو فيديو الجولة موجود ياخد مكان اللوجو
    try { if (fs.statSync(path.join(__dirname, f)).size < mb * 1024 * 1024) return `${BASE_URL}/${f}`; } catch {}
  return null;
};
async function menuList(to) {
  const photo = welcomePhoto(), last = lastBooking(to);
  const hello = last ? pt(to, "again", { name: last.name, s: `${SVC_ICONS[last.service]} ${t(to, last.service)}`, h: hourIn(langOf(to), last.hour) }) : t(to, "hello").split("\n\n")[0];
  const more = ["more", bi(to, "more", `☰ ${mt(to, "more")}`)];
  const btns = last
    ? [["same", bi(to, "same", `🔁 ${pt(to, "same")}`)], ["book", bi(to, "fresh", pt(to, "fresh"))], more]
    : [["book", bi(to, "book", `🎙️ ${mt(to, "book")}`)], ["my_booking", bi(to, "my", `🗂️ ${t(to, "m_my")}`)], more];
  const msg = (header) => ({
    to, type: "interactive",
    interactive: {
      type: "button", ...header,
      body: { text: hello },
      action: { buttons: btns.map(([id, title]) => ({ type: "reply", reply: { id, title } })) },
    },
  });
  if (!photo) return send(msg({}));
  const plain = () => { welcomeBad = Date.now(); return send(msg({})); };
  return send({ ...msg({ header: photo.endsWith(".mp4") ? { type: "video", video: { link: photo } } : { type: "image", image: { link: photo } } }), onFail: plain });
}
const moreList = (to) => send({
  to, type: "interactive",
  interactive: { type: "list", body: { text: `☰ ${mt(to, "more")}` }, action: { button: t(to, "pick").slice(0, 20), sections: [
    { title: bi(to, "s_book", t(to, "m_my"), 24), rows: [row(to, "🗂️", "my_booking", "m_my")] },
    { title: bi(to, "s_rec", mt(to, "s_rec"), 24), rows: [infoRow(to, "📥", "receive", "m_receive", "d_receive")] },
    { title: bi(to, "s_visit", mt(to, "s_visit"), 24), rows: [infoRow(to, "📍", "location", "m_location", "d_location"), infoRow(to, "🚗", "arrived", "m_arrived", "d_arrived")] },
    { title: bi(to, "s_contact", mt(to, "s_contact"), 24), rows: [{ id: "faq", title: `❓ ${pt(to, "faq")}`.slice(0, 24), ...(langOf(to) === "ar" ? { description: "FAQ" } : {}) }, infoRow(to, "💬", "support", "m_support", "d_support"), infoRow(to, "📱", "social", "m_social", "d_social")] },
    { title: bi(to, "s_lang", "Language", 24), rows: [{ id: "lang", title: `🌐 ${mt(to, "lang")}`.slice(0, 24), ...(langOf(to) === "ar" ? { description: "Change language" } : {}) }, backRow(to)] },
  ] } },
});

// أسئلة جاهزة بتظهر للعميل أول مرة يفتح الشات (بحد أقصى 4، ومن غير إيموجي)
const ICE = {
  "عايز أحجز تسجيل صوت | Book an audio recording": "svc_audio",
  "عايز أحجز تسجيل فيديو | Book a video recording": "svc_video",
  "عايز أحجز تسجيل ختمة | Record a full Quran": "svc_khatma",
  "فين مكان الاستوديو؟ | Studio location": "location",
};
async function setIceBreakers() {
  try {
    const res = await fetch(`${GRAPH}/${PHONE_ID}/conversational_automation`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompts: Object.keys(ICE) }),
    });
    console.log(res.ok ? "✅ الأسئلة الجاهزة اتسجلت عند ميتا" : `⚠️ الأسئلة الجاهزة ماتسجلتش: ${await res.text()}`);
  } catch (e) { console.error("ice breakers:", e.message); }
}


// ======================================================================
//   الأشكال المدموجة: خطوات، كروت، تذكرة، تكرار الحجز، أسئلة شائعة، تذكير
// ======================================================================
const PK = ["step", "again", "same", "fresh", "cal_btn", "loc_btn", "faq", "faq_q", "q_free", "q_taj", "q_clips", "q_recv", "q_hours", "a_taj", "rem", "coming", "move", "coming_ok", "mv_keep", "ask_more"];
const PT = {
  ar: ["الخطوة {x} من 4", "أهلاً بيك تاني يا {name} 🌙\n\nآخر مرة حجزت:\n{s}\n🕐 {h}\n\nتحب نفس الحجز؟", "نفس الحجز", "حجز جديد", "التقويم", "المكان", "أسئلة شائعة", "اختار سؤالك والإجابة توصلك على طول 👇", "التسجيل مجاني فعلاً؟", "لازم أدرس تجويد؟", "كام فيديو في المرة؟", "أستلم تسجيلي إزاي؟", "بتفتحوا إمتى؟", "📖 أيوه، دراسة أحكام التجويد شرط أساسي لأي تسجيل في الاستوديو، صوت أو فيديو أو ختمة.", "⏰ فاكر موعدك؟\n\n{d}\n\n📖 جهّز الآيات اللي هتقراها، وتعالى قبلها بـ 10 دقايق 🌙", "جاي", "أغيّر الموعد", "في انتظارك 🤍", "ℹ️ حجزك الأصلي #{id} ({d}) لسه زي ما هو.", "سؤال تاني"],
  en: ["Step {x} of 4", "Welcome back, {name} 🌙\n\nLast time you booked:\n{s}\n🕐 {h}\n\nWould you like the same?", "Same booking", "New booking", "Calendar", "Location", "FAQ", "Pick your question and get the answer right away 👇", "Is it really free?", "Do I need tajweed?", "How many videos?", "How do I get it?", "Opening hours", "📖 Yes, having studied the rules of tajweed is required for any recording: audio, video or full Quran.", "⏰ A reminder of your booking\n\n{d}\n\n📖 Please prepare the verses you'll recite and come 10 minutes early 🌙", "I'm coming", "Change time", "See you soon 🤍", "ℹ️ Your original booking #{id} ({d}) still stands.", "More questions"],
  fr: ["Étape {x} sur 4", "Bon retour, {name} 🌙\n\nVotre dernière réservation :\n{s}\n🕐 {h}\n\nVoulez-vous la même ?", "La même", "Nouvelle", "Calendrier", "Adresse", "Questions", "Choisissez votre question pour avoir la réponse 👇", "C'est gratuit ?", "Tajwid obligatoire ?", "Combien de vidéos ?", "Recevoir ma vidéo ?", "Horaires", "📖 Oui, avoir étudié les règles du tajwid est obligatoire pour tout enregistrement : audio, vidéo ou Coran complet.", "⏰ Rappel de votre réservation\n\n{d}\n\n📖 Préparez les versets que vous allez réciter et venez 10 minutes en avance 🌙", "Je viens", "Changer", "À bientôt 🤍", "ℹ️ Votre réservation initiale #{id} ({d}) est maintenue.", "Autre question"],
  es: ["Paso {x} de 4", "Bienvenido de nuevo, {name} 🌙\n\nTu última reserva:\n{s}\n🕐 {h}\n\n¿Quieres la misma?", "La misma", "Nueva", "Calendario", "Ubicación", "Preguntas", "Elige tu pregunta y recibe la respuesta 👇", "¿Es gratis?", "¿Necesito tajwid?", "¿Cuántos videos?", "¿Cómo lo recibo?", "Horario", "📖 Sí, haber estudiado las reglas del tajwid es obligatorio para cualquier grabación: audio, video o Corán completo.", "⏰ Recordatorio de tu reserva\n\n{d}\n\n📖 Prepara las aleyas que vas a recitar y llega 10 minutos antes 🌙", "Voy", "Cambiar hora", "Te esperamos 🤍", "ℹ️ Tu reserva original #{id} ({d}) sigue en pie.", "Otra pregunta"],
  de: ["Schritt {x} von 4", "Willkommen zurück, {name} 🌙\n\nDeine letzte Buchung:\n{s}\n🕐 {h}\n\nMöchtest du dieselbe?", "Dieselbe", "Neue Buchung", "Kalender", "Standort", "Fragen", "Wähle deine Frage und erhalte sofort die Antwort 👇", "Ist es kostenlos?", "Tajweed nötig?", "Wie viele Videos?", "Aufnahme erhalten?", "Öffnungszeiten", "📖 Ja, Kenntnisse der Tajweed-Regeln sind für jede Aufnahme nötig: Audio, Video oder der ganze Koran.", "⏰ Erinnerung an deine Buchung\n\n{d}\n\n📖 Bereite deine Verse vor und komm bitte 10 Minuten früher 🌙", "Ich komme", "Zeit ändern", "Bis bald 🤍", "ℹ️ Deine ursprüngliche Buchung #{id} ({d}) bleibt bestehen.", "Weitere Fragen"],
  tr: ["Adım {x} / 4", "Tekrar hoş geldiniz, {name} 🌙\n\nSon randevunuz:\n{s}\n🕐 {h}\n\nAynısını ister misiniz?", "Aynısı", "Yeni randevu", "Takvim", "Konum", "Sorular", "Sorunuzu seçin, cevabı hemen gelsin 👇", "Gerçekten ücretsiz mi?", "Tecvid şart mı?", "Kaç video?", "Kaydı nasıl alırım?", "Çalışma saatleri", "📖 Evet, her kayıt için tecvid kurallarını öğrenmiş olmak şarttır: ses, video veya hatim.", "⏰ Randevu hatırlatması\n\n{d}\n\n📖 Okuyacağınız ayetleri hazırlayın ve 10 dakika erken gelin 🌙", "Geliyorum", "Saati değiştir", "Sizi bekliyoruz 🤍", "ℹ️ Asıl randevunuz #{id} ({d}) geçerliliğini koruyor.", "Başka soru"],
  ur: ["مرحلہ {x} از 4", "دوبارہ خوش آمدید {name} 🌙\n\nآپ کی پچھلی بکنگ:\n{s}\n🕐 {h}\n\nکیا وہی بکنگ چاہیے؟", "وہی بکنگ", "نئی بکنگ", "کیلنڈر", "مقام", "عام سوالات", "اپنا سوال چنیں، جواب فوراً ملے گا 👇", "کیا یہ واقعی مفت ہے؟", "کیا تجوید ضروری ہے؟", "کتنی ویڈیوز؟", "ریکارڈنگ کیسے ملے گی؟", "اوقات کار", "📖 جی ہاں، ہر ریکارڈنگ کے لیے تجوید کے احکام پڑھے ہونا لازمی ہے: آڈیو، ویڈیو یا ختم قرآن۔", "⏰ آپ کی بکنگ کی یاد دہانی\n\n{d}\n\n📖 اپنی آیات تیار کر لیں اور 10 منٹ پہلے تشریف لائیں 🌙", "آ رہا ہوں", "وقت بدلیں", "آپ کے منتظر ہیں 🤍", "ℹ️ آپ کی اصل بکنگ #{id} ({d}) برقرار ہے۔", "اور سوال"],
  id: ["Langkah {x} dari 4", "Selamat datang kembali, {name} 🌙\n\nPesanan terakhir Anda:\n{s}\n🕐 {h}\n\nMau yang sama?", "Pesanan sama", "Pesanan baru", "Kalender", "Lokasi", "Tanya jawab", "Pilih pertanyaan Anda, jawabannya langsung dikirim 👇", "Benar gratis?", "Harus bisa tajwid?", "Berapa video?", "Cara terima rekaman?", "Jam buka", "📖 Ya, sudah belajar hukum tajwid adalah syarat untuk semua rekaman: audio, video, atau khatam.", "⏰ Pengingat pesanan Anda\n\n{d}\n\n📖 Siapkan ayat yang akan dibaca dan datang 10 menit lebih awal 🌙", "Saya datang", "Ubah jadwal", "Kami tunggu 🤍", "ℹ️ Pesanan awal Anda #{id} ({d}) tetap berlaku.", "Tanya lagi"],
  ms: ["Langkah {x} daripada 4", "Selamat kembali, {name} 🌙\n\nTempahan terakhir anda:\n{s}\n🕐 {h}\n\nMahu yang sama?", "Tempahan sama", "Tempahan baru", "Kalendar", "Lokasi", "Soalan lazim", "Pilih soalan anda, jawapan dihantar terus 👇", "Betulkah percuma?", "Perlu tajwid?", "Berapa video?", "Cara terima rakaman?", "Waktu buka", "📖 Ya, telah belajar hukum tajwid adalah syarat untuk semua rakaman: audio, video atau khatam.", "⏰ Peringatan tempahan anda\n\n{d}\n\n📖 Sediakan ayat yang akan dibaca dan datang 10 minit awal 🌙", "Saya datang", "Tukar masa", "Kami menunggu 🤍", "ℹ️ Tempahan asal anda #{id} ({d}) masih kekal.", "Soalan lain"],
  ru: ["Шаг {x} из 4", "С возвращением, {name} 🌙\n\nВаша последняя запись:\n{s}\n🕐 {h}\n\nПовторить её?", "Повторить", "Новая запись", "Календарь", "Адрес", "Вопросы", "Выберите вопрос, ответ придёт сразу 👇", "Это бесплатно?", "Нужен таджвид?", "Сколько видео?", "Как получить запись?", "Часы работы", "📖 Да, знание правил таджвида обязательно для любой записи: аудио, видео или полного Корана.", "⏰ Напоминание о записи\n\n{d}\n\n📖 Подготовьте аяты и приходите на 10 минут раньше 🌙", "Я приду", "Сменить время", "Ждём вас 🤍", "ℹ️ Ваша исходная запись #{id} ({d}) остаётся в силе.", "Ещё вопрос"],
};
const pt = (to, key, vars = {}) => PT[langOf(to)][PK.indexOf(key)].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
Object.assign(BI, {
  khatma: "📖 ختمة | Khatma", same: "🔁 نفس الحجز | Same", fresh: "حجز جديد | New", cal_btn: "📅 التقويم|Calendar", loc_btn: "📍 المكان | Location",
  coming: "✅ جاي | Coming", move: "🔄 أغيّره | Change", ask_more: "سؤال تاني | More", s_book: "حجوزاتك | Bookings", faq_btn: "الأسئلة | Questions", s_faq: "أسئلة شائعة | FAQ",
});

// ---------- 1) خطوة بخطوة ----------
const stepLine = (to, x) => `${"🟢".repeat(x)}${"⚪".repeat(4 - x)}\n*${pt(to, "step", { x })}*\n`;

// ---------- 3) كروت الخدمات ----------
// محتاجة الصور التلاتة جنب الكود، ولو ناقصة أو ميتا رفضتها تطلع القائمة العادية
const CARD_FILES = { svc_audio: "card-audio.jpg", svc_video: "card-video.jpg", svc_khatma: "card-khatma.jpg" };
const cardsReady = Object.values(CARD_FILES).every((f) => fs.existsSync(path.join(__dirname, f)));
let cardsBad = 0;
const serviceList = (to) => list(to, stepLine(to, 1) + t(to, "which"), t(to, "pick"), bi(to, "s_main", t(to, "back"), 24), [...serviceRows(to), backRow(to)]);
const cardTitle = (to, id) => bi(to, id.slice(4), `${SVC_ICONS[id]} ${t(to, id)}`);
// ضغطة العميل: زراير القوايم بترجع interactive، وزراير الكروت ممكن ترجع button ومعاها payload أو اسم الزرار بس
function tapId(from, msg) {
  const i = msg.interactive, r = i?.list_reply || i?.button_reply || i?.[i?.type] || msg.button;
  const vals = [r?.id, r?.payload, r?.title, r?.text, msg.text?.body].filter((v) => typeof v === "string").map((v) => v.trim());
  return Object.keys(SERVICES).find((k) => vals.includes(k) || vals.includes(cardTitle(from, k))) || r?.id || r?.payload || null;
}
function askService(to) {
  if (!cardsReady || Date.now() - cardsBad < 3600 * 1000) return serviceList(to);
  const ar = langOf(to) === "ar";
  return send({
    to, type: "interactive",
    onFail: () => { cardsBad = Date.now(); return serviceList(to); },
    interactive: {
      type: "carousel", body: { text: stepLine(to, 1) + t(to, "which") },
      action: { cards: Object.keys(SERVICES).map((id, i) => ({
        card_index: i, type: "cta_url",
        header: { type: "image", image: { link: `${BASE_URL}/${CARD_FILES[id]}` } },
        body: { text: `*${t(to, id)}*${ar ? ` | ${T.en[id]}` : ""}\n${mt(to, id.replace("svc_", "d_"))}`.slice(0, 160) },
        action: { buttons: [{ type: "quick_reply", quick_reply: { id, title: cardTitle(to, id) } }] },
      })) },
    },
  });
}

// ---------- 2) تذكرة الحجز ----------
let canvasLib = null;
try {
  canvasLib = require("@napi-rs/canvas");
  for (const w of ["regular", "bold"]) if (!canvasLib.GlobalFonts.registerFromPath(path.join(__dirname, `font-${w}.ttf`), `studio-${w}`)) throw new Error(`font-${w}.ttf`);
} catch (e) { canvasLib = null; console.warn("⚠️ التذكرة المصوّرة مقفولة، والتأكيد هيتبعت كلام:", e.message); }
async function drawTicket(b) {
  const W = 1200, H = 628, c = canvasLib.createCanvas(W, H), g = c.getContext("2d");
  const ar = langOf(b.phone) === "ar", l = ar ? "ar" : "en";
  const put = (txt, x, y, size, color, bold, align = "right", max) => {
    g.direction = /[\u0600-\u06ff]/.test(txt) ? "rtl" : "ltr"; g.textAlign = align; g.fillStyle = color;
    do { g.font = `${size}px studio-${bold ? "bold" : "regular"}`; } while (max && g.measureText(txt).width > max && --size > 20);
    g.fillText(txt, x, y);
  };
  const grad = g.createLinearGradient(0, 0, W, H); grad.addColorStop(0, "#003066"); grad.addColorStop(1, "#006a7a");
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.fillStyle = "#fff"; g.beginPath(); g.roundRect(44, 40, W - 88, H - 80, 30); g.fill();
  g.save(); g.clip(); g.fillStyle = "#009999"; g.fillRect(44, 40, W - 88, 92); g.restore();
  put("تذكرة تسجيل", W - 84, 102, 42, "#fff", true); put(`Booking #${b.id}`, 84, 101, 34, "#fff", true, "left");
  // الخط المقطّع وفتحتين التذكرة
  g.strokeStyle = "#b9c8d2"; g.lineWidth = 4; g.setLineDash([12, 12]); g.beginPath(); g.moveTo(452, 156); g.lineTo(452, H - 62); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#01405c"; for (const y of [132, H - 40]) { g.beginPath(); g.arc(452, y, 20, 0, 7); g.fill(); }
  try { const logo = await canvasLib.loadImage(path.join(__dirname, "ticket-logo.png")); const h = 330, w = (logo.width * h) / logo.height; g.drawImage(logo, 248 - w / 2, 190, w, h); } catch {}
  // الاسم: من غير إيموجي، ولو بحروف الخط مايعرفهاش نسيبه
  const name = b.name.replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, "").replace(/\s+/g, " ").trim();
  const ok = name && /^[\u0020-\u007e\u00a0-\u00ff\u0621-\u063a\u0640-\u0652\u0660-\u0669\u0671-\u06a1\u06a3-\u06d3]+$/.test(name);
  const rows = [
    ...(ok ? [["الاسم | Name", name]] : []),
    ["الخدمة | Service", T[l][b.service]],
    ["اليوم | Day", dayIn(l, b.date)],
    ["الساعة | Time", hourIn(l, b.hour)],
  ];
  const gap = 400 / rows.length;
  rows.forEach(([k, v], i) => { const y = 186 + i * gap; put(k, W - 84, y, 24, "#6b7a8a", false); put(v, W - 84, y + 46, 40, "#003066", true, "right", 610); });
  return c.encode("jpeg", 90);
}
async function uploadImage(buf, phone) {
  const form = new FormData();
  form.append("messaging_product", "whatsapp"); form.append("type", "image/jpeg");
  form.append("file", new Blob([buf], { type: "image/jpeg" }), "ticket.jpg");
  const r = await fetch(`${GRAPH}/${phone}/media`, { method: "POST", headers: { Authorization: `Bearer ${TOKEN}` }, body: form, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`upload ${r.status}`);
  return (await r.json()).id;
}
async function sendConfirmation(b) {
  const what = `تأكيد الحجز #${b.id} (${b.name})`, body = t(b.phone, "confirmed", { id: b.id, d: detailsT(b) });
  const plain = async () => {
    const ok = await text(b.phone, `${body}\n\n📅 ${n(b.phone, "cal")}\n${calLink(b)}`, what);
    if (ok) await sendLocation(b.phone);
    return ok;
  };
  if (!canvasLib) return plain();
  let media;
  try { media = await uploadImage(await drawTicket(b), routes[b.phone] || PHONE_ID); }
  catch (e) { console.error("ticket:", e.message); return plain(); }
  return send({
    to: b.phone, track: what, onFail: plain, type: "interactive",
    interactive: {
      type: "button", header: { type: "image", image: { id: media } }, body: { text: body.slice(0, 1024) },
      action: { buttons: [["location", bi(b.phone, "loc_btn", `📍 ${pt(b.phone, "loc_btn")}`)], [`cal_${b.id}`, bi(b.phone, "cal_btn", `📅 ${pt(b.phone, "cal_btn")}`)], [`cxl_ask_${b.id}`, bi(b.phone, "cancel", n(b.phone, "c_btn"))]]
        .map(([id, title]) => ({ type: "reply", reply: { id, title } })) },
    },
  });
}

// ---------- 4) احجز زي آخر مرة ----------
function lastBooking(id) {
  const mine = bookings.filter((b) => b.phone === id);
  if (mine.some(canCancel)) return null; // عنده حجز شغال بالفعل
  const past = mine.filter((b) => b.status === "confirmed" && HOURS.includes(b.hour) && Object.hasOwn(SERVICES, b.service));
  return past.sort((a, b) => b.date.localeCompare(a.date) || b.hour - a.hour)[0] || null;
}

// ---------- 8) أسئلة شائعة ----------
const FAQ = {
  faq_free: ["🤍", "q_free", (to) => t(to, "free")],
  faq_taj: ["📖", "q_taj", (to) => pt(to, "a_taj")],
  faq_clips: ["🎬", "q_clips", (to) => n(to, "vid_max", { x: MAX_VIDEOS })],
  faq_recv: ["📥", "q_recv", (to) => t(to, "receive", { l: TELEGRAM_LINK })],
  faq_hours: ["🕐", "q_hours", (to) => t(to, "hours")],
};
const askFaq = (to) => list(to, `❓ ${pt(to, "faq_q")}`, bi(to, "faq_btn", pt(to, "faq")), bi(to, "s_faq", pt(to, "faq"), 24), [
  ...Object.entries(FAQ).map(([id, [icon, q]]) => ({ id, title: `${icon} ${pt(to, q)}`.slice(0, 24), ...(langOf(to) === "ar" ? { description: PT.en[PK.indexOf(q)] } : {}) })),
  backRow(to),
]);
const answerFaq = (to, id) => buttons(to, FAQ[id][2](to), [
  { id: "book", title: bi(to, "book", `🎙️ ${mt(to, "book")}`) },
  { id: "faq", title: bi(to, "ask_more", `❓ ${pt(to, "ask_more")}`) },
  { id: "support", title: bi(to, "msg", `💬 ${x(to, "msg")}`) },
]);

// ---------- 9) تذكير قبل الموعد ----------
// بيتبعت بس للعميل اللي كلّم البوت خلال آخر 24 ساعة (من غير قوالب ميتا)
function sendReminder(b) {
  const to = b.phone;
  if (!inWindow(to)) return false;
  return buttons(to, pt(to, "rem", { d: detailsT(b) }), [
    { id: `rem_ok_${b.id}`, title: bi(to, "coming", `✅ ${pt(to, "coming")}`) },
    { id: `rem_mv_${b.id}`, title: bi(to, "move", `🔄 ${pt(to, "move")}`) },
    { id: `cxl_ask_${b.id}`, title: bi(to, "cancel", n(to, "c_btn")) },
  ]);
}
let remBusy = false;
async function checkReminders() {
  if (remBusy || closed) return;
  const now = nowInTZ();
  if (now.hour < 10 || now.hour > 21) return; // مانزعجش حد بالليل
  remBusy = true;
  try {
    for (const b of bookings) {
      if (b.status !== "confirmed" || b.reminded) continue;
      const left = cairoToUTC(b.date, b.hour).getTime() - Date.now();
      if (left < 2 * 3600 * 1000 || left > 24 * 3600 * 1000) continue;
      if (Date.now() - Date.parse(b.confirmedAt || 0) < 12 * 3600 * 1000) continue; // لسه متأكد من شوية
      if (await sendReminder(b)) { b.reminded = new Date().toISOString(); saveBookings(); }
    }
  } catch (e) { console.error("reminders:", e.message); } finally { remBusy = false; }
}
setInterval(checkReminders, Number(process.env.REMINDER_EVERY_MS) || 10 * 60 * 1000);

// زراير التذكير والتقويم
async function handleBookingButton(from, id) {
  const b = findBooking(id.slice(id.lastIndexOf("_") + 1));
  if (!b || b.phone !== from || b.status !== "confirmed" || !canCancel(b)) return text(from, n(from, "c_gone"));
  if (id.startsWith("cal_")) return text(from, `📅 ${n(from, "cal")}\n${calLink(b)}`);
  if (id.startsWith("rem_ok_")) {
    b.coming = true; saveBookings();
    await text(from, pt(from, "coming_ok"));
    return sendLocation(from);
  }
  setSession(from, { step: "day", service: b.service, tajweed: true, name: b.name, replaces: b.id });
  return askDay(from);
}

// شرط التسجيل: لازم يكون دارس تجويد
const askTajweed = (to) => buttons(to, t(to, "taj_q"), [
  { id: "taj_yes", title: bi(to, "yes", `✅ ${t(to, "yes")}`) },
  { id: "taj_no", title: bi(to, "no", `❌ ${t(to, "no")}`) },
]);

// prefix: "day_"/"hour_" للعميل، "altday_"/"althour_" للإدارة (اقتراح موعد بديل)
async function askDay(to, prefix = "day_", hour) {
  let days = upcomingDays();
  if (hour !== undefined) { const same = days.filter((d) => freeHours(d.iso).includes(hour)); if (same.length) days = same; }
  if (!days.length) { sessions.delete(to); return text(to, t(to, "full")); }
  const ar = langOf(to) === "ar";
  return list(to, (prefix === "day_" ? stepLine(to, 2) : "") + t(to, "day_q"), t(to, "pick"), bi(to, "s_main", t(to, "back"), 24),
    [...days.map((d) => ({ id: `${prefix}${d.iso}`, title: dayIn(langOf(to), d.iso).slice(0, 24), ...(ar ? { description: dayIn("en", d.iso) } : {}) })), backRow(to)]);
}
async function askHour(to, date, prefix = "hour_") {
  const ar = langOf(to) === "ar";
  return list(to, (prefix === "hour_" ? stepLine(to, 3) : "") + t(to, "hour_q", { d: dayIn(langOf(to), date) }), t(to, "pick"), bi(to, "s_main", t(to, "back"), 24),
    [...freeHours(date).map((h) => ({ id: `${prefix}${h}`, title: hourIn(langOf(to), h), ...(ar ? { description: hourIn("en", h) } : {}) })), backRow(to)]);
}

// إرسال طلب الحجز للإدارة. s: الخدمة واليوم والساعة، وreplaces لو بيغيّر موعد حجز قائم
async function submitBooking(from, s, name) {
  if (s.service === "svc_khatma" && khatmaOff && !s.replaces) { sessions.delete(from); return sendKhatmaOff(from); }
  if (confirmedAt(s.date, s.hour) || isPast(s.date, s.hour)) {
    setSession(from, { ...s, name, step: "hour" });
    await text(from, t(from, "gone"));
    return askHour(from, s.date);
  }
  const dup = bookings.find((b) => b.phone === from && b.date === s.date && b.hour === s.hour && ["pending", "confirmed"].includes(b.status));
  if (dup) { sessions.delete(from); return text(from, t(from, "dup", { id: dup.id })); }
  const old = s.replaces && findBooking(s.replaces);
  const b = {
    id: nextId++, name, phone: from, service: s.service, date: s.date, hour: s.hour,
    tajweed: s.tajweed === true, status: "pending", createdAt: new Date().toISOString(),
    ...(old && old.status === "confirmed" ? { replaces: old.id } : {}),
  };
  bookings.push(b); saveBookings();
  sessions.delete(from);
  await text(from, t(from, "sent", { id: b.id, d: detailsT(b) }) + keepNote(b));
  return sendRequestToOwner(b, b.replaces
    ? `🔄 العميل عايز يغيّر موعد الحجز #${old.id}\nموعده الحالي: ${dayLabel(old.date)} ${hourLabel(old.hour)}\n(لو أكدت الجديد، القديم يتلغي لوحده)` : "📩 طلب حجز جديد");
}
// طمأنة العميل إن حجزه الأصلي لسه قائم لحد ما الجديد يتأكد
function keepNote(b) {
  const old = b.replaces && findBooking(b.replaces);
  return old && old.status === "confirmed" ? `\n\n${pt(b.phone, "mv_keep", { id: old.id, d: slotT(b.phone, old.date, old.hour) })}` : "";
}

async function handleCustomer(from, id, body, s, msg) {
  if (/^(cal|rem_ok|rem_mv)_\d+$/.test(id || "")) return handleBookingButton(from, id);
  if (id === "faq") return askFaq(from);
  if (id && Object.hasOwn(FAQ, id)) return answerFaq(from, id);
  if (id === "same") {
    const last = lastBooking(from);
    if (!last) return menu(from);
    if (last.service === "svc_khatma" && khatmaOff) return sendKhatmaOff(from);
    setSession(from, { step: "day", service: last.service, tajweed: true, name: last.name, hour: last.hour });
    return askDay(from, "day_", last.hour);
  }
  if (/^cxl_(ask|yes|no)_/.test(id || "")) return handleCustomerCancel(from, id);

  // رسالة صوتية للإدارة
  const voice = msg?.type === "audio" ? msg.audio?.id : null;
  if (voice && s.step === "msg") return sendVoice(from, voice);
  if (voice && s.step === "idle") {
    setSession(from, { step: "voice", media: voice });
    return buttons(from, n(from, "v_ask"), [
      { id: "voice_send", title: bi(from, "send", `🎤 ${n(from, "v_send")}`) },
      { id: "back", title: bi(from, "menu", `↩️ ${t(from, "back")}`) },
    ]);
  }
  if (id === "voice_send") {
    if (s.step !== "voice") return handleSupport(from);
    return sendVoice(from, s.media);
  }

  // رسالة للإدارة: توصل زي ما هي
  if (s.step === "msg" && !id) {
    if (!body) return text(from, n(from, "support_q"));
    sessions.delete(from);
    const m = { id: nextMsgId++, from, text: body, at: new Date().toISOString() };
    messages.push(m); messages = messages.slice(-300); store("messages", messages);
    await sendMessageToOwner(m);
    return text(from, t(from, "support_ok"));
  }

  // الاسم (آخر خطوة في الحجز) ← الطلب يروح للإدارة
  if (s.step === "name") {
    if (body.length < 2 || body.length > 50) return text(from, t(from, "name_bad"));
    return submitBooking(from, s, body);
  }

  if (id === "svc_khatma" && khatmaOff) { sessions.delete(from); return sendKhatmaOff(from); }
  if (id && Object.hasOwn(SERVICES, id)) {
    setSession(from, { step: "tajweed", service: id });
    const max = id === "svc_video" ? `\n\n${n(from, "vid_max", { x: MAX_VIDEOS })}` : "";
    await text(from, `*${t(from, id)}*\n${t(from, "free")}${max}\n\n${t(from, "hours")}`);
    return askTajweed(from);
  }

  if (s.step === "tajweed") {
    if (id === "taj_yes") { setSession(from, { ...s, step: "day", tajweed: true }); return askDay(from); }
    if (id === "taj_no") { sessions.delete(from); return text(from, t(from, "taj_no")); }
    if (!id) return askTajweed(from);
  }

  if (id?.startsWith("day_") && s.step === "day") {
    const date = id.slice(4);
    if (!upcomingDays().some((d) => d.iso === date)) { await text(from, t(from, "gone")); return askDay(from); }
    if (s.hour !== undefined && freeHours(date).includes(s.hour)) return submitBooking(from, { ...s, date }, s.name);
    setSession(from, { ...s, step: "hour", date });
    return askHour(from, date);
  }

  if (id?.startsWith("hour_") && s.step === "hour") {
    const hour = Number(id.slice(5));
    if (!freeHours(s.date).includes(hour)) { await text(from, t(from, "gone")); return askHour(from, s.date); }
    const dup = bookings.find((b) => b.phone === from && b.date === s.date && b.hour === hour && ["pending", "confirmed"].includes(b.status));
    if (dup) { sessions.delete(from); return text(from, t(from, "dup", { id: dup.id })); }
    setSession(from, { ...s, step: "name", hour });
    if (s.name) return submitBooking(from, { ...s, hour }, s.name); // الاسم معروف من حجزه اللي فات
    return text(from, stepLine(from, 4) + t(from, hasNumber(from) ? "name_q" : "namephone_q"));
  }

  // رد العميل على موعد بديل اقترحته الإدارة
  if (id?.startsWith("cus_acc_") || id?.startsWith("cus_dec_")) {
    const b = findBooking(id.slice(8));
    if (!b || b.phone !== from || b.status !== "alt_proposed") return text(from, t(from, "offer_gone"));
    if (id.startsWith("cus_dec_")) {
      b.status = "rejected"; b.note = "العميل رفض الموعد البديل"; saveBookings();
      await text(from, t(from, "declined") + keepNote(b));
      return notifyOwner(`❌ العميل رفض الموعد البديل\nطلب #${b.id}\n${bookingDetails({ ...b, ...b.alt })}\n${contactLine(b.phone)}`);
    }
    // موافقة ← نتحقق إن الموعد لسه فاضي ثم نأكد
    const { date, hour } = b.alt;
    if (confirmedAt(date, hour, b.id) || isPast(date, hour)) {
      b.status = "pending"; saveBookings();
      await text(from, t(from, "taken"));
      return sendRequestToOwner(b, `⚠️ العميل وافق على الموعد البديل (${dayLabel(date)} ${hourLabel(hour)}) لكنه اتحجز لحد تاني.\nاقترح موعد جديد:`);
    }
    b.date = date; b.hour = hour; delete b.alt;
    return confirmBooking(b, "✅ العميل وافق على الموعد البديل وتم تأكيد الحجز");
  }

  // ضغط على زرار قديم من حجز منتهي
  if (/^(day|hour|taj)_/.test(id || "")) {
    await text(from, t(from, "expired"));
    return menu(from);
  }

  switch (id) {
    case "more":
      return moreList(from);

    case "lang":
      return askLang(from);

    case "book":
      setSession(from, { step: "service" });
      return askService(from);

    case "my_booking": {
      const today = nowInTZ().date;
      const mine = bookings
        .filter((b) => b.phone === from && !["rejected", "cancelled"].includes(b.status) && (b.alt?.date || b.date) >= today)
        .sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour);
      if (!mine.length) return text(from, t(from, "none"));
      const ST = { pending: "st_pending", alt_proposed: "st_alt", confirmed: "st_confirmed" };
      const lines = mine.map((b) => {
        const d = b.status === "alt_proposed" ? b.alt : b;
        return `#${b.id} ${t(from, b.service)} - ${slotT(from, d.date, d.hour)}\n  ${t(from, ST[b.status])}`;
      });
      const full = `🗂️ ${t(from, "m_my")}:\n\n${lines.join("\n\n")}\n\n`;
      const can = mine.filter(canCancel).slice(0, 9);
      if (!can.length || full.length > 3800) return text(from, `${full}${t(from, "my_foot")}`);
      return list(from, full + n(from, "my_foot"), bi(from, "cancel", n(from, "c_btn")), bi(from, "my", t(from, "m_my"), 24), [
        ...can.map((b) => {
          const d = b.alt || b;
          return { id: `cxl_ask_${b.id}`, title: `🗑️ ${n(from, "c_row")} #${b.id}`.slice(0, 24), description: (langOf(from) === "ar" ? `Cancel - ${dayIn("en", d.date)} - ${hourIn("en", d.hour)}` : slotT(from, d.date, d.hour)).slice(0, 72) };
        }),
        backRow(from),
      ]);
    }

    case "receive":
      return text(from, t(from, "receive", { l: TELEGRAM_LINK }));

    case "social":
      return text(from, t(from, "social", { l: SOCIAL_LINK }));

    case "location":
      await text(from, t(from, "hours"));
      return sendLocation(from);

    case "building":
      if (!photoBtn(from).length) return sendLocation(from);
      return send({ to: from, type: "image", image: { link: PHOTO_URL, caption: `🏢 ${PHOTO_T[langOf(from)]}\n📍 ${addressT(from)}` } });

    case "arrived":
      return handleArrived(from);

    case "support":
      return handleSupport(from);

    default:
      return menu(from);
  }
}

// العميل وصل المكان أو تايه: يكلم الاستوديو تليفون ونبلّغ الإدارة
const arrivedAt = new Map(); // عشان الضغط المتكرر مايزعجش الإدارة
async function handleArrived(from) {
  const msg = t(from, "arrived", { p: STUDIO_CALL, a: addressT(from), m: MAPS_LINK });
  const photo = photoBtn(from);
  await (photo.length ? buttons(from, msg, photo) : text(from, msg));
  if (Date.now() - (arrivedAt.get(from) || 0) < 5 * 60 * 1000) return;
  arrivedAt.set(from, Date.now());
  const today = nowInTZ().date;
  const mine = bookings.filter((b) => b.phone === from && b.status === "confirmed" && b.date === today).sort((a, b) => a.hour - b.hour);
  const info = mine.length
    ? mine.map((b) => `#${b.id} ${b.name} - ${svcName(b)} - ${hourLabel(b.hour)}`).join("\n")
    : "مفيش حجز مؤكد ليه النهارده";
  await notifyOwner(`🚗 عميل وصل المكان أو تايه\n${info}\nلغته: ${LANGS[langOf(from)]}\n${contactLine(from)}`);
}

// ---------- رسايل العملاء للإدارة ----------
let messages = load("messages", []);
let nextMsgId = messages.reduce((m, x) => Math.max(m, x.id), 0) + 1;
const findMessage = (id) => messages.find((m) => m.id === Number(id));
function handleSupport(from) {
  setSession(from, { step: "msg" });
  return text(from, n(from, "support_q"));
}
function sendMessageToOwner(m, owners = OWNERS) {
  const head = `💬 رسالة من عميل (#${m.id})\nلغته: ${LANGS[langOf(m.from)]}\n${contactLine(m.from)}`;
  const btns = [
    { id: `adm_rep_${m.id}`, title: "↩️ رد على العميل" },
    ...(TRANSLATE && !m.voice ? [{ id: `adm_tr_ar_${m.id}`, title: "🌐 ترجمة للعربي" }, { id: `adm_tr_en_${m.id}`, title: "🌐 To English" }] : []),
  ];
  return Promise.all(owners.map(async (n) => {
    if (m.text.length <= 600) return buttons(n, `${head}\n\n${m.text}`, btns);
    await text(n, head);
    await text(n, m.text.slice(0, 4096));
    return buttons(n, `الرسالة #${m.id}:`, btns);
  }));
}
// ترجمة عن طريق خدمة MyMemory (بحد أقصى 500 بايت للطلب الواحد)
async function translate(txt, to) {
  const parts = [""];
  for (const w of txt.split(/(?<=\s)/)) {
    if (Buffer.byteLength(parts.at(-1) + w) > 450) parts.push("");
    parts[parts.length - 1] += w;
  }
  const out = [];
  for (const p of parts.filter((x) => x.trim())) {
    const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(p)}&langpair=${encodeURIComponent("Autodetect|" + to)}`);
    const j = await res.json();
    if (Number(j.responseStatus) !== 200 || !j.responseData?.translatedText) throw new Error(`translate ${j.responseStatus}`);
    out.push(j.responseData.translatedText);
  }
  return out.join(" ");
}

// ======================================================================
//                              لوحة الإدارة
// ======================================================================
const adminMenu = (to) => {
  const pending = bookings.filter((b) => b.status === "pending").length;
  return list(to, "🛠️ لوحة الإدارة\nاختار اللي عايز تشوفه:", "القائمة", "الإدارة", [
    { id: "adm_pending", title: `⏳ طلبات بانتظار التأكيد`, description: `${pending} طلب` },
    { id: "adm_week0", title: "📅 الأسبوع الحالي", description: "الحجوزات المؤكدة (السبت ← الجمعة)" },
    { id: "adm_week1", title: "🗓️ الأسبوع القادم", description: "الحجوزات المؤكدة (السبت ← الجمعة)" },
    { id: "adm_alts", title: "🔄 مواعيد بديلة معلّقة", description: "مستنية رد العميل" },
    { id: "adm_cxl_0", title: "🗑️ إلغاء حجز مؤكد", description: "يفضّي الموعد ويبلّغ العميل" },
    { id: "adm_bc", title: "📢 رسالة لكل العملاء", description: "إعلان أو عرض أو تنبيه مرة واحدة" },
    { id: "adm_status", title: "🚦 حالة الاستوديو", description: closed ? `🔴 مقفول: ${CLOSED_LABEL[closed.type]}` : "🟢 شغّال" },
    { id: "adm_khatma", title: "📖 تسجيل الختمة", description: khatmaOff ? "🔴 مش متاح: العملاء بيوصلهم اعتذار" : "🟢 متاح للحجز" },
    { id: "adm_clients", title: "👥 أرقام العملاء", description: `${Object.keys(clients).length} عميل محفوظ` },
    { id: "adm_customer", title: "👤 تجربة كعميل", description: "يعرضلك قائمة العملاء" },
  ]);
};

// يبعت للإدارة تفاصيل الطلب ومعاه 3 أزرار
function sendRequestToOwner(b, header) {
  const sameSlot = bookings.filter((x) => x.id !== b.id && x.status === "pending" && x.date === b.date && x.hour === b.hour);
  const warn = sameSlot.length ? `\n\n⚠️ فيه ${sameSlot.length} طلب تاني على نفس الموعد: ${sameSlot.map((x) => "#" + x.id).join("، ")}` : "";
  const taken = confirmedAt(b.date, b.hour, b.id);
  const warn2 = taken ? `\n⛔ الموعد ده متأكد بالفعل لـ #${taken.id} (${taken.name})` : "";
  const details = `${header}\n\nرقم الطلب: #${b.id}\n${bookingDetails(b)}\n${b.tajweed ? "دارس تجويد: أيوه ✅\n" : ""}لغته: ${LANGS[langOf(b.phone)]}\n${contactLine(b.phone)}${warn}${warn2}`;
  // الختمة ليها اختيار زيادة، والأزرار آخرها 3، فبتطلع قائمة
  if (b.service === "svc_khatma") return Promise.all(OWNERS.map((o) => list(o, details, "الرد على الطلب", "طلب ختمة", [
    { id: `adm_ok_${b.id}`, title: "✅ تأكيد الحجز" },
    { id: `adm_alt_${b.id}`, title: "🔄 موعد بديل" },
    { id: `adm_khno_${b.id}`, title: "📖 الختمة: عليها ضغط", description: "نعتذر للعميل: الختمة مش متاحة حالياً بسبب الضغط" },
    { id: `adm_khfl_${b.id}`, title: "📖 الختمة: العدد اكتمل", description: "نعتذر للعميل: الختمة مش متاحة حالياً لأن العدد اكتمل" },
    { id: `adm_no_${b.id}`, title: "❌ رفض", description: "رفض عادي من غير سبب" },
  ])));
  return Promise.all(OWNERS.map((o) => buttons(o, details,
    [
      { id: `adm_ok_${b.id}`, title: "✅ تأكيد الحجز" },
      { id: `adm_alt_${b.id}`, title: "🔄 موعد بديل" },
      { id: `adm_no_${b.id}`, title: "❌ رفض" },
    ])));
}

// تأكيد الحجز: إرسال تأكيد + اللوكيشن للعميل وإبلاغ الإدارة
async function confirmBooking(b, ownerMsg) {
  b.status = "confirmed"; b.confirmedAt = new Date().toISOString(); saveBookings();
  const old = b.replaces && findBooking(b.replaces);
  if (old && old.status === "confirmed") { cancelBooking(old, "moved"); ownerMsg += `\n(بدل الحجز #${old.id}، وموعده القديم ${dayLabel(old.date)} ${hourLabel(old.hour)} فضي)`; }
  const ok = await sendConfirmation(b);
  await notifyOwner(`${ownerMsg}\n#${b.id} - ${b.name} - ${dayLabel(b.date)} ${hourLabel(b.hour)}${ok ? "\n(بعتنا للعميل التأكيد، ولو ماوصلوش هننبّهك)" : ""}`);
  // تنبيه بالطلبات التانية اللي على نفس الموعد
  const others = bookings.filter((x) => x.status === "pending" && x.date === b.date && x.hour === b.hour);
  for (const o of others) await sendRequestToOwner(o, "⚠️ الطلب ده على موعد اتأكد لحد تاني - اقترح موعد بديل أو ارفض");
}

function weekReport(offset) {
  const { start, end } = weekRange(offset);
  const items = bookings
    .filter((b) => b.status === "confirmed" && b.date >= start && b.date <= end)
    .sort((a, b) => (a.date + String(a.hour).padStart(2, "0")).localeCompare(b.date + String(b.hour).padStart(2, "0")));
  const title = offset === 0 ? "📅 حجوزات الأسبوع الحالي" : "🗓️ حجوزات الأسبوع القادم";
  const head = `${title}\n(${dayLabel(start)} ← ${dayLabel(end)})\n`;
  if (!items.length) return `${head}\nمفيش حجوزات مؤكدة.`;
  const byDay = {};
  for (const b of items) (byDay[b.date] ||= []).push(b);
  const parts = Object.entries(byDay).map(([d, arr]) =>
    `*${dayLabel(d)}*\n` + arr.map((b) => `• ${hourLabel(b.hour)} - ${b.name} - ${svcName(b)} (#${b.id})${b.coming ? " ✅ أكد الحضور" : ""}\n  ${hasNumber(b.phone) ? b.phone : "الرقم مخفي"}`).join("\n"));
  return `${head}\nالإجمالي: ${items.length} حجز\n\n${parts.join("\n\n")}`;
}

// ---------- ملخص اليوم للإدارة ----------
// كل يوم 12 الضهر بتوقيت مصر. الضغط على أي زرار فيه بيفتح نافذة الـ 24 ساعة من جديد، فالتنبيهات تفضل توصل
const DIGEST_HOUR = 12;
const DAY_MS = 24 * 3600 * 1000;
const ownerSeen = load("owner_seen", {});   // رقم الإدارة -> وقت آخر رسالة منه
const digestSent = load("digest_sent", {}); // رقم الإدارة -> تاريخ آخر ملخص
const ownerOpen = (o) => Date.now() - (ownerSeen[o] || 0) < DAY_MS;
function digestText(to) {
  const today = nowInTZ().date, off = OFF_DAYS.includes(toUTC(today).getUTCDay());
  const on = (date) => bookings.filter((b) => b.status === "confirmed" && b.date === date).sort((a, b) => a.hour - b.hour);
  const mine = on(today), next = on(addDays(today, 1));
  const pend = bookings.filter((b) => b.status === "pending").sort((a, b) => a.id - b.id);
  const line = (b) => `• ${hourLabel(b.hour)} - ${b.name} - ${svcName(b)} (#${b.id})${b.coming ? " ✅ أكد الحضور" : ""}`;
  // التذكير مابيوصلش للي عدّى على آخر رسالة منه 24 ساعة، فدول محتاجين حد يكلمهم
  const call = mine.filter((b) => !b.reminded && !b.coming && !inWindow(b.phone) && !isPast(b.date, b.hour));
  const quiet = OWNERS.filter((o) => o !== to && !ownerOpen(o));
  return [
    `☀️ *ملخص اليوم* - ${dayLabel(today)}`,
    closed ? `🔴 الاستوديو مقفول دلوقتي (${CLOSED_LABEL[closed.type]})` : "",
    mine.length ? `📅 *حجوزات النهارده: ${mine.length}*\n${mine.map(line).join("\n")}` : off ? "📅 النهارده إجازة الاستوديو" : "📅 مفيش حجوزات مؤكدة النهارده",
    call.length ? `📞 *ماوصلهمش تذكير، كلّمهم:*\n${call.map((b) => `• ${b.name} - ${hourLabel(b.hour)}\n  ${hasNumber(b.phone) ? `https://wa.me/${b.phone}` : "الرقم مخفي"}`).join("\n")}` : "",
    pend.length ? `⏳ *طلبات مستنية ردك: ${pend.length}*\n${pend.slice(0, 5).map((b) => `• #${b.id} ${b.name} - ${dayLabel(b.date)} ${hourLabel(b.hour)}${isPast(b.date, b.hour) ? " ⌛ موعده عدّى" : ""}`).join("\n")}${pend.length > 5 ? `\n(و${pend.length - 5} كمان في «الطلبات»)` : ""}` : "⏳ مفيش طلبات مستنية",
    `🗓️ بكرة: ${next.length ? `${next.length} حجز` : "مفيش حجوزات"}`,
    quiet.length ? `🔕 التنبيهات واقفة عند: ${quiet.map((o) => "+" + o).join("، ")}\nخليه يبعت «ادمن» للبوت.` : "",
    "👇 دوس على أي زرار عشان التنبيهات تفضل توصلك لبكرة",
  ].filter(Boolean).join("\n\n");
}
async function sendDigest(to) {
  let body = digestText(to);
  if (body.length > 1000) { // رسالة الأزرار آخرها 1024 حرف
    for (let at = 0; at < body.length; at += 4000) await text(to, body.slice(at, at + 4000));
    body = "👇 دوس على أي زرار عشان التنبيهات تفضل توصلك لبكرة";
  }
  return buttons(to, body, [
    { id: "adm_seen", title: "👍 تمام" }, { id: "adm_pending", title: "⏳ الطلبات" }, { id: "adm_week0", title: "📅 حجوزات الأسبوع" },
  ]);
}
let digestBusy = false;
async function checkDigest() {
  if (digestBusy) return;
  digestBusy = true;
  try {
    dailyBackup();
    const today = nowInTZ(), noon = cairoToUTC(today.date, DIGEST_HOUR).getTime(), now = Date.now();
    for (const o of OWNERS) {
      if (digestSent[o] === today.date || today.hour < 9) continue;
      if ((ownerSeen[o] || digestSent[o]) && !ownerOpen(o)) continue; // مش هيوصل. أول ما يكلم البوت هنقوله اللي فاته
      // لو النافذة هتقفل قبل 12 بشوية، نبعت قبلها بـ 10 دقايق
      const due = ownerSeen[o] ? Math.min(noon, ownerSeen[o] + DAY_MS - 10 * 60 * 1000) : noon;
      if (now < due || now > noon + 5 * 3600 * 1000) continue;
      digestSent[o] = today.date; store("digest_sent", digestSent);
      await sendDigest(o);
    }
  } catch (e) { console.error("digest:", e.message); } finally { digestBusy = false; }
}
setInterval(checkDigest, Number(process.env.DIGEST_EVERY_MS) || 60 * 1000);

// رقم إدارة رجع يكلم البوت بعد ما النافذة كانت مقفولة: نبلّغه باللي فاته
async function ownerBack(from) {
  const last = ownerSeen[from];
  ownerSeen[from] = Date.now(); store("owner_seen", ownerSeen);
  if (last && Date.now() - last < DAY_MS) return;
  const pend = bookings.filter((b) => b.status === "pending").length;
  const lost = last ? messages.filter((m) => !m.replied && Date.parse(m.at) > last + DAY_MS) : [];
  if (!pend && !lost.length) return;
  await buttons(from, `🔔 ${last ? "عدّى أكتر من 24 ساعة على آخر رسالة منك، فممكن تنبيهات ماوصلتكش." : "التنبيهات اشتغلت عندك."}${pend ? `\n\n⏳ طلبات حجز مستنية ردك: ${pend}` : ""}${lost.length ? `\n💬 رسايل عملاء ماتردش عليها: ${lost.length}${lost.length > 5 ? " (هنبعتلك آخر 5)" : ""}` : ""}`,
    [{ id: "adm_pending", title: "⏳ الطلبات" }, { id: "adm_home", title: "🛠️ لوحة الإدارة" }]);
  for (const m of lost.slice(-5)) await sendMessageToOwner(m.voice ? { ...m, text: "🎤 رسالة صوتية ماوصلتكش، كلّم العميل يبعتها تاني" } : m, [from]);
}

async function handleAdmin(from, id, body, s) {
  if (id === "adm_seen") return text(from, "👍 تمام، التنبيهات هتفضل توصلك لحد ملخص بكرة إن شاء الله.");

  // ---- حالة الاستوديو (إجازة / صيانة)
  const closeStudio = async (type, txt) => {
    setClosed({ type, text: txt, at: new Date().toISOString() });
    for (const n of OWNERS) if (n !== from) await text(n, `🔴 الاستوديو اتقفل (${CLOSED_LABEL[type]}) من رقم إدارة تاني.`);
    const n = upcomingClients().length;
    return text(from, `🔴 تم. أي عميل يكلم البوت هتوصله رسالة «${CLOSED_LABEL[type]}»، والحجوزات الجديدة وقفت.${n ? `\n\n⚠️ فيه ${n} عميل عنده حجز قادم مؤكد ولسه قايم. تقدر تبلّغهم من «رسالة لكل العملاء».` : ""}\n\nعشان تفتح تاني: ادمن ← حالة الاستوديو`);
  };
  if (s.step === "adm_close_text" && body && !id) { sessions.delete(from); return closeStudio("custom", body.slice(0, 900)); }
  if (id === "adm_status") return list(from, closed
    ? `🔴 الاستوديو مقفول دلوقتي (${CLOSED_LABEL[closed.type]})`
    : "🟢 الاستوديو شغّال دلوقتي.\nلو اخترت إجازة أو صيانة، العملاء هتوصلهم رسالة إننا مش شغالين.", "اختر", "حالة الاستوديو", [
    ...(closed ? [{ id: "adm_open", title: "🟢 افتح الاستوديو" }] : []),
    { id: "adm_close_holiday", title: "🏖️ إجازة" },
    { id: "adm_close_maint", title: "🛠️ صيانة" },
    { id: "adm_close_custom", title: "✍️ رسالة من عندك", description: "تكتب السبب بنفسك" },
    { id: "adm_home", title: "↩️ لوحة الإدارة" },
  ]);
  if (id === "adm_open") {
    setClosed(null);
    for (const n of OWNERS) if (n !== from) await text(n, "🟢 الاستوديو اتفتح من رقم إدارة تاني.");
    return text(from, "🟢 الاستوديو اتفتح، والحجز رجع يشتغل للعملاء.");
  }
  if (id === "adm_close_holiday" || id === "adm_close_maint") return closeStudio(id.slice(10));
  if (id === "adm_close_custom") {
    setSession(from, { step: "adm_close_text" });
    return text(from, "✍️ اكتب الرسالة اللي توصل للعملاء والاستوديو مقفول.\n(أو اكتب: ادمن للإلغاء)");
  }

  // ---- رسالة لكل العملاء
  if (id === "adm_bc") {
    const d = (k) => { const a = audience(k); return `${a.length} عميل، ${a.filter(reachable).length} متاح دلوقتي`; };
    return list(from, "📢 تبعت لمين؟\n\n• المشتركين: وافقوا يستلموا أخبار وعروض\n• أصحاب الحجوزات: لتنبيه يخص موعدهم بس", "اختر", "رسالة جماعية", [
      { id: "adm_bc_subs", title: "📢 المشتركين", description: d("subs") },
      { id: "adm_bc_booked", title: "📅 حجوزات قادمة", description: d("booked") },
      { id: "adm_home", title: "↩️ لوحة الإدارة" },
    ]);
  }
  if (id === "adm_bc_subs" || id === "adm_bc_booked") {
    const kind = id.slice(7);
    if (!audience(kind).length) return text(from, kind === "subs" ? "لسه مفيش عملاء وافقوا يستلموا رسايل. كل عميل بيتسأل أول ما يكلم البوت." : "مفيش حجوزات قادمة مؤكدة.");
    setSession(from, { step: "adm_bc_text", kind });
    return text(from, "✍️ اكتب الرسالة (بحد أقصى 700 حرف)، وهتشوفها قبل ما تتبعت.\n(أو اكتب: ادمن للإلغاء)");
  }
  if (s.step === "adm_bc_text" && body && !id) {
    if (body.length > 700) return text(from, `الرسالة طويلة (${body.length} حرف). خليها 700 حرف أو أقل وابعتها تاني.`);
    setSession(from, { step: "adm_bc_ok", kind: s.kind, msg: body });
    const a = audience(s.kind), can = a.filter(reachable).length;
    return buttons(from, `👀 مراجعة قبل الإرسال\nهتتبعت لـ: ${can} من ${a.length} (${AUDIENCE_LABEL[s.kind]})${can < a.length ? `\n⚠️ ${a.length - can} عدّى على آخر رسالة منهم 24 ساعة، ومش هتوصلهم` : ""}\n\n${body}`, [
      { id: "adm_bc_go", title: "📤 إرسال" }, { id: "adm_bc_no", title: "❌ إلغاء" },
    ]);
  }
  if (id === "adm_bc_no") { sessions.delete(from); return text(from, "❌ اتلغت، ومفيش حاجة اتبعتت."); }
  if (id === "adm_bc_go") {
    if (s.step !== "adm_bc_ok") return text(from, "الرسالة دي اتبعتت أو انتهت. ابدأ من «رسالة لكل العملاء».");
    sessions.delete(from);
    await text(from, "⏳ جاري الإرسال...");
    const res = await broadcast(s.kind, s.msg);
    return text(from, `✅ خلص الإرسال\nاتبعتت: ${res.ok}${res.failed ? `\nفشلت: ${res.failed}` : ""}${res.late ? `\nماتبعتتش (عدّى 24 ساعة): ${res.late}` : ""}`);
  }

  // ---- أرقام العملاء
  if (id === "adm_clients") {
    const all = Object.entries(clients).filter(([k]) => !isOwner(k)).sort((a, b) => (b[1].last || 0) - (a[1].last || 0));
    if (!all.length) return text(from, "لسه مفيش عملاء محفوظين.");
    const lines = all.slice(0, 50).map(([k, c]) => `${c.opt === true ? "📢" : "▫️"} ${(c.name || "بدون اسم").slice(0, 30)} - ${hasNumber(k) ? "+" + k : "رقم مخفي"}`);
    return text(from, `👥 العملاء المحفوظين: ${all.length}\n📢 موافقين على الرسايل: ${all.filter(([, c]) => c.opt === true).length}\n\n${lines.join("\n")}${all.length > 50 ? "\n\n(ده آخر 50 عميل)" : ""}`);
  }

  // رد الإدارة على رسالة عميل
  if (s.step === "adm_reply" && body && !id) {
    sessions.delete(from);
    const ok = await text(s.to, `${t(s.to, "reply_head")}\n${body.slice(0, 3900)}`, `ردك على الرسالة #${s.msgId}`);
    const answered = findMessage(s.msgId);
    if (ok && answered) { answered.replied = true; store("messages", messages); }
    for (const n of OWNERS) if (n !== from) await text(n, `↩️ اترد على رسالة العميل #${s.msgId}:\n${body.slice(0, 3900)}`);
    return text(from, ok
      ? "✅ ردك اتبعت للعميل.\n(لو ماوصلوش هننبّهك)"
      : "⚠️ مقدرتش أبعت الرد للعميل، جرّب تاني.");
  }
  if (id?.startsWith("adm_rep_")) {
    const m = findMessage(id.slice(8));
    if (!m) return text(from, "الرسالة دي مبقتش موجودة.");
    setSession(from, { step: "adm_reply", to: m.from, msgId: m.id });
    return text(from, `✍️ اكتب ردك على الرسالة #${m.id} وهيوصل للعميل من رقم الاستوديو.\n(أو اكتب: ادمن للإلغاء)`);
  }
  const tr = /^adm_tr_(ar|en)_(\d+)$/.exec(id || "");
  if (tr) {
    const m = findMessage(tr[2]);
    if (!m) return text(from, "الرسالة دي مبقتش موجودة.");
    if (!TRANSLATE) return text(from, "الترجمة مقفولة دلوقتي.");
    try { return await text(from, `🌐 ترجمة الرسالة #${m.id}:\n\n${(await translate(m.text, tr[1])).slice(0, 4000)}`); }
    catch (e) {
      console.error(e.message);
      return text(from, "⚠️ مقدرتش أترجم الرسالة دي. ممكن تكون مكتوبة بنفس اللغة، أو حد الترجمة اليومي خلص.");
    }
  }

  // اختصارات بالكتابة
  if (body === "طلبات") id = "adm_pending";
  if (body === "الأسبوع" || body === "الاسبوع") id = "adm_week0";
  if (body === "القادم") id = "adm_week1";

  if (id === "adm_pending") {
    const pend = bookings.filter((b) => b.status === "pending").sort((a, b) => a.id - b.id);
    if (!pend.length) return text(from, "👌 مفيش طلبات بانتظار التأكيد.\nاكتب: ادمن للرجوع للوحة");
    const rows = pend.slice(0, 9).map((b) => ({
      id: `adm_view_${b.id}`,
      title: `#${b.id} ${b.name}`.slice(0, 24),
      description: `${svcName(b)} - ${dayLabel(b.date)} - ${hourLabel(b.hour)}`.slice(0, 72),
    }));
    const more = pend.length > 9 ? `\n(بيظهر أول 9 من ${pend.length} - أكد أو ارفض عشان يظهر الباقي)` : "";
    return list(from, `⏳ طلبات بانتظار التأكيد: ${pend.length}${more}\nاختار طلب عشان تأكده أو ترفضه:`, "عرض الطلبات", "الطلبات",
      [...rows, { id: "adm_home", title: "↩️ لوحة الإدارة" }]);
  }
  if (id === "adm_week0" || id === "adm_week1") return text(from, weekReport(Number(id.slice(-1))) + "\n\nاكتب: ادمن للرجوع للوحة");
  if (id === "adm_alts") {
    const alts = bookings.filter((b) => b.status === "alt_proposed");
    if (!alts.length) return text(from, "مفيش مواعيد بديلة مستنية رد العميل.");
    return text(from, "🔄 مستنية رد العميل:\n\n" +
      alts.map((b) => `#${b.id} ${b.name} - ${dayLabel(b.alt.date)} ${hourLabel(b.alt.hour)}\n  ${hasNumber(b.phone) ? b.phone : "الرقم مخفي"}`).join("\n\n"));
  }
  if (id === "adm_customer") { sessions.delete(from); return menu(from); }
  if (id === "adm_home" || (id === "back" && s.step?.startsWith("alt"))) { sessions.delete(from); return adminMenu(from); }

  if (id?.startsWith("adm_view_")) {
    const b = findBooking(id.slice(9));
    if (!b || b.status !== "pending") return text(from, "الطلب ده اتعامل معاه بالفعل.");
    return sendRequestToOwner(b, "📋 تفاصيل الطلب");
  }

  // ✅ تأكيد
  if (id?.startsWith("adm_ok_")) {
    const b = findBooking(id.slice(7));
    if (!b) return text(from, "الطلب مش موجود.");
    if (b.status !== "pending") return text(from, `الطلب #${b.id} حالته: ${STATUS_LABEL[b.status]}`);
    if (isPast(b.date, b.hour)) return buttons(from, `⌛ موعد الطلب #${b.id} عدّى. اقترح موعد بديل أو ارفض:`, [
      { id: `adm_alt_${b.id}`, title: "🔄 موعد بديل" }, { id: `adm_no_${b.id}`, title: "❌ رفض" }]);
    const taken = confirmedAt(b.date, b.hour, b.id); // منع الحجز المزدوج
    if (taken) return buttons(from,
      `⛔ مينفعش تأكيد #${b.id}\nالموعد ${dayLabel(b.date)} ${hourLabel(b.hour)} متأكد بالفعل لـ #${taken.id} (${taken.name}).\nاقترح موعد بديل أو ارفض:`,
      [{ id: `adm_alt_${b.id}`, title: "🔄 موعد بديل" }, { id: `adm_no_${b.id}`, title: "❌ رفض" }]);
    return confirmBooking(b, "✅ تم تأكيد الحجز");
  }

  // 📖 الختمة مش متاحة: رد على طلب، أو قفل وفتح الختمة لكل العملاء
  if (/^adm_kh(no|fl)_/.test(id || "")) {
    const full = id.startsWith("adm_khfl_"), why = full ? "العدد اكتمل" : "عليها ضغط";
    const b = findBooking(id.slice(9));
    if (!b || b.service !== "svc_khatma" || !["pending", "alt_proposed"].includes(b.status)) return text(from, "الطلب ده اتعامل معاه بالفعل.");
    b.status = "rejected"; b.note = `الختمة مش متاحة: ${why}`; saveBookings();
    const ok = await sendKhatmaOff(b.phone, b, full ? "kh_full" : "kh_req");
    const done = `📖 اعتذرنا لصاحب الطلب #${b.id} (${b.name}) إن الختمة مش متاحة حالياً (السبب: ${why}).`;
    for (const o of OWNERS) if (o !== from) await text(o, `${done}\n(من رقم إدارة تاني)`);
    const msg = ok ? `${done}\n(لو الرسالة ماوصلتش هننبّهك)` : `📖 اترفض الطلب #${b.id}، بس الاعتذار ماوصلش للعميل.`;
    return khatmaOff ? text(from, msg) : buttons(from, `${msg}\n\nتحب نقفل حجز الختمة لكل العملاء لحد ما تفتحه؟`, [
      { id: "adm_kh_off", title: "🔴 اقفل الختمة" }, { id: "adm_home", title: "↩️ لأ، سيبها" }]);
  }
  if (id === "adm_khatma") return khatmaOff
    ? buttons(from, "🔴 تسجيل الختمة مقفول دلوقتي.\nأي عميل يختار ختمة بيوصله اعتذار، وبنعرض عليه صوت أو فيديو.", [{ id: "adm_kh_on", title: "🟢 افتح الختمة" }, { id: "adm_home", title: "↩️ رجوع" }])
    : buttons(from, "🟢 تسجيل الختمة متاح دلوقتي.\nلو قفلته، أي عميل يختار ختمة هيوصله اعتذار لوحده. الصوت والفيديو هيفضلوا شغالين.", [{ id: "adm_kh_off", title: "🔴 اقفل الختمة" }, { id: "adm_home", title: "↩️ رجوع" }]);
  if (id === "adm_kh_off" || id === "adm_kh_on") {
    khatmaOff = id === "adm_kh_off"; store("khatma_off", khatmaOff);
    for (const o of OWNERS) if (o !== from) await text(o, `${khatmaOff ? "🔴 حجز الختمة اتقفل" : "🟢 حجز الختمة اتفتح"} من رقم إدارة تاني.`);
    const wait = bookings.filter((b) => b.service === "svc_khatma" && b.status === "pending").length;
    return text(from, khatmaOff
      ? `🔴 تم قفل حجز الختمة. الحجوزات المؤكدة زي ما هي.${wait ? `\n\n⏳ فيه ${wait} طلب ختمة لسه مستني ردك في «طلبات».` : ""}\n\nعشان تفتحه: ادمن ← تسجيل الختمة`
      : "🟢 حجز الختمة اتفتح للعملاء.");
  }

  // 🗑️ إلغاء حجز مؤكد: قائمة ← مراجعة ← تنفيذ
  if (/^adm_cxl_\d+$/.test(id || "")) {
    const all = bookings.filter((b) => b.status === "confirmed" && canCancel(b)).sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour);
    if (!all.length) return text(from, "مفيش حجوزات مؤكدة قادمة.\nاكتب: ادمن للرجوع للوحة");
    const at = Number(id.slice(8)) < all.length ? Number(id.slice(8)) : 0;
    return list(from, `🗑️ الحجوزات المؤكدة القادمة: ${all.length}\nاختار الحجز اللي عايز تلغيه:`, "عرض الحجوزات", "الحجوزات", [
      ...all.slice(at, at + 8).map((b) => ({
        id: `adm_cxb_${b.id}`, title: `#${b.id} ${b.name}`.slice(0, 24),
        description: `${svcName(b)} - ${dayLabel(b.date)} - ${hourLabel(b.hour)}`.slice(0, 72),
      })),
      ...(all.length > at + 8 ? [{ id: `adm_cxl_${at + 8}`, title: "⬇️ باقي الحجوزات" }] : []),
      { id: "adm_home", title: "↩️ لوحة الإدارة" },
    ]);
  }
  if (id?.startsWith("adm_cxb_") || id?.startsWith("adm_cxy_")) {
    const b = findBooking(id.slice(8));
    if (!b || b.status !== "confirmed" || !canCancel(b)) return text(from, "الحجز ده اتلغى أو موعده عدّى.");
    if (id.startsWith("adm_cxb_")) return buttons(from, `⚠️ تلغي الحجز ده؟\n\nرقم الحجز: #${b.id}\n${bookingDetails(b)}\n\nالموعد هيفضى والعميل هيوصله اعتذار.`, [
      { id: `adm_cxy_${b.id}`, title: "🗑️ أيوه، الغيه" }, { id: "adm_home", title: "↩️ لأ، رجوع" }]);
    cancelBooking(b, "admin");
    const ok = await text(b.phone, n(b.phone, "c_admin", { id: b.id, d: slotT(b.phone, b.date, b.hour) }), `إلغاء الحجز #${b.id} (${b.name})`);
    for (const o of OWNERS) if (o !== from) await text(o, `🗑️ الحجز #${b.id} (${b.name}) - ${dayLabel(b.date)} ${hourLabel(b.hour)} اتلغى من رقم إدارة تاني.`);
    return text(from, `🗑️ تم إلغاء الحجز #${b.id} والموعد فضي.${ok ? "\n(بعتنا للعميل، ولو الرسالة ماوصلتش هننبّهك)" : ""}${waitingOn(b)}`);
  }

  // ❌ رفض
  if (id?.startsWith("adm_no_")) {
    const b = findBooking(id.slice(7));
    if (!b || !["pending", "alt_proposed"].includes(b.status)) return text(from, "الطلب ده اتعامل معاه بالفعل.");
    b.status = "rejected"; saveBookings();
    const ok = await text(b.phone, t(b.phone, "reject", { id: b.id, d: slotT(b.phone, b.date, b.hour) }) + keepNote(b), `رفض الطلب #${b.id} (${b.name})`);
    return text(from, `❌ تم رفض الطلب #${b.id}.${ok ? "\n(بعتنا للعميل، ولو الرسالة ماوصلتش هننبّهك)" : ""}`);
  }

  // 🔄 اقتراح موعد بديل: يوم ← ساعة ← يتبعت للعميل
  if (id?.startsWith("adm_alt_")) {
    const b = findBooking(id.slice(8));
    if (!b || b.status !== "pending") return text(from, "الطلب ده اتعامل معاه بالفعل.");
    setSession(from, { step: "alt_day", bookingId: b.id });
    await text(from, `🔄 اقتراح موعد بديل للطلب #${b.id} (${b.name})`);
    return askDay(from, "altday_");
  }
  if (id?.startsWith("altday_") && s.step === "alt_day") {
    const date = id.slice(7);
    setSession(from, { ...s, step: "alt_hour", date });
    return askHour(from, date, "althour_");
  }
  if (id?.startsWith("althour_") && s.step === "alt_hour") {
    const hour = Number(id.slice(8));
    const b = findBooking(s.bookingId);
    sessions.delete(from);
    if (!b || b.status !== "pending") return text(from, "الطلب ده اتعامل معاه بالفعل.");
    if (confirmedAt(s.date, hour) || isPast(s.date, hour)) return text(from, "الموعد ده مبقاش متاح، ابدأ تاني من «طلبات».");
    b.alt = { date: s.date, hour }; b.status = "alt_proposed"; saveBookings();
    const ok = await buttons(b.phone,
      t(b.phone, "alt", { id: b.id, old: slotT(b.phone, b.date, b.hour), new: `📅 ${dayIn(langOf(b.phone), s.date)}\n🕐 ${hourIn(langOf(b.phone), hour)}` }),
      [{ id: `cus_acc_${b.id}`, title: bi(b.phone, "accept", `✅ ${t(b.phone, "accept")}`) }, { id: `cus_dec_${b.id}`, title: bi(b.phone, "decline", `❌ ${t(b.phone, "decline")}`) }],
      `موعد بديل للطلب #${b.id} (${b.name})`);
    return text(from, ok
      ? `📤 بعتنا للعميل الموعد البديل: ${dayLabel(s.date)} ${hourLabel(hour)}\nهيوصلك إشعار لما يرد، أو لو الرسالة ماوصلتش.`
      : `⚠️ مقدرتش أبعت للعميل (غالباً عدّى 24 ساعة على آخر رسالة منه). كلمه مباشرة:\n${contactLine(b.phone)}`);
  }
  if (id?.startsWith("altday_") || id?.startsWith("althour_")) return text(from, "الجلسة انتهت، ابدأ تاني من «طلبات».");

  return null; // مش أمر إدارة
}

// ======================================================================
//                               التوجيه
// ======================================================================
async function handle(from, msg) {
  if (!isOwner(from)) touchClient(from);
  else await ownerBack(from).catch((e) => console.error("owner back:", e.message));
  const s = getSession(from);
  let id = tapId(from, msg);
  const body = msg.type === "text" ? msg.text.body.trim() : "";
  if (s.step === "idle" && Object.hasOwn(ICE, body)) { // سؤال جاهز: لو أول مرة يختار اللغة، وبعدها يكمّل في نفس الطلب
    id = ICE[body];
    if (!isOwner(from) && !langs[from]) { setSession(from, { step: "lang", next: id }); return askLang(from); }
  }

  if (isOwner(from)) {
    if (ADMIN_WORDS.includes(body.toLowerCase())) { sessions.delete(from); return adminMenu(from); }
    const handled = await handleAdmin(from, id, body, s);
    if (handled !== null) return;
    // المالك بيجرب قائمة العملاء: يكمّل عادي، ولو رسالة مش مفهومة تظهر له لوحة الإدارة
    const inCustomerFlow = id || ["day", "hour", "name", "service", "tajweed", "msg", "voice"].includes(s.step);
    if (!inCustomerFlow && !MENU_WORDS.includes(body.toLowerCase())) return adminMenu(from);
  }

  // أزرار الإدارة ممنوعة على غير المالك
  if (!isOwner(from) && (id?.startsWith("adm_") || id?.startsWith("alt"))) return menu(from);

  if (id?.startsWith("lang_") && Object.hasOwn(LANGS, id.slice(5))) {
    setLang(from, id.slice(5)); sessions.delete(from);
    return s.step === "lang" && !closed ? handleCustomer(from, s.next, "", { step: "idle" }, msg) : menu(from);
  }
  if (LANG_WORDS.includes(body.toLowerCase())) { sessions.delete(from); return askLang(from); }
  if (!isOwner(from) && !langs[from] && !id && s.step === "idle") return askLang(from); // أول مرة: يختار اللغة

  const word = body.toLowerCase();
  if (id === "opt_yes" || SUB_WORDS.includes(word)) { setOpt(from, true); return text(from, x(from, "ok")); }
  if (id === "opt_no" || STOP_WORDS.includes(word)) { setOpt(from, false); return text(from, x(from, "stopped")); }

  // الاستوديو مقفول: نسيب بس رسالة للإدارة وحجوزاتي والرد على موعد بديل
  if (closed && !isOwner(from) && !(s.step === "msg" && !id) && !/^(support$|my_booking$|cus_|cxl_|voice_send$|cal_|rem_|location$|arrived$|building$|faq)/.test(id || "") && !["دعم", "support"].includes(word)) {
    sessions.delete(from);
    return sendClosed(from);
  }

  if (id === "back" || MENU_WORDS.includes(body.toLowerCase())) { sessions.delete(from); return menu(from); }
  if (["دعم", "support"].includes(body.toLowerCase())) return handleSupport(from);

  // ضغطة على كارت خدمة ومافهمناهاش: نعرض القائمة العادية بدل ما نرجّع العميل للأول، ونسجّل شكلها
  if (s.step === "service" && !id && ["interactive", "button", "unsupported", "unknown"].includes(msg.type)) {
    console.error("ضغطة كارت مش مفهومة:", msg.type, JSON.stringify(msg.interactive || msg.button || msg.errors || Object.keys(msg)));
    cardsBad = Date.now();
    return serviceList(from);
  }
  return handleCustomer(from, id, body, s, msg);
}

// ---------- السيرفر ----------
const app = express();
app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } }));

// التحقق من الـ Webhook (ميتا)
app.get("/webhook", (req, res) => {
  if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === VERIFY_TOKEN)
    return res.status(200).send(req.query["hub.challenge"]);
  res.sendStatus(403);
});

function validSignature(req) {
  if (!APP_SECRET) return true; // التحقق اختياري لو مفيش APP_SECRET
  const sig = req.get("x-hub-signature-256") || "";
  const expected = "sha256=" + crypto.createHmac("sha256", APP_SECRET).update(req.rawBody || "").digest("hex");
  return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

// معالجة رسائل كل شخص بالترتيب (عشان الضغطات السريعة متلخبطش الحجز)
const queues = new Map();
function enqueue(from, fn) {
  const prev = queues.get(from) || Promise.resolve();
  const next = prev.then(fn).catch((e) => console.error(e));
  queues.set(from, next);
  next.finally(() => { if (queues.get(from) === next) queues.delete(from); });
}

const seen = new Map(); // منع تكرار نفس الرسالة لو ميتا بعتتها مرتين
app.post("/webhook", (req, res) => {
  if (!validSignature(req)) return res.sendStatus(401);
  res.sendStatus(200);
  for (const entry of req.body?.entry || []) {
    for (const change of entry.changes || []) {
      // رسايل ميتا قبلتها وبعدين فشل توصيلها (مثلاً نافذة الـ 24 ساعة مقفولة)
      for (const st of change.value?.statuses || []) {
        if (st.status !== "failed") continue;
        const e = st.errors?.[0] || {};
        console.error(`delivery failed: ****${String(st.recipient_id || "").slice(-4)} code=${e.code} ${e.title || ""}`);
        if (st.id) Promise.resolve(onDeliveryFailed(st.id, e.code)).catch((err) => console.error(err));
      }
      for (const c of change.value?.contacts || [])
      {
        if (c.user_id && c.profile?.username) usernames.set(c.user_id, c.profile.username);
        const cid = c.wa_id || c.user_id;
        if (cid && c.profile?.name && !isOwner(cid) && change.value?.messages) clients[cid] = { ...clients[cid], name: c.profile.name };
      }
      for (const msg of change.value?.messages || []) {
        if (seen.has(msg.id)) continue;
        seen.set(msg.id, Date.now());
        markRead(msg.id, change.value.metadata?.phone_number_id);
        const from = msg.from || msg.from_user_id;
        if (!from) { console.error("رسالة من غير مرسل"); continue; }
        setRoute(from, change.value.metadata?.phone_number_id);
        enqueue(from, () => handle(from, msg));
      }
    }
  }
  if (seen.size > 5000) for (const [k, t] of seen) if (Date.now() - t > 3600000) seen.delete(k);
});

// سياسة الخصوصية (مطلوبة لنشر تطبيق ميتا)
const PRIVACY_HTML = `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>سياسة الخصوصية - ${STUDIO}</title>
<style>body{font-family:system-ui,Tahoma,sans-serif;max-width:680px;margin:32px auto;padding:0 20px;line-height:1.9;color:#222}</style></head><body>
<h1>سياسة الخصوصية - ${STUDIO}</h1>
<p>السياسة دي بتوضح بياناتك بتتستخدم إزاي لما تكلم بوت الواتساب الخاص بـ${STUDIO}.</p>
<h2>البيانات اللي بنجمعها</h2>
<p>رقم الواتساب، والاسم اللي بتكتبه، وتفاصيل الحجز (الخدمة واليوم والساعة وحالة الطلب وإجابتك عن شرط التجويد)، واللغة اللي اخترتها، والرسائل المكتوبة اللي بتبعتها للإدارة. الرسائل الصوتية بتتحوّل للإدارة على واتساب ومش بتتحفظ على خوادمنا. باقي الرسائل بتتعالج عشان البوت يرد عليك.</p>
<h2>بنستخدمها في إيه</h2>
<p>الرد عليك، وتنظيم حجوزات التسجيل وتأكيدها، وتوصيل طلبك لإدارة الاستوديو والدعم.</p>
<h2>مين بيعالج البيانات</h2>
<p>الرسائل بتعدّي على منصة واتساب للأعمال من Meta، وبيانات الحجز بتتحفظ على خوادم Render، وبتوصل لإدارة الاستوديو.${TRANSLATE ? " ولو الإدارة طلبت ترجمة رسالتك، نصها بيتبعت لخدمة الترجمة MyMemory." : ""}</p>
<h2>رسايل الأخبار والعروض</h2>
<p>بنحفظ رقمك واسمك على واتساب وتاريخ آخر رسالة منك. مش هنبعتلك أخبار أو عروض غير لو وافقت، وتقدر توقفها في أي وقت بكلمة «إيقاف».</p>
<h2>حذف بياناتك</h2>
<p>اكتب «دعم» للبوت على الواتساب واطلب من فريق الاستوديو حذف بياناتك.</p>
</body></html>`;
app.get("/privacy", (_req, res) => res.type("html").send(PRIVACY_HTML));

// صفحة «ضيف الموعد لتقويمك»: اللينك فيه كود سري لكل حجز، ومفيهاش اسم العميل ولا رقمه
const escHtml = (v) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
app.get("/cal/:key", (req, res) => {
  const m = /^(\d+)-([0-9a-f]{16})(\.ics)?$/.exec(req.params.key);
  const b = m && crypto.timingSafeEqual(Buffer.from(m[2]), Buffer.from(calKey(Number(m[1])))) ? findBooking(m[1]) : null;
  if (!b) return res.sendStatus(404);
  res.set("Cache-Control", "no-store");
  const l = langOf(b.phone), on = b.status === "confirmed";
  if (m[3]) {
    if (!on) return res.sendStatus(410);
    return res.set("Content-Type", "text/calendar; charset=utf-8").set("Content-Disposition", 'inline; filename="booking.ics"').send(calFile(b));
  }
  const e = calEvent(b);
  const google = "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${e.start}/${e.end}`, details: e.note, location: e.where });
  const title = on ? n(b.phone, "cal").replace(/\s*:$/, "") : n(b.phone, "cal_off");
  res.status(on ? 200 : 410).type("html").send(`<!DOCTYPE html>
<html lang="${l}" dir="${["ar", "ur"].includes(l) ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${escHtml(title)}</title>
<style>body{font-family:system-ui,Tahoma,sans-serif;max-width:420px;margin:40px auto;padding:0 20px;line-height:1.8;color:#222;background:#fff;text-align:center}h1{font-size:22px}a{display:block;margin:14px 0;padding:14px;border-radius:12px;background:#1f5f4a;color:#fff;text-decoration:none;font-size:18px}a+a{background:#333}</style></head><body>
<h1>${escHtml(title)}</h1>
<p>${escHtml(t(b.phone, b.service))}<br>${escHtml(slotT(b.phone, b.date, b.hour))}</p>
${on ? `<a href="${escHtml(google)}">Google Calendar</a>\n<a href="/cal/${escHtml(m[1])}-${m[2]}.ics">${escHtml(n(b.phone, "cal_apple"))}</a>` : ""}
</body></html>`);
});

for (const f of ["welcome.jpg", "welcome.mp4", ...Object.values(CARD_FILES)])
  app.get(`/${f}`, (_req, res) => fs.existsSync(path.join(__dirname, f)) ? res.sendFile(path.join(__dirname, f)) : res.sendStatus(404));
app.get("/building.jpg", (_req, res) => fs.existsSync(PHOTO_FILE) ? res.sendFile(PHOTO_FILE) : res.sendStatus(404));
app.get("/", (_req, res) => res.send("Bot is running ✅"));
app.listen(process.env.PORT || 3000, () => { console.log("Bot running"); setIceBreakers();
  dailyBackup();
  if (recoveryNote) { try { saveBookings(); } catch (e) { console.error(e.message); } notifyOwner(recoveryNote); }
});
