import { prisma } from "./config/prisma.js";
import { closeRedis } from "./config/redis.js";
import { DEMO_ACCOUNTS, seedDemo } from "./services/demo.service.js";

/** Idempotent: demo accounts and the three demo boards. Safe to run on every start. */
try {
  const r = await seedDemo();
  console.log(r.created ? "Demo boards created." : "Demo boards already there.");
  console.log("Demo sign-ins:");
  for (const a of DEMO_ACCOUNTS) console.log(`  ${a.role.padEnd(5)} ${a.email} / ${a.password}`);
} finally {
  await prisma.$disconnect();
  await closeRedis();
}
