import Link from 'next/link';

const SECTIONS = [
  ['Who we are', 'VivaGo is a sub-brand of Vivaland Enterprise Limited, based in Kafue, Zambia. We are responsible for the personal information described here.'],
  ['What we collect', 'Your account details, name, profile picture or store logo, phone number, delivery and pickup addresses, package details and order history.'],
  ['Why we use it', 'To run your account, take and deliver orders, contact you about a delivery, give support and keep the service secure.'],
  ['Who sees it', 'Stores and riders see what they need to complete your order. Our service providers, such as Supabase (database) and Hostinger (website hosting), process it for us and may do so outside Zambia. The map is provided by OpenStreetMap, which receives technical details such as your IP address. We do not sell your information.'],
  ['How long we keep it', 'For as long as your account is active, and afterwards only as long as needed for legal, accounting or dispute reasons.'],
  ['Storage on your device', 'Your browser keeps you signed in and remembers your basket. Profile pictures and store logos are public to anyone who has their link.'],
  ['Your rights', 'Under the Data Protection Act No. 3 of 2021 you may ask to see, correct or delete your information, object to how we use it, or ask for a copy. You may also complain to the Data Protection Commissioner.'],
];

export default function Privacy() {
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '16px 16px 90px' }}>
      <h1>Privacy notice</h1>
      <p>Last updated: 17 December 2026</p>
      {SECTIONS.map(([title, text]) => (
        <section key={title}>
          <h2>{title}</h2>
          <p>{text}</p>
        </section>
      ))}
      <h2>Contact us</h2>
      <p><a href="mailto:vivagozm@gmail.com">vivagozm@gmail.com</a> or <a href="tel:+260773785068">+260 773785068</a></p>
      <p><Link href="/">Back to home</Link></p>
    </main>
  );
}
