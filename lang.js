// ترجمات بوت استوديو أرح قلبك
// كل سطر = جملة، بنفس ترتيب KEYS. علامة ¶ معناها سطر جديد. {..} بتتبدل تلقائي.
const LANGS = {
  ar: "العربية", en: "English", fr: "Français", es: "Español", de: "Deutsch",
  tr: "Türkçe", ur: "اردو", id: "Bahasa Indonesia", ms: "Bahasa Melayu", ru: "Русский",
};
const KEYS = ("hello pick svc_audio svc_video svc_khatma free hours m_book m_my m_receive m_location m_arrived m_social m_support back " +
  "taj_q yes no taj_no day_q hour_q name_q namephone_q name_bad gone sent full dup which none my_foot st_pending st_alt st_confirmed " +
  "expired offer_gone alt accept decline declined taken confirmed reject loc arrived receive social support_ok support_q reply_head").split(" ");
const RAW = {
ar: `السلام عليكم 🌙¶أهلاً بيك في استوديو أرح قلبك¶تحب نساعدك في إيه؟¶¶🌐 لتغيير اللغة اكتب: لغة
اختر | Choose
تسجيل صوت
تسجيل فيديو
تسجيل ختمة
تسجيل بجودة عالية، والخدمة مجانية بالكامل 🤍
مواعيد العمل: من السبت إلى الخميس، من 2 مساءً إلى 10 مساءً
حجز موعد تسجيل
حجوزاتي
استلام التسجيلات
موقع الاستوديو
وصلت أو تايه
مواقع التواصل
تواصل مع الإدارة
القائمة الرئيسية
📋 شرط التسجيل في الاستوديو:¶لازم تكون دارس أحكام التجويد.¶¶هل أنت دارس تجويد؟
أيوه | Yes
لأ | No
للأسف لا يمكنك الحجز أو التسجيل عندنا في الاستوديو، لأن دراسة التجويد شرط أساسي للتسجيل 🙏¶¶نسعد بيك بعد ما تدرس أحكام التجويد إن شاء الله 🌙¶للرجوع للقائمة اكتب: قائمة
اختار اليوم المناسب:
اختار الساعة المناسبة ({d}):
تمام 👌 اكتب اسمك لإرسال طلب الحجز:
تمام 👌 اكتب اسمك ورقم موبايلك في رسالة واحدة لإرسال طلب الحجز:
من فضلك اكتب الاسم كتابة، من 2 إلى 50 حرف ✍️ (أو اكتب: قائمة للإلغاء)
للأسف الموعد ده مبقاش متاح 😅 اختار موعد تاني:
📨 طلب حجزك وصل وبانتظار تأكيد الإدارة¶¶رقم الطلب: #{id}¶{d}¶¶هيوصلك تأكيد هنا أول ما الإدارة توافق 🌙¶تقدر تتابع طلبك من «حجوزاتي» في القائمة.
للأسف كل المواعيد محجوزة حالياً 🙏¶اكتب: دعم وهنتواصل معاك، أو اكتب: قائمة
عندك طلب بالفعل على نفس الموعد (#{id}).¶اكتب: قائمة
تحب تحجز أنهي خدمة؟
مفيش حجوزات قادمة باسمك.¶لو عايز تحجز اكتب: قائمة
لتعديل أو إلغاء حجز اكتب: دعم
⏳ بانتظار تأكيد الإدارة
🔄 مقترح موعد بديل - بانتظار ردك
✅ مؤكد
الجلسة انتهت، ابدأ من جديد 👇
العرض ده مبقاش متاح. اكتب: قائمة
🔄 بخصوص طلب الحجز #{id}¶الموعد اللي اخترته ({old}) مش متاح للأسف.¶¶نقترح عليك:¶{new}¶¶يناسبك؟
موافق
مش مناسب
تمام، تم إلغاء الطلب 🙏¶تقدر تحجز موعد تاني يناسبك من القائمة، أو اكتب: دعم
للأسف الموعد ده اتحجز قبل ما توافق 😅 الإدارة هتتواصل معاك بموعد تاني قريب.
✅ تم تأكيد حجزك¶¶رقم الحجز: #{id}¶{d}¶¶ياريت تكون موجود قبل الموعد بـ 10 دقايق. في انتظارك 🌙
نعتذر منك 🙏 مقدرناش نأكد طلب الحجز #{id} ({d}).¶تقدر تختار موعد تاني من القائمة، أو اكتب: دعم وهنتواصل معاك.
📍 العنوان: {a}¶🗺️ اللوكيشن على الخريطة:¶{m}¶¶لما توصل، أو لو تهت في الطريق، اضغط الزرار ده 👇
أهلاً وسهلاً بيك 🌙¶لو وصلت، أو مش لاقي المكان بالظبط، تواصل مع رقم الاستوديو من خلال مكالمة صوت وهنوصّلك:¶¶📞 {p}¶¶(اتصل مكالمة تليفون عادية، مش مكالمة واتساب)¶¶📍 {a}¶{m}
لاستلام تسجيلاتك، ادخل على تليجرام من الرابط ده 👇¶{l}¶¶للرجوع للقائمة اكتب: قائمة
تابعنا على مواقع التواصل 👇¶{l}¶¶للرجوع للقائمة اكتب: قائمة
✅ رسالتك وصلت للإدارة، وهنرد عليك هنا في أقرب وقت 🤝
✍️ اكتب رسالتك وهتوصل للإدارة زي ما هي.¶(أو اكتب: قائمة للإلغاء)
💬 رد إدارة الاستوديو:`,
en: `Peace be upon you 🌙¶Welcome to Arreh Qalbak Studio¶How can we help you?¶¶🌐 To change the language, type: language
Choose
Audio recording
Video recording
Full Quran recording
High-quality recording, completely free 🤍
Working hours: Saturday to Thursday, 2 PM to 10 PM
Book a session
My bookings
Get my recordings
Studio location
Arrived or lost
Social media
Message management
Main menu
📋 Studio requirement:¶You must have studied Tajweed.¶¶Have you studied Tajweed?
Yes
No
Sorry, you can't book or record at our studio, because studying Tajweed is required 🙏¶¶We'd be happy to welcome you once you have studied it, in sha Allah 🌙¶For the menu, type: menu
Choose a day:
Choose a time ({d}):
Great 👌 Type your name to send the booking request:
Great 👌 Type your name and phone number in one message to send the booking request:
Please type your name, 2 to 50 characters ✍️ (or type: menu to cancel)
Sorry, this time is no longer available 😅 Choose another one:
📨 We received your request. It's waiting for the studio to confirm.¶¶Request number: #{id}¶{d}¶¶We'll message you here once it's confirmed 🌙¶You can follow it in "My bookings" in the menu.
Sorry, we're fully booked right now 🙏¶Type: support and we'll contact you, or type: menu
You already have a request for this time (#{id}).¶Type: menu
Which service would you like to book?
You have no upcoming bookings.¶To book, type: menu
To change or cancel a booking, type: support
⏳ Waiting for confirmation
🔄 New time suggested, waiting for your reply
✅ Confirmed
Your session expired, please start again 👇
This offer is no longer available. Type: menu
🔄 About booking request #{id}¶Sorry, the time you chose ({old}) isn't available.¶¶We suggest:¶{new}¶¶Does it suit you?
Accept
Not suitable
Your request has been cancelled 🙏¶You can book another time from the menu, or type: support
Sorry, this time was booked before you accepted 😅 We'll contact you soon with another one.
✅ Your booking is confirmed¶¶Booking number: #{id}¶{d}¶¶Please arrive 10 minutes early. See you soon 🌙
Sorry 🙏 we couldn't confirm booking request #{id} ({d}).¶You can choose another time from the menu, or type: support and we'll contact you.
📍 Address: {a}¶🗺️ Location on the map:¶{m}¶¶When you arrive, or if you get lost, tap this button 👇
Welcome 🌙¶If you've arrived or can't find the place, please call the studio and we'll guide you:¶¶📞 {p}¶¶(Regular phone call, not a WhatsApp call)¶¶📍 {a}¶{m}
To get your recordings, open Telegram from this link 👇¶{l}¶¶For the menu, type: menu
Follow us on social media 👇¶{l}¶¶For the menu, type: menu
✅ Your message reached the studio management. We will reply here as soon as possible 🤝
✍️ Type your message and it will be sent to the management as it is.¶(or type: menu to cancel)
💬 Reply from the studio:`,
fr: `Que la paix soit sur vous 🌙¶Bienvenue au studio Arreh Qalbak¶Comment pouvons-nous vous aider ?¶¶🌐 Pour changer de langue, écrivez : language
Choisir
Audio
Vidéo
Coran complet
Enregistrement de haute qualité, entièrement gratuit 🤍
Horaires : du samedi au jeudi, de 14h à 22h
Réserver une séance
Mes réservations
Mes enregistrements
Adresse du studio
Arrivé ou perdu
Réseaux sociaux
Écrire à la direction
Menu principal
📋 Condition du studio :¶Vous devez avoir étudié le Tajwid.¶¶Avez-vous étudié le Tajwid ?
Oui
Non
Désolé, vous ne pouvez pas réserver ni enregistrer dans notre studio, car l'étude du Tajwid est obligatoire 🙏¶¶Nous serons heureux de vous accueillir après l'avoir étudié, in cha Allah 🌙¶Pour le menu, écrivez : menu
Choisissez un jour :
Choisissez une heure ({d}) :
Parfait 👌 Écrivez votre nom pour envoyer la demande :
Parfait 👌 Écrivez votre nom et votre numéro de téléphone dans un seul message pour envoyer la demande :
Veuillez écrire votre nom, de 2 à 50 caractères ✍️ (ou écrivez : menu pour annuler)
Désolé, cet horaire n'est plus disponible 😅 Choisissez-en un autre :
📨 Votre demande a été reçue et attend la confirmation du studio.¶¶Numéro de demande : #{id}¶{d}¶¶Nous vous écrirons ici dès qu'elle sera confirmée 🌙
Désolé, tout est complet pour le moment 🙏¶Écrivez : support et nous vous contacterons, ou écrivez : menu
Vous avez déjà une demande pour cet horaire (#{id}).¶Écrivez : menu
Quel service souhaitez-vous réserver ?
Vous n'avez aucune réservation à venir.¶Pour réserver, écrivez : menu
Pour modifier ou annuler, écrivez : support
⏳ En attente de confirmation
🔄 Nouvel horaire proposé, en attente de votre réponse
✅ Confirmée
Votre session a expiré, veuillez recommencer 👇
Cette proposition n'est plus disponible. Écrivez : menu
🔄 Concernant la demande #{id}¶Désolé, l'horaire choisi ({old}) n'est pas disponible.¶¶Nous vous proposons :¶{new}¶¶Cela vous convient-il ?
Accepter
Non merci
Votre demande a été annulée 🙏¶Vous pouvez réserver un autre horaire depuis le menu, ou écrivez : support
Désolé, cet horaire a été réservé avant votre accord 😅 Nous vous contacterons bientôt avec un autre.
✅ Votre réservation est confirmée¶¶Numéro : #{id}¶{d}¶¶Merci d'arriver 10 minutes en avance. À bientôt 🌙
Désolé 🙏 nous n'avons pas pu confirmer la demande #{id} ({d}).¶Choisissez un autre horaire depuis le menu, ou écrivez : support
📍 Adresse : {a}¶🗺️ Sur la carte :¶{m}¶¶À votre arrivée, ou si vous êtes perdu, appuyez sur ce bouton 👇
Bienvenue 🌙¶Si vous êtes arrivé ou ne trouvez pas le lieu, appelez le studio et nous vous guiderons :¶¶📞 {p}¶¶(Appel téléphonique normal, pas un appel WhatsApp)¶¶📍 {a}¶{m}
Pour recevoir vos enregistrements, ouvrez Telegram avec ce lien 👇¶{l}¶¶Pour le menu, écrivez : menu
Suivez-nous sur les réseaux sociaux 👇¶{l}¶¶Pour le menu, écrivez : menu
✅ Votre message a été transmis à la direction. Nous vous répondrons ici dès que possible 🤝
✍️ Écrivez votre message, il sera transmis tel quel à la direction.¶(ou écrivez : menu pour annuler)
💬 Réponse du studio :`,
es: `La paz sea contigo 🌙¶Bienvenido al estudio Arreh Qalbak¶¿En qué podemos ayudarte?¶¶🌐 Para cambiar el idioma, escribe: language
Elegir
Grabación de audio
Grabación de vídeo
Corán completo
Grabación de alta calidad, totalmente gratis 🤍
Horario: de sábado a jueves, de 14:00 a 22:00
Reservar una sesión
Mis reservas
Mis grabaciones
Ubicación
Llegué / perdido
Redes sociales
Escribir a dirección
Menú principal
📋 Requisito del estudio:¶Debes haber estudiado Tajwid.¶¶¿Has estudiado Tajwid?
Sí
No
Lo sentimos, no puedes reservar ni grabar en nuestro estudio, porque estudiar Tajwid es obligatorio 🙏¶¶Estaremos encantados de recibirte cuando lo hayas estudiado, in sha Allah 🌙¶Para ver el menú, escribe: menu
Elige un día:
Elige una hora ({d}):
Perfecto 👌 Escribe tu nombre para enviar la solicitud:
Perfecto 👌 Escribe tu nombre y tu número de teléfono en un solo mensaje para enviar la solicitud:
Escribe tu nombre, de 2 a 50 caracteres ✍️ (o escribe: menu para cancelar)
Lo sentimos, esta hora ya no está disponible 😅 Elige otra:
📨 Hemos recibido tu solicitud. Falta la confirmación del estudio.¶¶Número de solicitud: #{id}¶{d}¶¶Te avisaremos aquí cuando se confirme 🌙
Lo sentimos, ahora mismo está todo reservado 🙏¶Escribe: support y te contactaremos, o escribe: menu
Ya tienes una solicitud para esta hora (#{id}).¶Escribe: menu
¿Qué servicio quieres reservar?
No tienes reservas próximas.¶Para reservar, escribe: menu
Para cambiar o cancelar, escribe: support
⏳ Pendiente de confirmación
🔄 Nueva hora propuesta, esperando tu respuesta
✅ Confirmada
Tu sesión ha caducado, empieza de nuevo 👇
Esta propuesta ya no está disponible. Escribe: menu
🔄 Sobre la solicitud #{id}¶Lo sentimos, la hora que elegiste ({old}) no está disponible.¶¶Te proponemos:¶{new}¶¶¿Te viene bien?
Aceptar
No me viene bien
Tu solicitud ha sido cancelada 🙏¶Puedes reservar otra hora desde el menú, o escribe: support
Lo sentimos, esta hora se reservó antes de que aceptaras 😅 Te contactaremos pronto con otra.
✅ Tu reserva está confirmada¶¶Número de reserva: #{id}¶{d}¶¶Por favor, llega 10 minutos antes. Te esperamos 🌙
Lo sentimos 🙏 no pudimos confirmar la solicitud #{id} ({d}).¶Elige otra hora desde el menú, o escribe: support
📍 Dirección: {a}¶🗺️ Ubicación en el mapa:¶{m}¶¶Cuando llegues, o si te pierdes, pulsa este botón 👇
Bienvenido 🌙¶Si ya llegaste o no encuentras el lugar, llama al estudio y te guiaremos:¶¶📞 {p}¶¶(Llamada telefónica normal, no por WhatsApp)¶¶📍 {a}¶{m}
Para recibir tus grabaciones, abre Telegram con este enlace 👇¶{l}¶¶Para ver el menú, escribe: menu
Síguenos en redes sociales 👇¶{l}¶¶Para ver el menú, escribe: menu
✅ Tu mensaje ha llegado a la dirección. Te responderemos aquí lo antes posible 🤝
✍️ Escribe tu mensaje y llegará a la dirección tal cual.¶(o escribe: menu para cancelar)
💬 Respuesta del estudio:`,
de: `Friede sei mit dir 🌙¶Willkommen im Studio Arreh Qalbak¶Wie können wir dir helfen?¶¶🌐 Um die Sprache zu ändern, schreibe: language
Auswählen
Audioaufnahme
Videoaufnahme
Ganzer Koran
Aufnahme in hoher Qualität, völlig kostenlos 🤍
Öffnungszeiten: Samstag bis Donnerstag, 14 bis 22 Uhr
Termin buchen
Meine Buchungen
Meine Aufnahmen
Standort des Studios
Da oder verirrt
Soziale Medien
Leitung schreiben
Hauptmenü
📋 Voraussetzung des Studios:¶Du musst Tadschwid gelernt haben.¶¶Hast du Tadschwid gelernt?
Ja
Nein
Leider kannst du in unserem Studio nicht buchen oder aufnehmen, weil Tadschwid-Kenntnisse Voraussetzung sind 🙏¶¶Wir freuen uns auf dich, sobald du es gelernt hast, in scha Allah 🌙¶Für das Menü schreibe: menu
Wähle einen Tag:
Wähle eine Uhrzeit ({d}):
Super 👌 Schreibe deinen Namen, um die Anfrage zu senden:
Super 👌 Schreibe deinen Namen und deine Telefonnummer in einer Nachricht, um die Anfrage zu senden:
Bitte schreibe deinen Namen, 2 bis 50 Zeichen ✍️ (oder schreibe: menu zum Abbrechen)
Dieser Termin ist leider nicht mehr frei 😅 Wähle einen anderen:
📨 Deine Anfrage ist eingegangen und wartet auf die Bestätigung des Studios.¶¶Anfragenummer: #{id}¶{d}¶¶Wir schreiben dir hier, sobald sie bestätigt ist 🌙
Leider sind zurzeit alle Termine belegt 🙏¶Schreibe: support und wir melden uns, oder schreibe: menu
Du hast schon eine Anfrage für diesen Termin (#{id}).¶Schreibe: menu
Welche Leistung möchtest du buchen?
Du hast keine anstehenden Buchungen.¶Zum Buchen schreibe: menu
Zum Ändern oder Stornieren schreibe: support
⏳ Wartet auf Bestätigung
🔄 Neuer Termin vorgeschlagen, wartet auf deine Antwort
✅ Bestätigt
Deine Sitzung ist abgelaufen, bitte beginne neu 👇
Dieser Vorschlag ist nicht mehr verfügbar. Schreibe: menu
🔄 Zu deiner Anfrage #{id}¶Der gewählte Termin ({old}) ist leider nicht frei.¶¶Unser Vorschlag:¶{new}¶¶Passt dir das?
Annehmen
Passt nicht
Deine Anfrage wurde storniert 🙏¶Du kannst im Menü einen anderen Termin buchen, oder schreibe: support
Dieser Termin wurde leider vor deiner Zusage vergeben 😅 Wir melden uns bald mit einem anderen.
✅ Deine Buchung ist bestätigt¶¶Buchungsnummer: #{id}¶{d}¶¶Bitte komm 10 Minuten früher. Bis bald 🌙
Leider 🙏 konnten wir die Anfrage #{id} ({d}) nicht bestätigen.¶Wähle im Menü einen anderen Termin, oder schreibe: support
📍 Adresse: {a}¶🗺️ Auf der Karte:¶{m}¶¶Wenn du da bist oder dich verirrt hast, tippe auf diesen Button 👇
Willkommen 🌙¶Wenn du da bist oder den Ort nicht findest, ruf das Studio an und wir helfen dir weiter:¶¶📞 {p}¶¶(Normaler Telefonanruf, kein WhatsApp-Anruf)¶¶📍 {a}¶{m}
Für deine Aufnahmen öffne Telegram über diesen Link 👇¶{l}¶¶Für das Menü schreibe: menu
Folge uns in den sozialen Medien 👇¶{l}¶¶Für das Menü schreibe: menu
✅ Deine Nachricht ist bei der Leitung angekommen. Wir antworten dir hier so bald wie möglich 🤝
✍️ Schreibe deine Nachricht, sie geht unverändert an die Leitung.¶(oder schreibe: menu zum Abbrechen)
💬 Antwort des Studios:`,
tr: `Selamün aleyküm 🌙¶Arreh Qalbak Stüdyosu'na hoş geldiniz¶Size nasıl yardımcı olabiliriz?¶¶🌐 Dili değiştirmek için yazın: language
Seç
Ses kaydı
Video kaydı
Hatim kaydı
Yüksek kaliteli kayıt, tamamen ücretsiz 🤍
Çalışma saatleri: Cumartesi - Perşembe, 14:00 - 22:00
Randevu al
Randevularım
Kayıtlarımı al
Stüdyo konumu
Geldim/kayboldum
Sosyal medya
Yönetime yaz
Ana menü
📋 Stüdyo şartı:¶Tecvid eğitimi almış olmanız gerekir.¶¶Tecvid eğitimi aldınız mı?
Evet
Hayır
Maalesef stüdyomuzda randevu alamaz veya kayıt yapamazsınız, çünkü tecvid eğitimi şarttır 🙏¶¶Tecvid öğrendikten sonra sizi ağırlamaktan mutluluk duyarız inşallah 🌙¶Menü için yazın: menu
Bir gün seçin:
Bir saat seçin ({d}):
Harika 👌 Talebi göndermek için adınızı yazın:
Harika 👌 Talebi göndermek için adınızı ve telefon numaranızı tek mesajda yazın:
Lütfen adınızı 2 ile 50 karakter arasında yazın ✍️ (iptal için yazın: menu)
Maalesef bu saat artık uygun değil 😅 Başka bir saat seçin:
📨 Talebiniz alındı, stüdyonun onayı bekleniyor.¶¶Talep numarası: #{id}¶{d}¶¶Onaylandığında size buradan yazacağız 🌙
Maalesef şu anda tüm randevular dolu 🙏¶Size ulaşmamız için yazın: support, veya yazın: menu
Bu saat için zaten bir talebiniz var (#{id}).¶Yazın: menu
Hangi hizmet için randevu almak istersiniz?
Yaklaşan randevunuz yok.¶Randevu için yazın: menu
Değiştirmek veya iptal etmek için yazın: support
⏳ Onay bekleniyor
🔄 Yeni saat önerildi, cevabınız bekleniyor
✅ Onaylandı
Oturumunuz sona erdi, lütfen yeniden başlayın 👇
Bu öneri artık geçerli değil. Yazın: menu
🔄 #{id} numaralı talep hakkında¶Maalesef seçtiğiniz saat ({old}) uygun değil.¶¶Önerimiz:¶{new}¶¶Size uygun mu?
Kabul et
Uygun değil
Talebiniz iptal edildi 🙏¶Menüden başka bir saat seçebilir veya şunu yazabilirsiniz: support
Maalesef siz onaylamadan önce bu saat doldu 😅 Yakında başka bir saatle size ulaşacağız.
✅ Randevunuz onaylandı¶¶Randevu numarası: #{id}¶{d}¶¶Lütfen 10 dakika önce gelin. Sizi bekliyoruz 🌙
Üzgünüz 🙏 #{id} numaralı talebi ({d}) onaylayamadık.¶Menüden başka bir saat seçebilir veya şunu yazabilirsiniz: support
📍 Adres: {a}¶🗺️ Haritadaki konum:¶{m}¶¶Geldiğinizde veya kaybolursanız bu düğmeye dokunun 👇
Hoş geldiniz 🌙¶Geldiyseniz veya yeri bulamıyorsanız stüdyoyu arayın, size yardımcı olalım:¶¶📞 {p}¶¶(Normal telefon araması, WhatsApp araması değil)¶¶📍 {a}¶{m}
Kayıtlarınızı almak için bu bağlantıdan Telegram'ı açın 👇¶{l}¶¶Menü için yazın: menu
Bizi sosyal medyada takip edin 👇¶{l}¶¶Menü için yazın: menu
✅ Mesajınız yönetime ulaştı. En kısa sürede buradan cevap vereceğiz 🤝
✍️ Mesajınızı yazın, yönetime olduğu gibi iletilecek.¶(iptal için yazın: menu)
💬 Stüdyonun cevabı:`,
ur: `السلام علیکم 🌙¶استوديو أرح قلبك میں خوش آمدید¶ہم آپ کی کیا مدد کر سکتے ہیں؟¶¶🌐 زبان بدلنے کے لیے لکھیں: language
منتخب کریں
آڈیو ریکارڈنگ
ویڈیو ریکارڈنگ
مکمل قرآن
اعلیٰ معیار کی ریکارڈنگ، بالکل مفت 🤍
اوقات کار: ہفتہ سے جمعرات، دوپہر 2 بجے سے رات 10 بجے تک
وقت بک کریں
میری بکنگز
میری ریکارڈنگز
اسٹوڈیو کا پتہ
پہنچ گیا / گم ہوں
سوشل میڈیا
انتظامیہ کو پیغام
مرکزی مینو
📋 اسٹوڈیو کی شرط:¶آپ نے تجوید پڑھی ہو۔¶¶کیا آپ نے تجوید پڑھی ہے؟
جی ہاں
نہیں
معذرت، آپ ہمارے اسٹوڈیو میں بکنگ یا ریکارڈنگ نہیں کر سکتے، کیونکہ تجوید پڑھنا لازمی شرط ہے 🙏¶¶تجوید سیکھنے کے بعد ان شاء اللہ ہمیں آپ کا استقبال کر کے خوشی ہوگی 🌙¶مینو کے لیے لکھیں: menu
دن منتخب کریں:
وقت منتخب کریں ({d}):
بہت خوب 👌 درخواست بھیجنے کے لیے اپنا نام لکھیں:
بہت خوب 👌 درخواست بھیجنے کے لیے اپنا نام اور فون نمبر ایک ہی پیغام میں لکھیں:
براہ کرم اپنا نام لکھیں، 2 سے 50 حروف ✍️ (منسوخ کرنے کے لیے لکھیں: menu)
معذرت، یہ وقت اب دستیاب نہیں 😅 کوئی اور وقت منتخب کریں:
📨 آپ کی درخواست موصول ہو گئی، اسٹوڈیو کی تصدیق کا انتظار ہے۔¶¶درخواست نمبر: #{id}¶{d}¶¶تصدیق ہوتے ہی ہم آپ کو یہیں پیغام بھیجیں گے 🌙
معذرت، فی الحال تمام اوقات بک ہیں 🙏¶لکھیں: support تاکہ ہم آپ سے رابطہ کریں، یا لکھیں: menu
اس وقت کے لیے آپ کی درخواست پہلے سے موجود ہے (#{id})۔¶لکھیں: menu
آپ کون سی سروس بک کرنا چاہتے ہیں؟
آپ کی کوئی آنے والی بکنگ نہیں۔¶بکنگ کے لیے لکھیں: menu
تبدیلی یا منسوخی کے لیے لکھیں: support
⏳ تصدیق کا انتظار ہے
🔄 نیا وقت تجویز کیا گیا، آپ کے جواب کا انتظار ہے
✅ تصدیق شدہ
سیشن ختم ہو گیا، براہ کرم دوبارہ شروع کریں 👇
یہ پیشکش اب دستیاب نہیں۔ لکھیں: menu
🔄 درخواست #{id} کے بارے میں¶معذرت، آپ کا منتخب وقت ({old}) دستیاب نہیں۔¶¶ہماری تجویز:¶{new}¶¶کیا یہ آپ کے لیے مناسب ہے؟
منظور ہے
مناسب نہیں
آپ کی درخواست منسوخ کر دی گئی 🙏¶آپ مینو سے کوئی اور وقت بک کر سکتے ہیں، یا لکھیں: support
معذرت، آپ کی منظوری سے پہلے یہ وقت بک ہو گیا 😅 ہم جلد دوسرے وقت کے ساتھ رابطہ کریں گے۔
✅ آپ کی بکنگ کی تصدیق ہو گئی¶¶بکنگ نمبر: #{id}¶{d}¶¶براہ کرم 10 منٹ پہلے تشریف لائیں۔ ہم آپ کے منتظر ہیں 🌙
معذرت 🙏 ہم درخواست #{id} ({d}) کی تصدیق نہیں کر سکے۔¶مینو سے کوئی اور وقت منتخب کریں، یا لکھیں: support
📍 پتہ: {a}¶🗺️ نقشے پر مقام:¶{m}¶¶پہنچنے پر، یا راستہ بھولنے پر یہ بٹن دبائیں 👇
خوش آمدید 🌙¶اگر آپ پہنچ گئے ہیں یا جگہ نہیں مل رہی تو اسٹوڈیو کو فون کریں، ہم رہنمائی کریں گے:¶¶📞 {p}¶¶(عام فون کال، واٹس ایپ کال نہیں)¶¶📍 {a}¶{m}
اپنی ریکارڈنگز کے لیے اس لنک سے ٹیلیگرام کھولیں 👇¶{l}¶¶مینو کے لیے لکھیں: menu
ہمیں سوشل میڈیا پر فالو کریں 👇¶{l}¶¶مینو کے لیے لکھیں: menu
✅ آپ کا پیغام انتظامیہ تک پہنچ گیا۔ ہم جلد از جلد یہیں جواب دیں گے 🤝
✍️ اپنا پیغام لکھیں، وہ انتظامیہ کو جوں کا توں پہنچے گا۔¶(منسوخ کرنے کے لیے لکھیں: menu)
💬 اسٹوڈیو کا جواب:`,
id: `Assalamu'alaikum 🌙¶Selamat datang di Studio Arreh Qalbak¶Ada yang bisa kami bantu?¶¶🌐 Untuk mengganti bahasa, ketik: language
Pilih
Rekaman audio
Rekaman video
Rekaman khatam
Rekaman berkualitas tinggi, sepenuhnya gratis 🤍
Jam kerja: Sabtu sampai Kamis, pukul 14.00 - 22.00
Pesan jadwal
Pesanan saya
Ambil rekaman
Lokasi studio
Tiba / tersesat
Media sosial
Pesan ke pengelola
Menu utama
📋 Syarat studio:¶Anda harus sudah belajar Tajwid.¶¶Apakah Anda sudah belajar Tajwid?
Ya
Belum
Maaf, Anda tidak dapat memesan atau merekam di studio kami, karena belajar Tajwid adalah syarat wajib 🙏¶¶Kami senang menyambut Anda setelah mempelajarinya, insya Allah 🌙¶Untuk menu, ketik: menu
Pilih hari:
Pilih jam ({d}):
Baik 👌 Ketik nama Anda untuk mengirim permintaan:
Baik 👌 Ketik nama dan nomor telepon Anda dalam satu pesan untuk mengirim permintaan:
Silakan ketik nama Anda, 2 sampai 50 karakter ✍️ (atau ketik: menu untuk batal)
Maaf, jadwal ini sudah tidak tersedia 😅 Pilih yang lain:
📨 Permintaan Anda sudah kami terima dan menunggu konfirmasi studio.¶¶Nomor permintaan: #{id}¶{d}¶¶Kami akan mengabari Anda di sini setelah dikonfirmasi 🌙
Maaf, semua jadwal sedang penuh 🙏¶Ketik: support dan kami akan menghubungi Anda, atau ketik: menu
Anda sudah punya permintaan untuk jadwal ini (#{id}).¶Ketik: menu
Layanan mana yang ingin Anda pesan?
Anda tidak punya pesanan mendatang.¶Untuk memesan, ketik: menu
Untuk mengubah atau membatalkan, ketik: support
⏳ Menunggu konfirmasi
🔄 Jadwal baru diusulkan, menunggu jawaban Anda
✅ Dikonfirmasi
Sesi Anda berakhir, silakan mulai lagi 👇
Usulan ini sudah tidak tersedia. Ketik: menu
🔄 Tentang permintaan #{id}¶Maaf, jadwal yang Anda pilih ({old}) tidak tersedia.¶¶Usulan kami:¶{new}¶¶Apakah cocok?
Setuju
Tidak cocok
Permintaan Anda dibatalkan 🙏¶Anda bisa memesan jadwal lain dari menu, atau ketik: support
Maaf, jadwal ini sudah dipesan sebelum Anda setuju 😅 Kami akan segera menghubungi Anda dengan jadwal lain.
✅ Pesanan Anda dikonfirmasi¶¶Nomor pesanan: #{id}¶{d}¶¶Mohon datang 10 menit lebih awal. Sampai jumpa 🌙
Maaf 🙏 kami tidak dapat mengonfirmasi permintaan #{id} ({d}).¶Pilih jadwal lain dari menu, atau ketik: support
📍 Alamat: {a}¶🗺️ Lokasi di peta:¶{m}¶¶Saat tiba, atau jika tersesat, tekan tombol ini 👇
Selamat datang 🌙¶Jika sudah tiba atau tidak menemukan tempatnya, telepon studio dan kami akan memandu Anda:¶¶📞 {p}¶¶(Telepon biasa, bukan panggilan WhatsApp)¶¶📍 {a}¶{m}
Untuk mengambil rekaman Anda, buka Telegram lewat tautan ini 👇¶{l}¶¶Untuk menu, ketik: menu
Ikuti kami di media sosial 👇¶{l}¶¶Untuk menu, ketik: menu
✅ Pesan Anda sudah sampai ke pengelola. Kami akan membalas di sini secepatnya 🤝
✍️ Ketik pesan Anda, pesan akan diteruskan apa adanya ke pengelola.¶(atau ketik: menu untuk batal)
💬 Balasan dari studio:`,
ms: `Assalamualaikum 🌙¶Selamat datang ke Studio Arreh Qalbak¶Bagaimana kami boleh bantu anda?¶¶🌐 Untuk menukar bahasa, taip: language
Pilih
Rakaman audio
Rakaman video
Rakaman khatam
Rakaman berkualiti tinggi, percuma sepenuhnya 🤍
Waktu kerja: Sabtu hingga Khamis, 2 petang hingga 10 malam
Tempah sesi
Tempahan saya
Ambil rakaman
Lokasi studio
Tiba / sesat
Media sosial
Mesej pengurusan
Menu utama
📋 Syarat studio:¶Anda mesti sudah belajar Tajwid.¶¶Adakah anda sudah belajar Tajwid?
Ya
Belum
Maaf, anda tidak boleh menempah atau merakam di studio kami, kerana belajar Tajwid adalah syarat wajib 🙏¶¶Kami gembira menyambut anda selepas mempelajarinya, insya-Allah 🌙¶Untuk menu, taip: menu
Pilih hari:
Pilih masa ({d}):
Baik 👌 Taip nama anda untuk menghantar permintaan:
Baik 👌 Taip nama dan nombor telefon anda dalam satu mesej untuk menghantar permintaan:
Sila taip nama anda, 2 hingga 50 aksara ✍️ (atau taip: menu untuk batal)
Maaf, masa ini tidak lagi tersedia 😅 Pilih yang lain:
📨 Permintaan anda telah diterima dan menunggu pengesahan studio.¶¶Nombor permintaan: #{id}¶{d}¶¶Kami akan maklumkan di sini selepas disahkan 🌙
Maaf, semua masa telah penuh buat masa ini 🙏¶Taip: support dan kami akan menghubungi anda, atau taip: menu
Anda sudah ada permintaan untuk masa ini (#{id}).¶Taip: menu
Perkhidmatan mana yang ingin anda tempah?
Anda tiada tempahan akan datang.¶Untuk menempah, taip: menu
Untuk menukar atau membatalkan, taip: support
⏳ Menunggu pengesahan
🔄 Masa baharu dicadangkan, menunggu jawapan anda
✅ Disahkan
Sesi anda telah tamat, sila mula semula 👇
Cadangan ini tidak lagi tersedia. Taip: menu
🔄 Tentang permintaan #{id}¶Maaf, masa yang anda pilih ({old}) tidak tersedia.¶¶Cadangan kami:¶{new}¶¶Adakah sesuai?
Setuju
Tidak sesuai
Permintaan anda dibatalkan 🙏¶Anda boleh menempah masa lain dari menu, atau taip: support
Maaf, masa ini telah ditempah sebelum anda bersetuju 😅 Kami akan menghubungi anda tidak lama lagi dengan masa lain.
✅ Tempahan anda disahkan¶¶Nombor tempahan: #{id}¶{d}¶¶Sila tiba 10 minit lebih awal. Jumpa nanti 🌙
Maaf 🙏 kami tidak dapat mengesahkan permintaan #{id} ({d}).¶Pilih masa lain dari menu, atau taip: support
📍 Alamat: {a}¶🗺️ Lokasi di peta:¶{m}¶¶Apabila tiba, atau jika sesat, tekan butang ini 👇
Selamat datang 🌙¶Jika anda sudah tiba atau tidak jumpa tempatnya, telefon studio dan kami akan membantu:¶¶📞 {p}¶¶(Panggilan telefon biasa, bukan panggilan WhatsApp)¶¶📍 {a}¶{m}
Untuk mengambil rakaman anda, buka Telegram melalui pautan ini 👇¶{l}¶¶Untuk menu, taip: menu
Ikuti kami di media sosial 👇¶{l}¶¶Untuk menu, taip: menu
✅ Mesej anda telah sampai kepada pengurusan. Kami akan membalas di sini secepat mungkin 🤝
✍️ Taip mesej anda, ia akan dihantar kepada pengurusan seperti sedia ada.¶(atau taip: menu untuk batal)
💬 Jawapan daripada studio:`,
ru: `Мир вам 🌙¶Добро пожаловать в студию Arreh Qalbak¶Чем мы можем помочь?¶¶🌐 Чтобы сменить язык, напишите: language
Выбрать
Аудиозапись
Видеозапись
Весь Коран
Запись высокого качества, полностью бесплатно 🤍
Часы работы: с субботы по четверг, с 14:00 до 22:00
Записаться
Мои записи
Получить материалы
Адрес студии
Я тут / потерялся
Соцсети
Написать админу
Главное меню
📋 Условие студии:¶Вы должны были изучать таджвид.¶¶Вы изучали таджвид?
Да
Нет
К сожалению, вы не можете записаться в нашу студию, так как изучение таджвида обязательно 🙏¶¶Будем рады видеть вас после его изучения, иншааллах 🌙¶Чтобы открыть меню, напишите: menu
Выберите день:
Выберите время ({d}):
Отлично 👌 Напишите ваше имя, чтобы отправить заявку:
Отлично 👌 Напишите ваше имя и номер телефона одним сообщением, чтобы отправить заявку:
Пожалуйста, напишите имя, от 2 до 50 символов ✍️ (или напишите: menu для отмены)
К сожалению, это время уже занято 😅 Выберите другое:
📨 Ваша заявка получена и ждёт подтверждения студии.¶¶Номер заявки: #{id}¶{d}¶¶Мы напишем вам здесь, когда её подтвердят 🌙
К сожалению, сейчас всё занято 🙏¶Напишите: support, и мы свяжемся с вами, или напишите: menu
У вас уже есть заявка на это время (#{id}).¶Напишите: menu
Какую услугу вы хотите выбрать?
У вас нет предстоящих записей.¶Чтобы записаться, напишите: menu
Чтобы изменить или отменить, напишите: support
⏳ Ожидает подтверждения
🔄 Предложено новое время, ждём вашего ответа
✅ Подтверждено
Сеанс истёк, начните заново 👇
Это предложение больше недоступно. Напишите: menu
🔄 По заявке #{id}¶К сожалению, выбранное время ({old}) недоступно.¶¶Мы предлагаем:¶{new}¶¶Вам подходит?
Подходит
Не подходит
Ваша заявка отменена 🙏¶Вы можете выбрать другое время в меню или написать: support
К сожалению, это время заняли до вашего ответа 😅 Скоро мы предложим другое.
✅ Ваша запись подтверждена¶¶Номер записи: #{id}¶{d}¶¶Пожалуйста, приходите на 10 минут раньше. До встречи 🌙
К сожалению 🙏 мы не смогли подтвердить заявку #{id} ({d}).¶Выберите другое время в меню или напишите: support
📍 Адрес: {a}¶🗺️ На карте:¶{m}¶¶Когда приедете или если заблудитесь, нажмите эту кнопку 👇
Добро пожаловать 🌙¶Если вы приехали или не можете найти место, позвоните в студию, и мы поможем:¶¶📞 {p}¶¶(Обычный телефонный звонок, не WhatsApp)¶¶📍 {a}¶{m}
Чтобы получить ваши материалы, откройте Telegram по этой ссылке 👇¶{l}¶¶Чтобы открыть меню, напишите: menu
Подписывайтесь на нас в соцсетях 👇¶{l}¶¶Чтобы открыть меню, напишите: menu
✅ Ваше сообщение передано администрации. Мы ответим здесь как можно скорее 🤝
✍️ Напишите сообщение, мы передадим его администрации без изменений.¶(или напишите: menu для отмены)
💬 Ответ студии:`,
};
const T = {};
for (const [lang, raw] of Object.entries(RAW)) {
  const lines = raw.split("\n");
  if (lines.length !== KEYS.length) throw new Error("lang " + lang + ": " + lines.length + " != " + KEYS.length);
  T[lang] = Object.fromEntries(KEYS.map((k, i) => [k, lines[i].replaceAll("¶", "\n")]));
}
module.exports = { LANGS, T };
