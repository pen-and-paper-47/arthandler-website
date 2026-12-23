export const langs = ['en', 'ru', 'he'] as const;
export type Lang = (typeof langs)[number];

/** Written right to left. */
export const dirOf = (lang: Lang) => (lang === 'he' ? 'rtl' : 'ltr');

/** Routes for `[...lang]`: English lives at `/`, Russian at `/ru`, Hebrew at `/he`. */
export const langPaths = () => langs.map((lang) => ({ params: { lang: lang === 'en' ? undefined : lang }, props: { lang } }));

export const href = (lang: Lang, path = '') => {
  const p = [lang === 'en' ? '' : lang, path].filter(Boolean).join('/');
  return `/${p}`;
};

/** The language's own short name, for the switch in the header. */
export const langNames = { en: ['EN', 'English'], ru: ['RU', 'Русский'], he: ['עב', 'עברית'] } as const;

export const ui = {
  en: {
    name: 'Theodor Ivanov',
    trades: ['Designer', 'Builder', 'Project manager'],
    about: 'About me', projects: 'Projects', resume: 'Resume', contact: 'Contact', language: 'Language',
    allProjects: 'All projects', moreProjects: 'More projects', next: 'Next project', prev: 'Previous project', otherProjects: 'Other projects',
    prevPhoto: 'Previous photo', nextPhoto: 'Next photo', close: 'Close', enlarge: 'Enlarge photo', photo: 'photo', play: 'Play video',
    series: (n: number) => `One spot, ${n} frames`, frame: (i: number, n: number) => `frame ${i} of ${n}`, stop: 'Stop on this frame', turn: 'Turn the frames',
    experience: 'Experience', education: 'Education', handshake: 'My handshake', languages: 'Languages', cv: 'Download CV', book: 'Book a call',
    call: 'Call', write: 'Write', follow: 'Follow', legal: 'Legal notice', privacy: 'Privacy policy', skip: 'Skip to content', menu: 'Main menu',
    titles: { home: 'Art Project Management', projects: 'Projects', resume: 'Resume', contact: 'Contact' },
  },
  ru: {
    name: 'Теодор Иванов',
    trades: ['Дизайнер', 'Строитель', 'Проджект-менеджер'],
    about: 'Обо мне', projects: 'Проекты', resume: 'Резюме', contact: 'Контакты', language: 'Язык',
    allProjects: 'Все проекты', moreProjects: 'Больше проектов', next: 'Следующий проект', prev: 'Предыдущий проект', otherProjects: 'Другие проекты',
    prevPhoto: 'Предыдущее фото', nextPhoto: 'Следующее фото', close: 'Закрыть', enlarge: 'Увеличить фото', photo: 'фото', play: 'Смотреть видео',
    series: (n: number) => `Одна точка съёмки, кадров: ${n}`, frame: (i: number, n: number) => `кадр ${i} из ${n}`, stop: 'Остановить на этом кадре', turn: 'Листать кадры',
    experience: 'Опыт', education: 'Образование', handshake: 'Моё рукопожатие', languages: 'Языки', cv: 'Скачать резюме на английском', book: 'Забронируйте зум',
    call: 'Позвоните', write: 'Напишите', follow: 'Соцсети', legal: 'Правовая информация', privacy: 'Политика конфиденциальности', skip: 'К содержанию', menu: 'Главное меню',
    titles: { home: 'Застройка выставок', projects: 'Проекты', resume: 'Резюме', contact: 'Контакты' },
  },
  he: {
    name: 'תיאודור איבנוב',
    trades: ['מעצב', 'בונה', 'מנהל פרויקטים'],
    about: 'עליי', projects: 'פרויקטים', resume: 'קורות חיים', contact: 'יצירת קשר', language: 'שפה',
    allProjects: 'כל הפרויקטים', moreProjects: 'עוד פרויקטים', next: 'הפרויקט הבא', prev: 'הפרויקט הקודם', otherProjects: 'פרויקטים אחרים',
    prevPhoto: 'התמונה הקודמת', nextPhoto: 'התמונה הבאה', close: 'סגירה', enlarge: 'הגדלת תמונה', photo: 'תמונה', play: 'צפייה בווידאו',
    series: (n: number) => `נקודת צילום אחת, ${n} תמונות`, frame: (i: number, n: number) => `תמונה ${i} מתוך ${n}`, stop: 'עצירה בתמונה הזו', turn: 'דפדוף בתמונות',
    experience: 'ניסיון', education: 'השכלה', handshake: 'לחיצת היד שלי', languages: 'שפות', cv: 'הורדת קורות חיים באנגלית', book: 'קביעת שיחה',
    call: 'טלפון', write: 'דואר אלקטרוני', follow: 'רשתות', legal: 'הודעה משפטית', privacy: 'מדיניות פרטיות', skip: 'דילוג לתוכן', menu: 'תפריט ראשי',
    titles: { home: 'הקמת תערוכות', projects: 'פרויקטים', resume: 'קורות חיים', contact: 'יצירת קשר' },
  },
} as const;
