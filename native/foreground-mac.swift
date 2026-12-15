import AppKit
import CoreGraphics

// Only window geometry is inspected; no window titles, screenshots or AX access.
func fullscreenWindowIsVisible() -> Bool? {
    guard let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else { return nil }
    let foregroundPID = NSWorkspace.shared.frontmostApplication?.processIdentifier
    for window in windows {
        guard let pid = window[kCGWindowOwnerPID as String] as? Int32,
              pid == foregroundPID,
              (window[kCGWindowLayer as String] as? Int) == 0,
              let bounds = window[kCGWindowBounds as String] as? [String: Any],
              let rect = CGRect(dictionaryRepresentation: bounds as CFDictionary) else { continue }
        for screen in NSScreen.screens {
            guard let number = screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber else { continue }
            let display = CGDisplayBounds(CGDirectDisplayID(number.uint32Value))
            if abs(rect.minX - display.minX) <= 2 && abs(rect.minY - display.minY) <= 2 && rect.width >= display.width - 2 && rect.height >= display.height - 2 { return true }
        }
    }
    return false
}

while true {
    autoreleasepool {
        let result = fullscreenWindowIsVisible()
        let line = result.map { $0 ? "1\n" : "0\n" } ?? "error\n"
        FileHandle.standardOutput.write(Data(line.utf8))
    }
    Thread.sleep(forTimeInterval: 1)
}
