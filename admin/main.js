import CMS from '@sveltia/cms';
import './translate.js';

// Статистика открывается прямо в админке: значок в верхней панели, на телефоне пункт в меню ☰. Сама страница: src/pages/stats.astro
CMS.registerCustomPage({ id: 'stats', label: 'Статистика посещений', icon: 'bar_chart', url: '/stats' });

CMS.init();
