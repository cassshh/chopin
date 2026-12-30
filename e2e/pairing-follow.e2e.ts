/** After Add, the pairing page asks for the machine list quickly until the machine connects. */

import { authenticate, expect, test } from "./room";

test("a machine slow to connect is asked about again and again, not once", async ({ baseURL, page }) => {
	await authenticate(page, "ana", baseURL!);
	await page.route(
		"**/api/connector/pairings/follow",
		route =>
			route.fulfill({
				json: { input: { label: "build-box" }, owner: "ana", code: "1234", connected: "/" },
			}),
	);
	let asked = 0;
	// Every answer is the same, as it is while the machine has not connected yet.
	await page.route("**/api/connector/machines", route => {
		asked++;
		return route.fulfill({
			json: {
				machines: [{
					id: "m1",
					label: "build-box",
					autoRun: false,
					createdAt: 1,
					lastSeenAt: 1,
					connected: false,
					reauthorize: false,
					version: null,
					hostname: null,
					platform: null,
					agent: null,
					sandbox: null,
					service: false,
					planner: false,
					favorite: false,
					shared: false,
				}],
			},
		});
	});
	await page.goto("/machines?pairing=follow");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Machine added");

	// Ten follow-ups half a second apart; the ordinary poll alone is one every three seconds.
	await expect.poll(() => asked, { timeout: 8_000, intervals: [100] }).toBeGreaterThanOrEqual(10);
});
