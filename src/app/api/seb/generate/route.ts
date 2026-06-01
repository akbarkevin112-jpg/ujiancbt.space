import { NextResponse } from "next/server";

export async function GET(request: Request) {
  // Dalam kasus aslinya, Anda bisa memverifikasi user (opsional)
  // Tapi untuk config ini, kita asumsikan admin/guru yang mendownload.
  // SEB config ini akan statis per sekolah/portal.
  
  // Gunakan origin dari request agar selalu akurat dengan domain saat ini
  const baseUrl = new URL(request.url).origin;
  const startURL = `${baseUrl}/exam`;
  const quitURL = `${baseUrl}/api/seb/quit-trigger`;

  const sebXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>startURL</key>
    <string>${startURL}</string>
    <key>quitURL</key>
    <string>${quitURL}</string>
    <key>browserViewMode</key>
    <integer>1</integer>
    <key>mainBrowserWindowMode</key>
    <integer>1</integer>
    <key>browserWindowAllowMinimize</key>
    <false/>
    <key>browserWindowAllowMaximize</key>
    <false/>
    <key>browserWindowAllowClose</key>
    <false/>
    <key>enableAltEsc</key>
    <false/>
    <key>enableAltTab</key>
    <false/>
    <key>enableAltF4</key>
    <false/>
    <key>enableStartMenu</key>
    <false/>
    <key>enableRightMouse</key>
    <false/>
    <key>enablePrintScreen</key>
    <false/>
    <key>enableCtrlEsc</key>
    <false/>
    <key>enableAppSwitch</key>
    <false/>
    <key>showTaskBar</key>
    <false/>
    <key>createNewDesktop</key>
    <true/>
    <key>allowSwitchToApplications</key>
    <false/>
    <key>enableSwitchUser</key>
    <false/>
    <key>enableLockThisComputer</key>
    <false/>
    <key>enableChangeAPassword</key>
    <false/>
    <key>enableStartTaskManager</key>
    <false/>
    <key>enableLogOff</key>
    <false/>
    <key>enableShutDown</key>
    <false/>
    <key>enableEaseOfAccess</key>
    <false/>
    <key>insideSebEnableSwitchUser</key>
    <false/>
    <key>insideSebEnableLockThisComputer</key>
    <false/>
    <key>insideSebEnableChangeAPassword</key>
    <false/>
    <key>insideSebEnableStartTaskManager</key>
    <false/>
    <key>insideSebEnableLogOff</key>
    <false/>
    <key>insideSebEnableShutDown</key>
    <false/>
    <key>insideSebEnableEaseOfAccess</key>
    <false/>
    <key>allowQuit</key>
    <false/>
    <key>enableEsc</key>
    <false/>
    <key>enableCtrlAltDel</key>
    <false/>
    <key>enableRightMouse</key>
    <false/>
    <key>hideTaskBar</key>
    <true/>
    <key>showTaskBar</key>
    <false/>
    <key>showMenuBar</key>
    <false/>
    <key>showReloadButton</key>
    <false/>
    <key>enableDeveloperTools</key>
    <false/>
    <key>allowDictionaryLookup</key>
    <false/>
    <key>allowSpellCheck</key>
    <false/>
    <key>allowScreenSharing</key>
    <false/>
    <key>allowWindowCreation</key>
    <false/>
    <key>browserWindowAllowReload</key>
    <false/>
</dict>
</plist>`;

  return new NextResponse(sebXml, {
    status: 200,
    headers: {
      "Content-Type": "application/seb",
      "Content-Disposition": `attachment; filename="CBT_Ujian_Strict.seb"`,
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
