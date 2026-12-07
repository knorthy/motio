import Link from "next/link";
import PixelCard from "@/app/ui/pixel-card";

type Choice =
  | { name: string; about: string; comingSoon: true }
  | ({ name: string; about: string; comingSoon?: false } & ({ href: string } | { onClick: () => void }));

const card = "card flex w-full cursor-pointer flex-col gap-1 p-5 text-left";

// A short "which kind?" step inside a booth.
export default function Choices({ title, question, choices }: { title: string; question: string; choices: Choice[] }) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-3 px-6 pb-8">
      <h1 className="text-3xl font-bold md:text-4xl">{title}</h1>
      <p>{question}</p>
      {choices.map((choice) => {
        if (choice.comingSoon) {
          return (
            <div key={choice.name} className={`${card} cursor-not-allowed border-dashed opacity-60`}>
              <span className="text-2xl font-bold">{choice.name}</span>
              <span>{choice.about}</span>
              <span className="mt-2 text-sm font-bold text-wine">Coming soon</span>
            </div>
          );
        }
        
        const words = (
          <>
            <span className="text-2xl font-bold">{choice.name}</span>
            <span>{choice.about}</span>
          </>
        );
        return "href" in choice ? (
          <PixelCard key={choice.name} href={choice.href} className={card}>
            {words}
          </PixelCard>
        ) : (
          <PixelCard as="button" key={choice.name} onClick={choice.onClick} className={card}>
            {words}
          </PixelCard>
        );
      })}
      <Link href="/booth" className="underline underline-offset-4">
        Choose another booth
      </Link>
    </main>
  );
}
