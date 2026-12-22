import assert from "node:assert";
import { before, beforeEach, describe, it } from "node:test";
import { mockConfigValues, mockUpdateCalls } from "./vscode-mock.mjs";

type ConfigurationModule = typeof import("../configuration");

describe("Configuration", () => {
	let Configuration: ConfigurationModule;

	before(async () => {
		Configuration = await import("../configuration");
	});

	beforeEach(() => {
		mockConfigValues.values = {};
		mockUpdateCalls.calls = [];
	});

	describe("getServerEnabled", () => {
		it("returns true by default when not configured", () => {
			assert.strictEqual(Configuration.getServerEnabled(), true);
		});

		it("returns true when explicitly enabled", () => {
			mockConfigValues.values = { enabled: true };
			assert.strictEqual(Configuration.getServerEnabled(), true);
		});

		it("returns false when explicitly disabled", () => {
			mockConfigValues.values = { enabled: false };
			assert.strictEqual(Configuration.getServerEnabled(), false);
		});
	});

	describe("getReleasePathOverride", () => {
		it("returns undefined by default when not configured", () => {
			assert.strictEqual(Configuration.getReleasePathOverride(), undefined);
		});

		it("returns the configured path", () => {
			mockConfigValues.values = { releasePathOverride: "/path/to/custom/expert_distribution" };
			assert.strictEqual(
				Configuration.getReleasePathOverride(),
				"/path/to/custom/expert_distribution",
			);
		});
	});

	describe("getStartupFlagsOverride", () => {
		it("returns undefined by default when not configured", () => {
			assert.strictEqual(Configuration.getStartupFlagsOverride(), undefined);
		});

		it("returns the configured flags", () => {
			mockConfigValues.values = { startupFlagsOverride: "--debug --verbose" };
			assert.strictEqual(Configuration.getStartupFlagsOverride(), "--debug --verbose");
		});
	});

	describe("getLogLevel", () => {
		it("returns 'info' by default when not configured", () => {
			assert.strictEqual(Configuration.getLogLevel(), "info");
		});

		it("returns the configured log level", () => {
			mockConfigValues.values = { logLevel: "error" };
			assert.strictEqual(Configuration.getLogLevel(), "error");
		});
	});

	describe("getFileLogLevel", () => {
		it("returns 'default' by default when not configured", () => {
			assert.strictEqual(Configuration.getFileLogLevel(), "default");
		});

		it("returns the configured file log level", () => {
			mockConfigValues.values = { fileLogLevel: "debug" };
			assert.strictEqual(Configuration.getFileLogLevel(), "debug");
		});
	});

	describe("getWorkspaceSymbolsMinQueryLength", () => {
		it("returns 2 by default when not configured", () => {
			assert.strictEqual(Configuration.getWorkspaceSymbolsMinQueryLength(), 2);
		});

		it("returns the configured value", () => {
			mockConfigValues.values = { "workspaceSymbols.minQueryLength": 0 };
			assert.strictEqual(Configuration.getWorkspaceSymbolsMinQueryLength(), 0);
		});
	});

	describe("getProjectDir", () => {
		it("returns undefined by default when not configured", () => {
			assert.strictEqual(Configuration.getProjectDir(), undefined);
		});

		it("returns the configured project directory", () => {
			mockConfigValues.values = { projectDir: "subdirectory" };
			assert.strictEqual(Configuration.getProjectDir(), "subdirectory");
		});
	});

	describe("getElixirSourcePath", () => {
		it("returns null by default when not configured", () => {
			assert.strictEqual(Configuration.getElixirSourcePath(), null);
		});

		it("sends null when VS Code supplies an empty string default", () => {
			mockConfigValues.values = { elixirSourcePath: "" };

			assert.strictEqual(Configuration.getElixirSourcePath(), null);
			assert.strictEqual(Configuration.getServerSettings().elixirSourcePath, null);
		});

		it("returns the configured Elixir source path", () => {
			mockConfigValues.values = { elixirSourcePath: "/path/to/elixir" };
			assert.strictEqual(Configuration.getElixirSourcePath(), "/path/to/elixir");
		});
	});

	describe("runtime executable paths", () => {
		it("returns null by default", () => {
			assert.strictEqual(Configuration.getElixirExecutablePath(), null);
			assert.strictEqual(Configuration.getErlangExecutablePath(), null);
		});

		it("sends null when VS Code supplies empty string defaults", () => {
			mockConfigValues.values = { elixirExecutablePath: "", erlangExecutablePath: "" };

			assert.strictEqual(Configuration.getElixirExecutablePath(), null);
			assert.strictEqual(Configuration.getErlangExecutablePath(), null);
			assert.strictEqual(Configuration.getServerSettings().elixirExecutablePath, null);
			assert.strictEqual(Configuration.getServerSettings().erlangExecutablePath, null);
		});

		it("returns the configured paths", () => {
			mockConfigValues.values = {
				elixirExecutablePath: "/opt/elixir/bin/elixir",
				erlangExecutablePath: "/opt/erlang/bin/erl",
			};

			assert.strictEqual(Configuration.getElixirExecutablePath(), "/opt/elixir/bin/elixir");
			assert.strictEqual(Configuration.getErlangExecutablePath(), "/opt/erlang/bin/erl");
		});
	});

	describe("getEnableCompilation", () => {
		it("returns true by default when not configured", () => {
			assert.strictEqual(Configuration.getEnableCompilation(), true);
		});

		it("returns false when explicitly disabled", () => {
			mockConfigValues.values = { enableCompilation: false };
			assert.strictEqual(Configuration.getEnableCompilation(), false);
		});
	});

	describe("getCompileOnType", () => {
		it("returns true by default when not configured", () => {
			assert.strictEqual(Configuration.getCompileOnType(), true);
		});

		it("returns false when explicitly disabled", () => {
			mockConfigValues.values = { compileOnType: false };
			assert.strictEqual(Configuration.getCompileOnType(), false);
		});
	});

	describe("getAutoFetchDependencies", () => {
		it("returns true by default when not configured", () => {
			assert.strictEqual(Configuration.getAutoFetchDependencies(), true);
		});

		it("returns false when explicitly disabled", () => {
			mockConfigValues.values = { autoFetchDependencies: false };
			assert.strictEqual(Configuration.getAutoFetchDependencies(), false);
		});
	});

	describe("getServerSettings", () => {
		it("returns defaults when nothing is configured", () => {
			assert.deepStrictEqual(Configuration.getServerSettings(), {
				logLevel: "info",
				fileLogLevel: null,
				projectDir: undefined,
				elixirSourcePath: null,
				elixirExecutablePath: null,
				erlangExecutablePath: null,
				enableCompilation: true,
				compileOnType: true,
				autoFetchDependencies: true,
				workspaceSymbols: { minQueryLength: 2 },
			});
		});

		it("sends null for fileLogLevel when set to 'default'", () => {
			mockConfigValues.values = { fileLogLevel: "default" };
			assert.strictEqual(Configuration.getServerSettings().fileLogLevel, null);
		});

		it("sends the value for fileLogLevel when set to a non-default value", () => {
			mockConfigValues.values = { fileLogLevel: "debug" };
			assert.strictEqual(Configuration.getServerSettings().fileLogLevel, "debug");
		});

		it("reflects configured values", () => {
			mockConfigValues.values = {
				logLevel: "warning",
				fileLogLevel: "error",
				projectDir: "apps/my_app",
				elixirSourcePath: "./elixir",
				elixirExecutablePath: "/opt/elixir/bin/elixir",
				erlangExecutablePath: "/opt/erlang/bin/erl",
				enableCompilation: false,
				compileOnType: false,
				autoFetchDependencies: false,
				"workspaceSymbols.minQueryLength": 5,
			};
			assert.deepStrictEqual(Configuration.getServerSettings(), {
				logLevel: "warning",
				fileLogLevel: "error",
				projectDir: "apps/my_app",
				elixirSourcePath: "./elixir",
				elixirExecutablePath: "/opt/elixir/bin/elixir",
				erlangExecutablePath: "/opt/erlang/bin/erl",
				enableCompilation: false,
				compileOnType: false,
				autoFetchDependencies: false,
				workspaceSymbols: { minQueryLength: 5 },
			});
		});
	});

	describe("getAutoInstallUpdateNotification", () => {
		it("returns true by default when not configured", () => {
			assert.strictEqual(Configuration.getAutoInstallUpdateNotification(), true);
		});

		it("returns false when explicitly disabled", () => {
			mockConfigValues.values = { notifyOnServerAutoUpdate: false };
			assert.strictEqual(Configuration.getAutoInstallUpdateNotification(), false);
		});
	});

	describe("disableAutoInstallUpdateNotification", () => {
		it("calls update with correct parameters", () => {
			Configuration.disableAutoInstallUpdateNotification();

			assert.strictEqual(mockUpdateCalls.calls.length, 1);
			assert.deepStrictEqual(mockUpdateCalls.calls[0], {
				key: "notifyOnServerAutoUpdate",
				value: false,
				target: 1, // ConfigurationTarget.Global
			});
		});
	});

	describe("getVersionManager", () => {
		it("returns 'auto' by default when not configured", () => {
			assert.strictEqual(Configuration.getVersionManager(), "auto");
		});

		it("returns 'mise' when explicitly set", () => {
			mockConfigValues.values = { versionManager: "mise" };
			assert.strictEqual(Configuration.getVersionManager(), "mise");
		});
	});
});
