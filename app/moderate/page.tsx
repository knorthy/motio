import Moderator from "./moderator";

// Not linked from anywhere, and kept out of search. The real lock is the key the backend checks (WALL_ADMIN).
export const metadata = { title: "Review wall strips — motio", robots: { index: false, follow: false } };

export default function Moderate() {
  return <Moderator />;
}
