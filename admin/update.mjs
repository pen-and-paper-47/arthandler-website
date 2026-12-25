// Служба обновления: ищет новую версию программы админки (Sveltia CMS) и записывает её в package.json и package-lock.json.
// Берёт только ту же большую версию (5.x) и только то, что вышло не меньше DAYS дней назад: за это время обычно находят и ошибки, и подделки.
// Раз в неделю её запускает .github/workflows/update-admin.yml. Вручную: node admin/update.mjs
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';

const NAME = '@sveltia/cms';
const npm = (...args) => execFileSync('npm', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1e8 });
const numbers = (version) => version.split('.').map(Number);
const newer = (a, b) => numbers(a).map((n, i) => n - numbers(b)[i]).find((d) => d) > 0;
const tell = (key, value) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`); };

const current = JSON.parse(readFileSync('package.json', 'utf8')).devDependencies[NAME];
const border = new Date(Date.now() - Number(process.env.DAYS || 7) * 864e5).toISOString();
const ripe = Object.entries(JSON.parse(npm('view', NAME, 'time', '--json')))
  .filter(([version, date]) => /^\d+\.\d+\.\d+$/.test(version) && date <= border && newer(version, current))
  .map(([version]) => version)
  .sort((a, b) => (newer(a, b) ? -1 : 1));
const same = (version) => numbers(version)[0] === numbers(current)[0];
const kept = (version) => !npm('view', `${NAME}@${version}`, 'deprecated').trim(); // отозванные автором не берём
const next = ripe.filter(same).find(kept);
const big = ripe.filter((version) => !same(version)).find(kept);

if (big) {
  console.log(`Вышла новая большая версия: ${big}. Сама она не ставится, в ней могут измениться настройки.`);
  tell('big', big);
}
if (next) {
  // Библиотеки, которые нужны программе, тоже берутся не новее той же даты
  npm('install', '--save-dev', '--save-exact', '--ignore-scripts', '--no-audit', '--no-fund', `--before=${border}`, `${NAME}@${next}`);
  console.log(`Программа админки: ${current} → ${next}`);
  tell('version', next);
} else {
  console.log(`Программа админки: ${current}, обновлять не на что.`);
}
