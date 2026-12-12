import { createReport, triageReport, createTicket, changeStatus, patchIssue } from "./domain.js";

export const SAMPLE_REPORTS = [
  ["UWT-GWP", "facilities", 1, "Heating unit in GWP 212 is blowing cold air during morning lectures.", "urgent", "open"],
  ["UWT-GWP", "facilities", 2, "Water leak near the ground floor entrance makes the tile floor slippery.", "urgent", "acknowledged"],
  ["UWT-CP", "facilities", 2, "Projector flickers intermittently in Cherry Parkes 105.", "normal", "open"],
  ["UWT-DOU", "facilities", 3, "Second floor restroom faucet sensor is unresponsive.", "normal", "acknowledged"],
  ["UWT-JOY", "facilities", 2, "Wi-Fi drops repeatedly on the third floor of Joy building.", "normal", "open"],
  ["UWT-KEY", "facilities", 4, "Lab monitor stand in Keystone was tightened and works well now.", "low", "resolved"],
  ["UWT-MLG", "facilities", 1, "Broken door latch on the Milgard Hall stairwell exit.", "urgent", "open"],
  ["UWT-WPH", "facilities", 3, "HVAC noise in Philip Hall lobby makes group study difficult.", "normal", "open"],
  ["UWT-UWY", "dining", 2, "Warm entrees ran out before 1:00 PM at the campus cafe.", "normal", "open"],
  ["UWT-UWY", "dining", 4, "Vegetarian soup and salad options were fresh today.", "low", "resolved"],
  ["UWT-MAT", "dining", 2, "Coffee machine near Mattress Factory lounge is out of order.", "normal", "acknowledged"],
  ["UWT-LBH", "dining", 3, "Microwave station needs cleaning and extra napkins.", "normal", "open"],
  ["UWT-WPH", "events", 5, "Autumn engineering career fair had clear signage and helpful booths.", "low", "resolved"],
  ["UWT-GWP", "events", 2, "Club fair check-in line blocked the main hallway during passing period.", "normal", "acknowledged"],
  ["UWT-C17", "events", 4, "Evening study night in Court 17 had great snacks and quiet tables.", "low", "resolved"],
  ["UWT-BB", "other", 3, "More bike rack lighting near Birmingham Block would help evening commuters.", "normal", "open"],
  ["UWT-HAR", "other", 2, "Wayfinding signs for evening advising rooms are hard to spot.", "normal", "open"],
  ["UWT-PNK", "other", 4, "Shuttle schedule display near Pinkerton is easy to read.", "low", "resolved"],
  ["UWB-UW1", "facilities", 2, "Classroom outlet strip in UW1 120 has a loose plug.", "normal", "open"],
  ["UWB-ARC", "events", 5, "Student showcase in the ARC had strong attendance and acoustics.", "low", "resolved"],
  ["UWB-LB2", "dining", 3, "More late-afternoon grab-and-go options would help evening classes.", "normal", "open"],
  ["UWS-973189", "facilities", 2, "Mary Gates Hall study room thermostat is stuck above 78F.", "normal", "acknowledged"],
  ["UWS-1028822", "dining", 4, "HUB food court allergen labels are much clearer this quarter.", "low", "resolved"],
  ["UWS-973271", "events", 3, "Kane Hall orientation overflow room audio lagged by two seconds.", "normal", "open"],
];

export async function seedSampleReports(db, reports = SAMPLE_REPORTS) {
  const systemAdmin = { id: null, role: "admin", schoolId: "uw-tacoma" };
  let seeded = 0;
  for (const [locationId, category, rating, description, urgency, status] of reports) {
    const exists = await db.prepare("SELECT id FROM reports WHERE description = ?").get(description);
    if (exists) continue;
    const location = await db.prepare("SELECT school_id FROM locations WHERE id = ? AND active = 1").get(locationId);
    if (!location) throw new Error(`Sample report location '${locationId}' is not an active campus location.`);
    const actor = { ...systemAdmin, schoolId: location.school_id };
    const created = await createReport(db, { locationId, category, rating, description, anonymous: true });
    await triageReport(
      db,
      created.report.id,
      {
        category,
        subcategory: category,
        sentiment: rating >= 4 ? "positive" : rating <= 2 ? "negative" : "neutral",
        urgency,
        reason: "Seeded sample feedback for local demonstration.",
        needsReview: false,
      },
      actor,
    );
    await patchIssue(db, created.issue.id, { publicVisible: true }, actor);
    if (category === "facilities" && urgency === "urgent") {
      await createTicket(db, created.issue.id, { reason: "Seeded facilities inspection." }, actor);
    }
    if (status === "acknowledged" || status === "resolved") {
      await changeStatus(db, created.issue.id, { status: "acknowledged" }, actor);
    }
    if (status === "resolved") {
      await changeStatus(db, created.issue.id, { status: "resolved" }, actor);
    }
    seeded++;
  }
  return seeded;
}
