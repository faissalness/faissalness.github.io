# FJ World directory

Open `/services/#discover`. The 165 existing FJ tools remain local-first and unchanged. The World directory is a separate, local-search index of public external links and installable projects, not a claim that FJ itself hosts every indexed tool or that the whole internet is indexed.

## Snapshot 2026-12-25

- 78 hand-selected provider links: 31 web tools, 24 public resources, 8 directories, 15 downloadable software projects.
- 1,211 eligible open-license self-hosted project records. The generator excludes non-free licenses, archived projects, non-HTTPS/ambiguous links, duplicate curated brands, and categories or metadata associated with surveillance, abusive tools, unauthorized content acquisition, adult material or gambling.
- **1,289 external entries**, separate from 165 built-in tools.
- 15 categories, 23 named native-script category label sets; English, Swedish, Amharic and Arabic interface labels. Search accepts Unicode from other scripts too, but this is not comprehensive translation or all-language coverage. The software's own interface language support varies.
- Selected public links were checked using HTTPS HEAD responses or the provider's official page/documentation on 2026-12-25. This is not a permanent availability guarantee. The upstream project URLs and software license classifications are metadata supplied by the source, not individually audited installations.

## Metadata licensing and source

The separate `selfhosted-index.json` is an adaptation of **Awesome Selfhosted data**, source snapshot [a04799dbc67744793560a82ae2069d09a57dcbe5](https://github.com/awesome-selfhosted/awesome-selfhosted-data/tree/a04799dbc67744793560a82ae2069d09a57dcbe5), by its [contributors](https://github.com/awesome-selfhosted/awesome-selfhosted-data/blob/a04799dbc67744793560a82ae2069d09a57dcbe5/AUTHORS), under [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). The original license text is distributed as `selfhosted-LICENSE.txt`. We selected free-license records, transformed the schema, assigned broad categories, removed duplicates and conservatively filtered questionable use cases. This license applies to the data adaptation, not unrelated FJ source code or original curated summaries.

`web-index.json` contains original FJ summaries and public links, not copied images, logos, code or provider assets. The metadata includes the selected link's verification basis and date. A link does not convey a right to use another project's assets, imply affiliation, or represent a license review for every project.

### Refresh the source snapshot

Use a publicly available checkout of the upstream repository at a known revision. With Python and PyYAML installed, run:

```sh
python3 services/build-public-index.py /path/to/awesome-selfhosted-data
node services/directory-test.mjs
node services/ui-test.mjs
```

The generator does not make network requests, execute upstream code, import project binaries, or copy demo URLs. Review the diff, updated licenses, and new records before publishing. The exact upstream commit, date, authors and license links are included in the output.

### Deployment & privacy

Both the Pages workflow and the unified Cloudflare `commercial/deployed-gallery/build-unified-assets.sh` explicitly copy directory UI files, the two JSON metadata files and separate license. The generator, test sources, and provider code are not copied as public assets.

The directory's two metadata files are fetched only after a visitor opens it, same-origin. Search, filters and ranking happen in the browser without tracking, account, API key, external provider fetch, remote iframe or submitted user data. Links open in new tabs with no referrer. Providers may require accounts, paid upgrades, installation or hosting at the user's own cost; consult the provider's terms and never upload private data to sites you do not trust.

Real browser regression: `services/directory-browser-test.cjs` serves only local fixture files at both existing production origins, blocks all remote provider calls, and checks 320, 390 and 1280 px viewports.
