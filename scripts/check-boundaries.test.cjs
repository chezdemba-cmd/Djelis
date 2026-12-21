const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const check = require('./check-service-boundaries.cjs');

function fixture(t, sources) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'djelis-boundaries-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(sources)) {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  }
  return root;
}

test('Flutter refuses internal imports, core to features and cycles', t => {
  const root = fixture(t, {
    'core/a.dart': "import 'package:djelis_mobile/features/auth/auth.dart';",
    'features/auth/auth.dart': "export '../profile/private.dart';",
    'features/profile/profile.dart': "import '../auth/auth.dart';",
  });
  assert.equal(check(root, true).length, 3);
});

test('Nest permits contracts and rejects private imports and reexports', t => {
  const root = fixture(t, {
    'admin/controller.ts': `import "../auth/access";
      export * from "../auth/roles.guard";
      const load = () => import("../catalog/media-sanitizer");
      const auth = require("../auth/auth.service");`,
  });
  assert.equal(check(root, false).length, 3);
});
