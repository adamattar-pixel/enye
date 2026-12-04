import UIKit
import UserNotifications
import UserNotificationsUI

/// Palette Sol y Sombra (mêmes valeurs que `src/theme/solYSombra.tsx`),
/// claire/sombre selon le réglage système.
private func dynamicColor(light: UInt32, dark: UInt32) -> UIColor {
    return UIColor { traits in
        let hex = traits.userInterfaceStyle == .dark ? dark : light
        let red = CGFloat((hex >> 16) & 0xFF) / 255.0
        let green = CGFloat((hex >> 8) & 0xFF) / 255.0
        let blue = CGFloat(hex & 0xFF) / 255.0
        return UIColor(red: red, green: green, blue: blue, alpha: 1.0)
    }
}

private let cardBackground = dynamicColor(light: 0xFBF3E3, dark: 0x241812)
private let cardBorder = dynamicColor(light: 0xE8944A, dark: 0xC97A3D)
private let wordText = dynamicColor(light: 0x4A2E1E, dark: 0xF5E6D3)
private let labelText = dynamicColor(light: 0x9C8778, dark: 0xB39781)
private let metaText = dynamicColor(light: 0x8A8078, dark: 0xA88F7D)
private let translationBackground = dynamicColor(light: 0xF5D9CE, dark: 0x3A2A20)

/// Carte de révision affichée quand on déplie la notification.
/// 1) question ; 2) « Ver respuesta » → la réponse apparaît et les boutons
/// de note remplacent le bouton de révélation ; 3) une note est écrite dans
/// l'App Group (clé = identifiant de la notification) puis transmise à
/// l'app. L'app applique la note à la prochaine synchronisation, même si
/// elle n'a pas pu être réveillée (voir `src/notifications/sharedGrades.ts`).
class NotificationViewController: UIViewController, UNNotificationContentExtension {
    private let appGroup = "group.com.lexis.mobile"
    private let revealActionId = "reveal"
    private let gradeActionIds = ["again", "hard", "good", "easy"]

    private var answerTitleText = ""
    private var answerBodyText = ""

