/**
 * Russian and Kazakh interface text. Keys are the English source strings
 * used in the code (see lib/i18n.ts). A missing key falls back to English.
 *
 * Count phrases ({count} …) used with tc(): Russian lists one|few|many forms,
 * Kazakh has one form.
 *
 * Room names, descriptions and amenities come from the database and are not
 * translated here.
 */
export const ru: Record<string, string> = {
  // Navigation and layout
  "Hotel Booking System": "Система бронирования отеля",
  "Comfort in every stay": "Комфорт в каждом визите",
  "Main navigation": "Главное меню",
  "Staff area": "Раздел персонала",
  "Room booking": "Бронирование номеров",
  Language: "Язык",
  "Sign out": "Выйти",
  "Sign in": "Войти",
  "Connecting…": "Подключение…",
  "BIS project · Hotel Booking System":
    "Проект BIS · Система бронирования отеля",
  "Search rooms": "Поиск номеров",
  Bookings: "Бронирования",
  "My bookings": "Мои бронирования",
  Guests: "Гости",
  "Rooms and rates": "Номера и тарифы",
  "Data quality": "Качество данных",
  "My profile": "Мой профиль",
  "Staff accounts": "Учётные записи персонала",
  Housekeeping: "Уборка",
  "Cancellation requests": "Запросы на отмену",
  "Find a room": "Найти номер",
  "Room inventory": "Номерной фонд",
  "Review guest requests to cancel a booking.":
    "Рассмотрите запросы гостей на отмену бронирования.",
  "Create staff accounts, assign roles and manage access.":
    "Создавайте учётные записи персонала, назначайте роли и управляйте доступом.",
  "Track room cleaning and readiness for arrival.":
    "Отслеживайте уборку номеров и их готовность к заезду.",
  "Select dates and the number of guests.":
    "Выберите даты и количество гостей.",
  "View bookings and filter arrivals by date.":
    "Просматривайте бронирования и фильтруйте заезды по дате.",
  "View and update guest contact details.":
    "Просматривайте и обновляйте контактные данные гостей.",
  "Manage physical rooms and room type rates.":
    "Управляйте номерами и тарифами по типам номеров.",
  "Check duplicate contacts and review changes.":
    "Проверяйте дубликаты контактов и журнал изменений.",
  Close: "Закрыть",
  "Loading…": "Загрузка…",
  "Please wait…": "Пожалуйста, подождите…",
  Continue: "Продолжить",
  Save: "Сохранить",
  Edit: "Изменить",
  None: "Нет",
  "Not available": "Нет данных",

  // Roles and statuses
  Administrator: "Администратор",
  Guest: "Гость",
  Reception: "Ресепшн",
  Manager: "Менеджер",
  "Awaiting payment": "Ожидает оплаты",
  Confirmed: "Подтверждено",
  Cancelled: "Отменено",
  Completed: "Завершено",
  "Checked in": "Заселён",
  Pending: "На рассмотрении",
  Approved: "Одобрено",
  Rejected: "Отклонено",
  "Closed — stay already started or completed":
    "Закрыто — проживание уже началось или завершилось",
  Ready: "Готов",
  Maintenance: "Обслуживание",
  Occupied: "Занят",
  Vacant: "Свободен",
  Active: "Активна",

  // Search
  "YOUR NEXT STAY": "ВАШЕ СЛЕДУЮЩЕЕ ПРОЖИВАНИЕ",
  "Find your perfect stay.": "Найдите идеальное проживание.",
  "Discover a comfortable room for your next visit.":
    "Подберите удобный номер для следующей поездки.",
  "Room search": "Поиск номеров",
  "Check-in": "Заезд",
  "Check-out": "Выезд",
  "{count} guests": "{count} гость|{count} гостя|{count} гостей",
  "Room type": "Тип номера",
  "All room types": "Все типы номеров",
  "Max price (₸/night)": "Макс. цена (₸/ночь)",
  "Sort by": "Сортировка",
  "Default order": "По умолчанию",
  "Price: low to high": "Цена: по возрастанию",
  "Price: high to low": "Цена: по убыванию",
  "Searching…": "Поиск…",
  "Enter a price of 0 KZT or more.": "Введите цену от 0 KZT.",
  "Reset filters": "Сбросить фильтры",
  "Available rooms": "Свободные номера",
  "Checking availability…": "Проверяем наличие…",
  "No rooms available for these dates": "На эти даты нет свободных номеров",
  "Try different dates or fewer guests.":
    "Попробуйте другие даты или меньшее число гостей.",
  "No available rooms match your filters":
    "Нет свободных номеров по выбранным фильтрам",
  "up to {count}": "до {count}",
  "{type} for up to {count} guests.": "{type} — до {count} гостей.",
  "View Details": "Подробнее",
  "/ night": "/ ночь",
  "{count} available": "{count} свободен|{count} свободно|{count} свободно",
  "Book room": "Забронировать",
  "Room photos unavailable": "Фотографии номера недоступны",
  "{type} — photo {number}": "{type} — фото {number}",
  "Previous photo": "Предыдущее фото",
  "Next photo": "Следующее фото",
  "Room facilities": "Удобства номера",
  "Up to {count} guests":
    "До {count} гостя|До {count} гостей|До {count} гостей",
  "Select room": "Выбрать номер",

  // Booking
  "Booking details": "Детали бронирования",
  "New guest": "Новый гость",
  "Full name": "Полное имя",
  Email: "Эл. почта",
  "Special request": "Особые пожелания",
  "Optional · visible to hotel staff": "Необязательно · видно персоналу отеля",
  "e.g. a quiet room": "например, тихий номер",
  "Estimated total for the stay": "Предварительная стоимость проживания",
  "The room is reserved when you book. Continue to demo payment from My bookings.":
    "Номер резервируется при бронировании. Перейдите к демо-оплате в разделе «Мои бронирования».",
  "A physical room is assigned when you confirm.":
    "Конкретный номер назначается при подтверждении.",
  "Booking…": "Бронируем…",
  "Confirm booking": "Подтвердить бронирование",
  "Awaiting payment: {id}": "Ожидает оплаты: {id}",
  "Existing booking found: {id}": "Найдено существующее бронирование: {id}",
  "Booking confirmed: {id}": "Бронирование подтверждено: {id}",

  // Bookings list
  "Your bookings": "Ваши бронирования",
  "Bookings list": "Список бронирований",
  "{count} records": "{count} запись|{count} записи|{count} записей",
  " · Guest contact details are hidden": " · Контакты гостей скрыты",
  "Arrivals on": "Заезды на дату",
  "All dates": "Все даты",
  "No bookings yet": "Бронирований пока нет",
  "No arrivals on this date.": "На эту дату заездов нет.",
  "Your bookings will appear here.": "Здесь появятся ваши бронирования.",
  "Booking {id}": "Бронирование {id}",
  "Room № {number}": "Номер № {number}",
  Total: "Итого",
  "Special request:": "Особые пожелания:",
  Pay: "Оплатить",
  "Pay now": "Оплатить сейчас",
  "Cancellation request:": "Запрос на отмену:",
  "Cancellation request": "Запрос на отмену",
  "Request cancellation": "Запросить отмену",
  "Booking / room": "Бронирование / номер",
  Stay: "Проживание",
  Price: "Цена",
  Status: "Статус",
  Actions: "Действия",
  "Cancel booking": "Отменить бронирование",
  "Guest checked out; room needs cleaning":
    "Гость выехал; номер требует уборки",
  "Guest checked in": "Гость заселён",
  "Check out": "Выселить",
  "Check in": "Заселить",
  "Cancellation requested. You can follow the decision in My profile.":
    "Запрос на отмену отправлен. Следите за решением в разделе «Мой профиль».",
  "Your booking stays active while the request is reviewed.":
    "Пока запрос рассматривается, бронирование остаётся активным.",
  "Sending request…": "Отправляем запрос…",
  "Send request": "Отправить запрос",
  "Booking cancelled": "Бронирование отменено",
  "Cancel booking {id} and release the room?":
    "Отменить бронирование {id} и освободить номер?",
  "Booking updated": "Бронирование обновлено",
  "Physical room": "Номер",
  " · maintenance": " · обслуживание",
  "The booked rate of {rate} / night is kept. Cancellation and completion are final.":
    "Тариф {rate} / ночь сохраняется. Отмена и завершение необратимы.",
  "Save changes": "Сохранить изменения",

  // Cancellation requests (reception)
  "Refresh requests": "Обновить запросы",
  "No requests awaiting review.": "Нет запросов на рассмотрении.",
  Decision: "Решение",
  Approve: "Одобрить",
  Decline: "Отклонить",
  "Cancellation approved. Booking cancelled.":
    "Отмена одобрена. Бронирование отменено.",
  "Request declined. Booking retained.":
    "Запрос отклонён. Бронирование сохранено.",

  // Guests and data quality
  "Contact email": "Контактная почта",
  "Data steward can correct this guest for the next 24 hours":
    "Специалист по данным может исправлять этого гостя в течение 24 часов",
  "Permission active": "Разрешение активно",
  "Authorize corrections": "Разрешить исправления",
  "Manager permission required": "Требуется разрешение менеджера",
  "View only": "Только просмотр",
  "Edit guest details": "Изменить данные гостя",
  "Contact details updated": "Контактные данные обновлены",
  Name: "Имя",
  "This is the booking contact. The account sign-in email is not changed.":
    "Это контакт для бронирований. Почта для входа в учётную запись не меняется.",
  "Save corrections": "Сохранить исправления",
  "Duplicate contacts": "Дубликаты контактов",
  "Matching emails may need a manual review. Guest records are not merged automatically.":
    "Совпадающие адреса стоит проверить вручную. Записи гостей не объединяются автоматически.",
  "No duplicate emails": "Дубликатов почты нет",
  "Change log": "Журнал изменений",
  "Last 100 events": "Последние 100 событий",
  Time: "Время",
  Record: "Запись",
  Role: "Роль",
  "No changes yet": "Изменений пока нет",

  // Rooms and rates
  "Room types and rates": "Типы номеров и тарифы",
  "Rate changes apply to new bookings":
    "Новые тарифы действуют для новых бронирований",
  "Rate updated": "Тариф обновлён",
  "Nightly rate (KZT)": "Цена за ночь (KZT)",
  "Available for booking": "Доступен для бронирования",
  "Save rate": "Сохранить тариф",
  "Physical rooms": "Номера",
  "{count} rooms": "{count} номер|{count} номера|{count} номеров",
  Room: "Номер",
  Condition: "Состояние",
  Action: "Действие",
  "Room status updated": "Статус номера обновлён",
  "Set maintenance": "На обслуживание",
  "Set ready": "Сделать готовым",
  "Room added": "Номер добавлен",
  "New room number": "Номер новой комнаты",
  "Add room": "Добавить номер",

  // Housekeeping and staff
  Occupancy: "Занятость",
  Cleaning: "Уборка",
  "Request failed": "Не удалось выполнить запрос",
  "Staff email": "Почта сотрудника",
  "Initial password": "Начальный пароль",
  "Create staff account": "Создать учётную запись",
  "Staff account": "Учётная запись сотрудника",
  "Account email": "Почта учётной записи",
  "Work shortcuts": "Быстрые действия",

  // Sign in and accounts
  "Sign in to view or create bookings.":
    "Войдите, чтобы просматривать или создавать бронирования.",
  "We’ll email you a link to finish creating your guest account.":
    "Мы отправим вам письмо со ссылкой для завершения регистрации.",
  "Enter your account email to request a password reset.":
    "Введите почту учётной записи, чтобы сбросить пароль.",
  "Choose a password for your hotel account.":
    "Придумайте пароль для учётной записи отеля.",
  Password: "Пароль",
  "New password": "Новый пароль",
  "At least 12 characters": "Не менее 12 символов",
  "Confirm new password": "Повторите новый пароль",
  "Send reset link": "Отправить ссылку",
  "Forgot password?": "Забыли пароль?",
  "No account? Register": "Нет учётной записи? Зарегистрируйтесь",
  "Already registered? Sign in": "Уже зарегистрированы? Войдите",
  "Create account": "Создать учётную запись",
  "Forgot password": "Восстановление пароля",
  "Confirm email and set password": "Подтвердите почту и задайте пароль",
  "Set a new password": "Задайте новый пароль",
  "Signed in successfully": "Вы успешно вошли",
  "The passwords do not match.": "Пароли не совпадают.",
  "Email confirmed. You can now sign in.":
    "Почта подтверждена. Теперь можно войти.",
  "Password changed. Sign in with your new password.":
    "Пароль изменён. Войдите с новым паролем.",
  "If this address is available for registration, check your email to confirm it and set a password. To request another link, register again after one minute.":
    "Если этот адрес доступен для регистрации, проверьте почту, чтобы подтвердить его и задать пароль. Чтобы получить новую ссылку, зарегистрируйтесь снова через минуту.",
  "If this address has an active account, check your email for a password reset link.":
    "Если с этим адресом связана учётная запись, проверьте почту: мы отправили ссылку для сброса пароля.",
  "Check your account email for a password change link.":
    "Проверьте почту: мы отправили ссылку для смены пароля.",
  "Email me a password change link": "Прислать ссылку для смены пароля",
  "Connection error": "Ошибка соединения",
  "Cannot connect to the server. Make sure the database is running.":
    "Не удаётся подключиться к серверу. Убедитесь, что база данных запущена.",

  // Guest profile
  "Could not load your guest details.": "Не удалось загрузить ваши данные.",
  "Could not save your profile.": "Не удалось сохранить профиль.",
  "Your guest account": "Ваша учётная запись гостя",
  "Manage your details and stays": "Управляйте своими данными и проживаниями",
  "Personal details": "Личные данные",
  "Profile saved": "Профиль сохранён",
  "Saved name": "Сохранённое имя",
  "Loading profile…": "Загружаем профиль…",
  "First name": "Имя",
  "Last name": "Фамилия",
  Country: "Страна",
  Phone: "Телефон",
  "Use + and the country code, e.g. +7 701 123 45 67.":
    "Укажите + и код страны, например +7 701 123 45 67.",
  "Guest details are unavailable.": "Данные гостя недоступны.",
  "Saving…": "Сохраняем…",
  "Save details": "Сохранить данные",
  "Current stay": "Текущее проживание",
  "Booking status": "Статус бронирования",
  "Room number": "Номер комнаты",
  Floor: "Этаж",
  "Upcoming stay": "Ближайшее проживание",
  "Loading your bookings…": "Загружаем ваши бронирования…",
  "Could not load your bookings.": "Не удалось загрузить ваши бронирования.",
  "View my bookings": "Мои бронирования",
  "No upcoming stays.": "Предстоящих проживаний нет.",
  "Booking history": "История бронирований",
  "Loading booking history…": "Загружаем историю бронирований…",
  "Could not load your booking history.":
    "Не удалось загрузить историю бронирований.",
  "No past or cancelled bookings.":
    "Прошедших или отменённых бронирований нет.",

  // Demo payment
  Payment: "Оплата",
  "Demo QR": "Демо QR-код",
  "Card information · Demo only": "Данные карты · Только демо",
  "Cardholder name": "Имя владельца карты",
  "Demo Customer": "Демо Клиент",
  "Card number": "Номер карты",
  "Use the demo number 0000 0000 0000 0000":
    "Используйте демо-номер 0000 0000 0000 0000",
  "Expiry date": "Срок действия",
  "Enter a future date in MM/YY format": "Введите будущую дату в формате MM/YY",
  "Enter a three-digit demo CVV": "Введите трёхзначный демо-CVV",
  "Could not load the existing payment. You can retry by selecting a method.":
    "Не удалось загрузить текущий платёж. Выберите способ оплаты, чтобы повторить.",
  "Could not start payment.": "Не удалось начать оплату.",
  "Loading payment…": "Загружаем платёж…",
  "Kaspi QR · Demo QR": "Kaspi QR · Демо QR",
  "This demo leaves the booking and payment pending. No money is collected.":
    "В демо-режиме бронирование и платёж остаются в ожидании. Деньги не списываются.",
  "This payment is no longer pending.": "Этот платёж больше не ожидает оплаты.",
  "Payment ID": "ID платежа",
  "Back to bookings": "К бронированиям",
  "Payment method": "Способ оплаты",
  Card: "Карта",
  "Use the sample values shown in the form. Only the demo card number is accepted.":
    "Используйте примеры значений из формы. Принимается только демо-номер карты.",
  "Demo payment. No money is collected.": "Демо-оплата. Деньги не списываются.",
  "Starting payment…": "Начинаем оплату…",
  "Confirm payment": "Подтвердить оплату",

  // Server messages
  "Invalid JSON body": "Некорректный запрос",
  "Too many attempts. Please try again in 15 minutes":
    "Слишком много попыток. Повторите через 15 минут",
  "Incorrect email or password": "Неверная почта или пароль",
  "Confirm your account using the registration email":
    "Подтвердите учётную запись по ссылке из письма о регистрации",
  "Guest not found": "Гость не найден",
  "Booking not found": "Бронирование не найдено",
  "This stay can no longer be cancelled": "Это проживание уже нельзя отменить",
  "This request has already been reviewed": "Этот запрос уже рассмотрен",
  "No pending request for this booking":
    "Для этого бронирования нет запроса на рассмотрении",
  "Awaiting-payment bookings can only be cancelled":
    "Неоплаченное бронирование можно только отменить",
  "Only confirmed bookings can be changed":
    "Изменять можно только подтверждённые бронирования",
  "Use check-out for an occupied stay":
    "Для текущего проживания используйте выселение",
  "A stay can be completed on or after the check-out date":
    "Проживание можно завершить в день выезда или позже",
  "Room not found": "Номер не найден",
  "Room is under maintenance": "Номер на обслуживании",
  "You can only move a booking within the same room type":
    "Бронирование можно перенести только в номер того же типа",
  "Manager authorization is required to correct this guest":
    "Чтобы исправить данные гостя, нужно разрешение менеджера",
  "Move or cancel the room bookings before setting maintenance":
    "Перед обслуживанием перенесите или отмените бронирования этого номера",
  "Not found": "Не найдено",
  "Please check the form fields": "Проверьте поля формы",
  "This room is already booked for these dates":
    "Этот номер уже забронирован на эти даты",
  "A record with these details already exists":
    "Запись с такими данными уже существует",
  "A related record is missing or still in use":
    "Связанная запись отсутствует или ещё используется",
  "The data changed during this request. Please try again":
    "Данные изменились во время запроса. Повторите попытку",
  "Service temporarily unavailable": "Сервис временно недоступен",
  "Permission denied: cannot create bookings":
    "Нет доступа: нельзя создавать бронирования",
  "Guest profile is required": "Нужен профиль гостя",
  "This request key was already used with different details":
    "Этот запрос уже был отправлен с другими данными",
  "Room type is inactive or has insufficient capacity":
    "Тип номера недоступен или вмещает меньше гостей",
  "Enter the guest name and email": "Введите имя и почту гостя",
  "No rooms available. Refresh the search or choose different dates":
    "Свободных номеров нет. Обновите поиск или выберите другие даты",
  "Permission denied": "Нет доступа",
  "Booking is not awaiting payment": "Бронирование не ожидает оплаты",
  "Payment not found": "Платёж не найден",
  "Check-out must be after check-in":
    "Дата выезда должна быть позже даты заезда",
  "Check-in cannot be in the past": "Дата заезда не может быть в прошлом",
  "Account not found": "Учётная запись не найдена",
  "Only staff accounts can be changed here":
    "Здесь можно изменять только учётные записи персонала",
  "Room status changed. Refresh and try again":
    "Статус номера изменился. Обновите страницу и повторите",
  "Booking is no longer active": "Бронирование больше не активно",
  "Guest is already checked in": "Гость уже заселён",
  "Check-in is only available during the booked stay":
    "Заселение доступно только в даты бронирования",
  "Room must be ready and clean": "Номер должен быть готов и убран",
  "Room is still occupied": "Номер ещё занят",
  "Guest has not checked in": "Гость ещё не заселён",
  "Please sign in": "Пожалуйста, войдите",
  "Please sign in again": "Пожалуйста, войдите снова",
  "Request origin is not allowed": "Запрос с этого адреса не разрешён",
  "Email delivery is temporarily unavailable. Please try again later.":
    "Отправка писем временно недоступна. Попробуйте позже.",
  "This link is invalid or expired. Please request a new email.":
    "Ссылка недействительна или устарела. Запросите новое письмо.",
};

