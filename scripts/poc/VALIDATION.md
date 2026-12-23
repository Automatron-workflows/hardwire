# Two weeks to decide whether to continue

Before the first session, agree on a facilitator for five developer trials,
an engineering owner for the app review and a decision meeting on day 14.
Write the names and date in private notes. Obtain permission before contacting
anyone or recording feedback. Keep names and private material out of this kit.

## Week one | Can a developer use this alone?

1. Invite five independent developers who build agent integrations. Use the
   same revision for all five. Keep each person's first attempt, including
   setup failures. Do not substitute a maintainer, a rerun or a download.
2. Share only the participant ZIP. Ask them to follow its task without hints.
   If they cannot start Node, record a setup block before helping.
3. Count completion only when they show the accepted boolean, the rejected
   string and the matching MCP description. Record help even if they finish.
   If blocked, record setup or task. Missing observations stay unknown.
4. Use the observer sheet for the outcome, first hesitation and useful output.
   Save the local JSON after every trial. Reopen the last saved file to resume.
   Keep the results outside the checkout. Ask before taking any separate notes.
5. After scoring, offer the integration ZIP. Ask which action the team would
   protect. Record a first successful check, time spent, false alarms or
   abandonment separately from the form task. Get consent for any follow up.

## Week two | Would an app owner use it?

Review the first repeated obstacle. Check that two people encountered the
same underlying problem, reproduce it, then test one fix separately.
Keep original scores intact. Ask one app owner to choose a real operation
and agree to a review. Record the agreed action and next meeting privately.

* What changes in the app, who can request it and who approves it?
* Which input or weaker approval must block a release? Can an ordinary test
  already catch it? What would Hardwire add to that test?
* Which app record establishes completion? Can it cover both routes after
  retries, cancellations or a human takeover? What remains unknown?
* Could the team run the check on a second distinct change within 30 days?

Work with sanitized descriptions. A review does not grant access or authorize
execution. Count agreement, a completed review, adoption in CI and repeat use
separately. Do not count automated reruns as repeat use.

## Day 14 | Decision record

| Observation | Result |
| --- | --- |
| Source revision and trial dates | |
| Attempts out of five | |
| Unaided / assisted / blocked at setup / blocked in task | |
| First repeated obstacle and change to test | |
| Evidence of owner agreement to review one real action | |
| Evidence of integration and subsequent use, if any | |

Continue to a bounded partner trial if at least four of the five finish
unaided and one owner agrees to review a real action. If the task fails,
fix the first repeated blocker and retest with new people. If owner interest
is missing, revisit the use case before building more features. If evidence
is incomplete, leave the decision open. These are proposed criteria for a
small pilot. They cannot establish general demand or accuracy.
