#!/usr/bin/env node
/**
 * Interactive scaffolding for a new project created from this template.
 *
 * Usage: npm run init
 *
 * Renames the project, sets a package scope and display name, and optionally
 * resets git history.
 */
import { createInterface } from 'node:readline';
import { stdin as input, stdout as output } from 'node:process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ORIGINAL_SCOPE = '@repo';
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'coverage',
  '.turbo',
]);
const TEXT_EXTENSIONS = new Set([
  '.json',
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.md',
  '.yml',
  '.yaml',
  '.html',
  '.css',
  '.example',
]);

const questions = [
  {
    key: 'projectName',
    text: 'Project name (kebab-case)',
    fallback: 'my-app',
  },
  {
    key: 'scopeName',
    text: 'Package scope (without @)',
    fallback: 'repo',
  },
  {
    key: 'appName',
    text: 'Display name',
    fallback: null,
  },
  {
    key: 'locale',
    text: 'Default locale (en/km)',
    fallback: 'en',
  },
  {
    key: 'resetGit',
    text: 'Reset git history? [y/N]',
    fallback: 'n',
  },
];

async function collectAnswers() {
  const rl = createInterface({ input, output });
  const answers = {};
  let index = 0;

  const promptFor = (question, fallback) =>
    `${question}${fallback ? ` (${fallback})` : ''}: `;

  output.write('\nScaffold a new project from ts-fullstack-template\n\n');
  output.write(promptFor(questions[0].text, questions[0].fallback));

  for await (const line of rl) {
    const question = questions[index];
    const fallback = index === 2 ? answers.projectName : question.fallback;
    answers[question.key] = line.trim() || fallback || '';
    index += 1;
    if (index >= questions.length) break;
    output.write(promptFor(questions[index].text, index === 2 ? answers.projectName : questions[index].fallback));
  }

  rl.close();

  answers.appName = answers.appName || answers.projectName;
  answers.resetGit = /^y(es)?$/i.test(answers.resetGit ?? 'n');
  return answers;
}

async function* walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') && entry.name !== '.github') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      yield* walk(full);
    } else if (entry.isFile()) {
      yield full;
    }
  }
}

async function replaceAllInFile(file, from, to) {
  const contents = await fs.readFile(file, 'utf8');
  if (!contents.includes(from)) return false;
  await fs.writeFile(file, contents.split(from).join(to));
  return true;
}

async function replaceInTree(from, to) {
  for await (const file of walk(root)) {
    if (!TEXT_EXTENSIONS.has(path.extname(file))) continue;
    await replaceAllInFile(file, from, to);
  }
}

async function main() {
  const answers = await collectAnswers();
  const { projectName, appName, resetGit } = answers;
  const scope = `@${answers.scopeName.replace(/^@/, '')}`;
  const locale = answers.locale === 'km' ? 'km' : 'en';

  console.log('\nApplying changes…');

  await replaceInTree(ORIGINAL_SCOPE + '/', scope + '/');

  for (const file of [
    'package.json',
    'apps/client/package.json',
    'apps/server/package.json',
    'packages/contracts/package.json',
  ]) {
    await replaceAllInFile(
      path.join(root, file),
      '"name": "ts-fullstack-template"',
      `"name": "${projectName}"`,
    );
  }

  await replaceAllInFile(
    path.join(root, 'apps/client/index.html'),
    '<title>Fullstack Template</title>',
    `<title>${appName}</title>`,
  );
  await replaceAllInFile(
    path.join(root, 'apps/server/src/auth-options.ts'),
    "env.appName || 'Fullstack Template'",
    `env.appName || '${appName}'`,
  );
  await replaceAllInFile(
    path.join(root, '.env.example'),
    'APP_NAME=Fullstack Template',
    `APP_NAME=${appName}`,
  );
  await replaceAllInFile(
    path.join(root, 'apps/client/src/i18n/locales/en.ts'),
    "productName: 'Fullstack Template'",
    `productName: '${appName}'`,
  );
  await replaceAllInFile(
    path.join(root, 'apps/client/src/i18n/locales/en.ts'),
    "systemTagline: 'Fullstack Template'",
    `systemTagline: '${appName}'`,
  );
  await replaceAllInFile(
    path.join(root, 'README.md'),
    '# Fullstack TypeScript Template',
    `# ${appName}`,
  );

  if (locale !== 'en') {
    await replaceInTree("lang: SupportedLanguage = 'en'", `lang: SupportedLanguage = '${locale}'`);
    await replaceInTree("language: SidebarLanguage = 'en'", `language: SidebarLanguage = '${locale}'`);
    await replaceInTree("useState<SupportedLanguage>('en')", `useState<SupportedLanguage>('${locale}')`);
    await replaceInTree('useState<SupportedLanguage>("en")', `useState<SupportedLanguage>("${locale}")`);
    await replaceInTree("language = 'en'", `language = '${locale}'`);
    await replaceInTree('language = "en"', `language = "${locale}"`);
  }

  if (resetGit) {
    console.log('Resetting git history…');
    try {
      await fs.rm(path.join(root, '.git'), { recursive: true, force: true });
      execFileSync('git', ['init'], { cwd: root, stdio: 'inherit' });
    } catch (error) {
      console.warn('Could not reset git history:', error.message);
    }
  }

  console.log('\nDone.');
  console.log('Note: the TanStack Router route tree regenerates on the next dev/build.');
  console.log('Next steps:');
  console.log('  1. npm install');
  console.log('  2. cp .env.example .env  (set BETTER_AUTH_SECRET and ADMIN_*)');
  console.log('  3. npm run db:migrate && npm run seed:admin');
  console.log('  4. npm run dev\n');
}

main().catch((error) => {
  console.error('\ninit failed:', error);
  process.exit(1);
});
