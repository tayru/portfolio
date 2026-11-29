import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = 'https://zawb.ru/portfolio/';
const author = {
  '@type': 'Person',
  '@id': base + '#denis',
  name: 'Денис Бруданин',
  url: base,
  jobTitle: 'Fullstack-разработчик и AI-интегратор',
  image: base + 'assets/denis-portrait.webp',
  knowsAbout: ['React', 'TypeScript', 'Next.js', 'Electron', 'PHP', 'Node.js', 'Python', 'API', 'CRM', 'SIP', 'RAG', 'OCR', 'LLM', 'Техническое SEO', 'VK Реклама'],
  sameAs: ['https://github.com/tayru', 'https://t.me/taykit'],
};
const cities = ['Воронеж', 'Москва'];
const pages = [
  {
    path: '',
    title: 'Денис Бруданин — fullstack-разработка CRM и внедрение ИИ',
    description: 'Fullstack-разработчик и AI-интегратор. Разрабатываю CRM и внутренние сервисы, внедряю ИИ для поиска по вики, обработки документов и оценки звонков. Воронеж и Москва.',
  },
  {
    path: 'services/crm/',
    source: 'crm',
    title: 'Разработка CRM и внутренних сервисов — Денис Бруданин',
    description: 'Разработка CRM на заказ, личных кабинетов и админ-панелей. Интеграция CRM с SIP-телефонией и API. Работаю с командами из Воронежа и Москвы.',
    service: 'Разработка CRM и внутренних сервисов',
  },
  {
    path: 'services/ai/',
    source: 'ai',
    title: 'Внедрение ИИ в бизнес — Денис Бруданин',
    description: 'Поиск по корпоративной базе знаний с RAG, распознавание документов для CRM и оценка звонков с LLM. Работаю с командами из Воронежа и Москвы.',
    service: 'Внедрение ИИ в бизнес',
  },
  {
    path: 'cases/technostar/',
    source: 'technostar',
    title: 'Кейс Техностара — внутренняя CRM, SIP, RAG и OCR',
    description: 'Моя работа над CRM Техностара: веб-клиент на React и TypeScript, бэкенд на PHP (Yii2), RAG-вики, OCR, SIP-телефония и оценка звонков.',
    headline: 'Техностар — внутренняя CRM и ИИ-интеграции',
  },
];

const escapeHtml = value => value.replace(/[&<">]/g, char => ({
  '&': '&amp;', '<': '&lt;', '"': '&quot;', '>': '&gt;',
})[char]);
const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const write = async (path, value) => {
  const file = new URL(path, import.meta.url);
  const existing = await readFile(file, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
  if (existing.replace(/\r\n/g, '\n') === value) return;
  if (process.argv.includes('--check')) throw new Error('Пересоберите ' + path);
  await mkdir(dirname(fileURLToPath(file)), { recursive: true });
  await writeFile(file, value, 'utf8');
};

function metadata(page) {
  const url = base + page.path;
  let entity = author;
  if (page.service) {
    entity = {
      '@type': 'Service', url, name: page.service, description: page.description,
      provider: author, areaServed: cities.map(name => ({ '@type': 'City', name })),
    };
  }
  if (page.headline) {
    entity = {
      '@type': 'Article', url, mainEntityOfPage: url, headline: page.headline,
      description: page.description, inLanguage: 'ru', author,
    };
  }
  const schema = JSON.stringify({ '@context': 'https://schema.org', ...entity }, null, 2).replace(/</g, '\\u003c');
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  return [
    '  <title>' + title + '</title>',
    '  <meta name="description" content="' + description + '">',
    '  <link rel="canonical" href="' + url + '">',
    '  <meta property="og:type" content="' + (page.headline ? 'article' : 'website') + '">',
    '  <meta property="og:title" content="' + title + '">',
    '  <meta property="og:description" content="' + description + '">',
    '  <meta property="og:locale" content="ru_RU">',
    '  <meta property="og:url" content="' + url + '">',
    '  <meta property="og:image" content="' + author.image + '">',
    '  <meta property="og:image:alt" content="Денис Бруданин">',
    '  <script type="application/ld+json">',
    ...schema.split('\n').map(line => '  ' + line),
    '  </script>',
  ].join('\n');
}

const home = (await read('index.html')).replace(/\r\n/g, '\n');
const inHome = (pattern, label) => {
  const match = home.match(pattern);
  if (!match) throw new Error('В главной не найден блок «' + label + '»');
  return match[1];
};
const headSettings = inHome(/<head>\n([\s\S]*?)  <!-- metadata:start -->/, 'настройки head');
const assets = inHome(/<!-- shared-assets:start -->\n([\s\S]*?)\n  <!-- shared-assets:end -->/, 'общие ресурсы');
const header = inHome(/(  <header class="topbar">[\s\S]*?  <\/header>)/, 'шапка');
const footer = inHome(/(  <footer class="contact"[\s\S]*?  <\/footer>)/, 'подвал');
const metadataPattern = /(<!-- metadata:start -->\n)[\s\S]*?(  <!-- metadata:end -->)/;
if (!metadataPattern.test(home)) throw new Error('В главной не найдены границы метаданных');
await write('index.html', home.replace(metadataPattern, (_, start, end) => start + metadata(pages[0]) + '\n' + end));

for (const page of pages.slice(1)) {
  const root = '../'.repeat(page.path.split('/').filter(Boolean).length);
  const relative = html => html.replace(/\b(href|src)="(?![a-z][a-z\d+.-]*:|\/\/)([^"]+)"/gi,
    (_, attribute, value) => attribute + '="' + root + value + '"');
  const body = (await read('src/' + page.source + '.html')).trimEnd().replaceAll('{{root}}', root);
  await write(page.path + 'index.html', [
    '<!doctype html>',
    '<!-- Сгенерировано build.mjs из src/' + page.source + '.html -->',
    '<html lang="ru">',
    '<head>',
    headSettings.trimEnd(),
    metadata(page),
    relative(assets),
    '</head>',
    '<body>',
    '  <a class="skip" href="#main">К содержанию</a>',
    relative(header),
    '  <main class="shell block detail-page" id="main">',
    body,
    '  </main>',
    relative(footer),
    '</body>',
    '</html>',
    '',
  ].join('\n'));
}

await write('sitemap.xml', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...pages.map(page => '  <url><loc>' + base + page.path + '</loc></url>'),
  '</urlset>',
  '',
].join('\n'));
