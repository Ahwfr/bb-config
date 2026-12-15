import UIKit
import WebKit

/// Hosts the bundled Docket page full screen.
final class WebViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private var webView: WKWebView!
    /// "dark" or "light": what the page is currently showing, reported by the page itself.
    private var pageScheme: String?

    override var preferredStatusBarStyle: UIStatusBarStyle {
        switch pageScheme {
        case "dark": return .lightContent
        case "light": return .darkContent
        default: return .default
        }
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.106, green: 0.094, blue: 0.086, alpha: 1)

        let config = WKWebViewConfiguration()
        config.userContentController.add(WeakScriptHandler(self), name: "theme")
        config.userContentController.add(WeakScriptHandler(self), name: "alerts")
        config.userContentController.add(WeakScriptHandler(self), name: "openurl")
        config.dataDetectorTypes = []
        config.allowsInlineMediaPlayback = true

        let web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.scrollView.showsVerticalScrollIndicator = false
        web.scrollView.showsHorizontalScrollIndicator = false
        web.scrollView.minimumZoomScale = 1
        web.scrollView.maximumZoomScale = 1
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        web.allowsLinkPreview = false
        web.allowsBackForwardNavigationGestures = false
        view.addSubview(web)
        webView = web

        loadPage()

        NotificationCenter.default.addObserver(
            self, selector: #selector(keyboardHidden),
            name: UIResponder.keyboardDidHideNotification, object: nil)
    }

    private func loadPage() {
        guard let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web") else {
            let label = UILabel()
            label.text = "Docket could not find its page."
            label.textColor = .white
            label.textAlignment = .center
            label.frame = view.bounds
            label.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            view.addSubview(label)
            return
        }
        webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
    }

    @objc private func keyboardHidden() {
        webView.scrollView.setContentOffset(.zero, animated: false)
    }

    // MARK: WKScriptMessageHandler

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        // A shared file is handed to Safari, which downloads it.
        if message.name == "openurl", let raw = message.body as? String, let url = URL(string: raw), url.scheme == "https" || url.scheme == "http" {
            UIApplication.shared.open(url)
            return
        }
        if message.name == "alerts", let json = message.body as? String {
            Alerts.handle(json) { [weak self] status in
                self?.webView.evaluateJavaScript("window.__docketAlerts && window.__docketAlerts('\(status)')", completionHandler: nil)
            }
            return
        }
        guard message.name == "theme", let scheme = message.body as? String else { return }
        if scheme != pageScheme {
            pageScheme = scheme
            setNeedsStatusBarAppearanceUpdate()
        }
    }

    // MARK: WKUIDelegate

    /// Voice messages use the microphone. iOS still asks once for the app; this only stops it asking again for every recording.
    @available(iOS 15.0, *)
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(type == .microphone ? .grant : .prompt)
    }

    // MARK: WKNavigationDelegate

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loadPage()
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        // The app is one local page; never navigate away from it.
        if navigationAction.navigationType == .linkActivated {
            decisionHandler(.cancel)
        } else {
            decisionHandler(.allow)
        }
    }
}

/// Avoids the retain cycle WKUserContentController creates with its handlers.
private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    private weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(c, didReceive: message)
    }
}
