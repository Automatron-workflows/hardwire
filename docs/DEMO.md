# Hardwire demo

[Watch the captioned walkthrough](../.github/assets/developer-pilot.mp4).
The recording shows the local examples, form review and team rule in Chrome. The opening
animation illustrates the concept. Its timing does not measure performance.

Run `npm run dev` and open [the film](http://127.0.0.1:8787/playground/).
Allow three minutes for the guided route. Use only the supplied synthetic examples.

## Take the demo offline

From a source checkout with Node 22 or newer, run these commands.

```sh
npm ci --ignore-scripts
npm run build:demo
```

The preview is saved as `output/Hardwire-offline-demo.zip`. Extract the whole
archive, open a terminal in the extracted `Hardwire` folder and run
`node start.mjs`. Use the first printed address. The server picks a free port
on this computer. Press Ctrl+C to stop it. The extracted demo needs no npm
installation or internet connection. Documentation links open external sites.

Open `Watch.mp4` to watch without Node. Use `Invoice-example.txt` for the
optional comparison below. The ZIP is a review preview, separate from the
GitHub package release and desktop bundle.

## Presenter script

For the meeting, use the [private review kit](../MAINTAINING.md#prepare-a-private-review).
Its `PRESENTER.txt` includes the wording, reset steps and questions to expect.
Open `Hardwire-replay.html` without Node or a network. Choose a chapter to
resume the walkthrough, or use the left and right arrow keys to move one step
at a time. Home starts over. End shows the order ledger. **View capture**
opens the original demo screen for that step. Escape closes it.
The video covers the core walkthrough. Use **Checkout** in the replay for
the measurement ending.

For the checkout discussion, compare the [browser receipt on desktop](assets/measurement-1280.png)
with the [ledger review on a phone](assets/measurement-review-390.png).
Choose **Inspect plan** and **Save offline review** to keep the current
design. The receipt misses delegated orders. Switching to the ledger leaves
one proposed event for final status.

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | Watch a loop, pause and choose **Try it**. | Who decides what an agent may request? The film illustrates the idea. Let's test the actual rules. |
| 0:25 | Run sign in, consent and advance. Reject the altered invoice. Run, cancel, then run again and approve €24. | Only this request with local owner approval changes the fixture. Cancelling leaves it unpaid. No money moves. |
| 1:10 | Run Settings, then **Review a form**, **Check inputs** and **Contract and MCP tool**. Escape closes it. | A checkbox accepts a boolean. The application owner must verify the draft and decide whether the action can be undone. |
| 1:45 | Choose **Try a team rule**. Remove confirmation, pause, then restore it. | This separate reviewed action is reversible. The format passes while the team's consent rule blocks the change. |
| 2:20 | Return to **Review a form**. Under **Developer resources**, choose **Measure checkout completion**. Switch to the order ledger. | Browser receipts miss delegated purchases. The sample ledger covers both paths. This is a measurement design. No events were collected. |
| 2:45 | Open the decision brief. | Can we commit two weeks, name owners for five outside attempts and one app review, and book the decision meeting? |

Show [the Node test](../examples/ci/README.md) after the pitch if requested.
The browser previews the policy. Only the Node test runs in a consuming project.

On phones, the film cycles through one scene at a time. Choose a scene to
stay on it. With reduced motion, use the scene buttons to compare results.

## Profile review

Open the [local profile example](http://127.0.0.1:8787/playground/form.html?sample=profile)
or choose **Review a profile form** under **Developer resources**.
Expand **Saved form** to see how the label “Full name” encloses `user[name]`.
The proposed `fullName` must be checked against the app. The form has no
destination. Choose **Check inputs** and compare the string with the boolean.
The draft can validate both field types without knowing where the form submits.
Open the field count for details or inspect the MCP description.

## Choice simulation

Watch the [17 second example](../.github/assets/choice-simulation.mp4).
Open [the local simulation](http://127.0.0.1:8787/playground/choices.html)
or expand **Developer resources** on the form page. Choose **Simulate a choice
field**. The headline shows whether the draft accepts the selection.
The radio group accepts Design as one topic. Choose **Add a second topic** to
see the draft reject a list. Choose **Allow multiple topics** to change the form to a
multiple selection. The same list now passes. Expand **Inspect the form and
draft** and switch between **Input**, **HTML** and **Draft** to compare them. This checks the
input type only. It cannot establish which topics the application allows.

## Checkout review

[Watch the checkout comparison](../.github/assets/shop-intent.mp4) or open
[the local checkout](http://127.0.0.1:8787/playground/invoice.html?sample=shop)
after starting the demo. From **Review a form**, expand **Developer resources**
and choose **Review a checkout**.

Change the button label from Review cart to Buy. The order destination,
item and quantity stay the same. The new draft proposes one payment action
and requires owner confirmation. The price remains unknown. Choose **Add a
quote option**. Both buttons now submit to the same address. Hardwire flags
the choice as a write and keeps owner confirmation. Open **Inspect the
evidence** to see how buttons outside the form belong to it through the
`form` attribute. Switch to **Draft contract** to compare the results.
Replay restores the original label. The simulation runs locally.

Choose **Inspect shop** to [review the original saved page](http://127.0.0.1:8787/playground/form.html?sample=shop).
The selector lists the three actions inferred from the page. The order
opens first. Choose **Check inputs** to compare `{"qty":1}` with
`{"qty":"1"}`. Expand **Quantity and evidence** for the parser notes.
Switch to search or newsletter to try a different input. **Contract and
MCP tool** shows the selected description and the complete draft.
No form is submitted. The shop page contains no sign in form.

## Optional invoice comparison

[Open the local invoice simulation](http://127.0.0.1:8787/playground/invoice.html)
or [watch the recording](../.github/assets/invoice-intent.mp4). The form fixes
the amount at €24.00 while its button says €25.00. Choose **Match the button
price**. Hardwire runs the parser again and proposes payment intent. Owner
confirmation stays required in both states. Open **Inspect the evidence** to
compare the saved form with the draft. Replay restores the conflicting price.

Copy the [synthetic invoice markup](../examples/corpus/invoice/page.html)
into the form review and use `https://invoice.example.com` as the origin.
Choose **Review form**, then **Check inputs**. The draft accepts a number and
a text value. Compare that result with the reviewed invoice in the experiment.
It requires a fixed ID, 2400 cents, EUR and owner approval. The differences
explain why an inferred tool description needs review before integration.

## Independent pilot

For a review build, sign in to GitHub, open its successful **browser** workflow
run and download **Hardwire-developer-pilot.zip** under **Artifacts**.
Chrome checks the participant task from that ZIP before GitHub attaches it.
The [offline build](#take-the-demo-offline) also creates the kit locally.
Give each participant this ZIP once outreach is approved.
The guided archive contains the answers. The pilot archive starts at the
sample form and contains no walkthrough or video. It requires Node 22 or
newer. Participants extract the folder, run `node start.mjs` and open the
printed address. No package installation or account is needed.

Use the [same prompt](../scripts/offline-demo/PILOT.txt) for five independent
developers. Leave them time to try it before offering help. Record setup
failures separately. A completed task means showing an accepted input, a
rejected input and the matching MCP description. Record any assistance.
A blocked attempt counts toward attempts only. Record the first confusion
verbatim with permission. The optional [notes](../scripts/offline-demo/NOTES.txt)
stay on the participant's computer unless they share them.

Open `output/Hardwire-observer.html` locally as the facilitator. It stays
outside both ZIPs. Assign slots 01 through 05 in arrival order, one per
outside developer. For each session, record the outcome, first hesitation
and useful output. Leave the outcome at **Not started** until an attempt
has happened. The sheet shows one trial at a time. A dot marks each recorded outcome.
Open **View results** for totals. The sheet calls out repeated hesitation categories. Check
your private notes before deciding whether two reports have the same cause.

Choose **Save results** after each attempt and keep the downloaded JSON
outside the checkout. Use **Open results** to continue from the latest file.
Loading a saved file selects the first unused slot, or the first trial if
all five have outcomes. There is no automatic saving or network reporting. Keep the guided demo
until after scoring. If the participant cannot start Node, record a setup
block before offering help. Ask for permission before direct follow up.

For a manual alternative, copy this table privately. Use anonymous identifiers.
Leave unknowns blank. Separate sample results from later custom form trials.

| Attempt | Setup | Outcome and help | First confusion | Useful output | Next step |
| --- | --- | --- | --- | --- | --- |
| 01 | | | | | |
| 02 | | | | | |
| 03 | | | | | |
| 04 | | | | | |
| 05 | | | | | |

After the attempt, offer the team rule and the [CI starter](../examples/ci/README.md).
Count a repository only with evidence of integration. Use the
[repeat use definition](LAUNCH.md#distribution-and-measurement) for follow up.
Fix the first repeated blocker before expanding. Report totals for independent
attempts, unassisted completions, assisted completions and blocked attempts.
Exclude internal runs, downloads and automated checks.

## Browser reference

[Desktop](assets/form-1280.png) · [Mobile](assets/form-390.png)

[Desktop inspector](assets/inspector-1280.png) · [Mobile inspector](assets/inspector-390.png)
