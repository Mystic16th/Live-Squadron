# Live Σquadron

**A persistent F-16 squadron for Falcon BMS 4.38.**

Every flight is recorded by itself, and every aircraft remembers what happened to it.
A hard landing puts the jet in maintenance, an over-G grounds it for an inspection,
a write-up waits for the next pilot, and a lost aircraft is never replaced.

Until now, a Falcon BMS flight ended when you left the 3D world: nothing stayed with the aircraft
and nothing stayed with the squadron. Live Σquadron gives the aircraft, the pilots and the squadron
a memory. What you do today is still there tomorrow, for you and for the next pilot of the same jet.

> **Not for the casual player.** Live Σquadron is made for the **hard-core simmer** who wants the
> maximum realism from Falcon BMS. It does not forgive: mistakes cost aircraft, days of maintenance
> and points in the Safety Ranking, and a lost aircraft never comes back.

> **Solo or squadron?** A solo pilot who does not belong to a squadron can use it too: every F-16 flight
> is recorded and measured, with a personal logbook. But the **full benefits** (fleet, maintenance,
> aircraft forms, squadron flights and logbook, Safety Ranking) come only when you **join a virtual squadron**.

> **Work in progress.** Live Σquadron is an ambitious program and still a WIP. Some parts are not yet
> tested in every situation (for example every multiplayer setup). With your feedback it gets better,
> version by version. Please open an issue or post in the forum thread.

## Download

