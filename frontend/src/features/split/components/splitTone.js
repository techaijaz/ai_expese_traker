/** Green when money is owed to you, red when you owe, plain when even. */
export const toneOf = (balance) => (balance > 0 ? 'text-green' : balance < 0 ? 'text-red' : 'text-text3');
