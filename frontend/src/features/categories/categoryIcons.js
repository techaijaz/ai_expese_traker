import {
  Baby, Banknote, BookOpen, Beef, Briefcase, Brush, Car, CarTaxiFront, Clapperboard, Coffee, CreditCard, Dumbbell, Flag, Folder, Fuel,
  Gamepad2, Gem, Gift, HandCoins, HandHeart, Hospital, House, Landmark, Laptop, Lightbulb, Music, Newspaper, Package, PartyPopper,
  PawPrint, Pill, Pin, Plane, Scissors, Shirt, ShieldCheck, ShoppingBag, ShoppingCart, Smartphone, Sparkles, Tag, TrendingUp,
  Utensils, Wine, Wrench,
} from 'lucide-react';

// A category's icon is stored as one of these names (the backend accepts the same list). The first 42 are the picker's choices.
export const CATEGORY_ICON_LIST = [
  ['Utensils', 'Food & Dining', Utensils], ['ShoppingCart', 'Groceries', ShoppingCart], ['House', 'Housing & Rent', House],
  ['Car', 'Transportation', Car], ['Plane', 'Travel', Plane], ['Pill', 'Health & Medical', Pill],
  ['Gamepad2', 'Entertainment', Gamepad2], ['BookOpen', 'Education', BookOpen], ['Lightbulb', 'Utilities & Bills', Lightbulb],
  ['Shirt', 'Clothing', Shirt], ['CreditCard', 'Credit Card & Debt', CreditCard], ['Banknote', 'Salary & Income', Banknote],
  ['TrendingUp', 'Investments', TrendingUp], ['Dumbbell', 'Fitness & Gym', Dumbbell], ['Music', 'Music & Subscriptions', Music],
  ['Gift', 'Gifts & Donations', Gift], ['Coffee', 'Cafes & Snacks', Coffee], ['Wrench', 'Maintenance & Repairs', Wrench],
  ['Smartphone', 'Phone & Internet', Smartphone], ['PawPrint', 'Pets', PawPrint], ['Baby', 'Childcare & Kids', Baby],
  ['Sparkles', 'Personal Care & Beauty', Sparkles], ['Clapperboard', 'Movies & Cinema', Clapperboard],
  ['Briefcase', 'Business & Office', Briefcase], ['ShieldCheck', 'Insurance', ShieldCheck], ['Landmark', 'Banking & Fees', Landmark],
  ['CarTaxiFront', 'Taxi & Rideshare', CarTaxiFront], ['Fuel', 'Fuel & Gas', Fuel], ['PartyPopper', 'Parties & Events', PartyPopper],
  ['Beef', 'Meat & Produce', Beef], ['Wine', 'Alcohol & Bars', Wine], ['Gem', 'Jewelry & Accessories', Gem],
  ['Brush', 'Cleaning & Household', Brush], ['Package', 'Shipping & Post', Package], ['Laptop', 'Electronics & Gadgets', Laptop],
  ['Newspaper', 'Newspapers & Magazines', Newspaper], ['HandCoins', 'Loans & Repayments', HandCoins],
  ['ShoppingBag', 'Shopping', ShoppingBag], ['Hospital', 'Hospital & Care', Hospital], ['Scissors', 'Salon & Spa', Scissors],
  ['Pin', 'Miscellaneous', Pin], ['Tag', 'Other', Tag],
  // Used by categories the app makes itself
  ['Folder', 'Folder', Folder], ['Flag', 'Opening balance', Flag], ['HandHeart', 'Zakat', HandHeart],
];

export const DEFAULT_CATEGORY_ICON = 'Tag';

const BY_NAME = Object.fromEntries(CATEGORY_ICON_LIST.map(([name, , Icon]) => [name, Icon]));

/** The icon for a stored name; a name we do not know (or none) gives the Tag. */
export const categoryIconFor = (name) => BY_NAME[name] || Tag;

/** The stored name if we know it, otherwise the default, so a form never holds an unknown value. */
export const knownCategoryIcon = (name) => (BY_NAME[name] ? name : DEFAULT_CATEGORY_ICON);
