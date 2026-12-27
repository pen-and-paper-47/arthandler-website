import CMS from '@sveltia/cms';
import { titleIn } from './translate.js';

// Статистика открывается прямо в админке: значок в верхней панели, на телефоне пункт в меню ☰. Сама страница: src/pages/stats.astro
CMS.registerCustomPage({ id: 'stats', label: 'Статистика посещений', icon: 'bar_chart', url: '/stats' });

// Ссылка на новый проект делается из английского названия; если его ещё нет, из русского латиницей
CMS.registerStringTransformation('english', (title) => titleIn('en') || title);

CMS.init();
