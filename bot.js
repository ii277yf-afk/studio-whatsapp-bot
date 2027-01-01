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
const apiFor = (phoneId) => `https://graph.facebook.com/v27.0/${phoneId}/messages`;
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
const store = (name, data) => { try { fs.writeFileSync(`/var/data/${name}.json`, JSON.stringify(data)); } catch (e) { console.error(name, e.message); } };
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
};
const DB_FILE = "/var/data/bookings.json";
let bookings = [];
try { bookings = JSON.parse(fs.readFileSync(DB_FILE, "utf8")); } catch { bookings = []; }
// ترحيل الحجوزات القديمة (من النسخة اللي قبل كده) لتعتبر مؤكدة
let nextId = 1;
for (const b of bookings) { b.status ||= "confirmed"; nextId = Math.max(nextId, (b.id || 0) + 1); }
for (const b of bookings) if (!b.id) b.id = nextId++;
const saveBookings = () => fs.writeFileSync(DB_FILE, JSON.stringify(bookings, null, 2));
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
async function send({ to, via, ...payload }) {
  const url = apiFor(via || (to && routes[to]) || PHONE_ID);
  if (to) payload = { ...(hasNumber(to) ? { to } : { recipient: to }), ...payload };
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
    });
    if (!r.ok) console.error("send error:", await r.text());
    return r.ok;
  } catch (e) { console.error("network error:", e.message); return false; }
}
const text = (to, body) => send({ to, type: "text", text: { body, preview_url: true } });
const list = (to, body, button, title, rows) =>
  send({
    to, type: "interactive",
    interactive: { type: "list", body: { text: body }, action: { button, sections: [{ title, rows: rows.slice(0, 10) }] } },
  });
// أزرار سريعة (حد أقصى 3، وعنوان الزرار 20 حرف)
const buttons = (to, body, btns) =>
  send({
    to, type: "interactive",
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
const photoBtn = (to) => fs.existsSync(PHOTO_FILE) ? [{ id: "building", title: `🏢 ${PHOTO_T[langOf(to)]}`.slice(0, 20) }] : [];

async function sendLocation(to) {
  await send({ to, type: "location", location: { ...LOCATION, address: addressT(to) } });
  return buttons(to, t(to, "loc", { a: addressT(to), m: MAPS_LINK }), [{ id: "arrived", title: `🚗 ${t(to, "m_arrived")}`.slice(0, 20) }, ...photoBtn(to)]);
}

// ======================================================================
//                              قائمة العميل
// ======================================================================
// اسم الاختيار بلغة العميل، وتحته الإنجليزي لو لغته عربي
const row = (to, icon, id, key) => ({
  id, title: `${icon} ${t(to, key)}`.slice(0, 24),
  ...(langOf(to) === "ar" ? { description: T.en[key] } : {}),
});
const backRow = (to) => row(to, "↩️", "back", "back");
const SVC_ICONS = { svc_audio: "🎙️", svc_video: "🎬", svc_khatma: "📖" };
const serviceRows = (to) => Object.keys(SERVICES).map((id) => row(to, SVC_ICONS[id] || "▫️", id, id));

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
  { id: "opt_yes", title: `✅ ${x(to, "yes")}`.slice(0, 20) },
  { id: "opt_no", title: x(to, "no").slice(0, 20) },
]);