Get the latest **Live_Squadron_v&lt;version&gt;.exe** from the
[Releases](https://github.com/Mystic16th/Live-Squadron/releases/latest) page, together with the
**User Manual (PDF)**. No installation: put it in any folder and run it.
The program tells you when a new version is out.

Windows may show "Windows protected your PC" (the program is not signed):
choose **More info → Run anyway**.

## What it does

- **Automatic recorder**: runs next to BMS and records every F-16 flight by itself. Nothing to press in flight.
  A soft chime tells you that the recording started.
- **Flight events** measured from the aircraft, with limits from real procedures: landing rate (normal, firm,
  hard, very hard), over-G, gear and tire speeds, FTIT, brake energy, speed in the 90° taxi turns,
  parking brake, ramp-start checks (FLCS BIT, EPU check), the ejection seat (armed for take-off, safe after landing),
  EPU running in flight, engine flameout and airstart, fuel starvation, high-speed aborts and the shutdown procedure.
  Touch-and-go landings, go-arounds and the approach AOA (FAST / ON SPEED / SLOW) are logged too.
- **Squadron fleet** of 18 aircraft, each with its own serial number, crew chief and history:
  flight hours, phase inspection every 300 h, landing gear, brakes, tires and engine life.
- **Maintenance in real days** after flight events and wear & tear, random snags, bird strikes and FOD.
  A repaired fault may come back (REPEAT, RECURRING) or not be found by the shop (CND). Two phase docks per squadron:
  a third aircraft due for its phase waits for a dock. The Maintenance Control board shows what is grounded, restricted,
  in the docks or waiting; the CO/XO can cannibalize a part from another grounded aircraft.
  A phase flow chart shows how the phase inspections of the fleet are spread.
- **The last 60 seconds before a W/O** go with the report (altitude, height above the ground, speed, G, attitude,
  engine, fuel), so the CO can tell a program error from a real crash before voiding it. The pilot file shows the trend of the touchdown sink rate and of the fuel at landing.
- **Landing grades** from the sink rate at touchdown only: NORMAL up to 360 fpm, FIRM to 600, HARD to 780, V.HARD above.
  Point at any grade to see your numbers and the limits.
- **Debrief**: click a flight to see all of it in one window: every position with landing, fuel, findings,
  the maintenance of its aircraft and the remarks.
- **Black Box**: a flight again, second by second: click what happened and see that moment, its chart and a simple map.
  The RPM chart is red where the afterburner is on.
  Your own last 20 flights on your PC, and the last 10 flights of every pilot of your squadron (only the squadron can see them).
- **Map**: the whole flight on a real map, with every event and finding at the place it happened, and a replay with the F-16 of the BMS 2D map.
- **Flight replay**: every aircraft of a squadron flight on one map and one clock, one colour per position, with #1 to #4 beside it.
  Two aircraft that pass closer than about 500 ft are marked as a near miss (an indication only: no points).
- **Mission**: flights that loaded the same .tac and flew together are shown together. Each flight keeps its own Debrief and replay,
  and the Mission replay shows all of them on one map, one colour per flight. Hide the flights you do not want to see.
- **Limits and What it cost**: during a replay, the F-16 against its limits (load, engine and afterburner, fuel, speed and AOA with the gear down,
  tire speed), and at every event that counts, the work on the aircraft and the penalty points.
- **Shared link**: show one flight, or a whole mission, to anybody, in any browser, also on a phone: the Debrief, the replay and the tapes. It works until you revoke it.
- **Tape**: the YouTube video of a pilot's flight, one click away in Squadron Flights and in the Debrief.
- **Approach & Landing**: for every landing, your height against a 3° line over the last 10 NM, the offset from the
  runway line, the AOA on final, the touchdown, the gates at 3, 2 and 1 NM and the roll to 30 kt.
- **Losses**: every W/O with its tail, date, probable cause, newspaper and last 60 seconds, second by second.
- **Aircraft Mishap Report**: a document for every W/O, with what was recorded, the last 60 seconds, the probable cause and the review
  and signature of the CO. Print it or save it as PDF.
- **Aircraft Forms on paper**: hours, component life, technical log, maintenance and the last 20 flights of an aircraft with the signatures. Print or PDF.
- **Flight Safety**: the squadron as a whole, without names: findings per 10 sorties, the most frequent ones, where they happen, the landings.
- **Availability**: aircraft available now, back within 24 hours and 7 days, and near their phase inspection.
- **Crew chief's note**: before you sign for an aircraft, the facts you should know about it, and the last remark of the pilots before you.
- **Write-ups**: an open write-up is in the forms of the aircraft until it is repaired. An over-G or a hard landing can leave one for the next pilot.
- **Faults in the cockpit** (the CO turns it on for the squadron, off at first): the open write-up is a real fault in your BMS cockpit, online too,
  and rarely something fails by itself in flight. You can still bring the aircraft home, and it never counts against the pilot. The pilots do nothing.
- **Flight restrictions**: an aircraft with a write-up from an over-G flies with max 6.5 G; from a hard landing, it lands with 360 fpm or less and no touch-and-go.
  You see it in the forms before you sign. Not kept: a finding and 2 days of maintenance.
- **Aircraft forms**: before every flight the pilot reviews his aircraft and signs for it.
- **Maintenance stagger**: Maintenance Control assigns the aircraft that keep the phase inspections of the fleet
  spread out. Flight leaders and the CO/XO can ask for given S/Ns, but the Chief of Maintenance does not always agree.
- **Squadron Flights**: the leader creates a 1–4 ship flight, the others join and pick their position
  (#1 FL, #2, #3 EL, #4). Short of aircraft? A sister squadron of the same air force lends up to 3 aircraft per 6 months.
- **Block time**: the hours of the pilots run from the first time the aircraft moves to the engine shutdown, as in a pilot's logbook.
  The hours of the aircraft (phase, inspections) are counted in the air, as in the real maintenance records.
- **Squadron logbook**: hours, flights, day / night, landings, AAR and TFR of every pilot; every flight with its
  pilots and aircraft, take-off and landing airfield (all theaters), the landing grade and findings of each pilot
  (point at them for the details), and the remarks of each pilot. Export to Excel.
- **Personal logbook** and flight report of every flight. Export to Excel.
- **Safety Ranking** of the pilots (penalty points per 10 flights), currency warnings (landing, night landing, AAR, TFR),
  DNIF after the loss of an aircraft.
- **Pilot file**: click a pilot name for his hours, landings by grade, hours by flight type, safety record and last flights.
- **Distinctions**: F-16 hour patches (100 to 2000 h), Flying Safety, the firsts (sortie, night landing, AAR, TFR) and steps for
  sorties, night hours, AAR and clean flights, awarded by the program.
- **Technical log**: every write-up of an aircraft with the date it opened and was repaired.
- **Formation readiness**: in an open flight, who has loaded the .tac and who is READY.
- **Flight card**: a picture of every flight to copy or save.
- **Fuel at landing**: landing below Normal Recovery (1000 lb), Minimum (800 lb) or Emergency Fuel (600 lb) goes on the pilot record.
- **Same .tac check**: a warning before the flight when a pilot has another version of the mission, or the .tac changed after loading.
- **Recorder errors**: an impossible W/O (the aircraft flew on and landed) is not counted. The CO can void a W/O caused by a bug, 2 times in 6 months, with a reason everybody sees; the pilot's My flights shows it as voided.
- **Losses are for ever**: W/O aircraft are never replaced, a probable cause is written in the aircraft history,
  the local press tells the story to every pilot of the squadron, and a squadron that loses 25% of its fleet in accidents gets a permanent safety warning.
- **Tail art**: the CO picks the tail of the squadron from the F-16 skins of his Falcon BMS
  (HTO, KTO, or a custom skin he installed). The serial of each aircraft is painted on it,
  and everybody sees the same tail, also other squadrons when the squadron is public.
- **S/N on the 3D tails** (test, off until you turn it on in Settings): each jet of your flight shows its own S/N on the tail in 3D.
  The program writes the numbers into the squadron's skin in your BMS folder before you enter 3D and puts the original back after the flight.
  Only the stock BMS skins of Greece (F-16C 393, 321, B52M, B52+, B50), USA (single-seat F-16C/CM Block 30/32, 40/42, 50/52),
  Israel (F-16C Block 30, 40 and F-16I), Netherlands and Norway (F-16AM), Turkey (F-16C Block 30, 40, 50, 50+).
  Not available: Belgium, Denmark, Jordan, Egypt, South Korea, the Greek Block 30, US two-seaters and Block 10–25,
  demo teams and skins painted by users (User Manual, section 26).
- **Squadron colours**: the CO chooses the colours of the program for the whole squadron:
  10 presets, his own colours, or colours suggested by the squadron patch.
- **Squadrons list**: every registered squadron, public or private. Public squadrons show their fleet status,
  numbers, tail art and Safety Ranking.
- **More than one BMS**: with more than one Falcon BMS on your PC, the program asks once which one you fly and then follows you.
  The squadron is the same with all of them.
- **Another PC**: sign in on a laptop or a second PC with your personal code, with no time limit (up to 3 PCs).
- **Spare aircraft**: after a ground abort, *Step to the spare* gives you another aircraft in the same flight and position.
- **Every aircraft signed for gets a flight report**: Squadron Flights shows NO FLIGHT REPORT, GROUND ABORT and AIR ABORT.
- **Preflight checks**: the CO decides whether the FLCS BIT and the EPU check are required on a cold start.
- **Visit a public squadron**: read-only look inside any public squadron: fleet, flights, maintenance, Safety Ranking, Flight Safety and pilot files.
- **Familiarization squadron**: try the program first. Active at once, not ranked, deleted after 7 days.
- Weapon hits (also captive) and PFL messages are never counted against the aircraft or the pilot.
  Invulnerability gives no safety net: a crash still writes the aircraft off.

## Requirements

- Windows 10 or 11, Falcon BMS 4.38
- Internet connection for the squadron

## Getting started

1. The commanding officer (or the XO) creates the squadron, picks his own name under *Who are you?* and gets a squadron code.
   The squadron is active when 2 pilots have joined from their own PCs.
   Want to try the program first? Tick **Familiarization squadron**: it is active at once,
   is not ranked and is deleted after 7 days (or earlier by the CO).
2. Each pilot chooses **Join a squadron**, enters the code and picks his name.
3. Before every flight: **Squadron Flights → New flight** (or join one), load the .tac
   (all pilots of the flight load the same one), press **Ready to Fly**,
   review the aircraft forms and sign for the aircraft, then start BMS.
   Only flights created with New flight count for the squadron.

The **User Manual (PDF)** explains every page step by step.

## Good to know

- **Tail art** is cut from the skins installed on the CO's PC; nothing from BMS is shipped
  with the program. Tail art: Falcon BMS and its skin authors.
- **What is written into your BMS folder**: nothing, unless one of these two options is on. The original comes back after the flight, at exit, or at the next start.
  - *S/N on the 3D tails* (your own setting): the numbers in the squadron's skin. A full copy of the original is kept in `%LOCALAPPDATA%\Live_Squadron\tail3d`.
  - *Faults in the cockpit* (the CO's setting): two lines in `Falcon BMS User.cfg`. The program also types one short command in the BMS chat by itself.
- **Faults in the cockpit with a dedicated server**: add `set g_bActivateDebugStuff 1` once to the `Falcon BMS User.cfg` of the server and restart BMS there.
  It also opens the other debug commands of BMS to the players of that server. With a pilot as host there is nothing to do.
- **Another squadron?** *Join or create* is always in the menu; the PC signs out of the
  current squadron first (your flights stay in My flights).
- **No internet during a flight?** Nothing is lost. The flight is recorded on your PC
  and sent to the squadron when the connection is back (or the next time you start the program),
  up to 48 hours after the flight was created.
- **The CO lost access** (new PC, reinstalled Windows)? Two ways back in:
  - with the **recovery key** (shown when the squadron was created, and kept on the CO's PC
    in `%LOCALAPPDATA%\Live_Squadron\backup`): *Join a squadron* → enter the code → pick the CO → recovery key;
  - or the **XO** opens *Squadron → Pilots* and presses **Reset sign-in** for the CO;
    the CO then joins again with the squadron code.
- A full copy of the squadron is kept up to date on the PCs of the CO and the XO.
- **Deleting flights**: flights flown with a squadron are deleted from *My flights* on every PC
  when the squadron is deleted (by the CO, or when a Familiarization squadron ends), so everybody
  starts clean. Flights flown without a squadron can be deleted with *Delete solo flights*.
- Campaign support comes in a later version.

## Feedback

One person cannot test everything. The more pilots and squadrons fly with Live Σquadron,
the better it gets. Was something recorded wrong? Press **Something wrong?** under the flight report in *My flights*:
it saves the data of the flight in a file (no pilot or squadron name in it) and opens the Issues page. Attach the file and write
what you expected, the theater, and single player or multiplayer. Ideas are welcome there too.

---
Maps: [OpenFreeMap](https://openfreemap.org), data © OpenStreetMap contributors, drawn with MapLibre GL JS (BSD-3-Clause).

Created by Mystic_J