    private let card = UIView()
    private let kindLabel = UILabel()
    private let questionLabel = UILabel()
    private let detailLabel = UILabel()
    private let hintLabel = UILabel()
    private let answerBox = UIView()
    private let answerTitleLabel = UILabel()
    private let answerBodyLabel = UILabel()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor.clear
        buildInterface()
    }

    private func buildInterface() {
        card.translatesAutoresizingMaskIntoConstraints = false
        card.backgroundColor = cardBackground
        card.layer.cornerRadius = 16
        card.layer.borderWidth = 1.5
        view.addSubview(card)

        kindLabel.font = UIFont.systemFont(ofSize: 11, weight: .semibold)
        kindLabel.textColor = labelText

        questionLabel.font = UIFont.systemFont(ofSize: 28, weight: .bold)
        questionLabel.textColor = wordText
        questionLabel.numberOfLines = 0

        detailLabel.font = UIFont.systemFont(ofSize: 14, weight: .regular)
        detailLabel.textColor = metaText
        detailLabel.numberOfLines = 0

        hintLabel.font = UIFont.systemFont(ofSize: 13, weight: .regular)
        hintLabel.textColor = metaText
        hintLabel.numberOfLines = 0
        hintLabel.text = "Toca «Ver respuesta» para revelar."

        answerTitleLabel.font = UIFont.systemFont(ofSize: 20, weight: .semibold)
        answerTitleLabel.textColor = wordText
        answerTitleLabel.numberOfLines = 0

        answerBodyLabel.font = UIFont.systemFont(ofSize: 15, weight: .regular)
        answerBodyLabel.textColor = wordText
        answerBodyLabel.numberOfLines = 0

        let answerStack = UIStackView(arrangedSubviews: [answerTitleLabel, answerBodyLabel])
        answerStack.axis = .vertical
        answerStack.spacing = 6
        answerStack.translatesAutoresizingMaskIntoConstraints = false

        answerBox.translatesAutoresizingMaskIntoConstraints = false
        answerBox.backgroundColor = translationBackground
        answerBox.layer.cornerRadius = 10
        answerBox.isHidden = true
        answerBox.addSubview(answerStack)
        NSLayoutConstraint.activate([
            answerStack.topAnchor.constraint(equalTo: answerBox.topAnchor, constant: 12),
            answerStack.bottomAnchor.constraint(equalTo: answerBox.bottomAnchor, constant: -12),
            answerStack.leadingAnchor.constraint(equalTo: answerBox.leadingAnchor, constant: 12),
            answerStack.trailingAnchor.constraint(equalTo: answerBox.trailingAnchor, constant: -12),
        ])

        let stack = UIStackView(arrangedSubviews: [kindLabel, questionLabel, detailLabel, hintLabel, answerBox])
        stack.axis = .vertical
        stack.spacing = 8
        stack.translatesAutoresizingMaskIntoConstraints = false
        card.addSubview(stack)

        NSLayoutConstraint.activate([
            card.topAnchor.constraint(equalTo: view.topAnchor, constant: 12),
            card.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 12),
            card.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -12),
            stack.topAnchor.constraint(equalTo: card.topAnchor, constant: 16),
            stack.bottomAnchor.constraint(equalTo: card.bottomAnchor, constant: -16),
            stack.leadingAnchor.constraint(equalTo: card.leadingAnchor, constant: 16),
            stack.trailingAnchor.constraint(equalTo: card.trailingAnchor, constant: -16),
        ])
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        // La bordure est un CGColor (pas dynamique) : on la résout à chaque
        // passage de mise en page pour suivre le mode clair/sombre.
        card.layer.borderColor = cardBorder.resolvedColor(with: traitCollection).cgColor

        // Hauteur de la carte selon son contenu (la question peut être
        // longue, la réponse change la hauteur au moment de la révélation).
        let fitting = card.systemLayoutSizeFitting(
            CGSize(width: view.bounds.width - 24, height: UIView.layoutFittingCompressedSize.height),
            withHorizontalFittingPriority: .required,
            verticalFittingPriority: .fittingSizeLevel
        )
        let height = fitting.height + 24
        if abs(preferredContentSize.height - height) > 1 {
            preferredContentSize = CGSize(width: view.bounds.width, height: height)
        }
    }

    // MARK: - UNNotificationContentExtension

    func didReceive(_ notification: UNNotification) {
        let content = notification.request.content
        let info = content.userInfo

        let domain = info["domain"] as? String ?? "vocab"
        kindLabel.text = domain == "conjugation" ? "CONJUGACIÓN" : "VOCABULARIO"
        questionLabel.text = content.title

        let detail = info["detail"] as? String ?? ""
        detailLabel.text = detail
        detailLabel.isHidden = detail.isEmpty

        answerTitleText = info["answerTitle"] as? String ?? ""
        answerBodyText = info["answerBody"] as? String ?? ""

        // 2e étape du repli sans extension : la réponse est déjà là.
        if content.categoryIdentifier == "grade" {
            showAnswer()
        }
    }

    func didReceive(
        _ response: UNNotificationResponse,
        completionHandler completion: @escaping (UNNotificationContentExtensionResponseOption) -> Void
    ) {
        let actionId = response.actionIdentifier

        if actionId == revealActionId {
            showAnswer()
            extensionContext?.notificationActions = [
                UNNotificationAction(identifier: "again", title: "Otra vez", options: []),
                UNNotificationAction(identifier: "hard", title: "Difícil", options: []),
                UNNotificationAction(identifier: "good", title: "Bien", options: []),
                UNNotificationAction(identifier: "easy", title: "Fácil", options: []),
            ]
            completion(.doNotDismiss)
            return
        }

        if gradeActionIds.contains(actionId) {
            saveGrade(actionId, notificationId: response.notification.request.identifier)
            // Transmis aussi à l'app : si elle peut se réveiller elle applique
            // la note tout de suite, sinon elle le fera depuis l'App Group.
            completion(.dismissAndForwardAction)
            return
        }

        // Tap sur le corps de la notification : ouvre l'app comme d'habitude.
        completion(.dismissAndForwardAction)
    }

    // MARK: - Helpers

    private func showAnswer() {
        answerTitleLabel.text = answerTitleText
        answerBodyLabel.text = answerBodyText
        answerBodyLabel.isHidden = answerBodyText.isEmpty
        answerBox.isHidden = false
        hintLabel.isHidden = true
        view.setNeedsLayout()
    }

    /// Écrit la note dans l'App Group, sous des clés dérivées de
    /// l'identifiant de la notification (lues par `sharedGrades.ts`).
    private func saveGrade(_ grade: String, notificationId: String) {
        guard let defaults = UserDefaults(suiteName: appGroup) else { return }
        defaults.set(grade, forKey: "grade." + notificationId)
        defaults.set(Date().timeIntervalSince1970, forKey: "gradeAt." + notificationId)
    }
}
