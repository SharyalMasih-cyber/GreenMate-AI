# GREENMATE AI — FYP Uniqueness & Integration Checklist

## Product identity

**An AI-powered, Punjab-focused smart gardening ecosystem that combines plant health observations, growth history, soil advice and local weather to generate adaptive plant-care recommendations.**

## Nine existing modules (no extra module added)

1. My Garden — user-owned flower profiles, age, photos and growing conditions.
2. Mate AI — multilingual conversational gardening guidance and weather-aware context.
3. Flower Doctor — photo-based symptom assessment; link a report to a selected My Garden flower.
4. Flower Studio — dated growth milestones, measurements, photo comparison and illustrative growth-stage images.
5. AI Autopilot — per-plant care plans generated from the saved doctor report, latest growth log, matching soil report and Open-Meteo local weather when available.
6. Smart Flower Library — 100 flower entries and Punjab planting-month filters.
7. AI Designer — AI-generated flower arrangements saved to the user's account.
8. Soil & Fertilizer Advisor — saved plant/soil/pH/symptom reports.
9. Care Reminder — one place for user-created and Autopilot-created care tasks.

## FYP demonstration sequence

1. Add a flower in My Garden and provide age, growing space and sunlight.
2. Open Flower Doctor, explicitly select that flower, upload a clear photo, and save the report.
3. Record a growth milestone in Flower Studio.
4. Submit a Soil Advisor report using the same flower name.
5. Open AI Autopilot and press **Generate AI plan** on that flower.
6. Verify the plan uses whichever of doctor, growth, soil and weather sources are actually available; it must label missing sources rather than invent them.
7. Open Care Reminder and verify the new watering-check and fertilizer-check reminders.
8. Mark a task complete and verify the next task is scheduled.
9. Open the Library and Designer to demonstrate the remaining knowledge and creative modules.

## Evidence required for final FYP sign-off

- Successful clean dependency installation and production build.
- Screenshots or recording of each module using a real signed-in test account.
- Supabase verification of ownership/RLS for each user's plants, reports, plans, reminders and saved designs.
- Successful authenticated AI text and image requests, including fallback/error handling.
- Test of a user with no saved Doctor report, no growth log, no soil report, and no city: Autopilot must still work conservatively and disclose missing context.
- Test of a stressed plant: fertilizer must remain a check/reminder only, not an instruction to apply fertilizer immediately.
- Test that generating a new AI plan replaces only outstanding Autopilot reminders and preserves manually created reminders.
- Test reminder sound/notification behaviour in supported browsers and document the requirement to keep the reminder page open.

## Non-claims

GreenMate does not have physical soil sensors, automatic irrigation hardware, guaranteed biological predictions, or guaranteed browser-closed alarms. AI visual diagnosis is not a laboratory diagnosis. These limitations must be stated honestly in the FYP report and viva.
