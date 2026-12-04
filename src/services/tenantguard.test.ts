import { describe, expect, it } from "vitest";
import { pendingIntegrations, IntegrationNotConnectedError } from "./tenantguard";
describe("Unconnected services", () => {
  it("never reports successful sign-in", async () => {
    await expect(
      pendingIntegrations.signIn("test@example.test", "password123"),
    ).rejects.toBeInstanceOf(IntegrationNotConnectedError);
  });
  it("never reports successful signup", async () => {
    await expect(
      pendingIntegrations.signUp("test@example.test", "password123"),
    ).rejects.toBeInstanceOf(IntegrationNotConnectedError);
  });
  it("never reports a completed payment", async () => {
    await expect(pendingIntegrations.checkout()).rejects.toBeInstanceOf(
      IntegrationNotConnectedError,
    );
  });
  it("never reports that a recovery email was sent", async () => {
    await expect(pendingIntegrations.resetPassword("test@example.test")).rejects.toBeInstanceOf(
      IntegrationNotConnectedError,
    );
  });
});
