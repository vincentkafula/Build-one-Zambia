import { createContext, useContext, useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { API_BASE } from '../../lib/apiBase';
import { ShoppingBag, Search, ShoppingCart, ChevronLeft, ChevronRight, User } from 'lucide-react';
import { ShopCheckout, CartItem } from '../../components/ShopCheckout';
import { BuyerAuth } from '../../components/BuyerAuth';
import { WaveBackground } from '../../components/WaveBackground';
import { buyerApi, BuyerProfile, getToken } from '../../lib/api';
import { prefersReducedMotion } from '../../motion';
import { ShopItem, useCjProducts } from '../../lib/shopCatalog';

// Shared 6-colour choice available on every product. Only the jacket has
// real distinct photography per colour (colors[].img set) — every other
// product doesn't have separate photos shot per colour, so its swatches
// apply a colour tint over the single existing photo instead of swapping
// to a (non-existent) separate photo. Buyers still must pick one before
// checkout either way.
// Pictures drawn to show the design until the real item is photographed.
// They are labelled as previews in the shop: replace the file and drop the
// "-preview" ending once there is a photo.
const isDesignPreview = (img: string) => img.endsWith('-preview.png');

export const SHOP_COLORS = [
  { name: 'Black',  swatch: '#111111' },
  { name: 'Green',  swatch: '#00712B' },
  { name: 'Gold',   swatch: '#F0B429' },
  { name: 'Blue',   swatch: '#1D4ED8' },
  { name: 'Orange', swatch: '#EA580C' },
  { name: 'Red',    swatch: '#C81E3A' },
];

// Changing a name or price? Change it in backend/src/shopPricing.js too: the
// server prices every order itself and refuses totals that do not match.
export const PRODUCTS: ShopItem[] = [
  { id: 1,  name: 'BOZ Campaign T-Shirt',         price: 'K150',  priceNum: 150,  tag: 'APPAREL',     desc: 'Branded with the party logo, slogan, and candidate\'s name. Available in all sizes.',            img: '/products/web/tshirt-gold.png',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colors: [
      { name: 'Gold',   swatch: '#F0B429', img: '/products/web/tshirt-gold.png' },
      { name: 'White',  swatch: '#FFFFFF', img: '/products/web/tshirt-white.png' },
      { name: 'Green',  swatch: '#00712B', img: '/products/web/tshirt-green.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/tshirt-black.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/tshirt-blue.png' },
      { name: 'Gray',   swatch: '#9CA3AF', img: '/products/web/tshirt-gray.png' },
    ],
  },
  { id: 2,  name: 'BOZ Hoodie',                   price: 'K280',  priceNum: 280,  tag: 'APPAREL',     desc: 'Premium hoodie embroidered with the Build One Zambia logo and 2031 campaign slogan.',            img: '/products/web/hoodie-green.png',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/hoodie-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/hoodie-orange.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/hoodie-black.png' },
      { name: 'Navy',   swatch: '#1e3a5f', img: '/products/web/hoodie-navy.png' },
      { name: 'White',  swatch: '#FFFFFF', img: '/products/web/hoodie-white.png' },
      { name: 'Gray',   swatch: '#4b5563', img: '/products/web/hoodie-gray.png' },
    ],
  },
  { id: 3,  name: 'Build One Zambia Cap',          price: 'K120',  priceNum: 120,  tag: 'ACCESSORIES', desc: 'Baseball cap in party colours with embroidered BOZ logo. One size fits all.',                    img: '/products/web/cap-green.png', colors: [SHOP_COLORS[0], { name: 'Green', swatch: '#00712B', img: '/products/web/cap-green.png' }, ...SHOP_COLORS.slice(2)] },
  { id: 4,  name: 'BOZ Beanie Hat',               price: 'K100',  priceNum: 100,  tag: 'ACCESSORIES', desc: 'Warm knit beanie in green and red party colours. Perfect for campaign events.',                   img: '/products/web/beanie-black.png', colors: [{ name: 'Black', swatch: '#111111', img: '/products/web/beanie-black.png' }, ...SHOP_COLORS.slice(1)] },
  { id: 5,  name: 'Lapel Pin Buttons (Set of 3)', price: 'K60',   priceNum: 60,   tag: 'ACCESSORIES', desc: 'Pinback buttons featuring the party logo and campaign slogans. Great for rallies.',               img: '/products/web/pins-color.png', colors: SHOP_COLORS },
  { id: 6,  name: 'Bumper Stickers (Pack of 5)',  price: 'K40',   priceNum: 40,   tag: 'STICKERS',    desc: 'Weatherproof vinyl stickers with party messages and candidate name for your car.',               img: '/products/web/sticker-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/sticker-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/sticker-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/sticker-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/sticker-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/sticker-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/sticker-yellow.png' },
    ] },
  { id: 7,  name: 'BOZ Yard Sign',                price: 'K90',   priceNum: 90,   tag: 'SIGNAGE',     desc: 'Durable corrugated plastic lawn sign for displaying party support at your home.',                img: '/products/web/yard-sign-preview.png', colors: SHOP_COLORS },
  { id: 8,  name: 'Campaign Mug',                 price: 'K80',   priceNum: 80,   tag: 'HOMEWARE',    desc: 'Ceramic coffee mug printed with the Build One Zambia logo and 2031 election branding.',          img: '/products/web/mug-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/mug-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/mug-orange.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/mug-black.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/mug-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/mug-red.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/mug-yellow.png' },
    ] },
  { id: 9,  name: 'BOZ Travel Tumbler',           price: 'K130',  priceNum: 130,  tag: 'HOMEWARE',    desc: 'Stainless steel insulated travel cup with party branding. Keeps drinks hot or cold.',             img: '/products/web/tumbler-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/tumbler-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/tumbler-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/tumbler-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/tumbler-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/tumbler-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/tumbler-yellow.png' },
    ] },
  { id: 10, name: 'Campaign Tote Bag',            price: 'K80',   priceNum: 80,   tag: 'BAGS',        desc: 'Heavy-duty reusable cotton shopping bag with BOZ logo and slogan. Eco-friendly.',                img: '/products/web/tote-bag-preview.png', colors: SHOP_COLORS },
  { id: 11, name: 'Campaign Art Print (A2)',       price: 'K110',  priceNum: 110,  tag: 'PRINT',       desc: 'Framing-quality campaign art print. Bold patriotic design. Signed edition available.',           img: '/products/web/art-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/art-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/art-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/art-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/art-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/art-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/art-yellow.png' },
    ] },
  { id: 12, name: 'BOZ Fridge Magnet',            price: 'K30',   priceNum: 30,   tag: 'ACCESSORIES', desc: 'Full-colour fridge or car magnet featuring the Build One Zambia logo and 2031 date.',            img: '/products/web/magnet-color.png', colors: SHOP_COLORS },
  { id: 13, name: 'Branded Pen Set (Pack of 5)',  price: 'K50',   priceNum: 50,   tag: 'STATIONERY',  desc: 'Quality ballpoint pens with BOZ branding. Great for offices, schools, and events.',              img: '/products/web/pen-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/pen-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/pen-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/pen-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/pen-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/pen-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/pen-yellow.png' },
    ] },
  { id: 14, name: 'BOZ Notepad & Journal',        price: 'K70',   priceNum: 70,   tag: 'STATIONERY',  desc: 'A5 notepad printed with party branding on the cover. 100 lined pages.',                          img: '/products/web/notepad-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/notepad-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/notepad-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/notepad-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/notepad-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/notepad-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/notepad-yellow.png' },
    ] },
  { id: 15, name: 'Custom Phone Case',            price: 'K120',  priceNum: 120,  tag: 'TECH',        desc: 'Printed phone case for popular models with Build One Zambia artwork. Specify your model.',        img: '/products/web/phone-case-preview.png', colors: SHOP_COLORS },
  { id: 16, name: 'BOZ Mini Desk Flag',           price: 'K60',   priceNum: 60,   tag: 'SIGNAGE',     desc: 'Small desk-sized party flag on a stand. Perfect for offices and event tables.',                   img: '/products/web/desk-flag-preview.png', colors: SHOP_COLORS },
  { id: 17, name: 'BOZ Outdoor Banner',           price: 'K350',  priceNum: 350,  tag: 'SIGNAGE',     desc: 'Full-sized durable outdoor banner with party logo and candidate name. Weather-resistant.',        img: '/products/web/outdoor-banner-preview.png', colors: SHOP_COLORS },
  { id: 18, name: 'BOZ Keychain',                 price: 'K35',   priceNum: 35,   tag: 'ACCESSORIES', desc: 'Metal or acrylic keyring laser-engraved with the Build One Zambia logo.',                        img: '/products/web/keychain-color.png', colors: SHOP_COLORS },
  { id: 19, name: 'Wristbands (Pack of 5)',       price: 'K50',   priceNum: 50,   tag: 'ACCESSORIES', desc: 'Silicone wristbands debossed with campaign slogans in party colours.',                            img: '/products/web/wristbands5-color.png', colors: SHOP_COLORS },
  { id: 20, name: 'BOZ 2031 Calendar',            price: 'K95',   priceNum: 95,   tag: 'PRINT',       desc: 'Annual wall calendar featuring party imagery, key election dates, and campaign milestones.',      img: '/products/web/calendar-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/calendar-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/calendar-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/calendar-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/calendar-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/calendar-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/calendar-yellow.png' },
    ] },
  { id: 21, name: 'BOZ Water Bottle',             price: 'K110',  priceNum: 110,  tag: 'HOMEWARE',    desc: 'Reusable stainless steel water bottle with party logo. 750ml capacity.',                          img: '/products/web/bottle-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/bottle-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/bottle-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/bottle-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/bottle-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/bottle-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/bottle-yellow.png' },
    ] },
  { id: 22, name: 'BOZ Campaign Jersey',          price: 'K320',  priceNum: 320,  tag: 'APPAREL',     desc: 'Sports-style jersey in party colours with logo and candidate\'s name. Premium fundraising item.',  img: '/products/web/jersey-green.png',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/jersey-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/jersey-orange.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/jersey-black.png' },
      { name: 'White',  swatch: '#FFFFFF', img: '/products/web/jersey-white.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/jersey-blue.png' },
      { name: 'Gray',   swatch: '#4b5563', img: '/products/web/jersey-gray.png' },
    ],
  },
  { id: 23, name: 'BOZ Branded Jacket',           price: 'K580',  priceNum: 580,  tag: 'APPAREL',     desc: 'Embroidered windbreaker/bomber jacket with party logo and colours. Premium collectible.',           img: '/products/web/jacket-black.png',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colors: [
      { name: 'Black',  swatch: '#111111', img: '/products/web/jacket-black.png' },
      { name: 'Green',  swatch: '#00712B', img: '/products/web/jacket-green.png' },
      { name: 'Gold',   swatch: '#F0B429', img: '/products/web/jacket-gold.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/jacket-blue.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/jacket-orange.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/jacket-red.png' },
    ],
  },
  { id: 24, name: 'BOZ Novelty Socks',            price: 'K45',   priceNum: 45,   tag: 'APPAREL',     desc: 'Fun novelty socks featuring party colours and logo patterns.',                                    img: '/products/web/socks-green.png',
    colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/socks-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/socks-orange.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/socks-black.png' },
      { name: 'White',  swatch: '#FFFFFF', img: '/products/web/socks-white.png' },
      { name: 'Navy',   swatch: '#1e3a5f', img: '/products/web/socks-navy.png' },
      { name: 'Gray',   swatch: '#6b7280', img: '/products/web/socks-gray.png' },
    ],
  },
  { id: 25, name: 'Manifesto & Policy Books',     price: 'K20',   priceNum: 20,   tag: 'PRINT',       desc: 'The full 2031 manifesto, policy pamphlets and ideology guides, sold as collectibles.',           img: '/products/web/book-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/book-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/book-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/book-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/book-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/book-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/book-yellow.png' },
    ] },
  { id: 26, name: 'BOZ Umbrella',                 price: 'K220',  priceNum: 220,  tag: 'ACCESSORIES', desc: 'Full-size automatic umbrella in party colours with the Build One Zambia logo printed on each panel. Ideal for outdoor rallies and events.', img: '/products/web/umbrella-color.png', colors: SHOP_COLORS },
  { id: 27, name: 'BOZ Polo Shirt',               price: 'K195',  priceNum: 195,  tag: 'APPAREL',     desc: 'Premium cotton polo shirt embroidered with the Build One Zambia logo on the chest. Available in 6 colours. Sizes S to 3XL.', img: '/products/web/polo-green.png',
    sizes: ['S', 'M', 'L', 'XL', 'XXL', '3XL'],
    colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/polo-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/polo-orange.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/polo-black.png' },
      { name: 'White',  swatch: '#FFFFFF', img: '/products/web/polo-white.png' },
      { name: 'Navy',   swatch: '#1e3a5f', img: '/products/web/polo-navy.png' },
      { name: 'Gray',   swatch: '#4b5563', img: '/products/web/polo-gray.png' },
    ],
  },
  { id: 28, name: 'Campaign Backpack',            price: 'K450',  priceNum: 450,  tag: 'BAGS',        desc: 'Durable 25L backpack with the BOZ logo and slogan. Multiple compartments, padded laptop sleeve, and water-resistant fabric. Perfect for agents and volunteers.', img: '/products/web/backpack-preview.png', colors: SHOP_COLORS },
  { id: 29, name: 'Hand-Held Rally Flag',         price: 'K45',   priceNum: 45,   tag: 'SIGNAGE',     desc: 'Small hand-held party flag on a stick, perfect for waving at rallies and motorcades.',            img: '/products/web/rally-flag-preview.png', colors: SHOP_COLORS },
  { id: 30, name: 'BOZ Chitenge Wrap',            price: 'K85',   priceNum: 85,   tag: 'APPAREL',     desc: 'Traditional chitenge fabric printed with the Build One Zambia pattern and colours.',              img: '/products/web/chitenge-green.png',
    colors: [
      { name: 'Green',        swatch: '#00712B', img: '/products/web/chitenge-green.png' },
      { name: 'Orange',       swatch: '#EA580C', img: '/products/web/chitenge-orange.png' },
      { name: 'Black',        swatch: '#111111', img: '/products/web/chitenge-black.png' },
      { name: 'White',        swatch: '#FFFFFF', img: '/products/web/chitenge-white.png' },
      { name: 'Forest Green', swatch: '#0d3d1f', img: '/products/web/chitenge-forest.png' },
      { name: 'Maroon',       swatch: '#6b1530', img: '/products/web/chitenge-maroon.png' },
    ],
  },
  { id: 31, name: 'BOZ Enamel Pin (Single)',      price: 'K25',   priceNum: 25,   tag: 'ACCESSORIES', desc: 'Single hard-enamel lapel pin featuring the party crest.',                                        img: '/products/web/enamelpin-color.png', colors: SHOP_COLORS },
  { id: 32, name: 'Rally Wristband',              price: 'K25',   priceNum: 25,   tag: 'ACCESSORIES', desc: 'Single silicone wristband debossed with a campaign slogan.',                                     img: '/products/web/wristband-color.png', colors: SHOP_COLORS },
  { id: 33, name: 'BOZ Car Window Flag',          price: 'K55',   priceNum: 55,   tag: 'SIGNAGE',     desc: 'Clip-on window flag for cars and trucks, visible from both sides.',                              img: '/products/web/car-flag-preview.png', colors: SHOP_COLORS },
  { id: 34, name: 'Campaign Canvas Print (A3)',   price: 'K140',  priceNum: 140,  tag: 'PRINT',       desc: 'Larger framing-quality canvas print of official campaign artwork.',                             img: '/products/web/canvas-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/canvas-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/canvas-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/canvas-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/canvas-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/canvas-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/canvas-yellow.png' },
    ] },
  { id: 35, name: 'BOZ Sticker Sheet',            price: 'K20',   priceNum: 20,   tag: 'STICKERS',    desc: 'A5 sheet of assorted logo and slogan stickers for laptops and notebooks.',                       img: '/products/web/sheet-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/sheet-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/sheet-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/sheet-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/sheet-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/sheet-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/sheet-yellow.png' },
    ] },
  { id: 36, name: 'BOZ Vinyl Decal',              price: 'K35',   priceNum: 35,   tag: 'STICKERS',    desc: 'Large single vinyl decal for car windows and shopfronts.',                                       img: '/products/web/decal-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/decal-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/decal-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/decal-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/decal-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/decal-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/decal-yellow.png' },
    ] },
  { id: 37, name: 'BOZ Insulated Bottle',         price: 'K140',  priceNum: 140,  tag: 'HOMEWARE',    desc: 'Double-walled insulated bottle with the party crest, 500ml.',                                    img: '/products/web/insulated-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/insulated-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/insulated-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/insulated-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/insulated-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/insulated-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/insulated-yellow.png' },
    ] },
  { id: 38, name: 'BOZ Coaster Set (Pack of 4)',  price: 'K40',   priceNum: 40,   tag: 'HOMEWARE',    desc: 'Cork-backed coasters printed with campaign artwork, set of four.',                               img: '/products/web/coaster-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/coaster-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/coaster-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/coaster-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/coaster-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/coaster-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/coaster-yellow.png' },
    ] },
  { id: 39, name: 'BOZ Sticky Notes',             price: 'K25',   priceNum: 25,   tag: 'STATIONERY',  desc: 'Branded sticky note pad for offices, schools, and volunteer desks.',                             img: '/products/web/sticky-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/sticky-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/sticky-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/sticky-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/sticky-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/sticky-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/sticky-yellow.png' },
    ] },
  { id: 40, name: 'BOZ Desk Diary',               price: 'K85',   priceNum: 85,   tag: 'STATIONERY',  desc: 'A5 hardcover desk diary printed with the 2031 campaign calendar.',                               img: '/products/web/diary-green.png', colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/diary-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/diary-orange.png' },
      { name: 'Blue',   swatch: '#1D4ED8', img: '/products/web/diary-blue.png' },
      { name: 'Red',    swatch: '#C81E3A', img: '/products/web/diary-red.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/diary-black.png' },
      { name: 'Yellow', swatch: '#F0B429', img: '/products/web/diary-yellow.png' },
    ] },
  { id: 41, name: 'BOZ Phone Grip',               price: 'K35',   priceNum: 35,   tag: 'TECH',        desc: 'Collapsible phone grip and stand with the party logo.',                                          img: '/products/web/phone-grip-preview.png', colors: SHOP_COLORS },
  { id: 42, name: 'BOZ Laptop Sleeve',            price: 'K165',  priceNum: 165,  tag: 'BAGS',        desc: 'Padded 13 to 15" laptop sleeve with embroidered BOZ logo.',                                         img: '/products/web/laptop-sleeve-preview.png', colors: SHOP_COLORS },
  { id: 43, name: 'Campaign Duffel Bag',          price: 'K420',  priceNum: 420,  tag: 'BAGS',        desc: 'Large duffel bag for agents and volunteers travelling between wards.',                          img: '/products/web/duffel-bag-preview.png', colors: SHOP_COLORS },
  { id: 44, name: 'BOZ Windbreaker',              price: 'K380',  priceNum: 380,  tag: 'APPAREL',     desc: 'Lightweight windbreaker in party colours, ideal for outdoor canvassing.',                       img: '/products/web/windbreaker-green.png',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colors: [
      { name: 'Green',  swatch: '#00712B', img: '/products/web/windbreaker-green.png' },
      { name: 'Orange', swatch: '#EA580C', img: '/products/web/windbreaker-orange.png' },
      { name: 'Black',  swatch: '#111111', img: '/products/web/windbreaker-black.png' },
      { name: 'Navy',   swatch: '#1e3a5f', img: '/products/web/windbreaker-navy.png' },
      { name: 'White',  swatch: '#FFFFFF', img: '/products/web/windbreaker-white.png' },
      { name: 'Gray',   swatch: '#4b5563', img: '/products/web/windbreaker-gray.png' },
    ],
  },
  { id: 45, name: 'BOZ Snapback Cap',             price: 'K130',  priceNum: 130,  tag: 'ACCESSORIES', desc: 'Flat-brim snapback cap with an embroidered front logo.',                                        img: '/products/web/snapback-black.png', colors: [{ name: 'Black', swatch: '#111111', img: '/products/web/snapback-black.png' }, ...SHOP_COLORS.slice(1)] },
];

