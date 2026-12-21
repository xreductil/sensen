import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
	plugins: [
		cloudflareTest({
			wrangler: { configPath: "./wrangler.jsonc" },
			// Test-only bindings; production secrets remain Wrangler/Vercel secrets.
			miniflare: {
				bindings: {
					EMAIL_INTERNAL_TOKEN: "local-vitest-only-email-token",
					MFA_ENCRYPTION_KEY: "local-vitest-only-mfa-key",
					LINE_LOGIN_CHANNEL_ID: "local-vitest-line-channel",
					LINE_LOGIN_CHANNEL_SECRET: "local-vitest-line-secret",
					LINE_LOGIN_CALLBACK_URL: "https://example.com/api/auth/line/callback",
					LINE_LOGIN_SITE_ORIGIN: "https://example.com",
					LINE_PAY_CHANNEL_ID: "local-vitest-line-pay-channel",
					LINE_PAY_CHANNEL_SECRET: "local-vitest-line-pay-secret",
					LINE_PAY_SITE_ORIGIN: "https://example.com",
				},
			},
		}),
	],
});
