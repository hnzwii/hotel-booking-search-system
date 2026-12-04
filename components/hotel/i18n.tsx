"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Language = "en" | "ru" | "kk";

const localeByLanguage: Record<Language, string> = {
  en: "en-GB",
  ru: "ru-KZ",
  kk: "kk-KZ",
};

const translations: Record<Exclude<Language, "en">, Record<string, string>> = {
  ru: {
    "Choose language": "Выбрать язык",
    "Financial dashboard": "Финансовая панель",
    "Cancellation requests": "Запросы на отмену",
    "Staff accounts": "Учётные записи сотрудников",
    Housekeeping: "Уборка номеров",
    "Find a room": "Найти номер",
    Bookings: "Бронирования",
    Guests: "Гости",
    "Room inventory": "Номерной фонд",
    "Data quality": "Качество данных",
    "My profile": "Мой профиль",
    "Review room occupancy, booking value and payment status.":
      "Просмотр загрузки номеров, стоимости бронирований и статусов оплаты.",
    "Review guest requests to cancel a booking.":
      "Рассмотрение запросов гостей на отмену бронирования.",
    "Create staff accounts, assign roles and manage access.":
      "Создание учётных записей сотрудников, назначение ролей и управление доступом.",
    "Track room cleaning and readiness for arrival.":
      "Контроль уборки и готовности номеров к заезду.",
    "Select dates and the number of guests.":
      "Выберите даты и количество гостей.",
    "View bookings and filter arrivals by date.":
      "Просмотр бронирований и фильтр заездов по дате.",
    "View and update guest contact details.":
      "Просмотр и изменение контактных данных гостей.",
    "Manage physical rooms and room type rates.":
      "Управление номерами и тарифами категорий.",
    "Check duplicate contacts and review changes.":
      "Проверка дублирующихся контактов и истории изменений.",
    "Sign in": "Войти",
    "Create account": "Создать аккаунт",
    "Forgot password": "Забыли пароль",
    "Confirm email and set password": "Подтвердить почту и задать пароль",
    "Set a new password": "Задать новый пароль",
    "Staff area": "Раздел сотрудников",
    "Room booking": "Бронирование номеров",
    "Main navigation": "Главная навигация",
    "Sign out": "Выйти",
    "Room search": "Поиск номеров",
    "Check-in": "Заезд",
    "Check-out": "Выезд",
    "Room type": "Тип номера",
    "All room types": "Все типы номеров",
    "Max price (₸/night)": "Макс. цена (₸/ночь)",
    "Sort by": "Сортировать",
    "Default order": "По умолчанию",
    "Price: low to high": "Сначала дешевле",
    "Price: high to low": "Сначала дороже",
    "Searching…": "Поиск…",
    "Search rooms": "Найти номера",
    "Enter a price of 0 KZT or more.": "Введите цену от 0 ₸.",
    "Reset filters": "Сбросить фильтры",
    "Available rooms": "Доступные номера",
    "Checking availability…": "Проверяем наличие…",
    "No rooms available for these dates": "На эти даты нет свободных номеров",
    "Try different dates or fewer guests.":
      "Попробуйте другие даты или уменьшите число гостей.",
    "No available rooms match your filters":
      "Нет свободных номеров, подходящих под фильтры",
    "View Details": "Подробнее",
    Select: "Выбрать",
    "Select room": "Выбрать номер",
    Available: "Доступно",
    available: "свободно",
    "/ night": "/ ночь",
    guests: "гостей",
    guest: "гость",
    From: "С",
    To: "По",
    "Apply period": "Применить период",
    "This period applies to the four summary cards and charts; room performance is current, the payments table shows the latest records, and the monthly table shows the last 12 months.":
      "Период применяется к сводным показателям и графикам. Данные по номерам актуальны на сегодня, таблица платежей показывает последние записи, а помесячная таблица — последние 12 месяцев.",
    "Confirmed receipts": "Получено оплат",
    "Expected payments": "Ожидаемые платежи",
    Cancellations: "Отмены",
    "Value of active bookings": "Сумма активных бронирований",
    "Current occupancy": "Текущая занятость",
    "No rooms configured": "Номера не настроены",
    "of rooms occupied": "номеров занято",
    "Pending or confirmed": "Ожидают оплаты или подтверждены",
    "Today’s arrivals / departures": "Заезды / выезды сегодня",
    "Confirmed stays": "Подтверждённые проживания",
    "Rooms under maintenance": "Номера на обслуживании",
    "operational rooms": "рабочих номеров",
    "Room category performance": "Показатели по категориям номеров",
    "Refresh dashboard": "Обновить панель",
    "Room category": "Категория номера",
    "Total rooms": "Всего номеров",
    Occupied: "Занято",
    Occupancy: "Загрузка",
    Maintenance: "Обслуживание",
    "Active bookings": "Активные бронирования",
    "Booked nights": "Ночи по бронированиям",
    "Average active rate / night": "Средний тариф за ночь",
    "Booking value": "Сумма бронирований",
    "No room categories configured.": "Категории номеров не настроены.",
    "Recent payments": "Последние платежи",
    "Latest 25 records": "Последние 25 записей",
    Date: "Дата",
    "Booking / room": "Бронирование / номер",
    Guest: "Гость",
    Method: "Способ",
    Status: "Статус",
    Amount: "Сумма",
    "No payment records yet.": "Платежей пока нет.",
    "Monthly bookings and payments": "Бронирования и платежи по месяцам",
    "Last 12 months": "Последние 12 месяцев",
    Month: "Месяц",
    Cancelled: "Отменено",
    Paid: "Оплачено",
    "Awaiting payment": "Ожидает оплаты",
    "Payments are simulated in this demo; no money is collected. Pending amounts are not counted as collected revenue.":
      "Платежи в демонстрационной версии симулируются: деньги не списываются. Ожидаемые платежи не входят в полученную выручку.",
    "Paid receipts and forecast": "Полученные оплаты и прогноз",
    "Paid receipts by room type": "Оплаты по типам номеров",
    "Bookings by status": "Бронирования по статусам",
    "Actual receipts": "Фактические оплаты",
    Forecast: "Прогноз",
    "No room types available.": "Нет доступных типов номеров.",
    "All bookings created in the selected period.":
      "Все бронирования, созданные за выбранный период.",
    "Refresh requests": "Обновить запросы",
    "No requests awaiting review.": "Нет запросов на рассмотрении.",
    Decision: "Решение",
    Approve: "Одобрить",
    Decline: "Отклонить",
    "Your bookings": "Мои бронирования",
    "Bookings list": "Список бронирований",
    records: "записей",
    "Guest contact details are hidden": "Контактные данные гостей скрыты",
    "Arrivals on": "Заезды на дату",
    "All dates": "Все даты",
    "No bookings yet": "Бронирований пока нет",
    "No arrivals on this date.": "На эту дату заездов нет.",
    "Your bookings will appear here.": "Здесь появятся ваши бронирования.",
    Stay: "Проживание",
    Price: "Цена",
    "Special request": "Особое пожелание",
    Actions: "Действия",
    Reception: "Ресепшен",
    "Cancellation:": "Отмена:",
    Pay: "Оплатить",
    "Request cancellation": "Запросить отмену",
    "Cancel booking": "Отменить бронирование",
    Edit: "Изменить",
    "Check out": "Оформить выезд",
    "Check in": "Оформить заезд",
    "Contact email": "Контактная почта",
    ID: "ID",
    "Permission active": "Разрешение активно",
    "Authorize corrections": "Разрешить исправления",
    "Manager permission required": "Требуется разрешение менеджера",
    "View only": "Только просмотр",
    "Room types and rates": "Типы номеров и тарифы",
    "Rate changes apply to new bookings":
      "Новые тарифы применяются к новым бронированиям",
    "Up to": "До",
    "Nightly rate (KZT)": "Тариф за ночь (₸)",
    "Available for booking": "Доступен для бронирования",
    "Save rate": "Сохранить тариф",
    "Physical rooms": "Физические номера",
    Condition: "Состояние",
    Action: "Действие",
    Ready: "Готов",
    "Set maintenance": "Отправить на обслуживание",
    "Set ready": "Отметить готовым",
    "Room status updated": "Статус номера обновлён",
    "New room number": "Номер нового номера",
    "Add room": "Добавить номер",
    "Duplicate contacts": "Дублирующиеся контакты",
    "Matching emails may need a manual review. Guest records are not merged automatically.":
      "Совпадающие адреса почты требуют ручной проверки. Записи гостей не объединяются автоматически.",
    "No duplicate emails": "Дублирующихся адресов нет",
    "Change log": "Журнал изменений",
    "Last 100 events": "Последние 100 событий",
    Time: "Время",
    Record: "Запись",
    "No changes yet": "Изменений пока нет",
    "Account email": "Почта аккаунта",
    Role: "Роль",
    "Email me a password change link": "Отправить ссылку для смены пароля",
    "Personal details": "Личные данные",
    "Could not load your guest details.": "Не удалось загрузить данные гостя.",
    "Loading profile…": "Загрузка профиля…",
    "Profile saved": "Профиль сохранён",
    "Full name": "Полное имя",
    "Not provided": "Не указано",
    "Save name": "Сохранить имя",
    "Upcoming stay": "Предстоящее проживание",
    "Could not load your bookings.": "Не удалось загрузить бронирования.",
    "Could not refresh your bookings. Showing the last loaded data.":
      "Не удалось обновить бронирования. Показаны последние загруженные данные.",
    "View my bookings": "Мои бронирования",
    "No upcoming stays.": "Нет предстоящих проживаний.",
    "No current stays.": "Сейчас нет активных проживаний.",
    "Cancellation approved. Booking cancelled.":
      "Отмена одобрена. Бронирование отменено.",
    "Request declined. Booking retained.":
      "Запрос отклонён. Бронирование сохранено.",
    "The passwords do not match.": "Пароли не совпадают.",
    "Email confirmed. You can now sign in.":
      "Почта подтверждена. Теперь можно войти.",
    "Password changed. Sign in with your new password.":
      "Пароль изменён. Войдите с новым паролем.",
    "Signed in successfully": "Вход выполнен",
    "Cannot connect to the server. Make sure the database is running.":
      "Не удалось подключиться к серверу. Проверьте, запущена ли база данных.",
    "Connection error": "Ошибка подключения",
    "Check your account email for a password change link.":
      "Проверьте почту аккаунта: ссылка для смены пароля отправлена.",
    "Create staff account": "Создать аккаунт сотрудника",
    "Staff email": "Почта сотрудника",
    "Initial password": "Начальный пароль",
    Administrator: "Администратор",
    Manager: "Менеджер",
    Active: "Активен",
    Save: "Сохранить",
    Room: "Номер",
    Cleaning: "Уборка",
    "Start cleaning": "Начать уборку",
    "Finish cleaning": "Завершить уборку",
    "Mark dirty": "Отметить грязным",
    Vacant: "Свободен",
    dirty: "грязный",
    cleaning: "убирается",
    clean: "чистый",
    "Guest details are unavailable.": "Данные гостя недоступны.",
    Payment: "Оплата",
    Booking: "Бронирование",
    "Loading payment…": "Загрузка платежа…",
    "This demo leaves the booking and payment pending. No money is collected.":
      "В демонстрации бронирование и платёж останутся ожидающими. Деньги не списываются.",
    "This payment is no longer pending.":
      "Этот платёж больше не ожидает оплаты.",
    "Payment ID": "ID платежа",
    "Back to bookings": "Вернуться к бронированиям",
    "Payment method": "Способ оплаты",
    "Card information · Demo only": "Данные карты · только демо",
    "Cardholder name": "Имя владельца карты",
    "Card number": "Номер карты",
    "Expiry date": "Срок действия",
    "Enter a future date in MM/YY format":
      "Введите будущую дату в формате ММ/ГГ",
    "Enter a three-digit demo CVV": "Введите демо-CVV из трёх цифр",
    "Use the demo number 0000 0000 0000 0000":
      "Используйте демо-номер 0000 0000 0000 0000",
    "Use the sample values shown in the form. Only the demo card number is accepted.":
      "Используйте примеры из формы. Принимается только демо-номер карты.",
    "Demo payment. No money is collected.":
      "Демо-платёж. Деньги не списываются.",
    "Starting payment…": "Запуск оплаты…",
    "Confirm payment": "Подтвердить оплату",
    Continue: "Продолжить",
    "Could not load the existing payment. You can retry by selecting a method.":
      "Не удалось загрузить платёж. Попробуйте выбрать способ оплаты ещё раз.",
    "Could not start payment.": "Не удалось начать оплату.",
    "Payment status: paid; grouped by payment date.":
      "Оплаченные платежи сгруппированы по дате оплаты.",
    "Receipts by room type": "Оплаты по типам номеров",
    paid: "оплачено",
    pending: "ожидает оплаты",
    confirmed: "подтверждено",
    cancelled: "отменено",
    completed: "завершено",
    "Select language": "Выбрать язык",
    English: "Английский",
    Russian: "Русский",
    Kazakh: "Казахский",
    "All pending and confirmed bookings":
      "Все бронирования, ожидающие оплаты или подтверждённые",
    "All statuses; created in selected period":
      "Все статусы; созданы за выбранный период",
    "At least 12 characters": "Не менее 12 символов",
    "BIS project · Hotel Booking System":
      "Проект BIS · Система бронирования отеля",
    "Bookings and payment records are grouped by their creation month.":
      "Бронирования и платежи сгруппированы по месяцу создания.",
    "Confirm new password": "Подтвердите новый пароль",
    "Currently cancelled bookings created in this period":
      "Бронирования, отменённые сейчас и созданные за этот период",
    "Estimated total for the stay": "Расчётная стоимость проживания",
    "Forecast for": "Прогноз на",
    "Forecast unavailable: at least 3 periods with paid transactions in the selected range are needed.":
      "Прогноз недоступен: в выбранном периоде нужны оплаты минимум за 3 периода.",
    "Inclusive hotel-local dates (": "Даты по времени отеля (",
    "Kaspi QR · Demo QR": "Kaspi QR · демо-код",
    "Optional · visible to hotel staff":
      "Необязательно · видно сотрудникам отеля",
    "Payment status: paid; created in selected period":
      "Статус платежа: оплачен; создан за выбранный период",
    "Payment status: paid; grouped by": "Оплаченные платежи сгруппированы",
    "Payment status: pending; created in selected period":
      "Статус платежа: ожидает оплаты; создан за выбранный период",
    "Physical room": "Физический номер",
    "Room facilities": "Удобства номера",
    "Save changes": "Сохранить изменения",
    "Save corrections": "Сохранить исправления",
    "The booked rate of": "Согласованный тариф",
    "This is the booking contact. The account sign-in email is not changed.":
      "Это контакт для бронирования. Почта для входа в аккаунт не меняется.",
    "and release the room?": "и освободить номер?",
    "buckets in this range; at least 3 buckets with paid transactions are required.":
      "интервалов в этом диапазоне; нужны минимум 3 интервала с оплатами.",
    "guests ·": "гостей ·",
    "period starting": "период с",
    rooms: "номеров",
    "up to": "до",
    "using payment date.": "по дате оплаты.",
    "· Room": "· Номер",
    "). Money is grouped by payment creation date; booking counts by booking creation date. Cancellations count bookings currently marked cancelled, not cancellations made during the period.":
      "). Денежные суммы группируются по дате создания платежа, а бронирования — по дате их создания. Отмены учитывают бронирования, помеченные отменёнными сейчас, а не отмены, совершённые в выбранный период.",
    ". Calculated as the arithmetic mean of the last":
      ". Рассчитано как среднее арифметическое последних",
    "/ night is kept. Cancellation and completion are final.":
      "/ ночь сохраняется. Отмена и завершение необратимы.",
    "Booking details": "Детали бронирования",
    "Demo QR": "Демо QR-код",
    "Edit guest details": "Изменить данные гостя",
    Email: "Электронная почта",
    "Forgot password?": "Забыли пароль?",
    "Loading…": "Загрузка…",
    Name: "Имя",
    "New guest": "Новый гость",
    "Next photo": "Следующее фото",
    "Previous photo": "Предыдущее фото",
    Close: "Закрыть",
    "Connecting…": "Подключение…",
    "Existing booking found": "Найдено существующее бронирование",
    "Checked in": "Зарегистрирован заезд",
    "Booking {id}": "Бронирование {id}",
    "{roomType} — photo {number}": "{roomType} — фото {number}",
    "{roomType} for up to {count} guests.":
      "{roomType} вместимостью до {count} гостей.",
    "The room is reserved when you book. Continue to demo payment from My bookings.":
      "Номер резервируется при бронировании. Перейдите к демо-оплате в разделе «Мои бронирования».",
    "A physical room is assigned when you confirm.":
      "Физический номер назначается при подтверждении.",
    "Cancellation requested. You can follow the decision in My profile.":
      "Запрос на отмену отправлен. Решение можно отслеживать в профиле.",
    "Booking cancelled": "Бронирование отменено",
    "Booking…": "Бронирование…",
    "Book room": "Забронировать номер",
    "Confirm booking": "Подтвердить бронирование",
    "Hotel Booking System": "Система бронирования отеля",
    "Saving…": "Сохранение…",
    "e.g. 302": "например, 302",
    "e.g. a quiet room": "например, тихий номер",
    "YOUR NEXT STAY": "ВАШЕ СЛЕДУЮЩЕЕ ПРОЖИВАНИЕ",
    "Find your perfect stay.": "Найдите идеальный номер.",
    "Discover a comfortable room for your next visit.":
      "Подберите комфортный номер для следующей поездки.",
    "Comfort in every stay": "Уют в каждой поездке",
    "Room photos unavailable": "Фотографии номера недоступны",
    "Staff account": "Учётная запись сотрудника",
    "Work shortcuts": "Быстрые действия",
    "Your guest account": "Ваша учётная запись гостя",
    "Manage your details and stays": "Управляйте данными и бронированиями",
    "First name": "Имя",
    "Last name": "Фамилия",
    Country: "Страна",
    Phone: "Телефон",
    "Use + and the country code, e.g. +7 701 123 45 67.":
      "Укажите + и код страны, например +7 701 123 45 67.",
    "Saved name": "Сохранённое имя",
    "Save details": "Сохранить данные",
    "Current stay": "Текущее проживание",
    "Booking status": "Статус бронирования",
    "Room number": "Номер комнаты",
    Floor: "Этаж",
    "Cancellation request": "Запрос на отмену",
    "Booking history": "История бронирований",
    "Loading your bookings…": "Загрузка бронирований…",
    "Loading booking history…": "Загрузка истории бронирований…",
    "Could not load your booking history.":
      "Не удалось загрузить историю бронирований.",
    "No past or cancelled bookings.":
      "Нет прошлых или отменённых бронирований.",
    "Cancellation request:": "Запрос на отмену:",
    "Your booking stays active while the request is reviewed.":
      "Бронирование остаётся активным, пока рассматривается запрос.",
    "Sending request…": "Отправка запроса…",
    "Send request": "Отправить запрос",
    "Special request:": "Особое пожелание:",
    Total: "Итого",
    "Pay now": "Оплатить",
    "Not available": "Недоступно",
    Pending: "Ожидает рассмотрения",
    Rejected: "Отклонено",
    None: "Нет",
    "Paid receipts by": "Полученные оплаты за",
    day: "день",
    week: "неделю",
    "No account? Register": "Нет аккаунта? Зарегистрируйтесь",
    "Already registered? Sign in": "Уже зарегистрированы? Войдите",
    Password: "Пароль",
    "New password": "Новый пароль",
    "Please wait…": "Подождите…",
    "Send reset link": "Отправить ссылку для сброса",
    "Sign in to view or create bookings.":
      "Войдите, чтобы просматривать или создавать бронирования.",
    "We’ll email you a link to finish creating your guest account.":
      "Мы отправим вам ссылку для завершения регистрации гостевого аккаунта.",
    "Enter your account email to request a password reset.":
      "Введите почту аккаунта, чтобы запросить сброс пароля.",
    "Choose a password for your hotel account.":
      "Придумайте пароль для аккаунта отеля.",
    "If this address is available for registration, check your email to confirm it and set a password. To request another link, register again after one minute.":
      "Если этот адрес можно использовать для регистрации, проверьте почту: там будет ссылка для подтверждения и создания пароля. Чтобы запросить новую ссылку, зарегистрируйтесь повторно через минуту.",
    "If this address has an active account, check your email for a password reset link.":
      "Если для этого адреса есть активный аккаунт, проверьте почту: там будет ссылка для сброса пароля.",
    "Booking updated": "Бронирование обновлено",
    "Booking confirmed": "Бронирование подтверждено",
    "Rate updated": "Тариф обновлён",
    "Room added": "Номер добавлен",
    "Guest checked out; room needs cleaning":
      "Гость выехал; номер нужно убрать",
    "Guest checked in": "Гость заселился",
    "Contact details updated": "Контактные данные обновлены",
    "Data steward can correct this guest for the next 24 hours":
      "Специалист по данным может исправлять сведения об этом госте в течение следующих 24 часов",
    "The period start must not be after its end.":
      "Начало периода не может быть позже его окончания.",
    "Could not save your profile.": "Не удалось сохранить профиль.",
    "Request failed": "Запрос не выполнен",
    "Enter an expiry date that has not passed.":
      "Введите срок действия карты, который ещё не истёк.",
    "Paid receipts by day": "Полученные оплаты за день",
    "Paid receipts by week": "Полученные оплаты за неделю",
    "Paid receipts by month": "Полученные оплаты за месяц",
    "Paid receipts by year": "Полученные оплаты за год",
    "Demo Customer": "Демо-покупатель",
    Card: "Карта",
    "Kaspi QR": "Kaspi QR",
    Confirmed: "Подтверждено",
    Completed: "Завершено",
    "Awaiting review": "Ожидает рассмотрения",
    Approved: "Одобрено",
    Declined: "Отклонено",
    "Closed — stay already started or completed":
      "Закрыто — проживание уже началось или завершилось",
    ready: "готов",
    maintenance: "обслуживание",
  },
  kk: {
    "Choose language": "Тілді таңдау",
    "Financial dashboard": "Қаржы панелі",
    "Cancellation requests": "Бас тарту өтінімдері",
    "Staff accounts": "Қызметкерлер тіркелгілері",
    Housekeeping: "Бөлме тазалығы",
    "Find a room": "Бөлме табу",
    Bookings: "Брондаулар",
    Guests: "Қонақтар",
    "Room inventory": "Бөлмелер қоры",
    "Data quality": "Деректер сапасы",
    "My profile": "Менің профилім",
    "Review room occupancy, booking value and payment status.":
      "Бөлмелердің жүктемесін, брондау құнын және төлем күйін қарау.",
    "Review guest requests to cancel a booking.":
      "Қонақтардың брондаудан бас тарту өтінімдерін қарау.",
    "Create staff accounts, assign roles and manage access.":
      "Қызметкер тіркелгілерін жасау, рөлдерді тағайындау және қолжетімділікті басқару.",
    "Track room cleaning and readiness for arrival.":
      "Бөлмелердің тазалығы мен қонақтарды қабылдауға дайындығын бақылау.",
    "Select dates and the number of guests.":
      "Күндерді және қонақтар санын таңдаңыз.",
    "View bookings and filter arrivals by date.":
      "Брондауларды қарап, келу күнін сүзгілеу.",
    "View and update guest contact details.":
      "Қонақтардың байланыс деректерін қарау және жаңарту.",
    "Manage physical rooms and room type rates.":
      "Бөлмелер мен бөлме түрлерінің тарифтерін басқару.",
    "Check duplicate contacts and review changes.":
      "Қайталанатын байланыстарды тексеріп, өзгерістерді қарау.",
    "Sign in": "Кіру",
    "Create account": "Тіркелгі жасау",
    "Forgot password": "Құпиясөзді ұмыттыңыз ба",
    "Confirm email and set password":
      "Электрондық поштаны растау және құпиясөз орнату",
    "Set a new password": "Жаңа құпиясөз орнату",
    "Staff area": "Қызметкерлер бөлімі",
    "Room booking": "Бөлме брондау",
    "Main navigation": "Негізгі навигация",
    "Sign out": "Шығу",
    "Room search": "Бөлме іздеу",
    "Check-in": "Келу",
    "Check-out": "Кету",
    "Room type": "Бөлме түрі",
    "All room types": "Барлық бөлме түрлері",
    "Max price (₸/night)": "Ең жоғары баға (₸/түн)",
    "Sort by": "Сұрыптау",
    "Default order": "Әдепкі рет",
    "Price: low to high": "Бағасы өсу ретімен",
    "Price: high to low": "Бағасы кему ретімен",
    "Searching…": "Іздеу…",
    "Search rooms": "Бөлмелерді іздеу",
    "Enter a price of 0 KZT or more.":
      "Бағаны 0 ₸ немесе одан жоғары енгізіңіз.",
    "Reset filters": "Сүзгілерді тазалау",
    "Available rooms": "Қолжетімді бөлмелер",
    "Checking availability…": "Қолжетімділікті тексеру…",
    "No rooms available for these dates": "Бұл күндері бос бөлмелер жоқ",
    "Try different dates or fewer guests.":
      "Басқа күндерді немесе қонақтар санын азайтып көріңіз.",
    "No available rooms match your filters": "Сүзгілерге сай бос бөлмелер жоқ",
    "View Details": "Толығырақ",
    Select: "Таңдау",
    "Select room": "Бөлмені таңдау",
    Available: "Қолжетімді",
    available: "бос",
    "/ night": "/ түн",
    guests: "қонақ",
    guest: "қонақ",
    From: "Бастап",
    To: "Дейін",
    "Apply period": "Кезеңді қолдану",
    "This period applies to the four summary cards and charts; room performance is current, the payments table shows the latest records, and the monthly table shows the last 12 months.":
      "Бұл кезең жиынтық көрсеткіштер мен диаграммаларға қолданылады. Бөлме деректері ағымдағы, төлемдер кестесі соңғы жазбаларды, ал айлық кесте соңғы 12 айды көрсетеді.",
    "Confirmed receipts": "Түскен төлемдер",
    "Expected payments": "Күтілетін төлемдер",
    Cancellations: "Бас тартулар",
    "Value of active bookings": "Белсенді брондаулар сомасы",
    "Current occupancy": "Ағымдағы жүктеме",
    "No rooms configured": "Бөлмелер бапталмаған",
    "of rooms occupied": "бөлме бос емес",
    "Active bookings": "Белсенді брондаулар",
    "Pending or confirmed": "Күтілуде немесе расталған",
    "Today’s arrivals / departures": "Бүгінгі келу / кету",
    "Confirmed stays": "Расталған тұрулар",
    "Rooms under maintenance": "Жөндеудегі бөлмелер",
    "operational rooms": "жұмыс істейтін бөлме",
    "Room category performance": "Бөлме санаттарының көрсеткіштері",
    "Refresh dashboard": "Панельді жаңарту",
    "Room category": "Бөлме санаты",
    "Total rooms": "Бөлмелер саны",
    Occupied: "Бос емес",
    Occupancy: "Жүктеме",
    Maintenance: "Жөндеу",
    "Booked nights": "Брондалған түндер",
    "Average active rate / night": "Орташа түндік тариф",
    "Booking value": "Брондау сомасы",
    "No room categories configured.": "Бөлме санаттары бапталмаған.",
    "Recent payments": "Соңғы төлемдер",
    "Latest 25 records": "Соңғы 25 жазба",
    Date: "Күні",
    "Booking / room": "Брондау / бөлме",
    Guest: "Қонақ",
    Method: "Әдісі",
    Status: "Күйі",
    Amount: "Сома",
    "No payment records yet.": "Әзірше төлем жазбалары жоқ.",
    "Monthly bookings and payments": "Айлар бойынша брондаулар мен төлемдер",
    "Last 12 months": "Соңғы 12 ай",
    Month: "Ай",
    Cancelled: "Бас тартылды",
    Paid: "Төленді",
    "Awaiting payment": "Төлем күтілуде",
    "Payments are simulated in this demo; no money is collected. Pending amounts are not counted as collected revenue.":
      "Бұл демода төлемдер модельденеді, ақша алынбайды. Күтілген сомалар түскен табысқа қосылмайды.",
    "Paid receipts and forecast": "Түскен төлемдер және болжам",
    "Paid receipts by room type": "Бөлме түрлері бойынша төлемдер",
    "Bookings by status": "Күйі бойынша брондаулар",
    "Actual receipts": "Нақты төлемдер",
    Forecast: "Болжам",
    "No room types available.": "Қолжетімді бөлме түрлері жоқ.",
    "All bookings created in the selected period.":
      "Таңдалған кезеңде жасалған барлық брондаулар.",
    "Refresh requests": "Өтінімдерді жаңарту",
    "No requests awaiting review.": "Қарауды күтіп тұрған өтінімдер жоқ.",
    Decision: "Шешім",
    Approve: "Мақұлдау",
    Decline: "Қабылдамау",
    "Your bookings": "Менің брондауларым",
    "Bookings list": "Брондаулар тізімі",
    records: "жазба",
    "Guest contact details are hidden":
      "Қонақтың байланыс деректері жасырылған",
    "Arrivals on": "Келу күні",
    "All dates": "Барлық күн",
    "No bookings yet": "Әзірше брондаулар жоқ",
    "No arrivals on this date.": "Бұл күні келушілер жоқ.",
    "Your bookings will appear here.": "Брондауларыңыз осында көрсетіледі.",
    Stay: "Тұру",
    Price: "Бағасы",
    "Special request": "Арнайы өтініш",
    Actions: "Әрекеттер",
    Reception: "Қабылдау бөлімі",
    "Cancellation:": "Бас тарту:",
    Pay: "Төлеу",
    "Request cancellation": "Бас тартуға өтініш беру",
    "Cancel booking": "Брондаудан бас тарту",
    Edit: "Өңдеу",
    "Check out": "Кетуді рәсімдеу",
    "Check in": "Келуді рәсімдеу",
    "Contact email": "Байланыс поштасы",
    ID: "ID",
    "Permission active": "Рұқсат белсенді",
    "Authorize corrections": "Түзетуге рұқсат беру",
    "Manager permission required": "Менеджердің рұқсаты қажет",
    "View only": "Тек көру",
    "Room types and rates": "Бөлме түрлері мен тарифтер",
    "Rate changes apply to new bookings":
      "Тариф өзгерісі жаңа брондауларға қолданылады",
    "Up to": "Сыйымдылығы",
    "Nightly rate (KZT)": "Түндік тариф (₸)",
    "Available for booking": "Брондауға қолжетімді",
    "Save rate": "Тарифті сақтау",
    "Physical rooms": "Нақты бөлмелер",
    Condition: "Жағдайы",
    Action: "Әрекет",
    Ready: "Дайын",
    "Set maintenance": "Жөндеуге жіберу",
    "Set ready": "Дайын деп белгілеу",
    "Room status updated": "Бөлме күйі жаңартылды",
    "New room number": "Жаңа бөлменің нөмірі",
    "Add room": "Бөлме қосу",
    "Duplicate contacts": "Қайталанатын байланыстар",
    "Matching emails may need a manual review. Guest records are not merged automatically.":
      "Сәйкес электрондық пошталарды қолмен тексеру қажет болуы мүмкін. Қонақ жазбалары автоматты түрде біріктірілмейді.",
    "No duplicate emails": "Қайталанатын пошта мекенжайлары жоқ",
    "Change log": "Өзгерістер журналы",
    "Last 100 events": "Соңғы 100 оқиға",
    Time: "Уақыты",
    Record: "Жазба",
    "No changes yet": "Әзірше өзгерістер жоқ",
    "Account email": "Тіркелгі поштасы",
    Role: "Рөлі",
    "Email me a password change link": "Құпиясөзді өзгерту сілтемесін жіберу",
    "Personal details": "Жеке деректер",
    "Could not load your guest details.":
      "Қонақ деректерін жүктеу мүмкін болмады.",
    "Loading profile…": "Профиль жүктелуде…",
    "Profile saved": "Профиль сақталды",
    "Full name": "Толық аты-жөні",
    "Not provided": "Көрсетілмеген",
    "Save name": "Атын сақтау",
    "Upcoming stay": "Алдағы тұру",
    "Could not load your bookings.": "Брондауларды жүктеу мүмкін болмады.",
    "Could not refresh your bookings. Showing the last loaded data.":
      "Брондауларды жаңарту мүмкін болмады. Соңғы жүктелген деректер көрсетілді.",
    "View my bookings": "Брондауларымды көру",
    "No upcoming stays.": "Алдағы тұрулар жоқ.",
    "No current stays.": "Қазір белсенді тұрулар жоқ.",
    "Cancellation approved. Booking cancelled.":
      "Бас тарту мақұлданды. Брондау тоқтатылды.",
    "Request declined. Booking retained.":
      "Өтінім қабылданбады. Брондау сақталды.",
    "The passwords do not match.": "Құпиясөздер сәйкес емес.",
    "Email confirmed. You can now sign in.":
      "Электрондық пошта расталды. Енді жүйеге кіре аласыз.",
    "Password changed. Sign in with your new password.":
      "Құпиясөз өзгертілді. Жаңа құпиясөзбен кіріңіз.",
    "Signed in successfully": "Жүйеге сәтті кірдіңіз",
    "Cannot connect to the server. Make sure the database is running.":
      "Серверге қосылу мүмкін болмады. Дерекқордың іске қосылғанын тексеріңіз.",
    "Connection error": "Қосылым қатесі",
    "Check your account email for a password change link.":
      "Құпиясөзді өзгерту сілтемесі үшін тіркелгі поштаңызды тексеріңіз.",
    "Create staff account": "Қызметкер тіркелгісін жасау",
    "Staff email": "Қызметкер поштасы",
    "Initial password": "Бастапқы құпиясөз",
    Administrator: "Әкімші",
    Manager: "Менеджер",
    Active: "Белсенді",
    Save: "Сақтау",
    Room: "Бөлме",
    Cleaning: "Тазалау",
    "Start cleaning": "Тазалауды бастау",
    "Finish cleaning": "Тазалауды аяқтау",
    "Mark dirty": "Лас деп белгілеу",
    Vacant: "Бос",
    dirty: "лас",
    cleaning: "тазаланып жатыр",
    clean: "таза",
    Payment: "Төлем",
    Booking: "Брондау",
    "Loading payment…": "Төлем жүктелуде…",
    "This demo leaves the booking and payment pending. No money is collected.":
      "Бұл демода брондау мен төлем күту күйінде қалады. Ақша алынбайды.",
    "This payment is no longer pending.": "Бұл төлем енді күтілмейді.",
    "Payment ID": "Төлем ID-і",
    "Back to bookings": "Брондауларға оралу",
    "Payment method": "Төлем әдісі",
    "Card information · Demo only": "Карта деректері · тек демо",
    "Cardholder name": "Карта иесінің аты",
    "Card number": "Карта нөмірі",
    "Expiry date": "Жарамдылық мерзімі",
    "Enter a future date in MM/YY format":
      "Болашақ күнді АА/ЖЖ пішімінде енгізіңіз",
    "Enter a three-digit demo CVV": "Үш таңбалы демо CVV енгізіңіз",
    "Use the demo number 0000 0000 0000 0000":
      "0000 0000 0000 0000 демо нөмірін пайдаланыңыз",
    "Use the sample values shown in the form. Only the demo card number is accepted.":
      "Пішіндегі үлгі мәндерді пайдаланыңыз. Тек демо карта нөмірі қабылданады.",
    "Demo payment. No money is collected.": "Демо төлем. Ақша алынбайды.",
    "Starting payment…": "Төлем басталуда…",
    "Confirm payment": "Төлемді растау",
    Continue: "Жалғастыру",
    "Could not load the existing payment. You can retry by selecting a method.":
      "Бар төлемді жүктеу мүмкін болмады. Әдісті таңдап, қайталап көріңіз.",
    "Could not start payment.": "Төлемді бастау мүмкін болмады.",
    "Payment status: paid; grouped by payment date.":
      "Төленген төлемдер төлем күні бойынша топталған.",
    paid: "төленді",
    pending: "күтілуде",
    confirmed: "расталды",
    cancelled: "бас тартылды",
    completed: "аяқталды",
    "Select language": "Тілді таңдау",
    English: "Ағылшын тілі",
    Russian: "Орыс тілі",
    Kazakh: "Қазақ тілі",
    "All pending and confirmed bookings":
      "Төлем күтіп тұрған және расталған барлық брондаулар",
    "All statuses; created in selected period":
      "Барлық күйлер; таңдалған кезеңде жасалған",
    "At least 12 characters": "Кемінде 12 таңба",
    "BIS project · Hotel Booking System":
      "BIS жобасы · Қонақүйді брондау жүйесі",
    "Bookings and payment records are grouped by their creation month.":
      "Брондаулар мен төлем жазбалары жасалған айы бойынша топталған.",
    "Confirm new password": "Жаңа құпиясөзді растаңыз",
    "Currently cancelled bookings created in this period":
      "Осы кезеңде жасалып, қазір тоқтатылған брондаулар",
    "Estimated total for the stay": "Тұрудың есептік жалпы құны",
    "Forecast for": "Болжам",
    "Forecast unavailable: at least 3 periods with paid transactions in the selected range are needed.":
      "Болжам қолжетімсіз: таңдалған аралықта төлем жасалған кемінде 3 кезең қажет.",
    "Inclusive hotel-local dates (": "Қонақүй уақыты бойынша күндер (",
    "Kaspi QR · Demo QR": "Kaspi QR · демо код",
    "Optional · visible to hotel staff":
      "Міндетті емес · қонақүй қызметкерлеріне көрінеді",
    "Payment status: paid; created in selected period":
      "Төлем күйі: төленді; таңдалған кезеңде жасалған",
    "Payment status: paid; grouped by": "Төленген төлемдер топтастырылды",
    "Payment status: pending; created in selected period":
      "Төлем күйі: күтілуде; таңдалған кезеңде жасалған",
    "Physical room": "Нақты бөлме",
    "Room facilities": "Бөлме жабдықтары",
    "Save changes": "Өзгерістерді сақтау",
    "Save corrections": "Түзетулерді сақтау",
    "The booked rate of": "Брондау кезіндегі тариф",
    "This is the booking contact. The account sign-in email is not changed.":
      "Бұл — брондауға арналған байланыс поштасы. Тіркелгіге кіру поштасы өзгермейді.",
    "and release the room?": "және бөлмені босату керек пе?",
    "buckets in this range; at least 3 buckets with paid transactions are required.":
      "аралық бар; кемінде 3 аралықта төлем болуы керек.",
    "guests ·": "қонақ ·",
    "period starting": "кезеңінің басы",
    rooms: "бөлме",
    "up to": "дейін",
    "using payment date.": "төлем күні бойынша.",
    "· Room": "· Бөлме",
    "). Money is grouped by payment creation date; booking counts by booking creation date. Cancellations count bookings currently marked cancelled, not cancellations made during the period.":
      "). Ақша төлем жасалған күні бойынша, ал брондаулар брондау жасалған күні бойынша топталады. Бас тартулар кезеңдегі әрекеттерді емес, қазір тоқтатылған деп белгіленген брондауларды есептейді.",
    ". Calculated as the arithmetic mean of the last":
      ". Соңғы мәндердің арифметикалық орташа шамасы ретінде есептеледі:",
    "/ night is kept. Cancellation and completion are final.":
      "/ түндік тариф сақталады. Бас тарту және аяқтау түпкілікті.",
    "Booking details": "Брондау мәліметтері",
    "Demo QR": "Демо QR-код",
    "Edit guest details": "Қонақ деректерін өңдеу",
    Email: "Электрондық пошта",
    "Forgot password?": "Құпиясөзді ұмыттыңыз ба?",
    "Guest details are unavailable.": "Қонақ деректері қолжетімсіз.",
    "Loading…": "Жүктелуде…",
    Name: "Аты-жөні",
    "New guest": "Жаңа қонақ",
    "Next photo": "Келесі фото",
    "Previous photo": "Алдыңғы фото",
    "Receipts by room type": "Бөлме түрлері бойынша төлемдер",
    Close: "Жабу",
    "Connecting…": "Қосылуда…",
    "Existing booking found": "Бар брондау табылды",
    "Booking confirmed": "Брондау расталды",
    "Checked in": "Қонақ тіркелді",
    "Booking {id}": "{id} брондауы",
    "{roomType} — photo {number}": "{roomType} — {number}-сурет",
    "{roomType} for up to {count} guests.":
      "{roomType}: {count} қонаққа дейін.",
    "The room is reserved when you book. Continue to demo payment from My bookings.":
      "Бөлме брондау кезінде резервтеледі. «Менің брондауларым» бөлімінде демо төлемге өтіңіз.",
    "A physical room is assigned when you confirm.":
      "Нақты бөлме растаған кезде тағайындалады.",
    "Cancellation requested. You can follow the decision in My profile.":
      "Бас тарту өтінімі жіберілді. Шешімді профиліңізден бақылай аласыз.",
    "Booking cancelled": "Брондаудан бас тартылды",
    "Booking…": "Брондалып жатыр…",
    "Book room": "Бөлмені брондау",
    "Confirm booking": "Брондауды растау",
    "Hotel Booking System": "Қонақүйді брондау жүйесі",
    "Saving…": "Сақталуда…",
    "e.g. 302": "мысалы, 302",
    "e.g. a quiet room": "мысалы, тыныш бөлме",
    "YOUR NEXT STAY": "КЕЛЕСІ ТҰРУЫҢЫЗ",
    "Find your perfect stay.": "Өзіңізге қолайлы бөлмені табыңыз.",
    "Discover a comfortable room for your next visit.":
      "Келесі сапарыңызға жайлы бөлме таңдаңыз.",
    "Comfort in every stay": "Әр сапарда жайлылық",
    "Room photos unavailable": "Бөлме фотолары қолжетімсіз",
    "Staff account": "Қызметкер тіркелгісі",
    "Work shortcuts": "Жылдам әрекеттер",
    "Your guest account": "Қонақ тіркелгіңіз",
    "Manage your details and stays":
      "Деректеріңіз бен брондауларыңызды басқарыңыз",
    "First name": "Аты",
    "Last name": "Тегі",
    Country: "Ел",
    Phone: "Телефон",
    "Use + and the country code, e.g. +7 701 123 45 67.":
      "+ және ел кодын көрсетіңіз, мысалы, +7 701 123 45 67.",
    "Saved name": "Сақталған аты",
    "Save details": "Деректерді сақтау",
    "Current stay": "Ағымдағы тұру",
    "Booking status": "Брондау күйі",
    "Room number": "Бөлме нөмірі",
    Floor: "Қабат",
    "Cancellation request": "Бас тарту өтінімі",
    "Booking history": "Брондау тарихы",
    "Loading your bookings…": "Брондаулар жүктелуде…",
    "Loading booking history…": "Брондау тарихы жүктелуде…",
    "Could not load your booking history.":
      "Брондау тарихын жүктеу мүмкін болмады.",
    "No past or cancelled bookings.":
      "Өткен немесе тоқтатылған брондаулар жоқ.",
    "Cancellation request:": "Бас тарту өтінімі:",
    "Your booking stays active while the request is reviewed.":
      "Өтінім қаралып жатқанда брондауыңыз белсенді болып қалады.",
    "Sending request…": "Өтінім жіберілуде…",
    "Send request": "Өтінімді жіберу",
    "Special request:": "Арнайы өтініш:",
    Total: "Жалпы сома",
    "Pay now": "Төлеу",
    "Not available": "Қолжетімсіз",
    Pending: "Қаралуда",
    Rejected: "Қабылданбады",
    None: "Жоқ",
    "Paid receipts by": "Түскен төлемдер",
    day: "күн",
    week: "апта",
    "No account? Register": "Тіркелгіңіз жоқ па? Тіркеліңіз",
    "Already registered? Sign in": "Тіркелгенсіз бе? Кіріңіз",
    Password: "Құпиясөз",
    "New password": "Жаңа құпиясөз",
    "Please wait…": "Күте тұрыңыз…",
    "Send reset link": "Қалпына келтіру сілтемесін жіберу",
    "Sign in to view or create bookings.":
      "Брондауларды көру немесе жасау үшін жүйеге кіріңіз.",
    "We’ll email you a link to finish creating your guest account.":
      "Қонақ тіркелгісін жасауды аяқтау сілтемесін электрондық поштаңызға жібереміз.",
    "Enter your account email to request a password reset.":
      "Құпиясөзді қалпына келтіру үшін тіркелгі поштаңызды енгізіңіз.",
    "Choose a password for your hotel account.":
      "Қонақүй тіркелгісіне құпиясөз таңдаңыз.",
    "If this address is available for registration, check your email to confirm it and set a password. To request another link, register again after one minute.":
      "Бұл мекенжай тіркелуге қолжетімді болса, оны растау және құпиясөз орнату үшін поштаңызды тексеріңіз. Жаңа сілтеме алу үшін бір минуттан кейін қайта тіркеліңіз.",
    "If this address has an active account, check your email for a password reset link.":
      "Бұл мекенжайда белсенді тіркелгі болса, құпиясөзді қалпына келтіру сілтемесі үшін поштаңызды тексеріңіз.",
    "Booking updated": "Брондау жаңартылды",
    "Rate updated": "Тариф жаңартылды",
    "Room added": "Бөлме қосылды",
    "Guest checked out; room needs cleaning":
      "Қонақ кетті; бөлмені тазалау қажет",
    "Guest checked in": "Қонақ келді",
    "Contact details updated": "Байланыс деректері жаңартылды",
    "Data steward can correct this guest for the next 24 hours":
      "Деректер маманы келесі 24 сағат ішінде осы қонақтың деректерін түзете алады",
    "The period start must not be after its end.":
      "Кезеңнің басталу күні аяқталу күнінен кейін болмауы керек.",
    "Could not save your profile.": "Профильді сақтау мүмкін болмады.",
    "Request failed": "Сұрау орындалмады",
    "Enter an expiry date that has not passed.":
      "Мерзімі өтпеген жарамдылық күнін енгізіңіз.",
    "Paid receipts by day": "Күн бойынша түскен төлемдер",
    "Paid receipts by week": "Апта бойынша түскен төлемдер",
    "Paid receipts by month": "Ай бойынша түскен төлемдер",
    "Paid receipts by year": "Жыл бойынша түскен төлемдер",
    "Demo Customer": "Демо клиент",
    Card: "Карта",
    "Kaspi QR": "Kaspi QR",
    Confirmed: "Расталды",
    Completed: "Аяқталды",
    "Awaiting review": "Қаралуда",
    Approved: "Мақұлданды",
    Declined: "Қабылданбады",
    "Closed — stay already started or completed":
      "Жабық — тұру басталған немесе аяқталған",
    ready: "дайын",
    maintenance: "жөндеуде",
  },
};

