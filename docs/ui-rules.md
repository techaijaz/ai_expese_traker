# UI rules (web app / PWA and the mobile app)

These ten rules apply to every screen in both `frontend/` and `mobileapp/`. Check a new or changed screen against them before calling it done.

1. **Text is left-aligned by default.** Centre it only where it earns it (an empty state, a single big number, a button label). Never centre whole pages or lists of text.
2. **One colour palette, no needless gradients.** Take every colour from the theme tokens. Remove gradients that carry no meaning; a flat colour is the default. Exception: account cards use a light gradient on the bank's brand colour, or on the Settings colour when the bank is not known (`accountColour.js`).
3. **Short headings.** A heading says what the section is in a few words ("What you owe", not "A summary of everything you currently owe to people"). Cut any heading that repeats the page title.
4. **Consistent spacing and padding.** Use the same spacing scale everywhere. Cards, rows and forms of the same kind get the same padding and the same gaps.
5. **Not everything goes in a rounded card.** Use a card for a group that needs one. Plain rows, lists and text sit on the page itself.
6. **One icon family, and no emoji.** One set (lucide), one stroke weight and one size scale across the whole app. Do not mix sets. Emoji never appear in the interface, in labels, buttons, headings or empty states; use an icon.
7. **Realistic content, never placeholders.** Mocks, demos, tests and empty states use believable names, amounts, images and data, not "Lorem ipsum", "Test 1" or "User".
8. **Images keep one aspect ratio and one corner radius** for the same kind of image (avatars, logos, receipts, thumbnails) on every screen.
9. **The keyboard never hides what matters.** With the keyboard open, the field being typed in and the main action (Save, Add, Pay) stay visible and reachable. Scroll the form, or pin the action above the keyboard.
10. **Every interactive element answers back.** Each button, row and toggle has a pressed state; anything that waits shows a loading state and cannot be pressed twice; changes get a subtle animation. Respect reduced-motion settings.

## Checking a screen

- Open it on a phone-sized width with the keyboard up (rule 9).
- Look for centred text, gradients and cards you did not choose on purpose (rules 1, 2, 5).
- Press everything once (rule 10).
