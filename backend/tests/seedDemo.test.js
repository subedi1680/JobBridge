const { validateDemoTarget } = require("../scripts/seedDemo");

test("demo seed accepts only explicit isolated local targets and a strong supplied password", () => {
  const env = { ALLOW_DEMO_SEED: "true", DEMO_MONGODB_URI: "mongodb://127.0.0.1:27017/jobbridge_demo_test", DEMO_PASSWORD: "synthetic-only-password" };
  expect(validateDemoTarget(env)).toBe(env.DEMO_MONGODB_URI);
  for (const change of [
    { NODE_ENV: "production" }, { ALLOW_DEMO_SEED: "false" }, { DEMO_PASSWORD: "short" },
    { DEMO_MONGODB_URI: "mongodb://remote:27017/jobbridge_demo_test" },
    { DEMO_MONGODB_URI: "mongodb://localhost:27017/jobbridge" },
    { DEMO_MONGODB_URI: "mongodb://localhost:27017/jobbridge_demo_test?replicaSet=rs0" },
  ]) expect(() => validateDemoTarget({ ...env, ...change })).toThrow();
});