// وضع الإجازة/الصيانة: null = شغّال
let closed = load("closed", null);
const CLOSED_LABEL = { holiday: "إجازة", maint: "صيانة", custom: "رسالة خاصة" };
function setClosed(val) { closed = val; store("closed", closed); }
const sendClosed = (to) => buttons(to, closed.type === "custom" ? closed.text : x(to, closed.type), [
  { id: "support", title: `💬 ${x(to, "msg")}`.slice(0, 20) },
  { id: "my_booking", title: `🗂️ ${t(to, "m_my")}`.slice(0, 20) },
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
const menuList = (to) =>
  list(to, t(to, "hello"), t(to, "pick"), t(to, "back"), [
    ...serviceRows(to),
    row(to, "📅", "book", "m_book"),
    row(to, "🗂️", "my_booking", "m_my"),
    row(to, "📥", "receive", "m_receive"),
    row(to, "📍", "location", "m_location"),
    row(to, "🚗", "arrived", "m_arrived"),
    row(to, "🌐", "social", "m_social"),
    row(to, "💬", "support", "m_support"),
  ]);

// شرط التسجيل: لازم يكون دارس تجويد
const askTajweed = (to) => buttons(to, t(to, "taj_q"), [
  { id: "taj_yes", title: `✅ ${t(to, "yes")}`.slice(0, 20) },
  { id: "taj_no", title: `❌ ${t(to, "no")}`.slice(0, 20) },
]);

// prefix: "day_"/"hour_" للعميل، "altday_"/"althour_" للإدارة (اقتراح موعد بديل)
async function askDay(to, prefix = "day_") {
  const days = upcomingDays();
  if (!days.length) { sessions.delete(to); return text(to, t(to, "full")); }
  const ar = langOf(to) === "ar";
  return list(to, t(to, "day_q"), t(to, "pick"), t(to, "back"),
    [...days.map((d) => ({ id: `${prefix}${d.iso}`, title: dayIn(langOf(to), d.iso).slice(0, 24), ...(ar ? { description: dayIn("en", d.iso) } : {}) })), backRow(to)]);
}
async function askHour(to, date, prefix = "hour_") {
  const ar = langOf(to) === "ar";
  return list(to, t(to, "hour_q", { d: dayIn(langOf(to), date) }), t(to, "pick"), t(to, "back"),
    [...freeHours(date).map((h) => ({ id: `${prefix}${h}`, title: hourIn(langOf(to), h), ...(ar ? { description: hourIn("en", h) } : {}) })), backRow(to)]);
}

async function handleCustomer(from, id, body, s) {
  // رسالة للإدارة: توصل زي ما هي
  if (s.step === "msg" && !id) {
    if (!body) return text(from, t(from, "support_q"));
    sessions.delete(from);
    const m = { id: nextMsgId++, from, text: body, at: new Date().toISOString() };
    messages.push(m); messages = messages.slice(-300); store("messages", messages);
    await sendMessageToOwner(m);
    return text(from, t(from, "support_ok"));
  }

  // الاسم (آخر خطوة في الحجز) ← الطلب يروح للإدارة
  if (s.step === "name") {
    if (body.length < 2 || body.length > 50) return text(from, t(from, "name_bad"));
    if (confirmedAt(s.date, s.hour) || isPast(s.date, s.hour)) {
      setSession(from, { ...s, step: "hour" });
      await text(from, t(from, "gone"));
      return askHour(from, s.date);
    }
    const b = {
      id: nextId++, name: body, phone: from, service: s.service, date: s.date, hour: s.hour,
      tajweed: s.tajweed === true, status: "pending", createdAt: new Date().toISOString(),
    };
    bookings.push(b); saveBookings();
    sessions.delete(from);
    await text(from, t(from, "sent", { id: b.id, d: detailsT(b) }));
    return sendRequestToOwner(b, "📩 طلب حجز جديد");
  }

  if (id && Object.hasOwn(SERVICES, id)) {
    setSession(from, { step: "tajweed", service: id });
    await text(from, `*${t(from, id)}*\n${t(from, "free")}\n\n${t(from, "hours")}`);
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
    setSession(from, { ...s, step: "hour", date });
    return askHour(from, date);
  }

  if (id?.startsWith("hour_") && s.step === "hour") {
    const hour = Number(id.slice(5));
    if (!freeHours(s.date).includes(hour)) { await text(from, t(from, "gone")); return askHour(from, s.date); }
    const dup = bookings.find((b) => b.phone === from && b.date === s.date && b.hour === hour && ["pending", "confirmed"].includes(b.status));
    if (dup) { sessions.delete(from); return text(from, t(from, "dup", { id: dup.id })); }
    setSession(from, { ...s, step: "name", hour });
    return text(from, t(from, hasNumber(from) ? "name_q" : "namephone_q"));
  }

  // رد العميل على موعد بديل اقترحته الإدارة
  if (id?.startsWith("cus_acc_") || id?.startsWith("cus_dec_")) {
    const b = findBooking(id.slice(8));
    if (!b || b.phone !== from || b.status !== "alt_proposed") return text(from, t(from, "offer_gone"));
    if (id.startsWith("cus_dec_")) {
      b.status = "rejected"; b.note = "العميل رفض الموعد البديل"; saveBookings();
      await text(from, t(from, "declined"));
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
    case "book":
      setSession(from, { step: "service" });
      return list(from, t(from, "which"), t(from, "pick"), t(from, "back"), [...serviceRows(from), backRow(from)]);

    case "my_booking": {
      const today = nowInTZ().date;
      const mine = bookings
        .filter((b) => b.phone === from && b.status !== "rejected" && (b.alt?.date || b.date) >= today)
        .sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour);
      if (!mine.length) return text(from, t(from, "none"));
      const ST = { pending: "st_pending", alt_proposed: "st_alt", confirmed: "st_confirmed" };
      const lines = mine.map((b) => {
        const d = b.status === "alt_proposed" ? b.alt : b;
        return `#${b.id} ${t(from, b.service)} - ${slotT(from, d.date, d.hour)}\n  ${t(from, ST[b.status])}`;
      });
      return text(from, `🗂️ ${t(from, "m_my")}:\n\n${lines.join("\n\n")}\n\n${t(from, "my_foot")}`);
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
  return text(from, t(from, "support_q"));
}
function sendMessageToOwner(m) {
  const head = `💬 رسالة من عميل (#${m.id})\nلغته: ${LANGS[langOf(m.from)]}\n${contactLine(m.from)}`;
  const btns = [
    { id: `adm_rep_${m.id}`, title: "↩️ رد على العميل" },
    ...(TRANSLATE ? [{ id: `adm_tr_ar_${m.id}`, title: "🌐 ترجمة للعربي" }, { id: `adm_tr_en_${m.id}`, title: "🌐 To English" }] : []),
  ];
  return Promise.all(OWNERS.map(async (n) => {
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
    { id: "adm_bc", title: "📢 رسالة لكل العملاء", description: "إعلان أو عرض أو تنبيه مرة واحدة" },
    { id: "adm_status", title: "🚦 حالة الاستوديو", description: closed ? `🔴 مقفول: ${CLOSED_LABEL[closed.type]}` : "🟢 شغّال" },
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
  return Promise.all(OWNERS.map((n) => buttons(n,
    `${header}\n\nرقم الطلب: #${b.id}\n${bookingDetails(b)}\n${b.tajweed ? "دارس تجويد: أيوه ✅\n" : ""}لغته: ${LANGS[langOf(b.phone)]}\n${contactLine(b.phone)}${warn}${warn2}`,
    [
      { id: `adm_ok_${b.id}`, title: "✅ تأكيد الحجز" },
      { id: `adm_alt_${b.id}`, title: "🔄 موعد بديل" },
      { id: `adm_no_${b.id}`, title: "❌ رفض" },
    ])));
}

// تأكيد الحجز: إرسال تأكيد + اللوكيشن للعميل وإبلاغ الإدارة
async function confirmBooking(b, ownerMsg) {
  b.status = "confirmed"; b.confirmedAt = new Date().toISOString(); saveBookings();
  await text(b.phone, t(b.phone, "confirmed", { id: b.id, d: detailsT(b) }));
  await sendLocation(b.phone);
  await notifyOwner(`${ownerMsg}\n#${b.id} - ${b.name} - ${dayLabel(b.date)} ${hourLabel(b.hour)}\n(اتبعت للعميل التأكيد واللوكيشن)`);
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
    `*${dayLabel(d)}*\n` + arr.map((b) => `• ${hourLabel(b.hour)} - ${b.name} - ${svcName(b)} (#${b.id})\n  ${hasNumber(b.phone) ? b.phone : "الرقم مخفي"}`).join("\n"));
  return `${head}\nالإجمالي: ${items.length} حجز\n\n${parts.join("\n\n")}`;
}

async function handleAdmin(from, id, body, s) {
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
    const ok = await text(s.to, `${t(s.to, "reply_head")}\n${body.slice(0, 3900)}`);
    for (const n of OWNERS) if (n !== from) await text(n, `↩️ اترد على رسالة العميل #${s.msgId}:\n${body.slice(0, 3900)}`);
    return text(from, ok
      ? "✅ ردك اتبعت للعميل.\n(لو عدّى 24 ساعة على آخر رسالة منه، واتساب ممكن مايوصّلوش)"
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

  // ❌ رفض
  if (id?.startsWith("adm_no_")) {
    const b = findBooking(id.slice(7));
    if (!b || !["pending", "alt_proposed"].includes(b.status)) return text(from, "الطلب ده اتعامل معاه بالفعل.");
    b.status = "rejected"; saveBookings();
    await text(b.phone, t(b.phone, "reject", { id: b.id, d: slotT(b.phone, b.date, b.hour) }));
    return text(from, `❌ تم رفض الطلب #${b.id} وإبلاغ العميل.`);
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
      [{ id: `cus_acc_${b.id}`, title: `✅ ${t(b.phone, "accept")}`.slice(0, 20) }, { id: `cus_dec_${b.id}`, title: `❌ ${t(b.phone, "decline")}`.slice(0, 20) }]);
    return text(from, ok
      ? `📤 اتبعت للعميل الموعد البديل: ${dayLabel(s.date)} ${hourLabel(hour)}\nهيوصلك إشعار لما يرد.`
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
  const s = getSession(from);
  const id = msg.type === "interactive"
    ? (msg.interactive?.list_reply || msg.interactive?.button_reply)?.id || null
    : null;
  const body = msg.type === "text" ? msg.text.body.trim() : "";

  if (isOwner(from)) {
    if (ADMIN_WORDS.includes(body.toLowerCase())) { sessions.delete(from); return adminMenu(from); }
    const handled = await handleAdmin(from, id, body, s);
    if (handled !== null) return;
    // المالك بيجرب قائمة العملاء: يكمّل عادي، ولو رسالة مش مفهومة تظهر له لوحة الإدارة
    const inCustomerFlow = id || ["day", "hour", "name", "service", "tajweed", "msg"].includes(s.step);
    if (!inCustomerFlow && !MENU_WORDS.includes(body.toLowerCase())) return adminMenu(from);
  }

  // أزرار الإدارة ممنوعة على غير المالك
  if (!isOwner(from) && (id?.startsWith("adm_") || id?.startsWith("alt"))) return menu(from);

  if (id?.startsWith("lang_") && Object.hasOwn(LANGS, id.slice(5))) { setLang(from, id.slice(5)); sessions.delete(from); return menu(from); }
  if (LANG_WORDS.includes(body.toLowerCase())) { sessions.delete(from); return askLang(from); }
  if (!isOwner(from) && !langs[from] && !id && s.step === "idle") return askLang(from); // أول مرة: يختار اللغة

  const word = body.toLowerCase();
  if (id === "opt_yes" || SUB_WORDS.includes(word)) { setOpt(from, true); return text(from, x(from, "ok")); }
  if (id === "opt_no" || STOP_WORDS.includes(word)) { setOpt(from, false); return text(from, x(from, "stopped")); }

  // الاستوديو مقفول: نسيب بس رسالة للإدارة وحجوزاتي والرد على موعد بديل
  if (closed && !isOwner(from) && !(s.step === "msg" && !id) && !/^(support$|my_booking$|cus_)/.test(id || "") && !["دعم", "support"].includes(word)) {
    sessions.delete(from);
    return sendClosed(from);
  }

  if (id === "back" || MENU_WORDS.includes(body.toLowerCase())) { sessions.delete(from); return menu(from); }
  if (["دعم", "support"].includes(body.toLowerCase())) return handleSupport(from);

  return handleCustomer(from, id, body, s);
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
<p>رقم الواتساب، والاسم اللي بتكتبه، وتفاصيل الحجز (الخدمة واليوم والساعة وحالة الطلب وإجابتك عن شرط التجويد)، واللغة اللي اخترتها، والرسائل اللي بتبعتها للإدارة. باقي الرسائل بتتعالج عشان البوت يرد عليك.</p>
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

app.get("/building.jpg", (_req, res) => fs.existsSync(PHOTO_FILE) ? res.sendFile(PHOTO_FILE) : res.sendStatus(404));
app.get("/", (_req, res) => res.send("Bot is running ✅"));
app.listen(process.env.PORT || 3000, () => console.log("Bot running"));
