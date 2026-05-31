// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs'); let c = fs.readFileSync('src/lib/services/excel-service.ts', 'utf-8'); c = c.replace(/\\\\\\/g, '\\').replace(/\\\\\\$/g, '$'); fs.writeFileSync('src/lib/services/excel-service.ts', c);
