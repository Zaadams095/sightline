# App Review notes

> The full, submit-ready review notes (sign-in, Demo mode plus WireGuard / guideline 5.4, Always
> location, background modes and permissions) are in
> [APP_STORE_LISTING.md → App Review information](APP_STORE_LISTING.md#13-app-review-information),
> with the rest of the App Store listing. This file keeps the sign-in and Demo mode details.

Sightline shows video from security cameras and recorders that people already own and run at
home (Frigate, Reolink, Hikvision, Dahua/Amcrest/Lorex, UniFi Protect, Blue Iris, ONVIF
cameras and more). Since December 2026 it requires a Sightline account (Clerk: Sign in with
Apple, Google, or an email code), but there is still no cloud service for video, so a reviewer
without cameras can't connect to real ones. **Demo mode** fills that gap: built-in sample
cameras that work with no network and no setup.

## Sign-in: what App Review needs

### Before submitting: two things that are missing

1. **In-app account deletion: not built yet.** Guideline 5.1.1(v): "Apps that support account
   creation must also offer account deletion within the app." Settings → Account
   (`app/src/auth/account-section.tsx`) has only **Sign out**. Apple rejects without it. What it
   needs: a **Delete account** row in Settings → Account, easy to find, that explains what is
   deleted, asks once to confirm, deletes the Clerk user (Clerk's `user.delete()` from the app,
   with "Allow users to delete their accounts" on in the Clerk Dashboard; verify the setting's
   name), then signs out and shows the sign-in screen. It must delete the account itself, not
   just sign out or deactivate it, and not send people to email or a website. Nothing on the
   phone, Hub or iCloud needs to change. Once it exists, the privacy policy's "email us to
   delete" step (section 14) can point to it as well.
2. **A demo account the reviewer can sign in with** (below).

### Demo account

The email sign-in sends a one-time code, and the reviewer can't read our mailbox. Use Clerk's
**test mode**: an address containing `+clerk_test` (for example
`appreview+clerk_test@<your domain>`) gets no real email, and the code is always `424242`.
Test mode is on by default only in Clerk *development* instances; for the production instance,
turn it on in the Clerk Dashboard (Settings → test mode; verify, and check it doesn't weaken
anything else) or ask Clerk support. Before submitting, sign in with it once on a TestFlight
build to be sure.

In App Store Connect → App Review Information → **Sign-in required: Yes**, then:

- User name: `appreview+clerk_test@<your domain>`
- Password: `424242` (it's the one-time code; the Notes say where to type it)

If test mode can't be used in production, the fallback is a real mailbox you share with Apple
only as a last resort (they generally won't log into email); a Clerk password for that one
account would also work, but the app has no password field, so that would need building.

### Why sign-in is required (guideline 5.1.1(v))

Apple's rule: "If your app doesn't include significant account-based features, let people use
it without a login." Today the account only identifies the person; video, cameras and
settings are all on the phone, and the features the account is for (using Sightline on more
than one device, family sharing, a paid plan) aren't built yet. **That is a real rejection
risk.** Options, most to least safe:

1. Ship the first account-based feature (for example settings sync or a subscription tied to
   the account) in the same release, and name it in the notes.
2. Make sign-in optional until then (a "Not now" on the sign-in screen), and require it once
   an account feature exists.
3. Submit as is with the honest reason in the notes, and expect a possible 5.1.1(v)
   rejection.

The submit-ready notes in `APP_STORE_LISTING.md` give the honest reason (option 3's wording);
revise them if you choose 1 or 2. Never claim a feature in the notes that the build doesn't
have.

Also needed and already in place: Sign in with Apple is offered alongside Google on iPhone
(guideline 4.8), and the sign-in screen links to the terms and privacy policy.

## Text for App Store Connect → App Review Information → Notes

> Sightline connects to security cameras and recorders on the user's own home network. Video
> never goes through a server of ours.
>
> Sign in with the demo account in Sign-in information: type the email in the Email field, tap
> "Email me a code", then enter the code given there. Sign-in is required because the account
> is what Sightline's account features are built on (more than one device, family sharing, a
> paid plan); it holds only the email address and name. Account deletion: Settings → Account →
> Delete account.
>
> To review the app without cameras, tap **"Try it with sample cameras"** on the first screen
> ("No cameras handy?"). This adds five built-in sample cameras (Front Door doorbell, Driveway,
> Backyard, Garage, Living Room) with sample video and a week of sample events. Everything works
> offline; nothing is sent anywhere. Sample cameras are always marked **SAMPLE**.
>
> Things to try:
> 1. **Live** tab: all cameras play at once. Tap one for full screen.
> 2. In **Driveway**, tap **Move camera** and hold the arrows or zoom buttons, or tap a preset
>    (the sample view pans and zooms).
> 3. Tap **Recordings** on a camera, or open the **Recordings** tab, to see events (person,
>    package, car, dog, doorbell ring). Tap an event to watch it; drag the timeline to scrub.
> 4. **Recordings → Search**: try "package", "dog in the yard" or "Sam".
> 5. A star saves a moment; the share button exports the clip.
> 6. **Map** tab: the sample cameras on a property map.
> 7. To see a notification: when asked "See what an alert looks like?", tap **Send one** (or
>    Settings → Sample cameras → Send a sample alert). One sample alert arrives a few seconds
>    later; tapping it opens that recording. The app never sends sample alerts on its own.
>
> To leave Demo mode: Settings → Sample cameras → Remove sample cameras, or tap "Connect my real
> cameras" on the banner.
>
> Permissions: Local Network (to reach cameras at home; not needed for the sample cameras),
> Camera (only to scan a QR code), Notifications (alerts), Location (optional "Home & Away",
> only when the user turns it on).

## How it works (for us)

- `demo` system kind with `DemoAdapter` (`app/src/systems/demo/`). Events are generated from
  absolute time slots relative to now (`data.ts`), so the app always shows recent activity with
  stable ids. Tests: `app/test/demo.test.ts`.
- Footage lives in `app/assets/demo` (about 4 MB). It is drawn from simple shapes by
  `app/scripts/demo-media/` (no stock footage, no third-party license). Regenerate with
  `powershell -File app/scripts/demo-media/make-demo-media.ps1 -Ffmpeg <path to ffmpeg.exe>`.
- Live view plays a looping file (`LiveSource` kind `loop`); the Driveway file is wider than the
  view, and its move controls slide the visible window (`systems/demo/ptz.ts`).
- Sample cameras are excluded from background alert checks and the doorbell watcher, so they
  never notify unless the user taps "Send one".
- Two-way talk and lights/siren need a real camera that supports them, so Demo mode doesn't
  show them (showing a feature that real cameras can't use would mislead review).
