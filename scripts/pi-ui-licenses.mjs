import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const sources = ['vendor/pi-ui/LICENSE', 'vendor/pi-ui/NOTICE', 'vendor/pi-ui/dist/OFL.txt'];
const outputDir = 'public/licenses/pi-ui';

for (const source of sources) {
  if (!existsSync(source)) {
    console.error(`Missing pi-ui license file ${source}`);
    process.exit(1);
  }
}

mkdirSync(outputDir, { recursive: true });

for (const source of sources) {
  copyFileSync(source, join(outputDir, basename(source)));
}
