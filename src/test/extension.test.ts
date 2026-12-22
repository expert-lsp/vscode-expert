// biome-ignore-all lint/suspicious/noEmptyBlockStatements: mocks void functions
// biome-ignore-all lint/suspicious/noExplicitAny: mocks as any

import assert from "node:assert";
import { before, beforeEach, describe, it, mock } from "node:test";
import { mockAuthentication } from "./vscode-mock.mjs";

// Track calls to key functions
let checkAndInstallCalled = false;
let languageClientCreated = false;
let languageClientArgs: { command?: string; args?: string[] } | undefined;
let languageClientServerOptions: unknown;
let languageClientOptions: any;
let sentNotifications: Array<{ method: string; params: unknown }> = [];

// Configuration values - set per test
let configValues: Record<string, unknown> = {};

describe("Extension activation with configuration", () => {
	before(async () => {
		// Mock vscode-languageclient
		mock.module("vscode-languageclient/node", {
			namedExports: {
				LanguageClient: class MockLanguageClient {
					constructor(_id: string, _name: string, serverOptions: unknown, clientOptions: unknown) {
						languageClientCreated = true;
						languageClientServerOptions = serverOptions;
						languageClientOptions = clientOptions;
						if (typeof serverOptions === "object" && serverOptions !== null) {
							languageClientArgs = serverOptions as { command: string; args?: string[] };
						}
					}
					start() {
						return Promise.resolve();
					}
					sendNotification(method: string, params: unknown) {
						sentNotifications.push({ method, params });
						return Promise.resolve();
					}
					isRunning() {
						return true;
					}
				},
			},
		});

		// Mock installation module
		mock.module("../installation", {
			namedExports: {
				checkAndInstall: async () => {
					checkAndInstallCalled = true;
					return "/installed/server/path";
				},
			},
		});

		// Mock fs for ensureDirectoryExists and isExecutableFile
		mock.module("fs", {
			namedExports: {
				existsSync: () => true,
				mkdirSync: () => {},
				lstatSync: () => ({ isFile: () => true }),
				accessSync: () => {},
				constants: { X_OK: 1 },
			},
		});

		// Mock configuration module to use our test values
		mock.module("../configuration", {
			namedExports: {
				getServerEnabled: () => configValues.enabled ?? true,
				getReleasePathOverride: () => configValues.releasePathOverride,
				getStartupFlagsOverride: () => configValues.startupFlagsOverride,
				getProjectDir: () => configValues.projectDir,
				getServerSettings: () => ({
					logLevel: configValues.logLevel ?? "info",
					projectDir: configValues.projectDir,
					elixirExecutablePath: configValues.elixirExecutablePath ?? null,
					erlangExecutablePath: configValues.erlangExecutablePath ?? null,
					compileOnType: configValues.compileOnType ?? true,
					autoFetchDependencies: configValues.autoFetchDependencies ?? true,
				}),
				getVersionManager: () => configValues.versionManager ?? "none",
			},
		});
	});

	beforeEach(() => {
		checkAndInstallCalled = false;
		languageClientCreated = false;
		languageClientArgs = undefined;
		languageClientServerOptions = undefined;
		languageClientOptions = undefined;
		sentNotifications = [];
		mockAuthentication.session = undefined;
		mockAuthentication.calls.length = 0;
		configValues = {};
	});

	describe("when expert.server.enabled is false", () => {
		it("does not start language server", async () => {
			configValues = { enabled: false };

			const { activate } = await import("../extension");
			await activate({
				globalStorageUri: { fsPath: "/test/storage" },
				subscriptions: [],
			} as any);

			assert.strictEqual(languageClientCreated, false, "LanguageClient should not be created");
			assert.strictEqual(checkAndInstallCalled, false, "checkAndInstall should not be called");
		});
	});

	describe("when expert.server.releasePathOverride is set", () => {
		it("uses override path instead of auto-install", async () => {
			configValues = {
				enabled: true,
				releasePathOverride: "/custom/server/path",
			};

			const { activate } = await import("../extension");
			await activate({
				globalStorageUri: { fsPath: "/test/storage" },
				subscriptions: [],
			} as any);

			assert.strictEqual(
				checkAndInstallCalled,
				false,
				"checkAndInstall should not be called with override",
			);
			assert.strictEqual(languageClientCreated, true, "LanguageClient should be created");
			assert.strictEqual(
				mockAuthentication.calls.length,
				0,
				"GitHub authentication should not initialize with a release override",
			);
		});
	});

	describe("when expert.server.startupFlagsOverride is set", () => {
		it("passes custom flags to server options", async () => {
			configValues = {
				enabled: true,
				releasePathOverride: "/server/path",
				startupFlagsOverride: "--debug --verbose",
			};

			const { activate } = await import("../extension");
			await activate({
				globalStorageUri: { fsPath: "/test/storage" },
				subscriptions: [],
			} as any);

			assert.strictEqual(languageClientCreated, true, "LanguageClient should be created");
			assert.deepStrictEqual(languageClientArgs?.args, ["--debug", "--verbose"]);
		});
	});

	describe("when no startupFlagsOverride is set", () => {
		it("uses default --stdio flag", async () => {
			configValues = {
				enabled: true,
				releasePathOverride: "/server/path",
			};

			const { activate } = await import("../extension");
			await activate({
				globalStorageUri: { fsPath: "/test/storage" },
				subscriptions: [],
			} as any);

			assert.strictEqual(languageClientCreated, true, "LanguageClient should be created");
			assert.deepStrictEqual(languageClientArgs?.args, ["--stdio"]);
		});
	});

	describe("when startupFlagsOverride includes --port", () => {
		it("uses TCP transport and skips auto-install", async () => {
			configValues = {
				enabled: true,
				startupFlagsOverride: "--port 9000",
			};

			const { activate } = await import("../extension");
			await activate({
				globalStorageUri: { fsPath: "/test/storage" },
				subscriptions: [],
			} as any);

			assert.strictEqual(checkAndInstallCalled, false, "Should skip auto-install for TCP");
			assert.strictEqual(languageClientCreated, true, "LanguageClient should be created");
			assert.strictEqual(
				typeof languageClientServerOptions,
				"function",
				"ServerOptions should be a function for TCP",
			);
		});
	});

	describe("when expert.server.compileOnType changes", () => {
		it("sends the setting during initialization and configuration changes", async () => {
			configValues = {
				enabled: true,
				releasePathOverride: "/server/path",
				compileOnType: false,
			};

			const { activate } = await import("../extension");
			await activate({
				globalStorageUri: { fsPath: "/test/storage" },
				subscriptions: [],
			} as any);

			assert.strictEqual(languageClientOptions.initializationOptions.compileOnType, false);

			configValues.compileOnType = true;
			await languageClientOptions.middleware.workspace.didChangeConfiguration([], () => {});

			assert.deepStrictEqual(sentNotifications, [
				{
					method: "workspace/didChangeConfiguration",
					params: {
						settings: {
							logLevel: "info",
							projectDir: undefined,
							elixirExecutablePath: null,
							erlangExecutablePath: null,
							compileOnType: true,
							autoFetchDependencies: true,
						},
					},
				},
			]);
		});
	});

	describe("when expert.server.autoFetchDependencies changes", () => {
		it("sends the setting during initialization and configuration changes", async () => {
			configValues = {
				enabled: true,
				releasePathOverride: "/server/path",
				autoFetchDependencies: false,
			};

			const { activate } = await import("../extension");
			await activate({
				globalStorageUri: { fsPath: "/test/storage" },
				subscriptions: [],
			} as any);

			assert.strictEqual(languageClientOptions.initializationOptions.autoFetchDependencies, false);

			configValues.autoFetchDependencies = true;
			await languageClientOptions.middleware.workspace.didChangeConfiguration([], () => {});

			assert.deepStrictEqual(sentNotifications, [
				{
					method: "workspace/didChangeConfiguration",
					params: {
						settings: {
							logLevel: "info",
							projectDir: undefined,
							elixirExecutablePath: null,
							erlangExecutablePath: null,
							compileOnType: true,
							autoFetchDependencies: true,
						},
					},
				},
			]);
		});
	});

	describe("when the server requests the configuration", () => {
		it("answers with the current server settings", async () => {
			configValues = {
				enabled: true,
				releasePathOverride: "/server/path",
				compileOnType: true,
			};

			const { activate } = await import("../extension");
			await activate({
				globalStorageUri: { fsPath: "/test/storage" },
				subscriptions: [],
			} as any);

			configValues.compileOnType = false;
			const response = languageClientOptions.middleware.workspace.configuration({ items: [{}] });

			assert.deepStrictEqual(response, [
				{
					logLevel: "info",
					projectDir: undefined,
					elixirExecutablePath: null,
					erlangExecutablePath: null,
					compileOnType: false,
					autoFetchDependencies: true,
				},
			]);
		});
	});

	describe("when runtime executable paths change", () => {
		it("sends configured paths and explicit nulls when they are cleared", async () => {
			configValues = {
				enabled: true,
				releasePathOverride: "/server/path",
				elixirExecutablePath: "/opt/elixir/bin/elixir",
				erlangExecutablePath: "/opt/erlang/bin/erl",
			};

			const { activate } = await import("../extension");
			await activate({
				globalStorageUri: { fsPath: "/test/storage" },
				subscriptions: [],
			} as any);

			assert.deepStrictEqual(languageClientOptions.initializationOptions, {
				logLevel: "info",
				projectDir: undefined,
				elixirExecutablePath: "/opt/elixir/bin/elixir",
				erlangExecutablePath: "/opt/erlang/bin/erl",
				compileOnType: true,
				autoFetchDependencies: true,
			});

			configValues.elixirExecutablePath = undefined;
			configValues.erlangExecutablePath = undefined;
			await languageClientOptions.middleware.workspace.didChangeConfiguration([], () => {});

			assert.deepStrictEqual(sentNotifications, [
				{
					method: "workspace/didChangeConfiguration",
					params: {
						settings: {
							logLevel: "info",
							projectDir: undefined,
							elixirExecutablePath: null,
							erlangExecutablePath: null,
							compileOnType: true,
							autoFetchDependencies: true,
						},
					},
				},
			]);
		});
	});
});
