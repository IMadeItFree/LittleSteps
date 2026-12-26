# LittleSteps for Android

A free offline baby and parent journal by Rebelware. Version 1.0.1, package `com.rebelware.littlesteps`. The app has no accounts, ads, subscriptions, analytics or internet permission. It uses Android System WebView for a packaged local interface and Android APIs for storage, files, photos, printing, widgets and alerts.

## Updating from 1.0

Download the updated LittleSteps.apk and choose **Update** in Android's installer. Keep the original app installed to preserve local data. Version 1.0.1 fixes a startup crash during system bar setup. The app now waits for its screen to attach before adjusting bar icons.

## First use

Open the signed APK on an Android 8.0 or newer device with an up-to-date Android System WebView. The first screen is a one-time joke about Nara Baby. LittleSteps is independent of Nara Baby.

Create a child profile or choose Expecting and enter a due date. Update the same profile after birth to keep its history. To use an existing family file on a new device, select **Open a LittleSteps family file** during setup.

- **Today** shows the last feed, diaper and sleep, active timers and quick actions. Nursing supports switching sides and pausing. Timers use the device clock and survive closing the app. Tap an entry to edit or remove it.
- **Timeline** filters activities by date and type. Select **All dates** to browse the entire history.
- **Insights** shows activity totals by week, the latest 12 measurements of each kind, and a printable care report for 7, 14 or 30 days. Choose **Save as PDF** in Android's print dialog if available. The report includes baby notes and excludes parent journals and photos. PDFs are unencrypted.
- **Family** manages profiles, parent journals, milestones, reminders, imports, backups, caregiver handoffs and US or metric measurements.
- Tap the moon for a black night mode. Add **LittleSteps quick log** in your launcher’s widget picker. Widget details are hidden until enabled in Family.

One-time reminders use Android's inexact alarms. Allow notifications when prompted. Delivery can be delayed or blocked by system settings. Use a separate alarm for time-critical care. Logging a medication does not set a dose or schedule automatically. This is a personal record, with no diagnosis, growth assessment or medication recommendations.

## Privacy and portability

Saved records live in Android app-private storage. There is no separate app PIN or local database password. Use a device screen lock. Clearing app data or uninstalling removes the records. Automatic backup is disabled. The local file has a 24 MiB limit including compressed milestone photos. Keep original pictures elsewhere.

**Family → Back up or restore** saves all profiles, parent journals, completed entries and compressed photos in an encrypted file. Store it somewhere safe before changing devices or uninstalling. The passphrase is required and cannot be recovered. Timers, reminders and display preferences stay on the original phone.

**Family → Share with a caregiver** creates an encrypted file for the active profile including child notes and photos. Pregnancy and postpartum journal entries are excluded. Send the passphrase separately. Open the file on the second device before creating the same child there. Transfer a new file each time you want to exchange updates. There is no live synchronization.

Files use AES-GCM with a passphrase-derived key. Import previews show how many entries would change. A merge compares record IDs and edit timestamps, including deletion markers. An older backup will not automatically undo a newer deletion. Check device clocks. Profiles created independently keep distinct IDs even if their names match.

**Family → Import from Nara Baby** reads a single child's CSV with an import preview. Select the correct child and date order first. Review columns, totals, units, warnings and times before accepting. Exact matching entries are skipped. Export formats can vary. Keep the original CSV. Tests use synthetic exports and do not establish compatibility with every Nara version.

## Rebuild

Use a Linux environment with Bash, JDK 21, zip, OpenSSL, Android SDK Platform 36 and Android Build Tools 36.1.0. From this directory, set `ANDROID_HOME` to the SDK root and run the following command.

```sh
./build.sh
```

The script uses AAPT2, javac, D8, zipalign and apksigner directly. It verifies and writes `build/LittleSteps.apk`. It generates a local signing identity in `.private/` on first run, or uses a keystore and password supplied by the `LS_STORE` and `LS_PASSWORD` environment variables. Keep signing credentials private and backed up. The distributed APK’s signing credentials are excluded from the source archive. A fresh key cannot install an in-place update over a build signed with a different key.

## Tests

Run `checks/check-startup.sh` after the build to check the actual APK's window setup order with the SDK's dexdump tool. `checks/StartupTest.java` is a JUnit 4 test for Robolectric 4.16.1 on Android 16 (API 36). Use the compiled app classes, the merged manifest and the compiled APK as the resource package. The test launches and recreates the activity, checks the WebView and bundled assets and toggles night mode. Robolectric simulates WebView, so the separate browser test covers the JavaScript interface.

Use recent Node.js with Web Crypto. The interface check also needs Playwright and Chromium. Set `CHROME` to a compatible browser executable to override the default.

```sh
node checks/core.cjs
node checks/transfer.cjs
for zone in America/New_York Asia/Kolkata UTC
do
  TZ="$zone" node checks/nara.cjs
done
node checks/ui.cjs
```

The UI test runs the packaged frontend in Chromium with a simulated native bridge. Test records are confined to that browser. On an Android phone, verify cold start, timer recovery after closing the app, actual notifications, the widget, Android file picker, photo orientation, export and restore, and the system PDF dialog before relying on those integrations.

DM Sans and Fraunces ship under the SIL Open Font License. License files are included in `app/src/main/assets/`.