const CATEGORIES = ['ALL', 'APPAREL', 'ACCESSORIES', 'HOMEWARE', 'STATIONERY', 'PRINT', 'STICKERS', 'SIGNAGE', 'BAGS', 'TECH'];

const PAPER = '#F0EAD6';
const PAPER_DIM = '#E4DCC1';
const LINE_ON_PAPER = '#D8CDA9';
const INK = '#181C12';
const RED = '#dc2626';
const RED_DARK = '#98281A';
const CANVAS = '#DE8A2A';

type Product = ShopItem;

const STAR_COLOR = '#FFA41C';
const BUY_YELLOW = '#FFD814';
const BUY_YELLOW_HOVER = '#F7CA00';
const CARD_BORDER = '#E3E6E6';

function Stars({ rating }: { rating: number }) {
  return (
    <div style={{ display: 'flex', gap: '1px' }}>
      {[1, 2, 3, 4, 5].map(i => {
        const fill = rating >= i ? 1 : rating >= i - 0.5 ? 0.5 : 0;
        return (
          <svg key={i} width="11" height="11" viewBox="0 0 20 20" style={{ flexShrink: 0 }}>
            <defs>
              <linearGradient id={`star-${rating}-${i}`}>
                <stop offset={`${fill * 100}%`} stopColor={STAR_COLOR} />
                <stop offset={`${fill * 100}%`} stopColor="#E3E6E6" />
              </linearGradient>
            </defs>
            <path d="M10 1.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z" fill={`url(#star-${rating}-${i})`} />
          </svg>
        );
      })}
    </div>
  );
}

