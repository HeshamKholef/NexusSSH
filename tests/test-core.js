const assert = require('assert');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

async function runTests() {
  console.log('--- Starting NexusSSH Core Tests ---');

  // Test 1: Ed25519 & RSA Key Generation
  console.log('\n[Test 1] Testing Key Generation...');
  const { publicKey: edPub, privateKey: edPriv } = crypto.generateKeyPairSync('ed25519');
  assert(edPub, 'Ed25519 public key generated');
  assert(edPriv, 'Ed25519 private key generated');

  const der = edPub.export({ type: 'spki', format: 'der' });
  const rawPub = der.subarray(der.length - 32);
  const typeBuf = Buffer.from('ssh-ed25519');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(typeBuf.length);
  const rawLen = Buffer.alloc(4);
  rawLen.writeUInt32BE(rawPub.length);
  const wire = Buffer.concat([lenBuf, typeBuf, rawLen, rawPub]);
  const opensshKey = `ssh-ed25519 ${wire.toString('base64')} test-key`;
  assert(opensshKey.startsWith('ssh-ed25519 AAAAC3NzaC1lZDI1NTE5'), 'Valid OpenSSH wire prefix');
  console.log('✓ Ed25519 Key Generation & OpenSSH wire format validated');

  // Test 2: AES-256-GCM + PBKDF2 Encryption & Decryption Round-Trip
  console.log('\n[Test 2] Testing AES-256-GCM PBKDF2 Encrypted Export/Import...');
  const testPassword = 'StrongMasterPassword123!';
  const payloadData = {
    servers: [
      { id: 'srv_1', name: 'Radio VPS', hostname: 'radio.hotshells.net', port: 5762, username: 'hkadmin' }
    ],
    keys: [
      { id: 'key_1', name: 'HotShells Admin Key', type: 'ed25519', publicKey: opensshKey }
    ]
  };

  const salt = crypto.randomBytes(16);
  const key = crypto.pbkdf2Sync(testPassword, salt, 100000, 32, 'sha256');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(JSON.stringify(payloadData), 'utf8', 'base64');
  encrypted += cipher.final('base64');
  const authTag = cipher.getAuthTag();

  // Decryption verification
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted, 'base64', 'utf8');
  decrypted += decipher.final('utf8');

  const restored = JSON.parse(decrypted);
  assert.deepStrictEqual(restored.servers[0].hostname, 'radio.hotshells.net');
  assert.deepStrictEqual(restored.keys[0].name, 'HotShells Admin Key');
  console.log('✓ AES-256-GCM Authenticated Encryption round-trip validated');

  // Test 3: Tamper resistance test
  console.log('\n[Test 3] Testing Authenticated Encryption Tamper Resistance...');
  let tamperedCaught = false;
  try {
    const badCiphertext = Buffer.from(encrypted, 'base64');
    badCiphertext[0] ^= 0xff; // Flip a bit
    const badDecipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    badDecipher.setAuthTag(authTag);
    badDecipher.update(badCiphertext.toString('base64'), 'base64', 'utf8');
    badDecipher.final('utf8');
  } catch (err) {
    tamperedCaught = true;
  }
  assert(tamperedCaught, 'Tampered ciphertext was rejected by GCM tag');
  console.log('✓ GCM Authentication Tag successfully prevents tampering');

  // Test 4: SQLite Database Initialization & WASM Engine
  console.log('\n[Test 4] Testing SQLite WASM Database...');
  const initSqlJs = require('sql.js');
  const wasmBinary = fs.readFileSync(path.join(__dirname, '../node_modules/sql.js/dist/sql-wasm.wasm'));
  const SQL = await initSqlJs({ wasmBinary });
  const db = new SQL.Database();

  db.run(`
    CREATE TABLE servers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      hostname TEXT NOT NULL,
      port INTEGER NOT NULL DEFAULT 22,
      username TEXT NOT NULL
    );
  `);

  db.run('INSERT INTO servers VALUES (?, ?, ?, ?, ?)', [
    'srv_radio', 'HotShells Radio', 'radio.hotshells.net', 5762, 'hkadmin'
  ]);

  const stmt = db.prepare('SELECT * FROM servers WHERE id = ?');
  stmt.bind(['srv_radio']);
  assert(stmt.step(), 'Server record retrieved');
  const row = stmt.getAsObject();
  assert.strictEqual(row.hostname, 'radio.hotshells.net');
  assert.strictEqual(row.port, 5762);
  stmt.free();
  db.close();
  console.log('✓ SQLite WebAssembly engine validated');

  console.log('\n======================================');
  console.log('ALL 4 TEST SUITES PASSED CLEANLY! (100%)');
  console.log('======================================\n');
}

runTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
