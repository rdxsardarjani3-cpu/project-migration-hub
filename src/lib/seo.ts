import { NADIA_SOCIALS } from "@/lib/owner-profile";

/** Questions people search about Nadia Nawaz; shown on /nadia-nawaz and sent to Google as FAQ data. */
export const NADIA_FAQ: { q: string; a: string }[] = [
  {
    q: "Who is Nadia Nawaz?",
    a: "Nadia Nawaz is the owner and voice of Novels Forever, the Urdu audio novel channel. She narrates complete Urdu novels and episode series by popular writers, voicing every character herself.",
  },
  {
    q: "How is Nadia Nawaz?",
    a: "Nadia Nawaz is doing well and keeps sharing new Urdu audio novels on Novels Forever every week. Listeners love her warm, emotional narration, and her YouTube family keeps growing with every new story.",
  },
  {
    q: "What is Novels Forever?",
    a: "Novels Forever is Nadia Nawaz's Urdu audio novel library and YouTube channel (@NovelsForever), with romantic, Nikkah, rude hero, cousin and thriller novels you can listen to for free on this website.",
  },
  {
    q: "Where can I listen to Nadia Nawaz's novels?",
    a: "Every Novels Forever narration by Nadia Nawaz is on this website, sorted by category and author, and on the Novels Forever YouTube channel.",
  },
];

export const SOCIAL_PROFILES = NADIA_SOCIALS.filter((s) => s.url.startsWith("https://")).map((s) =>
  s.url.split("?")[0]!,
);

export function ldScript(data: object) {
  return { type: "application/ld+json", children: JSON.stringify(data) };
}

export function nadiaJsonLd() {
  return [
    ldScript({
      "@context": "https://schema.org",
      "@type": "Person",
      name: "Nadia Nawaz",
      alternateName: ["Nadia Nawaz Novels Forever", "Novels Forever Nadia Nawaz"],
      jobTitle: "Urdu novel narrator",
      description: NADIA_FAQ[0]!.a,
      sameAs: SOCIAL_PROFILES,
      worksFor: { "@type": "Organization", name: "Novels Forever" },
    }),
    ldScript({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: NADIA_FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    }),
  ];
}

export function homeJsonLd() {
  return [
    ldScript({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Novels Forever",
      alternateName: ["Novels Forever Nadia Nawaz", "Novels Forever by Nadia Nawaz"],
    }),
    ldScript({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Novels Forever",
      founder: { "@type": "Person", name: "Nadia Nawaz" },
      sameAs: SOCIAL_PROFILES,
    }),
  ];
}
