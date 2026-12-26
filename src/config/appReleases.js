/* App release constants (update 39: moved out of landingContent.js so the small parts of the app that need them,
   InstallBanner and utils/appUpdate.js, no longer pull the whole marketing text into the startup download).
   landingContent.js re-exports everything here, so old imports keep working.
   Every download link lives here. The files are on GitHub Releases (savorscopesoln-stack/doravo-apps); the
   links always give the newest release, so nothing here changes when a new version is published
   (apps/release/publish.mjs). The installed apps update themselves from the same release.
   /downloads/Doravo-Core.apk on this site forwards to the same file (vercel.json), for old links. */
export const APP_RELEASES = "https://github.com/savorscopesoln-stack/doravo-apps/releases/latest/download";
export const APP_VERSION = "1.5.0";   // shown until GitHub answers; then the page shows the versions in the newest GitHub release (1.5.0)
/** The first app version that updates itself. Older apps are asked to install the new version once. */
export const APP_SELF_UPDATING = "1.2.0";
export const APP_DOWNLOADS = [
  {
    id: "android", icon: "phoneLock", platform: "Android", title: "Doravo Core for Android",
    needs: "Android 7.0 or newer", size: "0.2 MB", file: "Doravo-Core.apk",
    href: `${APP_RELEASES}/Doravo-Core.apk`,
    button: "Download for Android",
    steps: [
      "Open this page on the phone and tap Download for Android. If Chrome warns that the file can harm the device, tap Download anyway.",
      "Open Doravo-Core.apk from the notification, or from Files, then Downloads.",
      "If the phone says it is not allowed to install apps from this source, tap Settings, turn on Allow from this source, then go back.",
      "Tap Install, then Open, and sign in with the username and password from your school. If Play Protect asks, tap More details, then Install anyway.",
      "From now on the app updates itself: new versions download while you use it and install when you leave it.",
    ],
  },
  {
    id: "windows", icon: "monitor", platform: "Windows", title: "Doravo Core for Windows",
    needs: "64-bit Windows 10 or 11", size: "100 MB", file: "Doravo-Core-Setup.exe",
    href: `${APP_RELEASES}/Doravo-Core-Setup.exe`,
    button: "Download the installer",
    steps: [
      "Click Download the installer.",
      "Open Doravo-Core-Setup.exe from Downloads. If the browser says the file is not commonly downloaded, choose Keep.",
      "If Windows shows Windows protected your PC, click More info, then Run anyway.",
      "Choose Only for me, click Next and Install, then Finish. Doravo Core opens and stays in the Start menu and on the desktop.",
      "From now on it updates itself: new versions download while Doravo is open and install when you close it.",
    ],
  },
  {
    id: "kiosk", icon: "monitor", platform: "Windows", title: "Doravo Exam Kiosk",
    needs: "64-bit Windows 10 or 11", size: "150 MB", file: "Doravo-Exam-Kiosk.exe",
    href: `${APP_RELEASES}/Doravo-Exam-Kiosk.exe`, button: "Download Doravo Exam Kiosk",
    steps: ["Download and open Doravo-Exam-Kiosk.exe. No installation or administrator password is needed.", "Enter your school website and optional LAN address. Schools can import or export a JSON configuration.", "Start the kiosk and sign in to the exam. Ask your invigilator for the quit password if one is set."],
  },
  {
    id: "portable", icon: "save", platform: "Windows, no installing", title: "Doravo Core portable",
    needs: "64-bit Windows 10 or 11", size: "99 MB", file: "Doravo-Core-Portable.exe",
    href: `${APP_RELEASES}/Doravo-Core-Portable.exe`,
    button: "Download portable",
    steps: [
      "Click Download portable.",
      "Put Doravo-Core-Portable.exe on the desktop, in a folder or on a flash disk. Nothing is installed and no administrator password is needed.",
      "Double-click it to open Doravo Core. If Windows protected your PC appears, click More info, then Run anyway. It takes a few seconds longer to open than the installed app.",
      "It updates itself too: the new version is downloaded while it is open and replaces the file when you close it.",
    ],
  },
];
