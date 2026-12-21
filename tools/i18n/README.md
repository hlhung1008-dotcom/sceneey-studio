# Translations (en, ja, ko, zh-CN)

The site is written in Traditional Chinese. `public/js/i18n.js` translates each page in the browser:

- **Short text** (menus, buttons, labels, character names, one-liners) is looked up by its exact Chinese text in `public/i18n/<lang>.json`.
- **Long articles** (character secrets `blog_<id>`, stories `story_<id>`) are swapped whole from `public/i18n/<lang>/<key>.json`. Each file stores a fingerprint of the Chinese it was translated from; if the Chinese has since been edited, the page shows the Chinese until the article is retranslated.
- Anything without a translation stays in Chinese. Fan posts on the wall and Q&A messages are never translated.
- Simplified Chinese is generated automatically with OpenCC (`tw2sp`).

## After the site's content changes

1. Dump the live content into `tools/i18n/live/` (`curl .../api/site?k=<key>` for annc, news, gallery, chars, stories, tags, wall, upd, and each blog_/story_ key).
2. Run `node collect.mjs` against a local `node serve.mjs public` to list untranslated strings, then `filter.py` to drop article and fan text.
3. Add new strings to `keys.json` and their translations to `tr/<lang>.txt` (`index<TAB>translation`); add changed articles to `art/<lang>/*.txt` (`@@@ key` then the HTML).
4. Rebuild: `python3 build_i18n.py ../../public/i18n && python3 build_articles.py ../../public/i18n`.
5. Check with `node shot.mjs <lang> /tmp/shots / /characters ...`.

Only new or changed text needs translating; everything else is kept.
