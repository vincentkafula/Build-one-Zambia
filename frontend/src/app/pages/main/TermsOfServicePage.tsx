import { LegalPage, type LegalSection } from '../../components/LegalPage';

const SECTIONS: LegalSection[] = [
  { title: 'Who we are', body: [
    'This website, www.bozplans.org, is run by Build One Zambia ("BOZ", "we", "us" or "our"). BOZ is a political party currently undergoing formal registration in the Republic of Zambia, under the leadership of Vincent Kafula.',
    'Political parties in Zambia are governed by Article 60 of the Constitution of Zambia and, until Parliament passes a law made specially for political parties, they are registered under the Societies Act, Chapter 119 of the Laws of Zambia.',
    'Our address is Plot 3456, Independence Avenue, Lusaka, Zambia. You can also reach us at info@bozplans.org or on +260 571 224 074.',
  ] },
  { title: 'Accepting these Terms', body: [
    'These Terms of Use are an agreement between you and BOZ. They apply when you visit the website, open an account, register with us, make a donation or buy from our shop. If you do not agree with them, please do not use the website.',
    'You should read them together with /privacy, /cookies and /returns, which form part of this agreement.',
  ] },
  { title: 'Who may use the website', body: [
    'Anyone may read the public pages. To become a member, open an account, donate or buy from the shop you must be at least 18 years old and able to enter into a binding agreement under the laws of Zambia.',
    'Membership of BOZ is open to Zambians aged 18 or older. Applying on this website does not make you a member until we have accepted your application.',
  ] },
  { title: 'Your account', body: [
    'If you open an account, you agree to:',
    ['give true, complete and up-to-date information, including your National Registration Card (NRC) and voter details where we ask for them;', 'use your own identity and documents, never those of another person;', 'keep your password and PIN secret; and', 'tell us at once if you think someone else has used your account.'],
    'We may refuse, suspend or close an account that breaks these Terms or the law. Where we reasonably can, we will tell you the reason and give you a chance to reply.',
  ] },
  { title: 'How you must behave', body: [
    'We welcome strong views and open debate. You must not use this website to:',
    ['promote violence, intimidation or hatred against any person, tribe, race, region, religion or political party;', 'publish anything that is unlawful, defamatory, threatening, obscene or knowingly false;', 'buy or sell votes, offer bribes, or commit any other offence under the Electoral Process Act No. 35 of 2016, as amended;', 'pretend to be another person, a BOZ official or the Electoral Commission of Zambia;', 'break into, overload, copy in bulk or interfere with the website, its accounts or its data; or', 'break any other law of Zambia, including the Cyber Security Act No. 3 of 2025 and the Cyber Crimes Act No. 4 of 2025.'],
    'We may remove content that breaks these rules and may report suspected offences to the authorities.',
  ] },
  { title: 'Election results and election information', body: [
    'Only the Electoral Commission of Zambia (ECZ) can officially declare election results. Results we mark as "Official" are copied from figures published by ECZ. Results we mark as "Provisional" have not been declared by ECZ and may be incomplete or wrong.',
    'We take care when copying figures, but if our figures differ from those of ECZ, the ECZ figures are the correct ones. Please do not rely on this website alone for polling dates, polling stations or voter registration. Confirm these with ECZ.',
  ] },
  { title: 'Political content', body: [
    'Our policies, plans and statements describe what BOZ believes and wants to do. They are political opinion. They are not a contract, a guarantee, or legal, financial or professional advice.',
    'Candidates and leaders of other parties appear on this website only in election results and news. Showing them does not mean that they support BOZ.',
  ] },
  { title: 'Donations', body: [
    'Donations are voluntary gifts to support the work of BOZ. They are not payment for goods or services, and they do not buy influence, a position, a candidacy or a contract.',
    'When you donate, you confirm that:',
    ['you are at least 18 years old;', 'the money is your own and nobody will pay you back for it;', 'the money does not come from crime; and', 'the details you give us are true.'],
    'We do not knowingly accept money from a foreign government or money that comes from crime. We may refuse or return any donation, and we may give information to the authorities where the law requires it, including under the laws of Zambia against money laundering.',
    'Donations are generally final. If you donated the wrong amount, donated twice by mistake, or did not authorise the payment, write to donations@bozplans.org as soon as possible. We will look into it and return money that was taken in error. You can stop a monthly donation at any time by writing to the same address.',
  ] },
  { title: 'Buying from our shop', body: [
    'Prices are in Zambian Kwacha. The full price, including delivery, is shown before you pay, and you can check and correct your order before you confirm it. An order becomes binding when we confirm that we have received your payment.',
    'If a product is not available after you have paid, we will tell you and refund you in full. Your rights to cancel, return goods and get your money back are explained in /returns.',
  ] },
  { title: 'Messages from us', body: [
    'We send messages that you need, such as verification codes, receipts and updates about your order or application. We send campaign news by email, SMS or phone only if you have agreed to receive it.',
    'You can stop campaign messages at any time, free of charge, by using the opt-out in the message or by writing to info@bozplans.org. This follows the Electronic Communications and Transactions Act No. 4 of 2021.',
  ] },
  { title: 'Our name, logo and content', body: [
    'The BOZ name, emblem, designs, text, pictures and videos on this website belong to BOZ or to people who allow us to use them. They are protected by the Copyright and Performance Rights Act and other laws of Zambia.',
    'You may read, download, print and share our public material for personal use, news reporting, education or public debate, as long as you say that it comes from BOZ and do not change its meaning. You need our written permission to use our name or emblem on goods, for fundraising, or in any way that suggests that we support you.',
  ] },
  { title: 'What you send us', body: [
    'You keep ownership of comments, photos and other material you send us. You allow BOZ to use them, free of charge, to run and promote the work of the party. Please send only material that you have the right to share.',
    'We will not publish your identity documents or private application details. Personal information is handled as described in /privacy.',
  ] },
  { title: 'Copyright complaints', body: [
    'If you believe that something on this website uses your work without permission, write to info@bozplans.org. Tell us what the work is, where it appears, and how we can reach you. We will look into it and remove the material where the complaint is well founded. We may close the accounts of people who repeatedly break copyright.',
  ] },
  { title: 'Other websites and services', body: [
    'This website links to services run by others, such as Flutterwave for payments and YouTube, Facebook, Instagram and X for media. Those services have their own terms and privacy policies. We are not responsible for their content or for how they work.',
  ] },
  { title: 'Our responsibility to you', body: [
    'We work to keep this website accurate, safe and available, but we cannot promise that it will always be free of errors or interruptions.',
    'As far as the laws of Zambia allow, BOZ, its officials, employees and volunteers are not responsible for indirect loss, or for loss caused by events outside our reasonable control.',
    'Nothing in these Terms takes away rights that the law gives you and that cannot be given up by agreement. This includes your rights under the Competition and Consumer Protection Act No. 24 of 2010, the Electronic Communications and Transactions Act No. 4 of 2021 and the Data Protection Act No. 3 of 2021. It also does not limit responsibility for fraud, or for death or injury caused by negligence.',
  ] },
  { title: 'Your responsibility to us', body: [
    'If you break these Terms or the law and this causes loss to BOZ or leads to a claim against us, you may have to pay the reasonable loss and costs that you caused.',
  ] },
  { title: 'Settling disputes', body: [
    'If you have a complaint, please write to info@bozplans.org first. We will try to settle it with you in good faith within 30 days.',
    'If we cannot agree, both sides may choose mediation, or arbitration in Lusaka under the Arbitration Act No. 19 of 2000. Arbitration happens only if both sides agree to it at that time. You are never forced to give up your right to go to court or to complain to a public authority.',
  ] },
  { title: 'Law and courts', body: [
    'These Terms are governed by the laws of the Republic of Zambia. Disputes that are not settled in another way will be decided by the courts of Zambia that have authority over the matter, including the Small Claims Court, the Subordinate Courts and the High Court for Zambia.',
    'You may also take a complaint to the public body responsible for it:',
    ['the Competition and Consumer Protection Commission, for consumer complaints;', 'the Zambia Information and Communications Technology Authority (ZICTA), for complaints about buying online;', 'the Office of the Data Protection Commissioner, for complaints about personal information; and', 'the Electoral Commission of Zambia, for complaints about elections.'],
  ] },
  { title: 'Changes to these Terms', body: [
    'We may change these Terms when our services or the law change. We will put the new version on this page with a new date. If a change is important and you have an account, we will also try to tell you directly. Orders and donations already made are covered by the Terms that applied on that day.',
    'If a court finds that one part of these Terms is not valid, the rest stays in force.',
  ] },
  { title: 'Contact us', body: [
    'Build One Zambia, Plot 3456, Independence Avenue, Lusaka, Zambia. Email: info@bozplans.org. Phone: +260 571 224 074.',
  ] },
];

export function TermsOfServicePage() {
  return (
    <LegalPage
      path="/terms"
      title="TERMS OF USE"
      updated="30 December 2026"
      summary={[
        'Use this website lawfully and respectfully, and give us true information.',
        'Only the Electoral Commission of Zambia can officially declare election results.',
        'Donations are voluntary gifts. We return money that was taken in error.',
        'Shop orders come with rights to cancel and to get a refund. See /returns.',
        'The laws and courts of Zambia apply.',
      ]}
      sections={SECTIONS}
    />
  );
}
export default TermsOfServicePage;
