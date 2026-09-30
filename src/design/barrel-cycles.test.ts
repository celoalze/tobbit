/**
 * Regressão do crash "Cannot read properties of undefined (reading 'InboxStatus')"
 * no bundle web: um arquivo dentro de src/design/components importava o barrel
 * raiz (@/design/components), que re-exporta a pasta dele — dependência circular
 * que quebra na avaliação dos módulos (Metro/Hermes), mas passa no tsc.
 *
 * Regra: dentro de src/design/**, importe direto do arquivo ou da subpasta
 * (ex: '../typography/AppText', '@/design/components/icons'), NUNCA do barrel
 * raiz '@/design/components'.
 */
import fs from 'node:fs';
import path from 'node:path';

const DESIGN_ROOT = path.join(__dirname, 'components');
const ROOT_BARREL_RE = /from\s+['"]@\/design\/components['"]/;

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name.endsWith('.test.ts') || entry.name.endsWith('.test.tsx')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('design barrel cycles', () => {
  it('nenhum arquivo em src/design importa o barrel raiz', () => {
    const offenders: string[] = [];
    for (const file of collectFiles(DESIGN_ROOT)) {
      const src = fs.readFileSync(file, 'utf8');
      if (ROOT_BARREL_RE.test(src)) offenders.push(path.relative(DESIGN_ROOT, file));
    }
    expect(offenders).toEqual([]);
  });
});
