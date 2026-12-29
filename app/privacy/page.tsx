import LegalPage from "@/components/LegalPage";
import { pageMeta } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMeta({
  title: "Privacy notice",
  description: "How Earth & Ethos handles the information you share through this website.",
  path: "/privacy/",
});

export default function Privacy() {
  const email = site.contact.email;
  return (
    <LegalPage title="Privacy notice" updated="29 December 2026">
      <p>
        This notice explains what information {site.name} (“we”) collects through this website and how we use it. We
        keep it short because we collect very little.
      </p>
      <h2>What we collect</h2>
      <p>
        If you send us a message through the enquiry form, we receive the details you enter: your name, email address,
        and optionally your phone number, project type, site location and message. We use these only to reply to you
        and to discuss your project.
      </p>
      <p>
        Form messages are delivered to us by email through Web3Forms, a form-delivery service. Web3Forms processes the
        message in order to deliver it; see their privacy policy at web3forms.com for details.
      </p>
      <p>
        Our email is provided by Google. If you write to us on WhatsApp instead, WhatsApp&rsquo;s own privacy policy also applies.
      </p>
      <h2 id="cookies">Cookies and tracking</h2>
      <p>This website does not set cookies and has no advertising trackers, so there is no cookie banner to accept.</p>
      <p>
        We count visits with Cloudflare Web Analytics, which works without cookies and does not follow you to other
        websites. Cloudflare also hosts this website, so it handles technical details such as your IP address to deliver
        the pages and keep them secure.
      </p>
      <p>
        One small note in your browser&rsquo;s storage remembers that you have seen the opening animation, so it does not play
        again. It never leaves your device. Fonts and images come from this website itself.
      </p>
      <h2>How long we keep it</h2>
      <p>We keep enquiry emails only as long as needed to respond and, if we work together, for the length of the project and any records we are required to keep by law.</p>
      <h2>Your choices</h2>
      <p>
        You can ask us to see, correct or delete the information you sent us at any time
        {email ? <> by writing to <a href={`mailto:${email}`}>{email}</a></> : " through the contact form"}. You can also
        withdraw your consent, and we will stop using your details. We do not sell or share your information with anyone
        for marketing.
      </p>
      <p>
        If something about how we handle your information worries you, write to {site.founder.title} at the same address
        first. If we do not put it right, you can complain to the Data Protection Board of India.
      </p>
      <p>This form is meant for adults. If you are under 18, please ask a parent or guardian to contact us.</p>
      <h2>Changes</h2>
      <p>If we change how we handle information, we will update this page and the date above.</p>
    </LegalPage>
  );
}
