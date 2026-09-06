import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePassword } from "./password.js";
test("password policy permits passphrases and rejects bcrypt truncation", () => {
 assert.equal(validatePassword("a long plain passphrase"), null);
 assert.ok(validatePassword("short"));
 assert.equal(validatePassword("a".repeat(72)), null);
 assert.ok(validatePassword("a".repeat(73)));
 assert.ok(validatePassword("अ".repeat(25)));
});
