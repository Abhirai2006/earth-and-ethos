import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export const dynamic = "force-static";

// Assistants that look a page up to answer someone's question, or to list it in their search
// (ChatGPT, Claude, Perplexity, Gemini, Mistral). They are named here so the studio can be found
// through them. Crawlers that only collect training data are not on this list.
// Cloudflare adds its own robots.txt block above this one: turn its "managed robots.txt" off in
// the dashboard, or some assistants will still read that block first.
const assistants = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Agent",
  "MistralAI-User",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: assistants, allow: "/" },
      { userAgent: "*", allow: "/" },
    ],
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
