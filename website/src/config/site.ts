// Single source for what the marketing pages say about the product and the company.

export const APP_URL = (import.meta.env.PUBLIC_APP_URL || 'https://app.capistat.com').replace(/\/$/, '')

export const links = {
    login: `${APP_URL}/signin`,
    signup: `${APP_URL}/signup`
}

// Check these before launch: they appear in the footer, contact and legal pages
export const company = {
    brand: 'Capistat',
    legalName: 'TechAiJaz',
    email: 'support@capistat.com',
    privacyEmail: 'privacy@capistat.com',
    hours: 'Monday to Friday, 9 am to 6 pm IST',
    jurisdiction: 'India',
    effective: '9 December 2026'
}

export const nav = [
    { href: '/features', label: 'Features' },
    { href: '/about', label: 'About' },
    { href: '/contact', label: 'Contact' }
]

export const tagline = 'Know where every rupee went.'
export const description =
    'Capistat tracks your spending, budgets, loans and net worth in one place, and an AI assistant answers questions about your money in English or Hindi.'

// One entry per module; the home page shows the first sentence, /features shows everything.
export const modules = [
    {
        id: 'transactions',
        title: 'Transactions and accounts',
        lead: 'Every expense, income and transfer, across every account you hold.',
        points: ['Bank accounts, cards, wallets and cash in one list', 'Your own categories and tags', 'Search and filter by date, account or category', 'Reports you can read at a glance']
    },
    {
        id: 'budgets',
        title: 'Budgets',
        lead: 'Set a limit for a category and see how much of the month is left.',
        points: ['Monthly limits per category', 'Clear progress as you spend', 'Recurring bills and rent logged on schedule']
    },
    {
        id: 'net-worth',
        title: 'Net worth',
        lead: 'What you own minus what you owe, updated as you go.',
        points: ['Savings, investments and gold alongside your accounts', 'Loans and liabilities counted against them', 'A running net worth you can trust']
    },
    {
        id: 'loans',
        title: 'Loans and EMIs',
        lead: 'Bank EMIs and money lent to or borrowed from friends, kept apart and kept straight.',
        points: ['Instalment schedules with what is paid and what is due', 'A simple ledger for money between people', 'Prepay a loan and see the new schedule']
    },
    {
        id: 'split',
        title: 'Bill split',
        lead: 'Share a trip, a flat or a dinner and settle up without the arguments.',
        points: ['Create an event and invite people', 'Everyone sees who paid and who owes', 'Settle up when you are ready']
    },
    {
        id: 'assistant',
        title: 'AI assistant',
        lead: 'Ask in plain words. Type "Paid ₹450 for lunch" and it is logged; ask who owes you and it answers.',
        points: ['Works in English and Hindi', 'Logs transactions from a sentence', 'Answers questions about your own balances and spending']
    }
]

export const faqs = [
    {
        q: 'Is Capistat free?',
        a: 'You can sign up and start for free. If paid plans are ever introduced, we will tell you before anything changes.'
    },
    {
        q: 'Does Capistat connect to my bank account?',
        a: 'No. Capistat never asks for your bank login. You add transactions yourself. Importing from bank SMS is planned for the Android app.'
    },
    {
        q: 'Is my data safe?',
        a: 'Your password is stored hashed, never in plain text, and the site is served over HTTPS. We do not sell your data. You can ask us to export or delete it at any time.'
    },
    {
        q: 'Can I use it on my phone?',
        a: 'Yes. Capistat works in your phone browser, and you can add it to your home screen to use it like an app. A dedicated Android app is planned.'
    },
    {
        q: 'Which languages does it support?',
        a: 'English and Hindi, in the app and in the AI assistant.'
    },
    {
        q: 'Who makes Capistat?',
        a: 'Capistat is built and maintained by TechAiJaz, an independent software team in India.'
    }
]
