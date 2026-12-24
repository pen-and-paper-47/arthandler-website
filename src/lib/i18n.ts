export const langs = ['en', 'ru', 'he'] as const;
export type Lang = (typeof langs)[number];

/** Written right to left. */
export const dirOf = (lang: Lang) => (lang === 'he' ? 'rtl' : 'ltr');

/** The whole site is one page per language: English at `/`, Russian at `/ru`, Hebrew at `/he`. */
export const langPaths = () => langs.map((lang) => ({ params: { lang: lang === 'en' ? undefined : lang }, props: { lang } }));
export const href = (lang: Lang) => (lang === 'en' ? '/' : `/${lang}`);

/** The switch in the header starts with the language of the page. */
export const langOrder: Record<Lang, readonly Lang[]> = { en: ['en', 'he', 'ru'], ru: ['ru', 'en', 'he'], he: ['he', 'en', 'ru'] };
/** The language's own short name, for the same switch. */
export const langNames = { en: ['EN', 'English'], ru: ['RU', 'Русский'], he: ['עב', 'עברית'] } as const;

export const ui = {
  en: {
    trades: ['Designer', 'Builder', 'Project manager'],
    about: 'About me', projects: 'Projects', resume: 'Resume', contact: 'Contact', language: 'Language',
    more: 'See more', portrait: 'Portrait',
    prevPhoto: 'Previous photo', nextPhoto: 'Next photo', close: 'Close', enlarge: 'Enlarge photo', photo: 'photo', play: 'Play video',
    series: (n: number) => `One spot, ${n} frames`, frame: (i: number, n: number) => `frame ${i} of ${n}`, stop: 'Stop on this frame', turn: 'Turn the frames',
    experience: 'Experience', education: 'Education', handshake: 'My handshake', languages: 'Languages', cv: 'Download CV', book: 'Book a call',
    legal: 'Legal notice', privacy: 'Privacy policy', skip: 'Skip to content', menu: 'Main menu',
    title: 'Art Project Management',
  },
  ru: {
    trades: ['Дизайнер', 'Строитель', 'Менеджер проекта'],
    about: 'Обо мне', projects: 'Проекты', resume: 'Резюме', contact: 'Контакты', language: 'Язык',
    more: 'Смотреть ещё', portrait: 'Портрет',
    prevPhoto: 'Предыдущее фото', nextPhoto: 'Следующее фото', close: 'Закрыть', enlarge: 'Увеличить фото', photo: 'фото', play: 'Смотреть видео',
    series: (n: number) => `Одна точка съёмки, кадров: ${n}`, frame: (i: number, n: number) => `кадр ${i} из ${n}`, stop: 'Остановить на этом кадре', turn: 'Листать кадры',
    experience: 'Опыт', education: 'Образование', handshake: 'Моё рукопожатие', languages: 'Языки', cv: 'Скачать резюме на английском', book: 'Забронируйте зум',
    legal: 'Правовая информация', privacy: 'Политика конфиденциальности', skip: 'К содержанию', menu: 'Главное меню',
    title: 'Застройка выставок',
  },
  he: {
    trades: ['מעצב', 'בונה', 'מנהל פרויקטים'],
    about: 'עליי', projects: 'פרויקטים', resume: 'קורות חיים', contact: 'יצירת קשר', language: 'שפה',
    more: 'ראו עוד', portrait: 'דיוקן',
    prevPhoto: 'התמונה הקודמת', nextPhoto: 'התמונה הבאה', close: 'סגירה', enlarge: 'הגדלת תמונה', photo: 'תמונה', play: 'צפייה בווידאו',
    series: (n: number) => `נקודת צילום אחת, ${n} תמונות`, frame: (i: number, n: number) => `תמונה ${i} מתוך ${n}`, stop: 'עצירה בתמונה הזו', turn: 'דפדוף בתמונות',
    experience: 'ניסיון', education: 'השכלה', handshake: 'לחיצת היד שלי', languages: 'שפות', cv: 'הורדת קורות חיים באנגלית', book: 'קביעת שיחה',
    legal: 'הודעה משפטית', privacy: 'מדיניות פרטיות', skip: 'דילוג לתוכן', menu: 'תפריט ראשי',
    title: 'הקמת תערוכות',
  },
} as const;
