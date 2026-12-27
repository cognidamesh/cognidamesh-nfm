// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

function copyWorkspaceToTemp(repoRoot, tmpRoot) {
  const files = [
    'AGENTS.md',
    'LICENSE',
    'LICENSE-CONTENT',
    'NOTICE',
    'build.mjs',
    'CONTENT-SCHEMA.md',
    'package.json',
    'package-lock.json',
    'README.md',
    '.gitignore',
    'Makefile',
    '.zenodo.json',
    'gemini-extension.json',
    'skills.json',
    'llms-install.md',
  ];
  for (const f of files) {
    const src = path.join(repoRoot, f);
    if (existsSync(src)) cpSync(src, path.join(tmpRoot, f));
  }
  for (const dir of ['.github', '.claude-plugin', '.cursor-plugin', 'src', 'scripts', 'skills', 'content', 'dist']) {
    const src = path.join(repoRoot, dir);
    if (existsSync(src)) cpSync(src, path.join(tmpRoot, dir), { recursive: true });
  }
  cpSync(path.join(repoRoot, 'evals/datasets'), path.join(tmpRoot, 'evals/datasets'), {
    recursive: true,
  });
  cpSync(path.join(repoRoot, 'qa'), path.join(tmpRoot, 'qa'), {
    recursive: true,
    filter: (src) => !src.includes(`${path.sep}results`),
  });
  const recipesSrc = path.join(repoRoot, 'recipes');
  if (existsSync(recipesSrc)) {
    cpSync(recipesSrc, path.join(tmpRoot, 'recipes'), {
      recursive: true,
      filter: (src) => !src.includes(`${path.sep}results`),
    });
  }
  const nmSrc = path.join(repoRoot, 'node_modules');
  if (existsSync(nmSrc)) {
    symlinkSync(nmSrc, path.join(tmpRoot, 'node_modules'), 'dir');
  }
}

function runCheckIn(tmpRoot) {
  const res = spawnSync('node', ['scripts/check.mjs'], {
    cwd: tmpRoot,
    encoding: 'utf8',
  });
  return {
    status: res.status,
    output: `${res.stdout || ''}\n${res.stderr || ''}`,
  };
}

