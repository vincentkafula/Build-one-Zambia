import { LegalPage, type LegalSection } from '../../components/LegalPage';

const SECTIONS: LegalSection[] = [
  { title: 'What this policy covers', body: [
    'This policy covers goods bought from the Build One Zambia ("BOZ") shop on www.bozplans.org. It forms part of /terms. Donations and membership are not shop purchases. Donations are explained in /terms.',
    'It is based on the Electronic Communications and Transactions Act No. 4 of 2021 and the Competition and Consumer Protection Act No. 24 of 2010, as amended. If the law gives you more than this policy does, the law comes first.',
  ] },
  { title: 'Cancelling before we send your order', body: [
    'You may cancel at any time before your order has been sent. Write to info@bozplans.org with your order number. We will refund the full amount, including delivery.',
  ] },
  { title: 'If you change your mind', body: [
    'You may cancel within 7 days after you receive your goods. You do not have to give a reason and there is no penalty.',
    'Please return the goods unused, with their labels and in their original packaging where possible. You pay the direct cost of sending them back. We refund everything you paid us for the order, including the original delivery charge, within 30 days after you cancel.',
  ] },
  { title: 'If the goods are faulty, damaged or wrong', body: [
    'Tell us as soon as you can if your goods arrive damaged, do not work, are not fit for their purpose, or are not what you ordered. Photos help us to act faster.',
    'You may choose:',
    ['a full refund, including delivery; or', 'a replacement, if we have one.'],
    'We pay the cost of returning these goods. We will refund you, or send the replacement, within 7 days after we receive the goods or agree that they are faulty, unless you and we agree on another reasonable time.',
    'The 7-day limit for changing your mind does not apply to faulty goods. You keep the rights that the law gives you.',
  ] },
  { title: 'Late or missing deliveries', body: [
    'We aim to deliver within the time shown at checkout, which is now 7 to 14 business days. If your order has not arrived within 30 days, or within another time that you agreed with us, you may cancel by giving us 7 days\' notice in writing. We will then refund you in full.',
    'If a product you paid for is not available, we will tell you at once and refund you at once.',
  ] },
  { title: 'Goods you cannot return because you changed your mind', body: [
    'The law does not give the 7-day right for some goods. In our shop these are:',
    ['goods made or printed specially for you, such as items with your own name;', 'books, newspapers and magazines;', 'music, video or software that has been opened or downloaded;', 'food and other goods that spoil quickly; and', 'goods that by their nature cannot be returned.'],
    'You may still return any of these if they are faulty, damaged or not what you ordered.',
  ] },
  { title: 'How to return goods', body: [
    'Sign in to /shop/account, open the order and choose "Request return / refund". If you do not have an account, or if the button is not available, write to info@bozplans.org.',
    'Please tell us:',
    ['your order number;', 'the goods you want to return;', 'the reason, if they are faulty or wrong; and', 'whether you want a refund or a replacement.'],
    'We will confirm that we have received your request and tell you where to send the goods. Please do not send anything before we give you the address, and keep your proof of posting.',
  ] },
  { title: 'How we pay refunds', body: [
    'We pay refunds in Zambian Kwacha, to the card, bank account or mobile money number that you used to pay. If that is not possible, we will agree on another safe way with you. Your bank or mobile money company may need a few more days to show the money.',
    'We will never ask for your PIN, password or full card number to pay a refund.',
  ] },
  { title: 'Prices and mistakes', body: [
    'If a price was clearly wrong when you ordered, we will contact you before we send anything. You may accept the correct price or cancel with a full refund.',
  ] },
  { title: 'Complaints', body: [
    'If you are not happy with how we handled your return, write to info@bozplans.org with your order number. We will try to settle it within 14 days.',
    'You may also complain, at any time, to:',
    ['the Competition and Consumer Protection Commission (CCPC), about faulty goods or unfair treatment; or', 'the Zambia Information and Communications Technology Authority (ZICTA), about your rights when you buy online.'],
  ] },
  { title: 'Law and courts', body: [
    'This policy is governed by the laws of the Republic of Zambia. You may take a claim to the courts of Zambia, including the Small Claims Court, which handles smaller money claims in a simpler way. Nothing in this policy takes away that right.',
  ] },
  { title: 'Contact us', body: [
    'Build One Zambia, Plot 3456, Independence Avenue, Lusaka, Zambia. Email: info@bozplans.org. Phone: +260 571 224 074.',
  ] },
];

export default function ReturnPolicyPage() {
  return (
    <LegalPage
      path="/returns"
      title="RETURN AND REFUND POLICY"
      updated="30 December 2026"
      summary={[
        'Changed your mind? Cancel within 7 days after your goods arrive.',
        'Faulty, damaged or wrong goods? Choose a full refund or a replacement. We pay for the return.',
        'We pay refunds within 30 days, and within 7 days for faulty goods.',
        'Start a return in /shop/account or write to info@bozplans.org.',
      ]}
      sections={SECTIONS}
    />
  );
}
