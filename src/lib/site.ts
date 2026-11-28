/**
 * Site-wide settings that are safe to edit by hand.
 *
 * AUTHOR is shown in the byline and the author box at the end of every article.
 * The site does not name a person as the author anywhere, so it uses the team name.
 * To show a person instead, change `name` (and `bio`), and set `type` to "Person".
 */
export const AUTHOR = {
  name: "CryptocurrencyScripts Team",
  type: "Organization" as "Organization" | "Person",
  bio: "A team of independent Web3 and blockchain writers, researchers, marketers, and analysts. We help projects and investors make sense of crypto through content and digital marketing.",
  url: "/about-us/",
};

export const CONTACT = {
  email: "Support@cryptocurrencyscripts.com",
  telegram: "https://t.me/Cryptoscriptstg",
  telegramHandle: "@Cryptoscriptstg",
  newsletter: "https://cryptocurrencyscripts.substack.com/",
};

export const LOGO = "/brand/cs-logo-192.png";
