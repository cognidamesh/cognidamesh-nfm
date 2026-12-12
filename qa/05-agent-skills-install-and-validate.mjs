// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { parseFrontmatter } from '../src/lib/markdown.mjs';
import { fetchWithTimeout, joinUrl, startStaticServer } from './lib/helpers.mjs';

function runBashAsync(script, env, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const child = spawn('bash', ['-c', script], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`bash script timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ status: code, stdout, stderr });
    });
  });
}

function runExecAsync(cmd, args, { cwd, env, timeoutMs = 60000 }) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd, env, timeout: timeoutMs }, (err, stdout, stderr) => {
      if (err && typeof err.code !== 'number') {
        reject(err);
        return;
      }
      resolve({
        status: err ? err.code : 0,
        stdout: stdout || '',
        stderr: stderr || '',
      });
    });
  });
}

function stripAnsi(str) {
  return String(str || '').replace(/\x1b\[[0-9;]*m/g, '');
}
function extractInstallScriptFromAgentMd(agentMd) {
  const sectionIdx = agentMd.indexOf('### Safe install command');
  assert.ok(sectionIdx !== -1, 'Missing "### Safe install command" section in AGENTS.md');
  const slice = agentMd.slice(sectionIdx);
  const m = slice.match(/```bash\n([\s\S]*?)\n```/);
  assert.ok(m, 'Missing bash code block under ### Safe install command in AGENTS.md');
  return m[1];
}

export default {
  id: '05-agent-skills-install-and-validate',
  number: '05',
  title: 'Installation isolée des Agent Skills, frontmatter YAML et garde-fous',
  scope: 'local',
  objective:
    'Tester la commande d’installation sûre décrite dans AGENTS.md dans un répertoire temporaire isolé (mktemp -d), valider le frontmatter YAML, les checksums SHA-256 et le non-écrasement d’un skill tiers.',
  prerequisites: ['Build présent dans dist/', 'curl et sha256sum disponibles'],
  defaultBaseUrl: null,
  steps: [
    {
      id: 'isolated-safe-install',
      title: 'Exécuter la procédure d’installation d’AGENTS.md dans un répertoire temporaire isolé',
      manual: {
        description: 'Créer un dossier temporaire avec un skill tiers factice, exécuter la boucle d’installation de /AGENTS.md (ciblant le serveur local) et vérifier que les 3 skills sont installés sans toucher au skill tiers.',
        commands: (baseUrl) => [
          'TMP_HOME="$(mktemp -d)"',
          'mkdir -p "${TMP_HOME}/.agents/skills/third-party-custom"',
          'echo "third-party-keep" > "${TMP_HOME}/.agents/skills/third-party-custom/SKILL.md"',
          `HOME="${'$'}{TMP_HOME}" bash -c "$(curl -fsSL ${baseUrl}/AGENTS.md | sed -n '/^### Safe install command/,/^Adjust /p' | sed -n '/^\`\`\`bash$/, /^\`\`\`$/p' | sed '1d;$d' | sed 's|https://nfm.cognidamesh.org|${baseUrl}|g')"`,
          'ls -la "${TMP_HOME}/.agents/skills/"',
          'rm -rf "${TMP_HOME}"',
        ],
        expected: [
          'Code de sortie 0',
          'Les 3 dossiers cognidamesh-nfm-{lookup,debunk,perinatal-check}/SKILL.md sont installés',
          'third-party-custom/SKILL.md reste intact octet pour octet',
        ],
      },
      async run(ctx) {
        const agentMd = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, '/AGENTS.md'))).text();
        const rawScript = extractInstallScriptFromAgentMd(agentMd);
        const adaptedScript = rawScript.replaceAll('https://nfm.cognidamesh.org', ctx.baseUrl);

        const tmpHome = await ctx.trackTempDir('nfm-recipe05-');
        const targetDir = path.join(tmpHome, '.agents', 'skills');
        const thirdPartyDir = path.join(targetDir, 'third-party-custom');
        const thirdPartySkill = path.join(thirdPartyDir, 'SKILL.md');
        const sentinel = '---\nname: third-party-custom\ndescription: Pre-existing custom skill.\n---\nkeep-me\n';

        mkdirSync(thirdPartyDir, { recursive: true });
        writeFileSync(thirdPartySkill, sentinel, 'utf8');

        const res = await runBashAsync(adaptedScript, { ...process.env, HOME: tmpHome });
        assert.equal(res.status, 0, `Install script failed (${res.status}): ${res.stderr}`);

        for (const name of [
          'cognidamesh-nfm-lookup',
          'cognidamesh-nfm-debunk',
          'cognidamesh-nfm-perinatal-check',
        ]) {
          assert.equal(
            existsSync(path.join(targetDir, name, 'SKILL.md')),
            true,
            `Missing installed ${name}/SKILL.md`
          );
        }
        assert.equal(readFileSync(thirdPartySkill, 'utf8'), sentinel, 'Third-party skill was modified');

        ctx.state.tmpHome = tmpHome;
        ctx.state.targetDir = targetDir;
        ctx.state.adaptedScript = adaptedScript;
        return '3 skills installés dans un répertoire temporaire isolé, skill tiers préservé';
      },
    },
    {
      id: 'frontmatter-and-index-coherence',
      title: 'Valider le frontmatter YAML des skills installés et leur cohérence avec /skills/index.json',
      manual: {
        description: 'Vérifier name, description, metadata.version, nombre de lignes <= 500 et SHA-256 par rapport à /skills/index.json.',
        commands: (baseUrl) => [
          `curl -sS "${baseUrl}/skills/index.json" | head -n 40`,
        ],
        expected: [
          'Chaque SKILL.md installé possède un frontmatter YAML valide (name, description 21..1024 car., metadata.version)',
          'Le SHA-256 local de chaque SKILL.md correspond exactement à /skills/index.json',
        ],
      },
      async run(ctx) {
        const targetDir = ctx.state.targetDir;
        assert.ok(targetDir, 'Missing targetDir from previous step');

        const idx = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, '/skills/index.json'))).json();
        assert.equal(idx.skills.length, 3);

        for (const s of idx.skills) {
          const file = path.join(targetDir, s.name, 'SKILL.md');
          const raw = readFileSync(file, 'utf8');
          assert.ok(raw.split(/\r?\n/).length <= 500, `${s.name} exceeds 500 lines`);
          const parsed = parseFrontmatter(raw, file);
          assert.equal(parsed.data.name, s.name, `Frontmatter name mismatch for ${s.name}`);
          assert.ok(
            typeof parsed.data.description === 'string' &&
              parsed.data.description.length > 20 &&
              parsed.data.description.length <= 1024,
            `Invalid description length for ${s.name}`
          );
          assert.ok(
            typeof parsed.data.metadata?.version === 'string' && parsed.data.metadata.version.length > 0,
            `Missing metadata.version for ${s.name}`
          );
          const actualSha = createHash('sha256').update(raw, 'utf8').digest('hex');
          assert.equal(actualSha, s.sha256, `SHA-256 mismatch for installed ${s.name}`);
        }
        return 'Frontmatter YAML et SHA-256 des 3 skills installés cohérents avec /skills/index.json';
      },
    },
    {
      id: 'non-overwrite-and-symlink-guards',
      title: 'Vérifier le refus d’écrasement par défaut (FORCE_UPDATE=0), la mise à jour explicite (FORCE_UPDATE=1) et le blocage de lien symbolique',
      manual: {
        description: 'Ré-exécuter la commande d’installation sur un skill modifié localement puis tester un lien symbolique.',
        commands: () => [
          'echo "Verify preserved message when FORCE_UPDATE=0, .bak creation when FORCE_UPDATE=1, and exit 1 on symlink"',
        ],
        expected: [
          'FORCE_UPDATE=0 préserve le fichier existant sans l’écraser',
          'FORCE_UPDATE=1 crée SKILL.md.bak et met à jour SKILL.md',
          'Un lien symbolique à la place du dossier ou fichier SKILL.md provoque un refus (code de sortie non nul)',
        ],
      },
      async run(ctx) {
        const { tmpHome, targetDir, adaptedScript } = ctx.state;
        const lookupFile = path.join(targetDir, 'cognidamesh-nfm-lookup', 'SKILL.md');
        const marker = '\n<!-- local-custom-edit -->\n';
        appendFileSync(lookupFile, marker, 'utf8');

        // 1. Default FORCE_UPDATE=0 must preserve local edit
        const preserveRes = await runBashAsync(adaptedScript, {
          ...process.env,
          HOME: tmpHome,
          FORCE_UPDATE: '0',
        });
        assert.equal(preserveRes.status, 0, `FORCE_UPDATE=0 run failed: ${preserveRes.stderr}`);
        assert.match(preserveRes.stderr, /Preserved existing skill without overwriting/i);
        assert.equal(readFileSync(lookupFile, 'utf8').endsWith(marker), true, 'Existing skill was overwritten!');

        // 2. Explicit FORCE_UPDATE=1 must back up and restore canonical file
        const updateRes = await runBashAsync(adaptedScript, {
          ...process.env,
          HOME: tmpHome,
          FORCE_UPDATE: '1',
        });
        assert.equal(updateRes.status, 0, `FORCE_UPDATE=1 run failed: ${updateRes.stderr}`);
        assert.equal(existsSync(`${lookupFile}.bak`), true, 'Expected .bak backup on FORCE_UPDATE=1');
        assert.equal(readFileSync(lookupFile, 'utf8').endsWith(marker), false, 'FORCE_UPDATE=1 did not update skill');

        // 3. Symlink guard must refuse and exit non-zero
        const symHome = await ctx.trackTempDir('nfm-recipe05-sym-');
        const symSkillsDir = path.join(symHome, '.agents', 'skills');
        mkdirSync(symSkillsDir, { recursive: true });
        const decoyTarget = path.join(symHome, 'decoy');
        mkdirSync(decoyTarget, { recursive: true });
        symlinkSync(decoyTarget, path.join(symSkillsDir, 'cognidamesh-nfm-lookup'));

        const symRes = await runBashAsync(adaptedScript, { ...process.env, HOME: symHome });
        assert.notEqual(symRes.status, 0, 'Expected symlink run to fail');
        assert.match(symRes.stderr, /symlink/i, 'Expected symlink refusal message');

        return 'Non-écrasement (FORCE_UPDATE=0), backup (FORCE_UPDATE=1) et blocage symlink vérifiés';
      },
    },
    {
      id: 'skills-cli-local-and-http-discovery',
      title: 'Vérifier la découverte via npx skills (dépôt local "." et serveur HTTP local /.well-known/)',
      manual: {
        description: 'Exécuter npx skills add . --list et npx skills@latest add <baseUrl> --list.',
        commands: (baseUrl) => [
          'npx -y skills add . --list',
          `npx -y skills@latest add ${baseUrl} --list`,
        ],
        expected: [
          'Code de sortie 0 pour les deux commandes',
          'Les 3 identifiants exacts (cognidamesh-nfm-debunk, cognidamesh-nfm-lookup, cognidamesh-nfm-perinatal-check) sont retournés',
        ],
      },
      async run(ctx) {
        const expectedSkills = [
          'cognidamesh-nfm-debunk',
          'cognidamesh-nfm-lookup',
          'cognidamesh-nfm-perinatal-check',
        ];
        const cliEnv = { ...process.env, CI: '1', NO_COLOR: '1', DISABLE_TELEMETRY: '1' };

        const localRes = await runExecAsync('npx', ['-y', 'skills', 'add', '.', '--list'], {
          cwd: ctx.repoRoot,
          env: cliEnv,
        });
        const localOut = stripAnsi(`${localRes.stdout}\n${localRes.stderr}`);
        assert.equal(localRes.status, 0, `npx skills add . --list failed (${localRes.status}): ${localOut}`);
        for (const name of expectedSkills) {
          assert.equal(localOut.includes(name), true, `Local CLI --list missing skill ${name}:\n${localOut}`);
        }

        let discoveryBaseUrl = ctx.baseUrl;
        let wkServer = null;
        if (/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(ctx.baseUrl)) {
          const tmpWkDir = await ctx.trackTempDir('nfm-qa05-wk-');
          cpSync(path.join(ctx.distDir, '.well-known'), path.join(tmpWkDir, '.well-known'), {
            recursive: true,
          });
          wkServer = await startStaticServer(tmpWkDir);
          const idxPath = path.join(tmpWkDir, '.well-known', 'agent-skills', 'index.json');
          const idxRaw = readFileSync(idxPath, 'utf8');
          writeFileSync(
            idxPath,
            idxRaw.replaceAll('https://nfm.cognidamesh.org', wkServer.baseUrl),
            'utf8'
          );
          discoveryBaseUrl = wkServer.baseUrl;
        }

        let httpRes;
        try {
          httpRes = await runExecAsync(
            'npx',
            ['-y', 'skills@latest', 'add', discoveryBaseUrl, '--list'],
            {
              cwd: ctx.repoRoot,
              env: cliEnv,
            }
          );
        } finally {
          if (wkServer) {
            await wkServer.close();
          }
        }
        const httpOut = stripAnsi(`${httpRes.stdout}\n${httpRes.stderr}`);
        assert.equal(httpRes.status, 0, `npx skills@latest add ${discoveryBaseUrl} --list failed (${httpRes.status}): ${httpOut}`);
        for (const name of expectedSkills) {
          assert.equal(httpOut.includes(name), true, `HTTP well-known CLI --list missing skill ${name}:\n${httpOut}`);
        }

        return 'npx skills add . --list et npx skills@latest add http://127.0.0.1:<port> --list retournent les 3 skills';
      },
    },
  ],
};
