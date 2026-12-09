# Capistat marketing website

Static site built with Astro: home, features, about, contact, privacy policy, terms and a 404 page.
The product app (login, signup, dashboard) lives in `../frontend`; this site only links to it.

## Run

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static files in dist/
npm run preview
```

## Configure

Copy `.env.example` to `.env`:

- `SITE_URL`: public marketing domain, used for canonical URLs and `sitemap-index.xml`
- `PUBLIC_APP_URL`: where Log in and Start free go, for example `https://app.capistat.com`

## Where content lives

- `src/config/site.ts`: product modules, FAQ, nav and company details (emails, name, date).
  Check the email addresses exist before launch.
- `src/pages/*`: one file per page. `src/layouts/Base.astro` holds the SEO tags (title, description,
  canonical, Open Graph, Twitter card). The home page adds `SoftwareApplication` data and the FAQ adds
  `FAQPage` data.
- `src/pages/privacy-policy.astro` and `terms.astro`: plain-language drafts. Have a lawyer review them
  before launch.

## Deploy to Hostinger shared hosting

```bash
npm run build
```

Upload the contents of `dist/` (not the folder itself) to `public_html`. `public/.htaccess` is copied into
`dist/` and handles https, the bare domain, the 404 page and caching.