export const kk: Record<string, string> = {
  // Navigation and layout
  "Hotel Booking System": "Қонақ үйді брондау жүйесі",
  "Comfort in every stay": "Әр сапарда жайлылық",
  "Main navigation": "Негізгі мәзір",
  "Staff area": "Қызметкерлер бөлімі",
  "Room booking": "Нөмір брондау",
  Language: "Тіл",
  "Sign out": "Шығу",
  "Sign in": "Кіру",
  "Connecting…": "Қосылуда…",
  "BIS project · Hotel Booking System":
    "BIS жобасы · Қонақ үйді брондау жүйесі",
  "Search rooms": "Нөмір іздеу",
  Bookings: "Брондаулар",
  "My bookings": "Менің брондауларым",
  Guests: "Қонақтар",
  "Rooms and rates": "Нөмірлер мен тарифтер",
  "Data quality": "Деректер сапасы",
  "My profile": "Менің профилім",
  "Staff accounts": "Қызметкер тіркелгілері",
  Housekeeping: "Тазалау",
  "Cancellation requests": "Бас тарту сұраулары",
  "Find a room": "Нөмір табу",
  "Room inventory": "Нөмір қоры",
  "Review guest requests to cancel a booking.":
    "Қонақтардың брондаудан бас тарту сұрауларын қараңыз.",
  "Create staff accounts, assign roles and manage access.":
    "Қызметкер тіркелгілерін жасаңыз, рөлдер беріп, қолжетімділікті басқарыңыз.",
  "Track room cleaning and readiness for arrival.":
    "Нөмірлердің тазалануын және келуге дайындығын бақылаңыз.",
  "Select dates and the number of guests.": "Күндер мен қонақ санын таңдаңыз.",
  "View bookings and filter arrivals by date.":
    "Брондауларды қарап, келулерді күн бойынша сүзіңіз.",
  "View and update guest contact details.":
    "Қонақтардың байланыс деректерін қарап, жаңартыңыз.",
  "Manage physical rooms and room type rates.":
    "Нөмірлерді және нөмір түрлерінің тарифтерін басқарыңыз.",
  "Check duplicate contacts and review changes.":
    "Қайталанған байланыстарды тексеріп, өзгерістерді қараңыз.",
  Close: "Жабу",
  "Loading…": "Жүктелуде…",
  "Please wait…": "Күте тұрыңыз…",
  Continue: "Жалғастыру",
  Save: "Сақтау",
  Edit: "Өзгерту",
  None: "Жоқ",
  "Not available": "Дерек жоқ",

  // Roles and statuses
  Administrator: "Әкімші",
  Guest: "Қонақ",
  Reception: "Ресепшн",
  Manager: "Менеджер",
  "Awaiting payment": "Төлем күтілуде",
  Confirmed: "Расталды",
  Cancelled: "Бас тартылды",
  Completed: "Аяқталды",
  "Checked in": "Орналасты",
  Pending: "Қаралуда",
  Approved: "Мақұлданды",
  Rejected: "Қабылданбады",
  "Closed — stay already started or completed":
    "Жабылды — тұру басталып кеткен немесе аяқталған",
  Ready: "Дайын",
  Maintenance: "Қызмет көрсетуде",
  Occupied: "Бос емес",
  Vacant: "Бос",
  Active: "Белсенді",

  // Search
  "YOUR NEXT STAY": "КЕЛЕСІ САПАРЫҢЫЗ",
  "Find your perfect stay.": "Өзіңізге лайық нөмірді табыңыз.",
  "Discover a comfortable room for your next visit.":
    "Келесі сапарыңызға жайлы нөмір таңдаңыз.",
  "Room search": "Нөмір іздеу",
  "Check-in": "Келу",
  "Check-out": "Кету",
  "{count} guests": "{count} қонақ",
  "Room type": "Нөмір түрі",
  "All room types": "Барлық нөмір түрлері",
  "Max price (₸/night)": "Ең жоғары баға (₸/түн)",
  "Sort by": "Сұрыптау",
  "Default order": "Әдепкі тәртіп",
  "Price: low to high": "Баға: арзаннан қымбатқа",
  "Price: high to low": "Баға: қымбаттан арзанға",
  "Searching…": "Ізделуде…",
  "Enter a price of 0 KZT or more.": "0 KZT немесе одан жоғары баға енгізіңіз.",
  "Reset filters": "Сүзгілерді тазалау",
  "Available rooms": "Бос нөмірлер",
  "Checking availability…": "Бос нөмірлер тексерілуде…",
  "No rooms available for these dates": "Бұл күндерге бос нөмір жоқ",
  "Try different dates or fewer guests.":
    "Басқа күндерді немесе қонақ санын азайтып көріңіз.",
  "No available rooms match your filters": "Сүзгілерге сай бос нөмір жоқ",
  "up to {count}": "{count} адамға дейін",
  "{type} for up to {count} guests.": "{type} — {count} қонаққа дейін.",
  "View Details": "Толығырақ",
  "/ night": "/ түн",
  "{count} available": "{count} бос",
  "Book room": "Брондау",
  "Room photos unavailable": "Нөмір суреттері қолжетімсіз",
  "{type} — photo {number}": "{type} — {number}-сурет",
  "Previous photo": "Алдыңғы сурет",
  "Next photo": "Келесі сурет",
  "Room facilities": "Нөмірдегі ыңғайлылықтар",
  "Up to {count} guests": "{count} қонаққа дейін",
  "Select room": "Нөмірді таңдау",

  // Booking
  "Booking details": "Брондау мәліметтері",
  "New guest": "Жаңа қонақ",
  "Full name": "Толық аты-жөні",
  Email: "Электрондық пошта",
  "Special request": "Ерекше тілек",
  "Optional · visible to hotel staff":
    "Міндетті емес · қонақ үй қызметкерлеріне көрінеді",
  "e.g. a quiet room": "мысалы, тыныш нөмір",
  "Estimated total for the stay": "Тұрудың болжамды құны",
  "The room is reserved when you book. Continue to demo payment from My bookings.":
    "Нөмір брондаған кезде сақталады. Демо төлемді «Менің брондауларым» бөлімінен жалғастырыңыз.",
  "A physical room is assigned when you confirm.":
    "Нақты нөмір растаған кезде беріледі.",
  "Booking…": "Брондалуда…",
  "Confirm booking": "Брондауды растау",
  "Awaiting payment: {id}": "Төлем күтілуде: {id}",
  "Existing booking found: {id}": "Бұрынғы брондау табылды: {id}",
  "Booking confirmed: {id}": "Брондау расталды: {id}",

  // Bookings list
  "Your bookings": "Сіздің брондауларыңыз",
  "Bookings list": "Брондаулар тізімі",
  "{count} records": "{count} жазба",
  " · Guest contact details are hidden":
    " · Қонақтардың байланыс деректері жасырылған",
  "Arrivals on": "Келу күні",
  "All dates": "Барлық күндер",
  "No bookings yet": "Әзірге брондау жоқ",
  "No arrivals on this date.": "Бұл күнге келу жоқ.",
  "Your bookings will appear here.": "Брондауларыңыз осында көрсетіледі.",
  "Booking {id}": "Брондау {id}",
  "Room № {number}": "№ {number} нөмір",
  Total: "Барлығы",
  "Special request:": "Ерекше тілек:",
  Pay: "Төлеу",
  "Pay now": "Қазір төлеу",
  "Cancellation request:": "Бас тарту сұрауы:",
  "Cancellation request": "Бас тарту сұрауы",
  "Request cancellation": "Бас тартуды сұрау",
  "Booking / room": "Брондау / нөмір",
  Stay: "Тұру",
  Price: "Баға",
  Status: "Күйі",
  Actions: "Әрекеттер",
  "Cancel booking": "Брондаудан бас тарту",
  "Guest checked out; room needs cleaning":
    "Қонақ шықты; нөмірді тазалау керек",
  "Guest checked in": "Қонақ орналастырылды",
  "Check out": "Шығару",
  "Check in": "Орналастыру",
  "Cancellation requested. You can follow the decision in My profile.":
    "Бас тарту сұрауы жіберілді. Шешімді «Менің профилім» бөлімінен көре аласыз.",
  "Your booking stays active while the request is reviewed.":
    "Сұрау қаралып жатқанда брондау белсенді болып қалады.",
  "Sending request…": "Сұрау жіберілуде…",
  "Send request": "Сұрау жіберу",
  "Booking cancelled": "Брондаудан бас тартылды",
  "Cancel booking {id} and release the room?":
    "{id} брондауынан бас тартып, нөмірді босату керек пе?",
  "Booking updated": "Брондау жаңартылды",
  "Physical room": "Нөмір",
  " · maintenance": " · қызмет көрсетуде",
  "The booked rate of {rate} / night is kept. Cancellation and completion are final.":
    "{rate} / түн тарифі сақталады. Бас тарту мен аяқтауды қайтару мүмкін емес.",
  "Save changes": "Өзгерістерді сақтау",

  // Cancellation requests (reception)
  "Refresh requests": "Сұрауларды жаңарту",
  "No requests awaiting review.": "Қаралуды күтіп тұрған сұрау жоқ.",
  Decision: "Шешім",
  Approve: "Мақұлдау",
  Decline: "Қабылдамау",
  "Cancellation approved. Booking cancelled.":
    "Бас тарту мақұлданды. Брондау жойылды.",
  "Request declined. Booking retained.":
    "Сұрау қабылданбады. Брондау сақталды.",

  // Guests and data quality
  "Contact email": "Байланыс поштасы",
  "Data steward can correct this guest for the next 24 hours":
    "Деректер маманы бұл қонақтың деректерін 24 сағат ішінде түзете алады",
  "Permission active": "Рұқсат белсенді",
  "Authorize corrections": "Түзетуге рұқсат беру",
  "Manager permission required": "Менеджердің рұқсаты қажет",
  "View only": "Тек қарау",
  "Edit guest details": "Қонақ деректерін өзгерту",
  "Contact details updated": "Байланыс деректері жаңартылды",
  Name: "Аты",
  "This is the booking contact. The account sign-in email is not changed.":
    "Бұл брондауға арналған байланыс. Тіркелгіге кіру поштасы өзгермейді.",
  "Save corrections": "Түзетулерді сақтау",
  "Duplicate contacts": "Қайталанған байланыстар",
  "Matching emails may need a manual review. Guest records are not merged automatically.":
    "Сәйкес келетін поштаны қолмен тексерген жөн. Қонақ жазбалары автоматты түрде біріктірілмейді.",
  "No duplicate emails": "Қайталанған пошта жоқ",
  "Change log": "Өзгерістер журналы",
  "Last 100 events": "Соңғы 100 оқиға",
  Time: "Уақыты",
  Record: "Жазба",
  Role: "Рөлі",
  "No changes yet": "Әзірге өзгеріс жоқ",

  // Rooms and rates
  "Room types and rates": "Нөмір түрлері мен тарифтер",
  "Rate changes apply to new bookings":
    "Жаңа тарифтер жаңа брондауларға қолданылады",
  "Rate updated": "Тариф жаңартылды",
  "Nightly rate (KZT)": "Бір түннің бағасы (KZT)",
  "Available for booking": "Брондауға қолжетімді",
  "Save rate": "Тарифті сақтау",
  "Physical rooms": "Нөмірлер",
  "{count} rooms": "{count} нөмір",
  Room: "Нөмір",
  Condition: "Жағдайы",
  Action: "Әрекет",
  "Room status updated": "Нөмір күйі жаңартылды",
  "Set maintenance": "Қызмет көрсетуге қою",
  "Set ready": "Дайын деп белгілеу",
  "Room added": "Нөмір қосылды",
  "New room number": "Жаңа нөмірдің нөмірі",
  "Add room": "Нөмір қосу",

  // Housekeeping and staff
  Occupancy: "Толуы",
  Cleaning: "Тазалау",
  "Request failed": "Сұрау орындалмады",
  "Staff email": "Қызметкер поштасы",
  "Initial password": "Бастапқы құпиясөз",
  "Create staff account": "Тіркелгі жасау",
  "Staff account": "Қызметкер тіркелгісі",
  "Account email": "Тіркелгі поштасы",
  "Work shortcuts": "Жылдам әрекеттер",

  // Sign in and accounts
  "Sign in to view or create bookings.":
    "Брондауларды көру немесе жасау үшін кіріңіз.",
  "We’ll email you a link to finish creating your guest account.":
    "Тіркелуді аяқтау үшін поштаңызға сілтеме жібереміз.",
  "Enter your account email to request a password reset.":
    "Құпиясөзді қалпына келтіру үшін тіркелгі поштасын енгізіңіз.",
  "Choose a password for your hotel account.":
    "Қонақ үй тіркелгісіне құпиясөз ойлап табыңыз.",
  Password: "Құпиясөз",
  "New password": "Жаңа құпиясөз",
  "At least 12 characters": "Кемінде 12 таңба",
  "Confirm new password": "Жаңа құпиясөзді қайталаңыз",
  "Send reset link": "Сілтеме жіберу",
  "Forgot password?": "Құпиясөзді ұмыттыңыз ба?",
  "No account? Register": "Тіркелгі жоқ па? Тіркеліңіз",
  "Already registered? Sign in": "Тіркелгенсіз бе? Кіріңіз",
  "Create account": "Тіркелгі жасау",
  "Forgot password": "Құпиясөзді қалпына келтіру",
  "Confirm email and set password": "Поштаны растап, құпиясөз орнатыңыз",
  "Set a new password": "Жаңа құпиясөз орнатыңыз",
  "Signed in successfully": "Сәтті кірдіңіз",
  "The passwords do not match.": "Құпиясөздер сәйкес келмейді.",
  "Email confirmed. You can now sign in.": "Пошта расталды. Енді кіре аласыз.",
  "Password changed. Sign in with your new password.":
    "Құпиясөз өзгертілді. Жаңа құпиясөзбен кіріңіз.",
  "If this address is available for registration, check your email to confirm it and set a password. To request another link, register again after one minute.":
    "Егер бұл мекенжаймен тіркелуге болатын болса, оны растап, құпиясөз орнату үшін поштаңызды тексеріңіз. Жаңа сілтеме алу үшін бір минуттан кейін қайта тіркеліңіз.",
  "If this address has an active account, check your email for a password reset link.":
    "Егер бұл мекенжайға тіркелгі ашылған болса, құпиясөзді қалпына келтіру сілтемесін поштаңыздан қараңыз.",
  "Check your account email for a password change link.":
    "Құпиясөзді өзгерту сілтемесін тіркелгі поштасынан қараңыз.",
  "Email me a password change link": "Құпиясөзді өзгерту сілтемесін жіберу",
  "Connection error": "Байланыс қатесі",
  "Cannot connect to the server. Make sure the database is running.":
    "Серверге қосылу мүмкін емес. Дерекқордың іске қосылғанын тексеріңіз.",

  // Guest profile
  "Could not load your guest details.": "Деректеріңізді жүктеу мүмкін болмады.",
  "Could not save your profile.": "Профильді сақтау мүмкін болмады.",
  "Your guest account": "Қонақ тіркелгіңіз",
  "Manage your details and stays": "Деректеріңіз бен сапарларыңызды басқарыңыз",
  "Personal details": "Жеке деректер",
  "Profile saved": "Профиль сақталды",
  "Saved name": "Сақталған аты",
  "Loading profile…": "Профиль жүктелуде…",
  "First name": "Аты",
  "Last name": "Тегі",
  Country: "Елі",
  Phone: "Телефон",
  "Use + and the country code, e.g. +7 701 123 45 67.":
    "+ белгісі мен ел кодын жазыңыз, мысалы +7 701 123 45 67.",
  "Guest details are unavailable.": "Қонақ деректері қолжетімсіз.",
  "Saving…": "Сақталуда…",
  "Save details": "Деректерді сақтау",
  "Current stay": "Қазіргі тұру",
  "Booking status": "Брондау күйі",
  "Room number": "Нөмір",
  Floor: "Қабат",
  "Upcoming stay": "Алдағы тұру",
  "Loading your bookings…": "Брондауларыңыз жүктелуде…",
  "Could not load your bookings.": "Брондауларыңызды жүктеу мүмкін болмады.",
  "View my bookings": "Менің брондауларым",
  "No upcoming stays.": "Алдағы тұру жоқ.",
  "Booking history": "Брондау тарихы",
  "Loading booking history…": "Брондау тарихы жүктелуде…",
  "Could not load your booking history.":
    "Брондау тарихын жүктеу мүмкін болмады.",
  "No past or cancelled bookings.": "Өткен немесе бас тартылған брондау жоқ.",

  // Demo payment
  Payment: "Төлем",
  "Demo QR": "Демо QR-код",
  "Card information · Demo only": "Карта деректері · Тек демо",
  "Cardholder name": "Карта иесінің аты",
  "Demo Customer": "Демо Клиент",
  "Card number": "Карта нөмірі",
  "Use the demo number 0000 0000 0000 0000":
    "0000 0000 0000 0000 демо нөмірін пайдаланыңыз",
  "Expiry date": "Жарамдылық мерзімі",
  "Enter a future date in MM/YY format":
    "Келешек күнді MM/YY пішімінде енгізіңіз",
  "Enter a three-digit demo CVV": "Үш таңбалы демо CVV енгізіңіз",
  "Could not load the existing payment. You can retry by selecting a method.":
    "Ағымдағы төлемді жүктеу мүмкін болмады. Қайталау үшін төлем тәсілін таңдаңыз.",
  "Could not start payment.": "Төлемді бастау мүмкін болмады.",
  "Loading payment…": "Төлем жүктелуде…",
  "Kaspi QR · Demo QR": "Kaspi QR · Демо QR",
  "This demo leaves the booking and payment pending. No money is collected.":
    "Демо режимде брондау мен төлем күту күйінде қалады. Ақша алынбайды.",
  "This payment is no longer pending.": "Бұл төлем енді күтілмейді.",
  "Payment ID": "Төлем ID",
  "Back to bookings": "Брондауларға оралу",
  "Payment method": "Төлем тәсілі",
  Card: "Карта",
  "Use the sample values shown in the form. Only the demo card number is accepted.":
    "Пішіндегі үлгі мәндерді пайдаланыңыз. Тек демо карта нөмірі қабылданады.",
  "Demo payment. No money is collected.": "Демо төлем. Ақша алынбайды.",
  "Starting payment…": "Төлем басталуда…",
  "Confirm payment": "Төлемді растау",

  // Server messages
  "Invalid JSON body": "Сұрау дұрыс емес",
  "Too many attempts. Please try again in 15 minutes":
    "Әрекет тым көп. 15 минуттан кейін қайталаңыз",
  "Incorrect email or password": "Пошта немесе құпиясөз қате",
  "Confirm your account using the registration email":
    "Тіркелу хатындағы сілтеме арқылы тіркелгіні растаңыз",
  "Guest not found": "Қонақ табылмады",
  "Booking not found": "Брондау табылмады",
  "This stay can no longer be cancelled":
    "Бұл тұрудан енді бас тарту мүмкін емес",
  "This request has already been reviewed": "Бұл сұрау қаралып қойған",
  "No pending request for this booking":
    "Бұл брондау бойынша қаралатын сұрау жоқ",
  "Awaiting-payment bookings can only be cancelled":
    "Төленбеген брондаудан тек бас тартуға болады",
  "Only confirmed bookings can be changed":
    "Тек расталған брондауды өзгертуге болады",
  "Use check-out for an occupied stay":
    "Қазіргі тұру үшін шығаруды пайдаланыңыз",
  "A stay can be completed on or after the check-out date":
    "Тұруды кету күні немесе одан кейін аяқтауға болады",
  "Room not found": "Нөмір табылмады",
  "Room is under maintenance": "Нөмір қызмет көрсетуде",
  "You can only move a booking within the same room type":
    "Брондауды тек сол түрдегі нөмірге ауыстыруға болады",
  "Manager authorization is required to correct this guest":
    "Бұл қонақтың деректерін түзету үшін менеджердің рұқсаты қажет",
  "Move or cancel the room bookings before setting maintenance":
    "Қызмет көрсетуге қоймас бұрын нөмір брондауларын ауыстырыңыз немесе бас тартыңыз",
  "Not found": "Табылмады",
  "Please check the form fields": "Пішін өрістерін тексеріңіз",
  "This room is already booked for these dates":
    "Бұл нөмір осы күндерге брондалған",
  "A record with these details already exists":
    "Мұндай деректері бар жазба бұрыннан бар",
  "A related record is missing or still in use":
    "Байланысты жазба жоқ немесе әлі пайдаланылуда",
  "The data changed during this request. Please try again":
    "Сұрау кезінде деректер өзгерді. Қайталап көріңіз",
  "Service temporarily unavailable": "Қызмет уақытша қолжетімсіз",
  "Permission denied: cannot create bookings":
    "Рұқсат жоқ: брондау жасау мүмкін емес",
  "Guest profile is required": "Қонақ профилі қажет",
  "This request key was already used with different details":
    "Бұл сұрау басқа деректермен жіберіліп қойған",
  "Room type is inactive or has insufficient capacity":
    "Нөмір түрі қолжетімсіз немесе сыйымдылығы жеткіліксіз",
  "Enter the guest name and email": "Қонақтың аты мен поштасын енгізіңіз",
  "No rooms available. Refresh the search or choose different dates":
    "Бос нөмір жоқ. Іздеуді жаңартыңыз немесе басқа күндерді таңдаңыз",
  "Permission denied": "Рұқсат жоқ",
  "Booking is not awaiting payment": "Брондау төлемді күтіп тұрған жоқ",
  "Payment not found": "Төлем табылмады",
  "Check-out must be after check-in":
    "Кету күні келу күнінен кейін болуы керек",
  "Check-in cannot be in the past": "Келу күні өткен күн болмауы керек",
  "Account not found": "Тіркелгі табылмады",
  "Only staff accounts can be changed here":
    "Мұнда тек қызметкер тіркелгілерін өзгертуге болады",
  "Room status changed. Refresh and try again":
    "Нөмір күйі өзгерді. Бетті жаңартып, қайталаңыз",
  "Booking is no longer active": "Брондау енді белсенді емес",
  "Guest is already checked in": "Қонақ орналастырылып қойған",
  "Check-in is only available during the booked stay":
    "Орналастыру тек брондалған күндері мүмкін",
  "Room must be ready and clean": "Нөмір дайын және таза болуы керек",
  "Room is still occupied": "Нөмір әлі бос емес",
  "Guest has not checked in": "Қонақ әлі орналаспаған",
  "Please sign in": "Кіріңіз",
  "Please sign in again": "Қайта кіріңіз",
  "Request origin is not allowed": "Бұл мекенжайдан сұрау жіберуге рұқсат жоқ",
  "Email delivery is temporarily unavailable. Please try again later.":
    "Хат жіберу уақытша қолжетімсіз. Кейінірек қайталаңыз.",
  "This link is invalid or expired. Please request a new email.":
    "Сілтеме жарамсыз немесе мерзімі өткен. Жаңа хат сұратыңыз.",
};