/** Names of products that are sold out right now. */
const SoldOut = createContext<Set<string>>(new Set());
const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function ProductCard({ product, cart, addedId, onAdd, onBuyNow }: { product: Product; tilt?: 'left' | 'right'; cart: CartItem[]; addedId: number | null; onAdd: (p: Product) => void; onBuyNow: () => void }) {
  const hasColors = !!product.colors && product.colors.length > 0;
  const hasSizes = !!product.sizes && product.sizes.length > 0;
  const hasVariants = hasColors || hasSizes;
  // Variant ids are product.id*1000 + colourIndex*10 + sizeIndex + 1 (both
  // default to 0 when not applicable), so "in cart" / "just added" need to
  // check the whole family of ids for this product, not just the base id.
  const inCartQty = hasVariants
    ? cart.filter(ci => Math.floor(ci.id / 1000) === product.id).reduce((s, ci) => s + ci.qty, 0)
    : (cart.find(ci => ci.id === product.id)?.qty ?? 0);
  const justAdded = addedId !== null && (hasVariants ? Math.floor(addedId / 1000) === product.id : addedId === product.id);
  const [hover, setHover] = useState(false);
  const [selectedColor, setSelectedColor] = useState<number | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [colorWarning, setColorWarning] = useState(false);
  const [sizeWarning, setSizeWarning] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  useEffect(() => {
    if (showDetail) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = prev; };
    }
  }, [showDetail]);
  const priceNum = product.priceNum;

  const activeColor = hasColors && selectedColor !== null ? product.colors![selectedColor] : null;
  const displayImg = activeColor?.img ?? product.img;
  // Only the jacket has real distinct photos per colour. Everywhere else,
  // the same base photo is tinted to preview the chosen colour instead.
  const showTint = !!activeColor && !activeColor.img;

  const soldOut = useContext(SoldOut).has(product.name);

  function handleAdd(): boolean {
    if (soldOut) return false;
    if (hasColors && selectedColor === null) {
      setColorWarning(true);
      setTimeout(() => setColorWarning(false), 2000);
      return false;
    }
    if (hasSizes && selectedSize === null) {
      setSizeWarning(true);
      setTimeout(() => setSizeWarning(false), 2000);
      return false;
    }
    if (hasVariants) {
      const colorIdx = selectedColor ?? 0;
      const sizeIdx = hasSizes ? product.sizes!.indexOf(selectedSize!) : 0;
      const variantLabel = [activeColor?.name, hasSizes ? `Size ${selectedSize}` : null].filter(Boolean).join(', ');
      // Each colour+size combination becomes its own cart line (distinct
      // id), so the exact variant the buyer picked carries through to
      // checkout instead of collapsing into a single generic line.
      onAdd({ ...product, id: product.id * 1000 + colorIdx * 10 + sizeIdx + 1, name: variantLabel ? `${product.name} · ${variantLabel}` : product.name, img: activeColor?.img ?? product.img });
    } else {
      onAdd(product);
    }
    return true;
  }

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{ background: '#fff', color: '#0F1111', width: '100%', display: 'flex', flexDirection: 'column', borderRadius: '8px', padding: '12px', position: 'relative', border: `1px solid ${CARD_BORDER}`, boxShadow: hover ? '0 14px 32px -6px rgba(0,0,0,0.35), 0 4px 10px rgba(0,0,0,0.12)' : '0 8px 20px -4px rgba(0,0,0,0.25), 0 2px 6px rgba(0,0,0,0.08)', transform: hover ? 'translateY(-6px)' : 'none', transition: 'box-shadow 0.45s var(--ease-out), transform 0.45s var(--ease-out)' }}
    >
      {inCartQty > 0 && (
        <div style={{ position: 'absolute', top: '8px', right: '8px', zIndex: 2, background: RED, color: '#fff', fontSize: '9px', fontFamily: 'Oswald, sans-serif', padding: '2px 6px', borderRadius: '10px' }}>
          ×{inCartQty}
        </div>
      )}

      <div
        onClick={() => setShowDetail(true)}
        style={{ height: '130px', borderRadius: '4px', overflow: 'hidden', marginBottom: '10px', background: '#FAFAFA', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', cursor: 'pointer' }}
      >
        <img
          src={displayImg} alt={product.name} loading="lazy" decoding="async"
          style={{ width: '82%', height: '82%', objectFit: 'contain', transition: 'transform 0.7s var(--ease-out), filter 0.2s ease', transform: hover ? 'scale(1.09) rotate(-1.5deg)' : 'none', filter: showTint ? 'grayscale(1) brightness(1.5) contrast(1.1)' : 'none' }}
        />
        {showTint && (
          <div style={{
            position: 'absolute', inset: 0, pointerEvents: 'none',
            background: activeColor!.swatch, mixBlendMode: 'color',
          }} />
        )}
        {(showTint || isDesignPreview(displayImg)) && (
          <div style={{ position: 'absolute', bottom: '4px', right: '5px', fontSize: '10px', color: '#4b5563', fontFamily: 'Open Sans, sans-serif', background: 'rgba(255,255,255,0.9)', padding: '1px 5px', borderRadius: '3px' }}>
            {isDesignPreview(displayImg) ? 'Design preview' : 'Colour preview'}
          </div>
        )}
      </div>

      <p
        onClick={() => setShowDetail(true)}
        style={{ fontSize: '12.5px', lineHeight: 1.3, fontWeight: 400, margin: '0 0 4px', minHeight: '32px', color: hover ? RED_DARK : '#0F1111', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', cursor: 'pointer' }}
      >
        {product.name}
      </p>
      <p style={{ fontSize: '10px', color: '#565959', margin: '0 0 4px', fontFamily: 'Open Sans, sans-serif' }}>
        Brand: <span style={{ color: '#007185' }}>Build One Zambia</span>
      </p>
      <button
        type="button"
        onClick={() => setShowDetail(true)}
        style={{ alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0, margin: '0 0 6px', fontSize: '10px', color: '#007185', cursor: 'pointer', textDecoration: 'underline', fontFamily: 'Open Sans, sans-serif' }}
      >
        View details
      </button>

      {/* Real customer reviews only: nothing is shown until a product has some */}
      {product.rating !== undefined && !!product.reviewCount && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '6px' }}>
          <Stars rating={product.rating} />
          <span style={{ fontSize: '10.5px', color: '#007185' }}>{product.reviewCount.toLocaleString()}</span>
        </div>
      )}

      {hasColors && (
        <div style={{ marginBottom: '8px' }}>
          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginBottom: '3px' }}>
            {product.colors!.map((c, i) => (
              <button
                key={c.name}
                type="button"
                onClick={() => { setSelectedColor(i); setColorWarning(false); }}
                title={c.name}
                aria-label={`Select colour ${c.name}`}
                style={{
                  width: '18px', height: '18px', borderRadius: '50%', background: c.swatch, cursor: 'pointer',
                  border: selectedColor === i ? '2px solid #0F1111' : '1px solid rgba(0,0,0,0.2)',
                  outline: selectedColor === i ? `2px solid ${BUY_YELLOW}` : 'none', outlineOffset: '1px',
                  padding: 0, flexShrink: 0,
                }}
              />
            ))}
          </div>
          <p style={{ fontSize: '9.5px', color: colorWarning ? RED : '#565959', margin: 0, fontWeight: colorWarning ? 700 : 400 }}>
            {colorWarning ? 'Please select a colour' : (activeColor ? `Colour: ${activeColor.name}` : 'Select a colour')}
          </p>
        </div>
      )}

      {hasSizes && (
        <div style={{ marginBottom: '8px' }}>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '3px' }}>
            {product.sizes!.map(s => (
              <button
                key={s}
                type="button"
                onClick={() => { setSelectedSize(s); setSizeWarning(false); }}
                style={{
                  minWidth: '24px', height: '22px', padding: '0 4px', borderRadius: '4px', fontSize: '10px', cursor: 'pointer',
                  background: selectedSize === s ? '#007F3D' : '#fff', color: selectedSize === s ? '#fff' : '#0F1111',
                  border: selectedSize === s ? '1px solid #0F1111' : `1px solid ${CARD_BORDER}`,
                }}
              >
                {s}
              </button>
            ))}
          </div>
          <p style={{ fontSize: '9.5px', color: sizeWarning ? RED : '#565959', margin: 0, fontWeight: sizeWarning ? 700 : 400 }}>
            {sizeWarning ? 'Please select a size' : (selectedSize ? `Size: ${selectedSize}` : 'Select a size')}
          </p>
        </div>
      )}

      <div style={{ marginBottom: '4px' }}>
        <span style={{ fontSize: '17px', fontWeight: 700, color: '#0F1111' }}>{product.price}</span>
      </div>
      <p style={{ fontSize: '10px', color: soldOut ? '#b91c1c' : '#007600', margin: '0 0 10px' }}>{soldOut ? 'Sold out' : 'In stock'}</p>

      <button
        onClick={handleAdd}
        disabled={soldOut}
        style={{ opacity: soldOut ? 0.5 : 1, width: '100%', marginTop: 'auto', background: justAdded ? '#007F3D' : BUY_YELLOW, color: justAdded ? '#fff' : '#0F1111', border: `1px solid ${justAdded ? '#007F3D' : '#FCD200'}`, borderRadius: '20px', padding: '9px 0', fontSize: '12px', fontWeight: 600, letterSpacing: '0.01em', cursor: 'pointer', fontFamily: 'Open Sans, sans-serif', transition: 'background 0.15s ease' }}
        onMouseEnter={e => { if (!justAdded) (e.currentTarget as HTMLElement).style.background = BUY_YELLOW_HOVER; }}
        onMouseLeave={e => { if (!justAdded) (e.currentTarget as HTMLElement).style.background = BUY_YELLOW; }}
      >
        {soldOut ? 'Sold out' : justAdded ? '✓ Added to cart' : 'Add to Cart'}
      </button>

      {showDetail && createPortal(
        <ProductDetailModal
          product={product}
          activeColor={activeColor}
          displayImg={displayImg}
          showTint={showTint}
          selectedColor={selectedColor}
          onSelectColor={i => { setSelectedColor(i); setColorWarning(false); }}
          selectedSize={selectedSize}
          onSelectSize={s => { setSelectedSize(s); setSizeWarning(false); }}
          justAdded={justAdded}
          colorWarning={colorWarning}
          sizeWarning={sizeWarning}
          onAdd={handleAdd}
          onAddProduct={onAdd}
          onBuyNow={onBuyNow}
          onClose={() => setShowDetail(false)}
        />,
        document.body
      )}
    </div>
  );
}

