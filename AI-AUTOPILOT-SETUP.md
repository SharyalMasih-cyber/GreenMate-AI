# GreenMate AI Autopilot setup

## What's included
- A separate saved care plan for every plant in My Plants.
- Editable watering interval, daily sunlight target, plant condition, growth status and observation notes.
- A watering task created in the existing `care_reminders` table when a plan is saved.
- A **Mark watered** action that completes the open watering reminder and schedules the next one.
- Upcoming care tasks and per-plant status in the dashboard.

## Required one-time Supabase step
1. Open the Supabase project used by this GreenMate installation.
2. Open **SQL Editor** and create a new query.
3. Copy and run the complete file `supabase/migrations/202612100002_ai_autopilot.sql`.
4. Refresh the GreenMate app and open **AI Autopilot** from the left navigation.

The migration creates `public.plant_care_plans`, enables row-level security, and allows each signed-in user to manage plans only for their own plants. It does not delete or replace existing garden or reminder data.

## How to use
1. Add plants in **My Plants**.
2. Open **AI Autopilot**.
3. For each plant, set the watering interval, sunlight target, condition and growth status.
4. Save the care plan. The app creates a watering reminder in **Care reminders**.
5. After watering the plant, select **Mark watered** to schedule its next watering date.
6. Update the condition, growth status and observation notes when you inspect the plant.

## Important accuracy note
Autopilot uses the care interval and sunlight target entered by the gardener. It does not have soil-moisture, light or camera sensors and does not independently observe plant growth. Always check soil moisture and local conditions before watering; update observations after inspecting the plant. The schedule is a helpful starting routine, not a diagnosis or a guarantee that a plant needs water on that exact date.


## Flower age, 100-flower library & automatic care (2026-12-11)

1. Run `supabase/migrations/202612110001_flower_age_and_auto_care.sql` in the Supabase SQL Editor for the same project used by this app. It adds flower age, planting date, sunlight exposure and fertilizer scheduling columns without deleting existing data.
2. Plant Library contains 100 flowering ornamentals for home gardens. The My Plants form lets the user select a flower, enter its age (days/weeks/months/years), growing space, sunlight and photo.
3. After a flower is saved, GreenMate asks GardenMate for a conservative species/age-aware schedule. If the AI endpoint is unavailable or returns invalid JSON, it falls back to a conservative starter schedule. It creates an individual `plant_care_plans` row plus first Watering and Fertilizer reminders at 8:00 AM Pakistan local browser time.
4. In AI Autopilot, completing a watering or fertilizer check schedules that task's next due date. Users should check soil before watering and follow fertilizer label directions; these are reminders, not automatic watering/fertilizer delivery.
5. Sound alerts use the existing Smart Plant Care Reminders page. Enable alarms there and keep that page open; the current implementation does not guarantee sound when the browser is closed. Browser notifications require permission.

### Quick verification
- Plant Library count should show `100 flower care guides`.
- Add a flower with an age such as 2 months and a photo; confirm its card shows the age.
- Supabase should show one row for that flower in `plant_care_plans` and two open rows in `care_reminders` (Watering and Fertilizer).
- Confirm both reminder times are scheduled at 08:00 local time on their due dates.
- Mark each task Done in AI Autopilot; verify the next task is created and its date moves forward.
- Test alarm from Smart Plant Care Reminders after enabling it.
