import { beforeEach } from "vitest";
import { resetEverythingToDefaults } from "../src/initRepository.ts";
import { resetPresenceTracking } from "../src/services/presence.service.ts";

beforeEach(async () => {
  resetPresenceTracking();
  await resetEverythingToDefaults();
});
