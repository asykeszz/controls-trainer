// Publishes the game to GitHub Pages: `npm run deploy`.
//
// 1. Runs all the tests. If any fail, it stops and nothing is published,
//    so a broken solver never reaches your phone.
// 2. Builds the game into the dist/ folder.
// 3. Pushes dist/ to the "gh-pages" branch on GitHub, which GitHub Pages serves
//    at https://asykeszz.github.io/controls-trainer/
import { execSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';

const run = (cmd, opts = {}) => execSync(cmd, { stdio: 'inherit', ...opts });
const remote = execSync('git remote get-url origin').toString().trim();

run('npm test');
run('npm run build');

writeFileSync('dist/.nojekyll', ''); // tell GitHub to serve the files as-is
rmSync('dist/.git', { recursive: true, force: true });
const inDist = { cwd: 'dist' };
run('git init -q -b gh-pages', inDist);
run('git add -A', inDist);
run('git -c user.name=deploy -c user.email=deploy@controls-trainer.local commit -q -m "Publish game"', inDist);
// Use the same GitHub sign-in as the main project folder.
const helper = execSync('git config --get-all credential.https://github.com.helper').toString().trim().split('\n').pop();
run(`git -c credential.helper= -c "credential.helper=${helper}" push -f ${remote} gh-pages`, inDist);
console.log('\nPublished. GitHub Pages usually updates within a minute or two.');
