# Διασωστική Σπουδή Android APK

The Android wrapper loads the deployed PWA, so the existing GPS, PDF and study features stay in one codebase. The shared progressive mobile layer also feature-detects haptics, screen wake lock, orientation, QR scanning, sharing, badges, low-data mode, network recovery and background sync for queued AI grading; unsupported capabilities remain hidden without blocking the app. The handover lab also accepts synthetic `ekab-incident://...` QR deep links, and completed exam simulations can download a local debrief report.

## Android

The `Build mobile packages` workflow produces a debug APK artifact. It is suitable for direct testing and GitHub Releases. A public release APK should later be signed with a dedicated Android keystore.

The APK is built by GitHub Actions and published to the `android-latest` GitHub release. Website changes update inside the APK automatically; a new APK is needed only for native changes.

For in-place Android updates, keep one signing keystore in the GitHub Actions secrets. Without a stable signing key, Android may require uninstalling the previous debug build before installing a newer build.