export default {
  id: '07-content-authoring-and-guardrails',
  number: '07',
  title: 'Tests négatifs d’édition et garde-fous de scripts/check.mjs (copie isolée)',
  scope: 'local',
  objective:
    'Prouver dans une copie temporaire isolée (sans jamais modifier le dépôt) que scripts/check.mjs rejette : rupture de parité FR/EN, frontmatter invalide, lien interne cassé et motif interdit.',
  prerequisites: ['Build présent dans dist/'],
  defaultBaseUrl: null,
  steps: [
    {
      id: 'prepare-isolated-copy',
      title: 'Cloner l’espace de travail dans un répertoire temporaire isolé et vérifier baseline verte',
      manual: {
        description: 'Copier le projet dans $(mktemp -d) et vérifier que node scripts/check.mjs passe avant toute mutation négative.',
        commands: () => [
          'TMP_WS="$(mktemp -d)"',
          'cp -r AGENTS.md LICENSE LICENSE-CONTENT NOTICE build.mjs CONTENT-SCHEMA.md package.json package-lock.json README.md .gitignore Makefile .github src scripts skills content dist qa "${TMP_WS}/"',
          '[ -d recipes ] && cp -r recipes "${TMP_WS}/" || true',
          'mkdir -p "${TMP_WS}/evals" && cp -r evals/datasets "${TMP_WS}/evals/"',
          'ln -s "$(pwd)/node_modules" "${TMP_WS}/node_modules"',
          '(cd "${TMP_WS}" && node scripts/check.mjs)',
        ],
        expected: ['Baseline check dans TMP_WS sort avec code 0'],
      },
      async run(ctx) {
        const tmpRoot = await ctx.trackTempDir('nfm-qa07-');
        copyWorkspaceToTemp(ctx.repoRoot, tmpRoot);
        const baseline = runCheckIn(tmpRoot);
        assert.equal(baseline.status, 0, `Baseline check failed in temp copy:\n${baseline.output}`);
        ctx.state.tmpRoot = tmpRoot;
        return 'Copie temporaire isolée prête et baseline check verte';
      },
    },
    {
      id: 'reject-fr-en-parity-break',
      title: 'Test négatif 1 : rejeter une rupture de parité FR/EN',
      manual: {
        description: 'Créer une fiche FR orpheline dans la copie temporaire et vérifier que scripts/check.mjs échoue.',
        commands: () => [
          'cp "${TMP_WS}/content/fr/fiches/homeopathie.md" "${TMP_WS}/content/fr/fiches/test-parite-orpheline.md"',
          '(cd "${TMP_WS}" && ! node scripts/check.mjs)',
          'rm -f "${TMP_WS}/content/fr/fiches/test-parite-orpheline.md"',
        ],
        expected: ['Code de sortie non nul avec erreur "FR/EN file parity mismatch"'],
      },
      async run(ctx) {
        const tmpRoot = ctx.state.tmpRoot;
        const orphan = path.join(tmpRoot, 'content/fr/fiches/test-parite-orpheline.md');
        writeFileSync(
          orphan,
          readFileSync(path.join(tmpRoot, 'content/fr/fiches/homeopathie.md'), 'utf8'),
          'utf8'
        );
        try {
          const res = runCheckIn(tmpRoot);
          assert.notEqual(res.status, 0, 'Expected parity break to fail check.mjs');
          assert.match(res.output, /FR\/EN file parity mismatch/);
          return 'Rupture de parité FR/EN rejetée comme attendu';
        } finally {
          rmSync(orphan, { force: true });
        }
      },
    },
    {
      id: 'reject-invalid-frontmatter',
      title: 'Test négatif 2 : rejeter un frontmatter YAML invalide (evidenceLevel non canonique et ---js)',
      manual: {
        description: 'Altérer evidenceLevel ou injecter ---js dans la copie temporaire et vérifier le rejet.',
        commands: () => [
          'sed -i "s/refute-ou-risque-majeur/niveau-invente/" "${TMP_WS}/content/fr/fiches/homeopathie.md"',
          '(cd "${TMP_WS}" && ! node scripts/check.mjs)',
        ],
        expected: ['Code de sortie non nul avec erreur "Non-canonical evidenceLevel" et rejet de "---js"'],
      },
      async run(ctx) {
        const tmpRoot = ctx.state.tmpRoot;
        const target = path.join(tmpRoot, 'content/fr/fiches/homeopathie.md');
        const original = readFileSync(target, 'utf8');
        try {
          writeFileSync(
            target,
            original.replace('refute-ou-risque-majeur', 'niveau-invente'),
            'utf8'
          );
          const r1 = runCheckIn(tmpRoot);
          assert.notEqual(r1.status, 0, 'Expected invalid evidenceLevel to fail check.mjs');
          assert.match(r1.output, /Non-canonical evidenceLevel/);

          writeFileSync(target, original.replace(/^---\n/, '---js\n'), 'utf8');
          const r2 = runCheckIn(tmpRoot);
          assert.notEqual(r2.status, 0, 'Expected ---js frontmatter to fail check.mjs');
          assert.match(r2.output, /Non-YAML frontmatter engine rejected/i);
          return 'Frontmatter invalide (evidenceLevel non canonique + ---js) rejeté';
        } finally {
          writeFileSync(target, original, 'utf8');
        }
      },
    },
    {
      id: 'reject-broken-internal-link',
      title: 'Test négatif 3 : rejeter un lien interne cassé dans dist/',
      manual: {
        description: 'Injecter un lien href="/fr/fiches/lien-inexistant/" dans dist/fr/a-propos/index.html (copie temporaire) et vérifier le rejet.',
        commands: () => [
          'printf \'<a href="/fr/fiches/lien-inexistant/">cassé</a>\' >> "${TMP_WS}/dist/fr/a-propos/index.html"',
          '(cd "${TMP_WS}" && ! node scripts/check.mjs)',
        ],
        expected: ['Code de sortie non nul avec erreur "Broken internal link"'],
      },
      async run(ctx) {
        const tmpRoot = ctx.state.tmpRoot;
        const target = path.join(tmpRoot, 'dist/fr/a-propos/index.html');
        const original = readFileSync(target, 'utf8');
        try {
          writeFileSync(
            target,
            `${original}\n<a href="/fr/fiches/lien-inexistant-test/">broken</a>\n`,
            'utf8'
          );
          const res = runCheckIn(tmpRoot);
          assert.notEqual(res.status, 0, 'Expected broken internal link to fail check.mjs');
          assert.match(res.output, /Broken internal link/);
          return 'Lien interne cassé rejeté par check.mjs';
        } finally {
          writeFileSync(target, original, 'utf8');
        }
      },
    },
    {
      id: 'reject-forbidden-pattern',
      title: 'Test négatif 4 : rejeter un motif interdit ou une URL externe hors liste blanche dans le contenu source',
      manual: {
        description: 'Injecter dynamiquement un motif interdit dans content/fr/a-propos.md (copie temporaire), vérifier l’échec, puis nettoyer.',
        commands: () => [
          'BAD_TOKEN="$(node -e "process.stdout.write(Buffer.from(\'bXlzcHJlYWRzaG9w\', \'base64\').toString())")"',
          'printf "\\n%s\\n" "${BAD_TOKEN}" >> "${TMP_WS}/content/fr/a-propos.md"',
          '(cd "${TMP_WS}" && ! node scripts/check.mjs)',
          'rm -rf "${TMP_WS}"',
        ],
        expected: ['Code de sortie non nul avec erreur "Forbidden pattern" ou "Unallowlisted" et dépôt principal intact'],
      },
      async run(ctx) {
        const tmpRoot = ctx.state.tmpRoot;
        const target = path.join(tmpRoot, 'content/fr/a-propos.md');
        const original = readFileSync(target, 'utf8');
        const forbiddenToken = Buffer.from('bXlzcHJlYWRzaG9w', 'base64').toString('utf8');
        const forbiddenTypo = Buffer.from('bm9mdWNrbWVk', 'base64').toString('utf8');
        const badExternalUrl = ['https://', 'nofakemed.fr', '/boutique/'].join('');
        try {
          writeFileSync(target, `${original}\n${forbiddenToken}\n`, 'utf8');
          const res1 = runCheckIn(tmpRoot);
          assert.notEqual(res1.status, 0, 'Expected forbidden pattern to fail check.mjs');
          assert.match(res1.output, /Forbidden pattern/);

          writeFileSync(target, `${original}\n${forbiddenTypo}\n`, 'utf8');
          const res2 = runCheckIn(tmpRoot);
          assert.notEqual(res2.status, 0, 'Expected forbidden typo to fail check.mjs');
          assert.match(res2.output, /Forbidden pattern/);

          writeFileSync(target, `${original}\n${badExternalUrl}\n`, 'utf8');
          const res3 = runCheckIn(tmpRoot);
          assert.notEqual(res3.status, 0, 'Expected unallowlisted URL to fail check.mjs');
          assert.match(res3.output, /Unallowlisted nofakemed\.fr URL/);

          return 'Motifs interdits et URL hors liste blanche rejetés par check.mjs (dépôt principal inchangé)';
        } finally {
          writeFileSync(target, original, 'utf8');
        }
      },
    },
    {
      id: 'reject-ambiguous-source-hierarchy',
      title: 'Test négatif 5 : rejeter un ancien titre ambigu ou l’absence de cadrage Palier 2',
      manual: {
        description:
          'Dans la copie temporaire, réinjecter un ancien titre inversé ou supprimer la phrase de cadrage Palier 2 et vérifier que scripts/check.mjs échoue.',
        commands: () => [
          'sed -i "s/Sources et lectures complémentaires/Ressources rationnelles \\& références primaires/" "${TMP_WS}/content/fr/fiches/homeopathie.md"',
          '(cd "${TMP_WS}" && ! node scripts/check.mjs)',
        ],
        expected: [
          'Code de sortie non nul avec erreur "Ambiguous legacy source wording" ou "Missing Tier 2 epistemic framing note"',
        ],
      },
      async run(ctx) {
        const tmpRoot = ctx.state.tmpRoot;
        const frTarget = path.join(tmpRoot, 'content/fr/fiches/homeopathie.md');
        const enTarget = path.join(tmpRoot, 'content/en/fiches/homeopathie.md');
        const frOriginal = readFileSync(frTarget, 'utf8');
        const enOriginal = readFileSync(enTarget, 'utf8');
        try {
          writeFileSync(
            frTarget,
            frOriginal.replace(
              '## Sources et lectures complémentaires',
              '## Ressources rationnelles & références primaires'
            ),
            'utf8'
          );
          const r1 = runCheckIn(tmpRoot);
          assert.notEqual(r1.status, 0, 'Expected legacy references heading to fail check.mjs');
          assert.match(r1.output, /Ambiguous legacy source wording|canonical references/i);
          writeFileSync(frTarget, frOriginal, 'utf8');

          writeFileSync(
            enTarget,
            enOriginal.replace('without carrying the same evidentiary authority as official health bodies', 'context note removed'),
            'utf8'
          );
          const r2 = runCheckIn(tmpRoot);
          assert.notEqual(r2.status, 0, 'Expected missing Tier 2 framing note to fail check.mjs');
          assert.match(r2.output, /Tier 2 epistemic framing note/i);
          return 'Régression hiérarchie des sources (titre ambigu + absence de cadrage Palier 2) rejetée';
        } finally {
          writeFileSync(frTarget, frOriginal, 'utf8');
          writeFileSync(enTarget, enOriginal, 'utf8');
        }
      },
    },
    {
      id: 'reject-cochrane-cam-and-purged-cdsr',
      title: 'Test négatif 6 : rejeter cam.cochrane.org, les IDs CDSR purgés et blogshot/Evidence Map',
      manual: {
        description:
          'Dans la copie temporaire, injecter cam.cochrane.org, un identifiant CDSR purgé (CD010671.pub3 / CD009290.pub3) et une référence blogshot/Evidence Map, puis vérifier que scripts/check.mjs échoue.',
        commands: () => [
          'printf "\\nhttps://cam.cochrane.org/\\n" >> "${TMP_WS}/content/fr/fiches/homeopathie.md"',
          '(cd "${TMP_WS}" && ! node scripts/check.mjs)',
        ],
        expected: [
          'Code de sortie non nul pour cam.cochrane.org (fiche & skill), CD010671.pub3, CD009290.pub3 et blogshot / Evidence Map',
        ],
      },
      async run(ctx) {
        const tmpRoot = ctx.state.tmpRoot;
        const ficheTarget = path.join(tmpRoot, 'content/fr/fiches/homeopathie.md');
        const skillTarget = path.join(tmpRoot, 'skills/cognidamesh-nfm-lookup/SKILL.md');
        const ficheOriginal = readFileSync(ficheTarget, 'utf8');
        const skillOriginal = readFileSync(skillTarget, 'utf8');
        try {
          writeFileSync(ficheTarget, `${ficheOriginal}\nhttps://cam.cochrane.org/\n`, 'utf8');
          const rCamFiche = runCheckIn(tmpRoot);
          assert.notEqual(rCamFiche.status, 0, 'Expected cam.cochrane.org in fiche to fail check.mjs');
          assert.match(rCamFiche.output, /cam\.cochrane\.org/);

          writeFileSync(ficheTarget, `${ficheOriginal}\nCD010671.pub3\n`, 'utf8');
          const rRouge = runCheckIn(tmpRoot);
          assert.notEqual(rRouge.status, 0, 'Expected purged ROUGE CDSR ID to fail check.mjs');
          assert.match(rRouge.output, /Purged\/retired CDSR identifier/);

          writeFileSync(ficheTarget, `${ficheOriginal}\nCD009290.pub3\n`, 'utf8');
          const rOrange = runCheckIn(tmpRoot);
          assert.notEqual(rOrange.status, 0, 'Expected retired ORANGE CDSR ID to fail check.mjs');
          assert.match(rOrange.output, /Purged\/retired CDSR identifier/);

          writeFileSync(ficheTarget, `${ficheOriginal}\nVoir ce blogshot et cette Evidence Map.\n`, 'utf8');
          const rCamOut = runCheckIn(tmpRoot);
          assert.notEqual(rCamOut.status, 0, 'Expected blogshot/Evidence Map in fiche to fail check.mjs');
          assert.match(rCamOut.output, /blogshot\/Evidence Map/);
          writeFileSync(ficheTarget, ficheOriginal, 'utf8');

          writeFileSync(skillTarget, `${skillOriginal}\nhttps://cam.cochrane.org/\n`, 'utf8');
          const rCamSkill = runCheckIn(tmpRoot);
          assert.notEqual(rCamSkill.status, 0, 'Expected cam.cochrane.org in skill to fail check.mjs');
          assert.match(rCamSkill.output, /cam\.cochrane\.org/);

          return 'Garde-fous Cochrane CAM (cam.cochrane.org, IDs CDSR purgés, blogshot/Evidence Map) vérifiés';
        } finally {
          writeFileSync(ficheTarget, ficheOriginal, 'utf8');
          writeFileSync(skillTarget, skillOriginal, 'utf8');
        }
      },
    },
    {
      id: 'reject-distorted-results',
      title: 'Rejeter les altérations de résultats cliniques et de références',
      manual: {
        description: 'Dans une copie isolée, fausser un résultat, un dénominateur, une traduction, puis une référence à la fois.',
        commands: () => ['npm run qa -- 07-content-authoring-and-guardrails'],
        expected: ['Chaque altération est rejetée par le contrôle éditorial correspondant.'],
      },
      async run(ctx) {
        const files = [
          ['fr/dossiers/perinatalite-petite-enfance.md',
            (s) => s.replace('99 signalements compatibles', '99 intoxications confirmées, 99 signalements compatibles'),
            /Do not turn safety reports/],
          ['en/fiches/medecine-integrative.md', (s) => s.replace('1.39', '1.93'), /inconsistent clinical result/],
          ['fr/fiches/hydrotherapie-du-colon.md',
            (s) => s.replace('10 personnes', '6 personnes').replace('6 sont décédées', '10 sont décédées'),
            /inconsistent clinical result/],
          ['en/fiches/osteopathie.md', (s) => s.replace('20 points', '15 points'), /inconsistent clinical result/],
          ['fr/fiches/chiropraxie.md', (s) => s.replace('2 essais réunissant 446', '51 essais réunissant 446'),
            /inconsistent clinical result/],
          ['en/fiches/aromatherapie.md',
            (s) => s.replace('breathing difficulties', 'respiratory distress'), /inconsistent clinical result/],
          ['fr/fiches/medecine-integrative.md', (s) => s.replace('80,3 %', '83,0 %'), /inconsistent clinical result/],
          ['fr/fiches/meditation.md',
            (s) => s.replace('10.1016/S0140-6736(14)62222-4', '$& et 10.1016/S0140-6736(16)31731-7'),
            /DOI mismatch for PMID 25907157/],
          ['fr/fiches/meditation.md', (s) => s.replace(/^.*27707494.*$/gm, ''), /Cite notice 27707494/],
        ];
        for (const [file, mutate, reason] of files) {
          const target = path.join(ctx.state.tmpRoot, 'content', file);
          const original = readFileSync(target, 'utf8');
          try {
            const changed = mutate(original);
            assert.notEqual(changed, original);
            writeFileSync(target, changed, 'utf8');
            const result = runCheckIn(ctx.state.tmpRoot);
            assert.notEqual(result.status, 0);
            assert.match(result.output, reason);
          } finally {
            writeFileSync(target, original, 'utf8');
          }
        }
        return `${files.length} altérations cliniques ou bibliographiques rejetées`;
      },
    },
    {
      id: 'reject-tier2-parity-and-language-order',
      title: 'Test négatif 7 : rejeter un écart d’ensemble Palier 2 ou une violation d’ordre linguistique FR/EN',
      manual: {
        description:
          'Dans une copie isolée, vérifier que scripts/check.mjs rejette (a) une URL Palier 2 retirée d’une seule langue, (b) une puce EN avant une puce FR sur /fr/ et (c) une puce FR avant une puce EN sur /en/.',
        commands: () => ['npm run qa -- 07-content-authoring-and-guardrails'],
        expected: [
          'Code de sortie non nul pour FR/EN publication or reading mismatch et Tier 2 language order violation sur /fr/ et /en/',
        ],
      },
      async run(ctx) {
        const tmpRoot = ctx.state.tmpRoot;
        const frTarget = path.join(tmpRoot, 'content/fr/fiches/homeopathie.md');
        const enTarget = path.join(tmpRoot, 'content/en/fiches/homeopathie.md');
        const frOriginal = readFileSync(frTarget, 'utf8');
        const enOriginal = readFileSync(enTarget, 'utf8');

        const moveLineBefore = (content, needle, beforeNeedle) => {
          const lines = content.split('\n');
          const fromIdx = lines.findIndex((line) => line.includes(needle));
          const toIdx = lines.findIndex((line) => line.includes(beforeNeedle));
          assert(fromIdx !== -1 && toIdx !== -1 && fromIdx > toIdx, `Could not move "${needle}" before "${beforeNeedle}"`);
          const [moved] = lines.splice(fromIdx, 1);
          lines.splice(toIdx, 0, moved);
          return lines.join('\n');
        };

        try {
          // (a) Tier 2 URL set mismatch between FR and EN (EN keeps valid EN-first order)
          const enLines = enOriginal.split('\n');
          const crukIdx = enLines.findIndex((line) => line.startsWith('- **Cancer Research UK**'));
          assert(crukIdx !== -1, 'Could not find Cancer Research UK bullet in en/fiches/homeopathie.md');
          enLines.splice(crukIdx, 1);
          writeFileSync(enTarget, enLines.join('\n'), 'utf8');
          const rMismatch = runCheckIn(tmpRoot);
          assert.notEqual(rMismatch.status, 0, 'Expected Tier 2 URL set mismatch to fail check.mjs');
          assert.match(rMismatch.output, /FR\/EN publication or reading mismatch on fiches\/homeopathie/);
          writeFileSync(enTarget, enOriginal, 'utf8');

          // (b) Language order violation on /fr/ (EN bullet before FR bullet)
          writeFileSync(
            frTarget,
            moveLineBefore(frOriginal, '- **Joe Schwarcz, McGill OSS**', '- **AFIS**'),
            'utf8'
          );
          const rFrOrder = runCheckIn(tmpRoot);
          assert.notEqual(rFrOrder.status, 0, 'Expected FR Tier 2 order violation to fail check.mjs');
          assert.match(rFrOrder.output, /Tier 2 language order violation in content\/fr\/fiches\/homeopathie\.md/);
          writeFileSync(frTarget, frOriginal, 'utf8');

          // (c) Language order violation on /en/ (FR bullet before EN bullet)
          writeFileSync(
            enTarget,
            moveLineBefore(enOriginal, '- **AFIS**', '- **Joe Schwarcz, McGill OSS**'),
            'utf8'
          );
          const rEnOrder = runCheckIn(tmpRoot);
          assert.notEqual(rEnOrder.status, 0, 'Expected EN Tier 2 order violation to fail check.mjs');
          assert.match(rEnOrder.output, /Tier 2 language order violation in content\/en\/fiches\/homeopathie\.md/);

          return 'Écart d’ensemble Palier 2 et violations d’ordre linguistique (/fr/ et /en/) rejetés';
        } finally {
          writeFileSync(frTarget, frOriginal, 'utf8');
          writeFileSync(enTarget, enOriginal, 'utf8');
        }
      },
    },
  ],
};
