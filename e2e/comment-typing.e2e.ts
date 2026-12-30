/** Who is writing a reply to a comment, as the other members with the thread open see it. */

import { storedResolvedComment } from "../apps/server/src/testing/plan";
import { expect, test } from "./room";

import type { Page } from "@playwright/test";

const SOURCE = "After two weeks we review the pilot and decide whether to widen it.";

async function openThread(page: Page) {
	await page.getByRole("button", { name: /^Comment on “review the pilot”/ }).click();
	let card = page.getByRole("dialog", { name: "Comment thread" });
	await expect(card).toBeVisible();
	return card;
}

test("two people writing a reply each keep seeing the other", async ({ join, seed }) => {
	let { thread } = await storedResolvedComment(SOURCE, "review the pilot", {
		notes: ["Is two weeks enough?"],
		resolver: "ana",
		result: [],
	});
	let { result: _result, quote: _quote, resolver: _resolver, at: _at, ...rest } = thread;
	await seed(SOURCE, { threads: [{ ...rest, status: "open" }] });
	let ana = await openThread(await join("ana"));
	let ben = await openThread(await join("ben"));

	await ana.getByRole("textbox", { name: "Reply", exact: true }).fill("Yes");
	await expect(ben.getByText("ana is writing…")).toBeVisible();

	// Ben's typing re-renders Ana's card, which must not withdraw what Ana is writing.
	await ben.getByRole("textbox", { name: "Reply", exact: true }).fill("No");
	await expect(ana.getByText("ben is writing…")).toBeVisible();
	await expect(ben.getByText("ana is writing…")).toBeVisible();

	// Closing the card is still the end of it.
	await ana.getByRole("textbox", { name: "Reply", exact: true }).press("Escape");
	await expect(ana).toHaveCount(0);
	await expect(ben.getByText("ana is writing…")).toHaveCount(0);
});
