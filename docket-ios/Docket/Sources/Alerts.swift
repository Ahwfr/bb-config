import Foundation
import UIKit
import UserNotifications
import BackgroundTasks

/// Local alerts for the phone app. iOS only lets a sideloaded app run in the background now and then, so the app asks the team
/// server for news whenever the system wakes it (about every 15 minutes at best, often much less). The Home Screen web app gets instant alerts instead.
enum Alerts {
    static let taskId = "com.docketapp.ios.refresh"
    private static let d = UserDefaults.standard

    struct Config { let server: String; let code: String; let uid: String; let token: String }

    static var config: Config? {
        guard d.bool(forKey: "alerts.on"),
              let server = d.string(forKey: "alerts.server"), let code = d.string(forKey: "alerts.code"),
              let uid = d.string(forKey: "alerts.uid"), let token = d.string(forKey: "alerts.token") else { return nil }
        return Config(server: server, code: code, uid: uid, token: token)
    }

    /// Called from AppDelegate before launch finishes.
    static func register() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: taskId, using: nil) { task in
            guard let task = task as? BGAppRefreshTask else { task.setTaskCompleted(success: false); return }
            schedule()
            let work = Task {
                let ok = await poll()
                task.setTaskCompleted(success: ok)
            }
            task.expirationHandler = { work.cancel() }
        }
    }

    static func schedule() {
        guard config != nil else { return }
        let r = BGAppRefreshTaskRequest(identifier: taskId)
        r.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60)
        try? BGTaskScheduler.shared.submit(r)
    }

    /// Messages from the page: the team login (turn on), `on: false` (turn off), or `seen` (newest alert the page has shown).
    static func handle(_ json: String, reply: @escaping (String) -> Void) {
        guard let data = json.data(using: .utf8), let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }
        if let seen = o["seen"] as? Int {
            if Int64(seen) > (d.object(forKey: "alerts.last") as? Int64 ?? -1) { d.set(Int64(seen), forKey: "alerts.last") }
            return
        }
        guard let on = o["on"] as? Bool else { return }
        if !on {
            d.set(false, forKey: "alerts.on"); d.removeObject(forKey: "alerts.last")
            BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: taskId)
            return
        }
        guard let server = o["server"] as? String, let code = o["code"] as? String, let uid = o["uid"] as? String, let token = o["token"] as? String else { return }
        if uid != d.string(forKey: "alerts.uid") || code != d.string(forKey: "alerts.code") { d.removeObject(forKey: "alerts.last") }
        d.set(server, forKey: "alerts.server"); d.set(code, forKey: "alerts.code"); d.set(uid, forKey: "alerts.uid"); d.set(token, forKey: "alerts.token")
        d.set(true, forKey: "alerts.on")
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            DispatchQueue.main.async {
                if granted { schedule() } else { d.set(false, forKey: "alerts.on") }
                reply(granted ? "granted" : "denied")
            }
        }
        Task { _ = await poll(baselineOnly: true) }
    }

    /// Asks the server what is new and shows it. With `baselineOnly` it just remembers where things stand.
    @discardableResult
    static func poll(baselineOnly: Bool = false) async -> Bool {
        guard let c = config, let url = URL(string: c.server + "/api/notes") else { return true }
        let last = d.object(forKey: "alerts.last") as? Int64
        var body: [String: Any] = ["code": c.code, "uid": c.uid, "token": c.token]
        if baselineOnly || last == nil { body["since"] = NSNull() } else { body["since"] = last! }
        var req = URLRequest(url: url, timeoutInterval: 20)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: body)
        guard let (data, resp) = try? await URLSession.shared.data(for: req), let http = resp as? HTTPURLResponse else { return false }
        if http.statusCode == 401 { d.set(false, forKey: "alerts.on"); return true }
        guard http.statusCode == 200, let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return false }
        let newest = (o["last"] as? NSNumber)?.int64Value ?? 0
        if !baselineOnly, last != nil, let events = o["events"] as? [[String: Any]] {
            for e in events { show(title: e["title"] as? String ?? "Docket", body: e["body"] as? String ?? "", n: (e["n"] as? NSNumber)?.int64Value ?? 0) }
        }
        if newest > (d.object(forKey: "alerts.last") as? Int64 ?? -1) { d.set(newest, forKey: "alerts.last") }
        return true
    }

    private static func show(title: String, body: String, n: Int64) {
        let content = UNMutableNotificationContent()
        content.title = title; content.body = body; content.sound = .default
        let req = UNNotificationRequest(identifier: "docket-\(n)", content: content, trigger: nil)
        UNUserNotificationCenter.current().add(req, withCompletionHandler: nil)
    }
}
