/** A comment sent to Chopin on a server that runs without one is kept, and says so. */
import { content, expect, test } from "./room";

test("someone else's reply leaves a half-typed reply shown as being written", async ({ join, seed }) => {
	await seed("# Two writers\nThe harp needs new strings.\n");
	let ana = await join("ana");
	await content(ana).locator("p").first().selectText();
	await ana.getByRole("button", { name: "Comment on this passage", exact: true }).click();
	let card = ana.getByRole("dialog", { name: "New comment" });
	await card.getByRole("textbox", { name: "Comment" }).fill("Which strings?");
	await card.getByRole("button", { name: "Post comment", exact: true }).click();

	let bo = await join("bo");
	let [hers, his] = await Promise.all([ana, bo].map(async page => {
		await page.getByRole("button", { name: /^Comment on “.*”\. / }).click();
		return page.getByRole("dialog", { name: "Comment thread" });
	}));
	await hers!.getByRole("textbox", { name: "Reply" }).pressSequentially("All of");
	await expect(his!.getByText("ana is writing…")).toBeVisible();

	await his!.getByRole("textbox", { name: "Reply" }).fill("The low ones?");
	await his!.getByRole("textbox", { name: "Reply" }).press("Enter");
	await expect(hers!.getByText("The low ones?")).toBeVisible();
	// Long enough for a frame Ana's re-render sent to reach Bo.
	await expect(his!.getByText("ana is writing…")).toBeVisible();

	// Closing the card still says she stopped.
	await ana.keyboard.press("Escape");
	await expect(hers!).toBeHidden();
	await expect(his!.getByText("ana is writing…")).toBeHidden();
});

test("a comment sent to Chopin with no Planner running is saved and says Chopin isn't running", async ({ join, seed }) => {
	await seed("# No Planner\nThe harp needs new strings.\n");
	let page = await join("ana");
	await content(page).locator("p").first().selectText();
	await page.getByRole("button", { name: "Comment on this passage", exact: true }).click();
	let card = page.getByRole("dialog", { name: "New comment" });
	// No Planner runs here, so a new comment is not sent to Chopin unless asked.
	let address = card.getByRole("checkbox", { name: "Send to chopin" });
	await expect(address).not.toBeChecked();
	await address.check();
	await card.getByRole("textbox", { name: "Comment" }).fill("Can you shorten this?");
	await card.getByRole("button", { name: "Post comment", exact: true }).click();

	await page.getByRole("button", { name: /^Comment on “.*”\. / }).click();
	let thread = page.getByRole("dialog", { name: "Comment thread" });
	await expect(thread.getByText("Can you shorten this?")).toBeVisible();
	await expect(thread.locator(".plan-comment-mention")).toHaveText("@chopin");
	await expect(thread.getByText("chopin isn't running")).toBeVisible();

	// Backspace at the start of a reply drops the address it was given.
	let reply = thread.getByRole("textbox", { name: "Reply" });
	await reply.click();
	let box = thread.getByRole("checkbox", { name: "Send to chopin" });
	await expect(box).toBeVisible();
	await reply.pressSequentially("@CHOPIN ");
	await expect(box).toBeChecked();
	await reply.press("Backspace");
	await expect(box).not.toBeChecked();

	// A mention that ends the text still addresses Chopin when Enter sends it.
	await reply.fill("");
	await reply.pressSequentially("shorter please @chopin");
	await expect(box).not.toBeChecked();
	await reply.press("Enter");
	await expect(thread.locator(".plan-comment-mention")).toHaveCount(2);
	await expect(thread.getByText("shorter please", { exact: true })).toHaveCount(0);
	await expect(thread.locator(".plan-comment-note-body").last()).toHaveText(
		"@chopin shorter please",
	);
});
