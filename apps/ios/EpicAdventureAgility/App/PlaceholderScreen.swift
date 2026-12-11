import SwiftUI

/// A tab whose screen is built in a later task (named by its ID in the implementation plan).
struct PlaceholderScreen: View {
    let title: LocalizedStringKey
    let task: String

    var body: some View {
        VStack(spacing: 0) {
            LargeTitle(title)
            MessageBox(text: Text("This screen is built in task \(task)."))
                .padding(.horizontal, EaaSpacing.screenPadding)
            Spacer(minLength: 0)
        }
    }
}