function ProductDetailModal({
  product, activeColor, displayImg, showTint, selectedColor, onSelectColor, selectedSize, onSelectSize, justAdded, colorWarning, sizeWarning, onAdd, onAddProduct, onBuyNow, onClose,
}: {
  product: Product;
  activeColor: { name: string; swatch: string; img?: string } | null;
  displayImg: string;
  showTint: boolean;
  selectedColor: number | null;
  onSelectColor: (i: number) => void;
  selectedSize: string | null;
  onSelectSize: (s: string) => void;
  justAdded: boolean;
  colorWarning: boolean;
  sizeWarning: boolean;
  onAdd: () => boolean;
  onAddProduct: (p: Product) => void;
  onBuyNow: () => void;
  onClose: () => void;
}) {
  const hasColors = !!product.colors && product.colors.length > 0;
  const hasSizes = !!product.sizes && product.sizes.length > 0;
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  // Real BOZ products only — same category for "related", a couple of
  // other real items for "frequently bought together". No fabricated
  // ratings or review counts here (unlike the reference), since that
  // would mean inventing customer activity that never happened.
  const { cjProducts } = useCjProducts();
  const related = [...PRODUCTS, ...cjProducts].filter(p => p.tag === product.tag && p.id !== product.id).slice(0, 4);
  const bundleExtras = PRODUCTS.filter(p => p.id !== product.id && p.tag !== product.tag).slice(0, 2);
  const bundleTotal = product.priceNum + bundleExtras.reduce((s, p) => s + p.priceNum, 0);

  const [qty, setQty] = useState(1);

  // A full opaque page, not a dimmed overlay — the product grid behind it
  // is genuinely gone from view until this closes, not just dimmed and
  // peeking through.
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 300, backgroundColor: '#fff', overflowY: 'auto' }} className="boz-overlay">
      <div className="boz-panel" style={{ maxWidth: '1080px', margin: '0 auto', padding: '20px 24px 60px' }}>
        <button
          onClick={onClose}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#F3F3F3', border: '1px solid #D5D9D9', borderRadius: '18px', padding: '7px 16px', fontSize: '12.5px', fontFamily: 'Open Sans, sans-serif', cursor: 'pointer', color: '#0F1111', marginBottom: '24px' }}
        >
          ← Back to Shop
        </button>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: '36px' }} className="lg:grid-cols-[1fr_300px]">
        <div>
        {/* One big product image — real 3D tilt, following the cursor, using
            a CSS perspective transform on the actual product photo. This
            isn't a multi-angle 3D model (only one photo angle exists per
            product), but it is a genuine, interactive 3D effect on the real
            image, not a static flat picture. */}
        <div
          onMouseMove={e => {
            const rect = e.currentTarget.getBoundingClientRect();
            const px = (e.clientX - rect.left) / rect.width - 0.5;
            const py = (e.clientY - rect.top) / rect.height - 0.5;
            setTilt({ x: py * -14, y: px * 16 });
          }}
          onMouseLeave={() => setTilt({ x: 0, y: 0 })}
          style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '360px', padding: '30px', marginBottom: '24px', perspective: '900px' }}
        >
          <img
            src={displayImg}
            alt={product.name}
            style={{
              width: '100%', maxWidth: '340px', objectFit: 'contain',
              filter: showTint ? 'grayscale(1) brightness(1.5) contrast(1.1)' : 'none',
              transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(${tilt.x || tilt.y ? 1.04 : 1})`,
              transition: 'transform 0.15s ease-out',
              transformStyle: 'preserve-3d',
              willChange: 'transform',
            }}
          />
          {showTint && activeColor && (
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: activeColor.swatch, mixBlendMode: 'color', borderRadius: '8px' }} />
          )}
        </div>

        <h1 style={{ fontSize: '1.4rem', fontWeight: 600, lineHeight: 1.35, margin: '0 0 8px', color: '#0F1111' }}>{product.name}</h1>


        <div style={{ marginBottom: '14px' }}>
          <span style={{ fontSize: '24px', fontWeight: 700 }}>{product.price}</span>
        </div>

        {/* Product information — only fields we actually have real data
            for (brand, category, available colours/sizes). Not padded
            out with invented specs like "Item form" or "Unit count"
            that don't apply to a t-shirt or don't exist in the catalog. */}
        <table style={{ width: '100%', maxWidth: '420px', borderCollapse: 'collapse', margin: '0 0 24px' }}>
          <tbody>
            <tr>
              <td style={{ padding: '6px 16px 6px 0', fontSize: '13px', fontWeight: 700, color: '#0F1111', verticalAlign: 'top', whiteSpace: 'nowrap' }}>Brand</td>
              <td style={{ padding: '6px 0', fontSize: '13px', color: '#0F1111' }}>Build One Zambia</td>
            </tr>
            <tr>
              <td style={{ padding: '6px 16px 6px 0', fontSize: '13px', fontWeight: 700, color: '#0F1111', verticalAlign: 'top', whiteSpace: 'nowrap' }}>Category</td>
              <td style={{ padding: '6px 0', fontSize: '13px', color: '#0F1111' }}>{product.tag.charAt(0) + product.tag.slice(1).toLowerCase()}</td>
            </tr>
            {hasColors && (
              <tr>
                <td style={{ padding: '6px 16px 6px 0', fontSize: '13px', fontWeight: 700, color: '#0F1111', verticalAlign: 'top', whiteSpace: 'nowrap' }}>Colours available</td>
                <td style={{ padding: '6px 0', fontSize: '13px', color: '#0F1111' }}>{product.colors!.map(c => c.name).join(', ')}</td>
              </tr>
            )}
            {hasSizes && (
              <tr>
                <td style={{ padding: '6px 16px 6px 0', fontSize: '13px', fontWeight: 700, color: '#0F1111', verticalAlign: 'top', whiteSpace: 'nowrap' }}>Sizes available</td>
                <td style={{ padding: '6px 0', fontSize: '13px', color: '#0F1111' }}>{product.sizes!.join(', ')}</td>
              </tr>
            )}
          </tbody>
        </table>
        <hr style={{ border: 'none', borderTop: `1px solid ${CARD_BORDER}`, margin: '0 0 24px' }} />

        {/* Description — split into bullet points like Amazon's "About this
            item" list, since each product description is written as short
            1-2 sentence facts rather than one paragraph */}
        <p style={{ fontSize: '15px', fontWeight: 700, color: '#0F1111', margin: '0 0 12px', fontFamily: 'Open Sans, sans-serif' }}>About this item</p>
        <ul style={{ margin: '0 0 26px', padding: '0 0 0 20px', listStyle: 'disc' }}>
          {product.desc.split(/(?<=[.!])\s+/).filter(Boolean).map((sentence, i) => (
            <li key={i} style={{ fontSize: '16px', lineHeight: 1.8, color: '#0F1111', marginBottom: '6px' }}>
              {sentence}
            </li>
          ))}
        </ul>

        {hasColors && (
          <div style={{ marginBottom: '22px' }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: '#0F1111', margin: '0 0 8px' }}>
              Colour: <span style={{ fontWeight: 400 }}>{activeColor ? activeColor.name : 'Select a colour'}</span>
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {product.colors!.map((c, i) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => onSelectColor(i)}
                  title={c.name}
                  aria-label={`Select colour ${c.name}`}
                  style={{
                    width: '30px', height: '30px', borderRadius: '50%', background: c.swatch, cursor: 'pointer',
                    border: selectedColor === i ? '2px solid #0F1111' : '1px solid rgba(0,0,0,0.2)',
                    outline: selectedColor === i ? `2px solid ${BUY_YELLOW}` : 'none', outlineOffset: '2px',
                    padding: 0, flexShrink: 0,
                  }}
                />
              ))}
            </div>
            {colorWarning && <p style={{ fontSize: '11px', color: RED, fontWeight: 700, marginTop: '8px' }}>Please select a colour</p>}
          </div>
        )}

        {hasSizes && (
          <div style={{ marginBottom: '22px' }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: '#0F1111', margin: '0 0 8px' }}>
              Size: <span style={{ fontWeight: 400 }}>{selectedSize || 'Select a size'}</span>
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {product.sizes!.map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSelectSize(s)}
                  style={{
                    minWidth: '42px', height: '38px', padding: '0 10px', borderRadius: '6px', fontSize: '13px', cursor: 'pointer', fontWeight: 500,
                    background: selectedSize === s ? '#007F3D' : '#fff', color: selectedSize === s ? '#fff' : '#0F1111',
                    border: selectedSize === s ? '1px solid #0F1111' : `1px solid ${CARD_BORDER}`,
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
            {sizeWarning && <p style={{ fontSize: '11px', color: RED, fontWeight: 700, marginTop: '8px' }}>Please select a size</p>}
          </div>
        )}
        </div>

        {/* Buy box — real fields only. No fake "X% claimed" urgency bar and
            no specific delivery-time promises: BOZ doesn't have Amazon's
            fulfilment data to back a "delivery tomorrow 12pm-3pm" claim,
            and a false delivery promise on real campaign merchandise
            orders would cause real problems for actual buyers. */}
        <div>
          <div style={{ border: `1px solid ${CARD_BORDER}`, borderRadius: '8px', padding: '18px', position: 'sticky', top: '18px' }}>
            <div style={{ marginBottom: '10px' }}>
              <span style={{ fontSize: '22px', fontWeight: 700 }}>{product.price}</span>
            </div>
            <p style={{ fontSize: '13px', color: '#007600', fontWeight: 600, margin: '0 0 14px' }}>In stock</p>

            <label style={{ fontSize: '12px', color: '#0F1111', display: 'block', marginBottom: '6px' }}>Quantity</label>
            <select
              value={qty}
              onChange={e => setQty(parseInt(e.target.value))}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: `1px solid ${CARD_BORDER}`, fontSize: '13px', marginBottom: '16px', background: '#F0F2F2' }}
            >
              {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
            </select>

            <button
              onClick={() => { for (let i = 0; i < qty; i++) onAdd(); }}
              style={{ width: '100%', background: justAdded ? '#007F3D' : BUY_YELLOW, color: justAdded ? '#fff' : '#0F1111', border: `1px solid ${justAdded ? '#007F3D' : '#FCD200'}`, borderRadius: '20px', padding: '10px 0', fontSize: '13.5px', fontWeight: 600, cursor: 'pointer', fontFamily: 'Open Sans, sans-serif', marginBottom: '10px' }}
            >
              {justAdded ? '✓ Added to cart' : 'Add to Basket'}
            </button>
            <button
              onClick={() => {
                let ok = true;
                for (let i = 0; i < qty; i++) { if (!onAdd()) { ok = false; break; } }
                if (ok) onBuyNow();
              }}
              style={{ width: '100%', background: '#F08804', color: '#0F1111', border: '1px solid #DA7B00', borderRadius: '20px', padding: '10px 0', fontSize: '13.5px', fontWeight: 600, cursor: 'pointer', fontFamily: 'Open Sans, sans-serif', marginBottom: '16px' }}
            >
              Buy Now
            </button>

            <div style={{ borderTop: `1px solid ${CARD_BORDER}`, paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <p style={{ fontSize: '12px', color: '#565959', margin: 0 }}>Shipper / Seller <span style={{ color: '#0F1111' }}>Build One Zambia</span></p>
              <p style={{ fontSize: '12px', color: '#565959', margin: 0 }}>Payment <span style={{ color: '#007185' }}>Secure transaction</span></p>
            </div>
          </div>
        </div>
        </div>

        {/* Frequently bought together — real BOZ products paired for a
            combined price, not a fabricated purchase-pattern stat */}
        {bundleExtras.length > 0 && (
          <div style={{ marginTop: '40px', paddingTop: '32px', borderTop: `1px solid ${CARD_BORDER}` }}>
            <p style={{ fontSize: '17px', fontWeight: 700, color: '#0F1111', margin: '0 0 16px', fontFamily: 'Open Sans, sans-serif' }}>Frequently bought together</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
              {[product, ...bundleExtras].map((p, i) => (
                <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '76px', height: '76px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '8px' }}>
                    <img src={p.img} alt={p.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                  </div>
                  {i < bundleExtras.length && <span style={{ fontSize: '18px', color: '#565959' }}>+</span>}
                </div>
              ))}
            </div>
            <p style={{ fontSize: '13px', color: '#0F1111', margin: '0 0 4px' }}>
              <strong>This item:</strong> {product.name}
            </p>
            {bundleExtras.map(p => (
              <p key={p.id} style={{ fontSize: '13px', color: '#565959', margin: '0 0 4px' }}>{p.name}: {p.price}</p>
            ))}
            <p style={{ fontSize: '16px', fontWeight: 700, color: '#0F1111', margin: '10px 0 12px' }}>Total price: K{bundleTotal.toLocaleString()}</p>
            <button
              onClick={() => { onAdd(); bundleExtras.forEach(p => onAddProduct(p)); }}
              style={{ background: BUY_YELLOW, color: '#0F1111', border: '1px solid #FCD200', borderRadius: '20px', padding: '9px 20px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: 'Open Sans, sans-serif' }}
            >
              Add all {1 + bundleExtras.length} to Cart
            </button>
          </div>
        )}

        {/* Related products — other real items in the same category */}
        {related.length > 0 && (
          <div style={{ marginTop: '36px', paddingTop: '28px', borderTop: `1px solid ${CARD_BORDER}` }}>
            <p style={{ fontSize: '17px', fontWeight: 700, color: '#0F1111', margin: '0 0 16px', fontFamily: 'Open Sans, sans-serif' }}>More from {product.tag.charAt(0) + product.tag.slice(1).toLowerCase()}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '14px' }}>
              {related.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onAddProduct(p)}
                  title={`Add ${p.name} to cart`}
                  style={{ textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  <div style={{ height: '100px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px', marginBottom: '6px' }}>
                    <img src={p.img} alt={p.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                  </div>
                  <p style={{ fontSize: '11.5px', color: '#0F1111', margin: '0 0 3px', lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.name}</p>
                  <p style={{ fontSize: '13px', fontWeight: 700, color: '#0F1111', margin: 0 }}>{p.price}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Product row. Shows as many whole cards as fit (up to 5, never fewer than 2)
// and steps along by one every few seconds. It holds still while someone is
// using it, when every product already fits, and with reduced motion.
const CARD_WIDTH = 190;
const CARD_GAP = 18;
const MAX_SLOTS = 5;
const STEP_HOLD_MS = 5000;
const STEP_TRANSITION_MS = 900;

function MovingRow({ products, cart, addedId, onAdd, onBuyNow }: { products: Product[]; cart: CartItem[]; addedId: number | null; onAdd: (p: Product) => void; onBuyNow: () => void }) {
  const n = products.length;
  const frameRef = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const [room, setRoom] = useState(MAX_SLOTS * (CARD_WIDTH + CARD_GAP) - CARD_GAP);
  const [step, setStep] = useState(n);
  const [animate, setAnimate] = useState(true);

  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => setRoom(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const gap = room < 480 ? 12 : CARD_GAP;
  const slots = Math.max(2, Math.min(MAX_SLOTS, Math.floor((room + gap) / (CARD_WIDTH + gap))));
  // Phones: two cards share the full width. Larger screens keep the 190px card.
  const cardWidth = room < CARD_WIDTH * 2 + gap ? (room - gap) / 2 : CARD_WIDTH;
  const unit = cardWidth + gap;
  const moves = n > slots;

  useEffect(() => {
    if (!moves || prefersReducedMotion()) return;
    const id = setInterval(() => {
      if (!paused.current && !document.hidden) setStep(s => s + 1);
    }, STEP_HOLD_MS);
    return () => clearInterval(id);
  }, [moves]);

  useEffect(() => {
    if (!moves || step < 2 * n) return;
    const t = setTimeout(() => { setAnimate(false); setStep(n); }, STEP_TRANSITION_MS + 20);
    return () => clearTimeout(t);
  }, [step, n, moves]);

  useEffect(() => {
    if (animate) return;
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
    return () => cancelAnimationFrame(raf);
  }, [animate]);

  if (n === 0) return null;
  const cards = moves ? [...products, ...products, ...products] : products;
  const first = moves ? step : 0;

  return (
    <div style={{ padding: '0 16px' }} data-reveal>
      <div
        ref={frameRef}
        style={{ maxWidth: `${MAX_SLOTS * (CARD_WIDTH + CARD_GAP) - CARD_GAP}px`, margin: '0 auto' }}
        onPointerEnter={() => { paused.current = true; }}
        onPointerLeave={() => { paused.current = false; }}
        onFocus={() => { paused.current = true; }}
        onBlur={() => { paused.current = false; }}
      >
        <div className="boz-row-mask" style={{ width: `${Math.min(slots, n) * unit - gap}px`, margin: '0 auto' }}>
          <div style={{ display: 'flex', gap: `${gap}px`, transform: `translateX(-${first * unit}px)`, transition: animate ? `transform ${STEP_TRANSITION_MS}ms cubic-bezier(0.65, 0, 0.35, 1)` : 'none' }}>
            {cards.map((product, i) => (
              // Cards outside the frame can't be reached by keyboard or screen reader
              <div key={`${product.id}-${i}`} style={{ flex: `0 0 ${cardWidth}px`, display: 'flex' }} {...(i < first || i >= first + slots ? { inert: '' } : {})}>
                <ProductCard product={product} tilt={i % 2 === 0 ? 'left' : 'right'} cart={cart} addedId={addedId} onAdd={onAdd} onBuyNow={onBuyNow} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ShopPage() {
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [addedId, setAddedId] = useState<number | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const [buyer, setBuyer] = useState<BuyerProfile | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!getToken()) return;
    buyerApi.me().then(({ buyer: me }) => setBuyer(me)).catch(() => {});
  }, []);

  // A link from a post (/shop?product=boz-hoodie) shows that product first.
  const [soldOut, setSoldOut] = useState<Set<string>>(new Set());
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('product');
    const found = wanted && PRODUCTS.find(p => slugOf(p.name) === wanted);
    if (found) { setSearch(found.name); setTimeout(() => document.getElementById('boz-shop-rows')?.scrollIntoView({ block: 'start' }), 600); }
    fetch(`${API_BASE}/shop/stock`).then(r => r.json()).then((d: { products?: { name: string; soldOut: boolean }[] }) => setSoldOut(new Set((d.products || []).filter(p => p.soldOut).map(p => p.name)))).catch(() => {});
  }, []);

  const HERO_SLIDES = [
    { line1: 'Campaign gear', line2: 'just dropped!' },
    { line1: 'New chitenge', line2: 'collection' },
    { line1: 'Rally season', line2: 'essentials' },
  ];
  const heroPrev = () => setHeroIndex(i => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  const heroNext = () => setHeroIndex(i => (i + 1) % HERO_SLIDES.length);
  // Only products with a real photo, not a drawn design preview.
  const REAL_PHOTO_PRODUCTS = PRODUCTS.filter(p => !isDesignPreview(p.img));
  const [heroProductIndex, setHeroProductIndex] = useState(0);
  const heroProduct = REAL_PHOTO_PRODUCTS[heroProductIndex % REAL_PHOTO_PRODUCTS.length];

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroIndex(i => (i + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (REAL_PHOTO_PRODUCTS.length <= 1) return;
    const timer = setInterval(() => {
      setHeroProductIndex(i => (i + 1) % REAL_PHOTO_PRODUCTS.length);
    }, 2800);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addToCart = (product: Product) => {
    setCart(prev => {
      const exists = prev.find(i => i.id === product.id);
      if (exists) return prev.map(i => i.id === product.id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { ...product, qty: 1 }];
    });
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1200);
  };

  const updateQty = (id: number, qty: number) => setCart(prev => prev.map(i => i.id === id ? { ...i, qty } : i));
  const removeItem = (id: number) => setCart(prev => prev.filter(i => i.id !== id));
  const closeCheckout = (ordered: boolean) => { setCheckoutOpen(false); if (ordered) setCart([]); };

  // Non-members must sign in or register a lightweight buyer account before
  // proceeding to checkout — but they stay on the shop page the whole time,
  // so products remain visible behind the sign-in modal.
  const openCheckout = () => {
    if (buyer) { setCheckoutOpen(true); return; }
    setShowAuth(true);
  };

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  // Branded BOZ products (hard-coded above) + products synced from CJ by the
  // backend. Branded items always come first and never depend on CJ.
  const { cjProducts } = useCjProducts();
  const allProducts = useMemo(() => [...PRODUCTS, ...cjProducts], [cjProducts]);
  const cjRows = useMemo(() => {
    const rows: Product[][] = [];
    for (let i = 0; i < cjProducts.length; i += 12) rows.push(cjProducts.slice(i, i + 12));
    return rows;
  }, [cjProducts]);

  const searchFiltered = allProducts.filter(p => {
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.desc.toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  const isSearching = search.trim().length > 0;

  return (
    <SoldOut.Provider value={soldOut}>
    <div style={{ backgroundColor: '#007F3D', fontFamily: 'Open Sans, sans-serif', color: INK, position: 'relative' }}>
      <style>{`
        /* Clips the sides only, so card shadows and hover lift aren't cut off */
        .boz-row-mask { overflow-x: clip; overflow-clip-margin: 6px; padding: 10px 0; }
        .boz-wave-bg { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; }
        .boz-shop-content { position: relative; z-index: 1; }
      `}</style>

      {/* Decorative wave backdrop — green/orange, gold hairline accents, fixed behind all scrolling content */}
      <WaveBackground fixed />

      <div className="boz-shop-content">

      {/* Account bar */}
      <div style={{ backgroundColor: '#007F3D', padding: '7px clamp(16px,4vw,48px)', display: 'flex', justifyContent: 'flex-end' }}>
        <button
          onClick={() => (buyer ? navigate('/shop/account') : setShowAuth(true))}
          style={{ background: 'none', border: 'none', color: '#F0EAD6', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontFamily: 'Oswald, sans-serif', fontSize: '11px', letterSpacing: '0.06em', padding: '2px 0' }}
        >
          <User style={{ width: '13px', height: '13px' }} />
          {buyer ? `MY ACCOUNT: ${buyer.name.split(' ')[0]}` : 'SIGN IN / REGISTER'}
        </button>
      </div>

      {/* Both panels render in <body> so the sticky site header can't cover
          their title bar and close button. */}
      {showAuth && createPortal(
        <BuyerAuth
          onClose={() => setShowAuth(false)}
          onAuthed={(b) => { setBuyer(b); setShowAuth(false); setCheckoutOpen(true); }}
        />,
        document.body
      )}

      {/* Sticky cart button */}
      {cartCount > 0 && !checkoutOpen && (
        <button
          onClick={openCheckout}
          key={cartCount}
          className="boz-cart-pop"
          style={{ position: 'fixed', top: '92px', right: '16px', zIndex: 200, borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: RED, color: '#fff', border: 'none', padding: '14px 24px', cursor: 'pointer', fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.1em', boxShadow: '0 8px 32px rgba(220,38,38,0.45)' }}
        >
          <ShoppingCart style={{ width: '18px', height: '18px' }} />
          VIEW CART ({cartCount}): K{cart.reduce((s, i) => s + i.priceNum * i.qty, 0).toLocaleString()}
        </button>
      )}

      {checkoutOpen && createPortal(
        <ShopCheckout cart={cart} onClose={closeCheckout} onUpdateQty={updateQty} onRemove={removeItem} buyer={buyer} />,
        document.body
      )}

      {/* Hero — compact diagonal banner */}
      <section data-hero style={{
        position: 'relative', overflow: 'hidden',
        height: 'clamp(150px, 22vh, 210px)',
        backgroundColor: '#ffffff',
      }}>
        {/* diagonal orange panel */}
        <div style={{
          position: 'absolute', top: 0, right: 0, bottom: 0, width: '62%',
          background: 'linear-gradient(135deg, #F0A93C 0%, #DE8A2A 60%, #C97A22 100%)',
          clipPath: 'polygon(20% 0, 100% 0, 100% 100%, 0% 100%)',
        }} />

        {/* left text content */}
        <div style={{ position: 'relative', zIndex: 2, height: '100%', display: 'flex', alignItems: 'center', padding: '0 clamp(18px, 4vw, 56px)' }}>
          <div>
            {/* One heading, two lines; re-keyed so each message rises into place */}
            <h1 key={heroIndex} style={{ fontFamily: 'Oswald, sans-serif', fontWeight: 700, color: '#B45309', fontSize: 'clamp(1.3rem, 3.6vw, 2.3rem)', lineHeight: 1.05, letterSpacing: '0.01em', margin: '0 0 12px' }}>
              {[HERO_SLIDES[heroIndex].line1, HERO_SLIDES[heroIndex].line2].map((line, i) => (
                <span key={line} className="boz-line"><span style={{ '--d': i * 90 } as React.CSSProperties}>{line}{' '}</span></span>
              ))}
            </h1>
            <button
              onClick={() => document.getElementById('boz-shop-rows')?.scrollIntoView({ behavior: 'smooth' })}
              className="boz-cta"
              style={{ background: '#B45309', color: '#fff', border: 'none', borderRadius: '999px', padding: 'clamp(7px,1vh,10px) clamp(16px,3vw,24px)', fontFamily: 'Oswald, sans-serif', fontWeight: 600, fontSize: 'clamp(11px,1.4vw,13px)', letterSpacing: '0.04em', cursor: 'pointer' }}
            >
              Shop now
            </button>
          </div>
        </div>

        {/* single product image on the orange panel — slides through
            products that have a real photo, one at a time */}
        <div style={{ position: 'absolute', right: 'clamp(4%, 6vw, 8%)', bottom: 0, top: 0, zIndex: 2, width: 'clamp(120px, 16vw, 200px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {heroProduct && (
            <img key={heroProduct.id} src={heroProduct.img} alt={heroProduct.name}
              style={{ maxWidth: '86%', maxHeight: '78%', objectFit: 'contain', filter: 'drop-shadow(0 10px 18px rgba(0,0,0,0.35))', animation: 'boz-hero-collage-in 0.6s ease' }}
            />
          )}
        </div>
        <style>{`
          @keyframes boz-hero-collage-in {
            from { opacity: 0; transform: translateX(40px) rotate(4deg); }
            to { opacity: 1; transform: translateX(0); }
          }
        `}</style>

        {/* chevrons */}
        <button onClick={heroPrev} aria-label="Previous" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', zIndex: 3, padding: '6px' }}>
          <ChevronLeft style={{ width: '20px', height: '20px' }} />
        </button>
        <button onClick={heroNext} aria-label="Next" style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'rgba(255,255,255,0.85)', cursor: 'pointer', zIndex: 3, padding: '6px' }}>
          <ChevronRight style={{ width: '20px', height: '20px' }} />
        </button>
      </section>

      {/* Campaign fund banner */}
      <section style={{ backgroundColor: '#007F3D', borderBottom: '1px solid rgba(255,255,255,0.15)', padding: '16px' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', alignItems: 'center', gap: '12px', justifyContent: 'center', flexWrap: 'wrap', textAlign: 'center' }}>
          <ShoppingBag style={{ width: '16px', height: '16px', color: '#F4C066', flexShrink: 0 }} />
          <p style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.08em', color: '#fff', margin: 0 }}>
            ALL PROCEEDS FROM SHOP SALES GO DIRECTLY TO THE <span style={{ color: '#F4C066' }}>BUILD ONE ZAMBIA CAMPAIGN FUND</span>
          </p>
        </div>
      </section>

      {/* Search */}
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px 0' }}>
        <div style={{ position: 'relative', maxWidth: '420px' }}>
          <Search style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', width: '14px', height: '14px', color: '#6b7280' }} />
          <input type="text" placeholder="Search merchandise…" value={search} onChange={e => setSearch(e.target.value)}
            style={{ width: '100%', boxSizing: 'border-box', padding: '11px 14px 11px 40px', backgroundColor: '#ffffff', border: '1px solid rgba(0,0,0,0.15)', color: INK, fontSize: '14px', outline: 'none', fontFamily: 'Open Sans, sans-serif', borderRadius: '2px', boxShadow: '0 2px 6px rgba(0,0,0,0.12)' }}
          />
        </div>
      </div>

      {/* Product showcase */}
      <section id="boz-shop-rows" style={{ scrollMarginTop: '90px', padding: isSearching ? '28px 0 90px' : '20px 0 90px' }}>
        {isSearching ? (
          <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 16px' }}>
            {searchFiltered.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '80px 0', color: RED_DARK }}>
                <p style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', fontSize: '1.1rem' }}>No items match your search.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '20px' }}>
                {searchFiltered.map((product, i) => (
                  <ProductCard key={product.id} product={product} tilt={i % 2 === 0 ? 'left' : 'right'} cart={cart} addedId={addedId} onAdd={addToCart} onBuyNow={openCheckout} />
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Every branded category gets a row (previously only the first 6
                showed, hiding SIGNAGE, BAGS and TECH). Any new tag added to a
                product later also gets a row automatically. */}
            {[...new Set([...CATEGORIES.filter(c => c !== 'ALL'), ...PRODUCTS.map(p => p.tag)])].map(cat => {
              const rowProducts = PRODUCTS.filter(p => p.tag === cat);
              if (rowProducts.length === 0) return null;
              return (
                <div key={cat} style={{ marginBottom: '20px' }}>
                  <MovingRow products={rowProducts} cart={cart} addedId={addedId} onAdd={addToCart} onBuyNow={openCheckout} />
                </div>
              );
            })}
            {cjRows.length > 0 && (
              <h2 style={{ fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', color: '#F0EAD6', textAlign: 'center', fontSize: '1.35rem', margin: '36px 0 14px' }}>
                MORE FROM THE BOZ STORE
              </h2>
            )}
            {cjRows.map((rowProducts, i) => (
              <div key={`cj-row-${i}`} style={{ marginBottom: '20px' }}>
                <MovingRow products={rowProducts} cart={cart} addedId={addedId} onAdd={addToCart} onBuyNow={openCheckout} />
              </div>
            ))}
          </>
        )}
      </section>
      </div>
    </div>
    </SoldOut.Provider>
  );
}

export { ShopPage as default };