type I18nContextValue = {
  language: Language;
  locale: string;
  setLanguage: (language: Language) => void;
  t: (message: string, values?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);
const storageKey = "hotel-booking-language";

function isLanguage(value: string | null): value is Language {
  return value === "en" || value === "ru" || value === "kk";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(storageKey);
    if (isLanguage(saved)) setLanguage(saved);
    setHydrated(true);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    if (hydrated) window.localStorage.setItem(storageKey, language);
  }, [hydrated, language]);

  const t = useCallback(
    (message: string, values?: Record<string, string | number>) => {
      const translated =
        language === "en"
          ? message
          : (translations[language][message] ?? message);
      if (!values) return translated;
      return translated.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
        key in values ? String(values[key]) : placeholder,
      );
    },
    [language],
  );

  return (
    <I18nContext.Provider
      value={{ language, locale: localeByLanguage[language], setLanguage, t }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used within I18nProvider");
  return context;
}

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();
  const options: { id: Language; label: string }[] = [
    { id: "en", label: "EN" },
    { id: "ru", label: "РУС" },
    { id: "kk", label: "ҚАЗ" },
  ];

  return (
    <div
      className="language-switcher"
      role="group"
      aria-label={t("Choose language")}
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={language === option.id ? "active" : ""}
          aria-pressed={language === option.id}
          onClick={() => setLanguage(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
