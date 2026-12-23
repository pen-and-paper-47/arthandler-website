export const langs = ['en', 'ru'] as const;
export type Lang = (typeof langs)[number];

/** Routes for `[...lang]`: English lives at `/`, Russian at `/ru`. */
export const langPaths = () => langs.map((lang) => ({ params: { lang: lang === 'en' ? undefined : lang }, props: { lang } }));

export const href = (lang: Lang, path = '') => {
  const p = [lang === 'en' ? '' : lang, path].filter(Boolean).join('/');
  return `/${p}`;
};

export const ui = {
  en: {
    name: 'Theodor Ivanov',
    trades: ['Designer', 'Builder', 'Project manager'],
    about: 'About me', projects: 'Projects', resume: 'Resume', contact: 'Contact',
    allProjects: 'All projects', next: 'Next project', other: 'Русский', otherShort: 'RU',
    prevPhoto: 'Previous photo', nextPhoto: 'Next photo', close: 'Close', enlarge: 'Enlarge photo', photo: 'photo',
    photos: (n: number) => (n === 1 ? '1 photo' : `${n} photos`), video: 'video', play: 'Play video',
    series: (n: number) => `One spot, ${n} frames`, frame: (i: number, n: number) => `frame ${i} of ${n}`, stop: 'Stop on this frame', turn: 'Turn the frames',
    experience: 'Experience', education: 'Education', skills: 'Professional skillset', languages: 'Languages', cv: 'Download CV',
    book: 'Book a call', question: 'Or submit a question', first: 'First name', last: 'Last name', email: 'Email', subject: 'Subject', message: 'Message', send: 'Send',
    formHint: 'This is a place for a simple question. If you want to send files, please use email.',
    mailHint: 'The button opens your email app with the message ready to send.',
    sending: 'Sending…', failed: 'The message was not sent. Please write to', required: 'required',
    call: 'Call', write: 'Write', follow: 'Follow', legal: 'Legal notice', privacy: 'Privacy policy', skip: 'Skip to content', menu: 'Main menu',
    titles: { home: 'Art Project Management', projects: 'Projects', resume: 'Resume', contact: 'Contact' },
  },
  ru: {
    name: 'Теодор Иванов',
    trades: ['Дизайнер', 'Строитель', 'Проджект-менеджер'],
    about: 'Обо мне', projects: 'Проекты', resume: 'Резюме', contact: 'Контакты',
    allProjects: 'Все проекты', next: 'Следующий проект', other: 'English', otherShort: 'EN',
    prevPhoto: 'Предыдущее фото', nextPhoto: 'Следующее фото', close: 'Закрыть', enlarge: 'Увеличить фото', photo: 'фото',
    photos: (n: number) => `${n} фото`, video: 'видео', play: 'Смотреть видео',
    series: (n: number) => `Одна точка съёмки, кадров: ${n}`, frame: (i: number, n: number) => `кадр ${i} из ${n}`, stop: 'Остановить на этом кадре', turn: 'Листать кадры',
    experience: 'Опыт', education: 'Образование', skills: 'Профессиональные навыки', languages: 'Языки', cv: 'Скачать резюме',
    book: 'Забронируйте зум', question: 'Или оставьте вопрос', first: 'Имя', last: 'Фамилия', email: 'Эл. адрес', subject: 'Тема', message: 'Сообщение', send: 'Отправить',
    formHint: 'Это место для простого вопроса. Если вы хотите отправить файлы, воспользуйтесь электронной почтой.',
    mailHint: 'Кнопка откроет вашу почтовую программу с готовым письмом.',
    sending: 'Отправляю…', failed: 'Сообщение не отправлено. Напишите на', required: 'обязательно',
    call: 'Позвоните', write: 'Напишите', follow: 'Соцсети', legal: 'Правовая информация', privacy: 'Политика конфиденциальности', skip: 'К содержанию', menu: 'Главное меню',
    titles: { home: 'Застройка выставок', projects: 'Проекты', resume: 'Резюме', contact: 'Контакты' },
  },
} as const;
