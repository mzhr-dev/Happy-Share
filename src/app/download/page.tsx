import { AppMark, DownloadButton, InstallOnComputer } from "@/components/get-app";
import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Get the app" };

export default function DownloadPage() {
  return (
    <LegalPage title="Get the Paynest app">
      <div className="not-prose flex items-center gap-4">
        <AppMark size={64} />
        <p className="text-[15px] leading-snug text-slate-600">
          Same account, same groups. A real Android app: sign in with Google in one tap, share receipts as pictures, and lock it with your fingerprint.
        </p>
      </div>

      <h2 id="android">Android</h2>
      <div className="not-prose space-y-3">
        <DownloadButton />
        <p className="text-sm text-slate-500">Version 2.0.15 · about 39 MB</p>
      </div>
      <ol>
        <li>Tap <strong>Download for Android</strong>. Chrome may say the file could be harmful: that&apos;s its standard note for any app that doesn&apos;t come from Google Play. Tap <strong>Download anyway</strong>.</li>
        <li>Open the downloaded <strong>Paynest.apk</strong> (from the notification, or your Downloads).</li>
        <li>If your phone asks, allow Chrome to <strong>install unknown apps</strong>, then go back.</li>
        <li>Tap <strong>Install</strong> (or <strong>Update</strong>, if you already have Paynest), then open it and sign in.</li>
      </ol>
      <p className="text-sm text-slate-500">Paynest isn&apos;t on Google Play yet. When it is, you&apos;ll be able to get updates from there.</p>

      <h2 id="iphone">iPhone and iPad</h2>
      <ol>
        <li>Open this page in <strong>Safari</strong>.</li>
        <li>Tap the <strong>Share</strong> button (the square with an arrow pointing up).</li>
        <li>Scroll down and tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li>
        <li>Open Paynest from your home screen.</li>
      </ol>

      <h2 id="computer">Computer</h2>
      <p>In Chrome or Edge, click the install icon at the right end of the address bar, or use the button below when it appears.</p>
      <div className="not-prose">
        <InstallOnComputer />
      </div>
    </LegalPage>
  );
}
