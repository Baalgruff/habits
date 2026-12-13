# Habits – tablet setup (Xiaomi Pad 5) · Alpha 0.1

## Alpha 0.1: starting tomorrow
- Upload the files to GitHub as before, then open the app once so it updates (Settings shows "Alpha 0.1").
- Habits → Start a Reset. Set the goal, the free evenings (Sat and Sun by default), tap "+ Christmas and New Year", pick your if-then plan and start on Monday.
- Day to day, the only thing you need is Close the day before bed. Tap the resting screen, tap your name, and after 20:00 it opens straight into Close the day. Tomorrow evening's plan is picked there, so there's nothing to decide when you're tired.
- On Sundays, Close the day adds "Your week": what happened, and (when landing) next week's screen evenings.
- The tablet never opens screens by itself unless you turn that on in Settings.
- Spot something to change? Settings → Notes for later. Save a backup now and then; Close the day reminds you every two weeks.


## 1. Put it online (once, about 10 minutes, on your PC)
The app needs a fixed web address so the browser keeps its data. Opening index.html straight from the tablet's storage (file://) is what usually loses data.

1. Make a free account at github.com.
2. New repository, name it `habits`, set it to Public, tick "Add a README".
3. "Add file" → "Upload files" → drag in every file from this folder → Commit.
4. Settings → Pages → Source: "Deploy from a branch", branch `main`, folder `/ (root)` → Save.
5. After a minute the address is `https://<your-username>.github.io/habits/`.

Nothing personal is uploaded. Only the app's code is online; your habit data stays on the tablet.

## 2. On the tablet
Use it in landscape. The app scales itself up to fill the 11" screen.

**Quick start: Chrome**
1. Update Chrome in the Play Store and open the address.
2. ⋮ → "Add to Home screen" / "Install app". Always open it from that icon.
3. In the app: Settings → "Storage" should say "Permanent".

**For a device that only does this: Fully Kiosk Browser**
1. Install it from the Play Store. Start URL: your address.
2. Turn on:
   - Keep screen on
   - Launch on boot
   - Screen brightness, plus a screen off/on time for the night if you want the screen dark
3. MIUI likes to close background apps. Long-press the Fully icon → App info:
   - Autostart: on
   - Battery saver: No restrictions
4. Fully keeps its own storage, separate from Chrome. Pick one browser and stay with it: data saved in Chrome doesn't show up in Fully, and the other way round.

## 3. Backups
In the app: Settings → Save backup file (goes to Downloads), or "Show backup as text" to copy it somewhere. The monthly look back reminds you. Restore from the same place. This is also how you move data between browsers or tablets.

## 4. Battery
A tablet on the charger all the time can swell its battery after a few years. Look in Settings → Battery for a charging-protection option. If there isn't one, a smart plug that charges it a few hours a day does the same job.

## Updating the app
Upload the changed files to the same repository. In sw.js, raise the number in `habits-v9` (to `habits-v10` and so on) so the tablet picks up the new version on its next start.
