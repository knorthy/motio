import Suggestions from "./suggestions";

// Not linked from the public site, and kept out of search. The backend sends nothing without the owner key.
export const metadata = { title: "Feedback & suggestions — motio", robots: { index: false, follow: false } };

export default function SuggestionsPage() {
  return <Suggestions />;
}
