// Même contrôle à la racine du dépôt et dans un build isolé de web-app.
require('../web-app/scripts/check-boundaries.cjs');
const check = require('./check-service-boundaries.cjs');
const path = require('node:path');
for (const name of ['backend/src', 'mobile/lib']) {
  const errors = check(path.join(__dirname, '..', name), name === 'mobile/lib');
  if (errors.length) {
    console.error(name, errors);
    process.exitCode = 1;
  } else console.log(name, 'OK');
}
