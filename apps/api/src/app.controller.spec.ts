import { Test, TestingModule } from "@nestjs/testing";

import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";

describe("AppController", () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe("root", () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe("Hello World!");
    });
  });

  describe("version", () => {
    afterEach(() => vi.unstubAllEnvs());

    it("returns the build metadata from the environment", () => {
      vi.stubEnv("GIT_COMMIT", "abc1234");
      vi.stubEnv("BUILT_AT", "2026-01-02T03:04:05Z");

      expect(appController.getVersion()).toEqual({
        commit: "abc1234",
        builtAt: "2026-01-02T03:04:05Z",
        environment: process.env.NODE_ENV,
      });
    });

    it("falls back to unknown values", () => {
      vi.stubEnv("GIT_COMMIT", "");
      vi.stubEnv("BUILT_AT", "");

      expect(appController.getVersion()).toMatchObject({ commit: "unknown", builtAt: null });
    });
  });
});
